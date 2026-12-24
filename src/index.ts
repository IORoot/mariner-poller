/**
 * The poller: scrapes each target's exporter, turns the counters into values, and posts one batch
 * per cycle to Mariner's update endpoint. It is the only thing that knows about machines.
 */

import { isMap, isSeq, type Node, parseDocument, type YAMLMap, type YAMLSeq } from "yaml";
import type { LiveBatch, LiveReply, LiveValue } from "./protocol.ts";
import { BW_DOWN, BW_UP, DEFAULT_POLL_INTERVAL, TOKEN_HEADER, UP } from "./protocol.ts";

/** The calculations built in, each from the metrics `node_exporter` or `windows_exporter` has for it. */
const CALCULATIONS = ["cpu", "ram", "disk", "uptime", "bandwidth"] as const;
export type Calculation = (typeof CALCULATIONS)[number];

/** One thing a target reports: either a built-in calculation or an exporter metric sent as it is. */
export interface MetricMapping {
  readonly calculate?: Calculation;
  /** The exporter's name for a metric sent as it is. */
  readonly metric?: string;
  /** The labels that pick one sample of `metric`, when it has several. */
  readonly labels?: Readonly<Record<string, string>>;
  /** Mariner's name for it. A calculation has its own by default; `disk` puts the mount point after it. */
  readonly name?: string;
  /** For `metric`: the unit it is shown in. Calculations are percentages. */
  readonly unit?: string;
  /** For `disk`: the one mount point or drive, such as `/` or `C:`, rather than all of them. */
  readonly mount?: string;
  /** Seconds between readings, in place of the target's. */
  readonly interval?: number;
}

export interface Target {
  /** The diagram ID the values are sent under. */
  readonly id: string;
  readonly host: string;
  readonly port: number;
  /** For a Link: the network device whose traffic gives its `bw-up` and `bw-down`, as the exporter names it. */
  readonly interface?: string;
  /** The interface's speed in Mbit/s, for an exporter that reports none, as `node_exporter` on macOS does. */
  readonly speed?: number;
  /** Seconds between scrapes, in place of the default. */
  readonly interval?: number;
  /** What to send; by default CPU, RAM and every disk, or for a Link its bandwidth. */
  readonly metrics?: readonly MetricMapping[];
}

export interface PollerConfig {
  /** Mariner's update URL. */
  readonly endpoint: string;
  readonly token: string;
  readonly targets: readonly Target[];
  /** The default seconds between scrapes (30). */
  readonly interval?: number;
  /** Seconds to wait for a scrape or a post before giving up on it (default 10). */
  readonly timeout?: number;
}

const DEFAULT_TIMEOUT_S = 10;
const HOST_METRICS: readonly MetricMapping[] = [
  { calculate: "cpu" },
  { calculate: "ram" },
  { calculate: "disk" },
  { calculate: "uptime" },
];
const LINK_METRICS: readonly MetricMapping[] = [{ calculate: "bandwidth" }];
/** The names a mapping can't take: they drive the dot and a Link's line. */
const RESERVED: readonly string[] = [UP, BW_UP, BW_DOWN, "↑", "↓"];

/** A config that cannot be used. Its message starts with the line at fault. */
export class ConfigError extends Error {}

/** Reads the YAML config, or throws a ConfigError naming the line of the first problem. */
export const parseConfig = (text: string): PollerConfig => {
  const doc = parseDocument(text);
  const syntax = doc.errors[0];
  if (syntax) throw new ConfigError(`line ${syntax.linePos?.[0].line ?? 1}: ${syntax.message}`);
  const root = doc.contents;
  if (!isMap(root)) throw new ConfigError("line 1: config needs endpoint, token and targets");
  const lineOf = (node: Node | null | undefined): number => {
    const offset = node?.range?.[0] ?? 0;
    return text.slice(0, offset).split("\n").length;
  };
  const config = doc.toJS() as Partial<PollerConfig>;
  const nonempty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
  for (const field of ["endpoint", "token"] as const) {
    if (!nonempty(config[field]))
      throw new ConfigError(`line ${lineOf(root.get(field, true) as Node)}: config needs ${field}`);
  }
  if (!URL.canParse(config.endpoint!) || !["http:", "https:"].includes(new URL(config.endpoint!).protocol))
    throw new ConfigError(`line ${lineOf(root.get("endpoint", true) as Node)}: endpoint is an HTTP or HTTPS URL`);
  if (new URL(config.endpoint!).username || new URL(config.endpoint!).password)
    throw new ConfigError(`line ${lineOf(root.get("endpoint", true) as Node)}: endpoint cannot contain credentials`);
  if (/[^\t\x20-\x7e\x80-\xff]/.test(config.token!))
    throw new ConfigError(`line ${lineOf(root.get("token", true) as Node)}: token must be a valid HTTP header value`);
  /** `field` of `map`, if written, must be a number of seconds. */
  const seconds = (map: unknown, fields: { readonly [field: string]: unknown }, field: string) => {
    const value = fields[field];
    if (
      value === undefined ||
      (typeof value === "number" &&
        Number.isFinite(value) &&
        value > 0 &&
        value * 1000 <= (field === "timeout" ? 2_147_483_647 : Number.MAX_SAFE_INTEGER))
    )
      return;
    throw new ConfigError(`line ${lineOf((map as YAMLMap).get(field, true) as Node)}: ${field} is a number of seconds`);
  };
  seconds(root, config as Record<string, unknown>, "timeout");
  seconds(root, config as Record<string, unknown>, "interval");
  const targets = doc.get("targets", true);
  if (!isSeq(targets)) throw new ConfigError(`line ${lineOf(root)}: config needs a targets list`);
  const ids = new Set<string>();
  (config.targets ?? []).forEach((target, index) => {
    const node = targets.items[index] as YAMLMap;
    const fail = (why: string, at: unknown = node): never => {
      throw new ConfigError(`line ${lineOf(at as Node)}: ${why}`);
    };
    const fields = target as Partial<Target> | null;
    if (!isMap(node) || !nonempty(fields?.id) || !nonempty(fields?.host) || typeof fields?.port !== "number") {
      fail("a target needs id, host and port");
    }
    if (!Number.isInteger(fields!.port) || fields!.port! < 1 || fields!.port! > 65535)
      fail("port is an integer from 1 to 65535", node.get("port", true));
    if (/[\s/?#@\\]/.test(fields!.host!) || !URL.canParse(`http://${fields!.host}:${fields!.port}/metrics`))
      fail("host is a hostname or IP address (IPv6 needs brackets)", node.get("host", true));
    if (fields!.interface !== undefined && !nonempty(fields!.interface))
      fail("interface is a nonempty string", node.get("interface", true));
    if (ids.has(fields!.id!)) fail(`there is already a target "${fields!.id}"`);
    ids.add(fields!.id!);
    seconds(node, fields as Record<string, unknown>, "interval");
    if (
      fields!.speed !== undefined &&
      !(typeof fields!.speed === "number" && Number.isFinite(fields!.speed) && fields!.speed > 0)
    )
      fail("speed is a number of Mbit/s");
    if (fields!.metrics === undefined) return;
    const list = node.get("metrics", true);
    if (!isSeq(list)) fail("metrics is a list", list);
    const names = new Set<string>();
    fields!.metrics.forEach((mapping, at) => {
      const item = (list as unknown as YAMLSeq).items[at];
      const wrong = (why: string) => fail(why, item);
      if (!isMap(item)) wrong("a mapping is a map");
      const { calculate, metric, name, mount, unit, labels } = mapping;
      for (const [field, value] of Object.entries({ metric, name, mount })) {
        if (value !== undefined && !nonempty(value)) wrong(`${field} is a nonempty string`);
      }
      if (unit !== undefined && typeof unit !== "string") wrong("unit is a string");
      if (
        labels !== undefined &&
        (!isMap((item as YAMLMap).get("labels", true)) ||
          Object.entries(labels).some(([key, value]) => !nonempty(key) || typeof value !== "string"))
      )
        wrong("labels is a map of strings");
      if ((calculate === undefined) === (metric === undefined)) wrong("a mapping needs one of calculate and metric");
      if (calculate !== undefined && !CALCULATIONS.includes(calculate))
        wrong(`calculate is one of ${CALCULATIONS.join(", ")}`);
      if (metric !== undefined && typeof name !== "string") wrong("a metric needs a name");
      if (name !== undefined && RESERVED.includes(name)) wrong(`"${name}" is sent by the poller itself`);
      if (mount !== undefined && calculate !== "disk") wrong("mount is only for disk");
      if (calculate === "bandwidth" && fields!.interface === undefined) wrong("bandwidth needs the target's interface");
      if (calculate === "bandwidth" && name !== undefined) wrong(`bandwidth is always ${BW_UP} and ${BW_DOWN}`);
      if (calculate !== "bandwidth" && fields!.interface !== undefined) wrong("a Link target sends only bandwidth");
      seconds(item, mapping as Record<string, unknown>, "interval");
      const key = `${name ?? calculate}${mount ?? ""}`;
      if (names.has(key)) wrong(`"${name ?? calculate}" is mapped twice`);
      names.add(key);
    });
  });
  return config as PollerConfig;
};

/** One line of a Prometheus-format scrape: a metric name, its labels, and its value. */
interface Sample {
  readonly name: string;
  readonly labels: Readonly<Record<string, string>>;
  readonly value: number;
}

const SAMPLE = /^(\w+)(?:\{(.*)\})?\s+(\S+)/;
const LABEL = /(\w+)="((?:[^"\\]|\\.)*)"/g;

const samplesOf = (exposition: string): Sample[] =>
  exposition.split("\n").flatMap((line) => {
    const match = SAMPLE.exec(line);
    if (!match) return [];
    const labels = Object.fromEntries(
      [...(match[2] ?? "").matchAll(LABEL)].map(([, key, value]) => [
        key,
        value!.replace(/\\(.)/g, (_, c: string) => (c === "n" ? "\n" : c)),
      ]),
    );
    return [{ name: match[1]!, labels, value: Number(match[3]) }];
  });

/** A percentage to one decimal place. */
const percent = (part: number, whole: number): number => Math.round((1000 * part) / whole) / 10;

/** The value of the first of `names` the scrape has, with these labels: the exporters rename metrics between versions. */
const sampleValue = (
  samples: readonly Sample[],
  names: readonly string[],
  labels: Readonly<Record<string, string>> = {},
): number | undefined => {
  for (const name of names) {
    const found = samples.find(
      (s) => s.name === name && Object.entries(labels).every(([key, value]) => s.labels[key] === value),
    );
    if (found) return found.value;
  }
  return undefined;
};

/**
 * How long since the machine booted, as `3d 4h`. Days come first and are always written, so that
 * uptimes sorted as text, with the numbers in them compared as numbers, are in order.
 */
const uptimeOf = (samples: readonly Sample[], now: number): string | undefined => {
  const booted = sampleValue(samples, [
    "node_boot_time_seconds",
    "windows_system_boot_time_timestamp_seconds",
    "windows_system_boot_time_timestamp",
    "windows_system_system_up_time",
  ]);
  if (booted === undefined) return undefined;
  const hours = Math.max(0, Math.floor((now / 1000 - booted) / 3600));
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};

/** Seconds each CPU mode has accumulated, summed over every CPU. */
type CpuCounters = Readonly<Record<string, number>>;

/** The CPU counters in a scrape; undefined if it has none. */
const cpuCounters = (samples: readonly Sample[]): CpuCounters | undefined => {
  const modes: Record<string, number> = {};
  for (const { name, labels, value } of samples) {
    const windows = name === "windows_cpu_time_total" || name === "windows_cpu_time_seconds_total";
    if ((!windows && name !== "node_cpu_seconds_total") || labels.mode === undefined) continue;
    // Windows counts interrupts and DPCs inside privileged time, so adding them would count them twice.
    if (windows && (labels.mode === "interrupt" || labels.mode === "dpc")) continue;
    modes[labels.mode] = (modes[labels.mode] ?? 0) + value;
  }
  return Object.keys(modes).length > 0 ? modes : undefined;
};

/** The percentage of time busy between two readings; undefined if the counters did not move forward. */
const busyPercent = (before: CpuCounters, after: CpuCounters): number | undefined => {
  const idle = (after.idle ?? 0) - (before.idle ?? 0);
  const total = Object.keys(after).reduce((sum, mode) => sum + (after[mode]! - (before[mode] ?? 0)), 0);
  if (total <= 0 || idle < 0) return undefined;
  return percent(total - idle, total);
};

/** The percentage of memory in use, from the total and available bytes. */
const ramPercent = (samples: readonly Sample[]): number | undefined => {
  const total = sampleValue(samples, [
    "node_memory_MemTotal_bytes",
    "windows_memory_physical_total_bytes",
    "windows_cs_physical_memory_bytes",
    "windows_os_visible_memory_bytes",
  ]);
  const available = sampleValue(samples, [
    "node_memory_MemAvailable_bytes",
    "windows_memory_available_bytes",
    "windows_memory_physical_free_bytes",
    "windows_os_physical_memory_free_bytes",
  ]);
  if (total && available !== undefined) return percent(total - available, total);
  // macOS has no "available": what is in use is what Activity Monitor counts, app memory, wired and compressed.
  const [all, internal, purgeable, wired, compressed] = ["total", "internal", "purgeable", "wired", "compressed"].map(
    (field) => sampleValue(samples, [`node_memory_${field}_bytes`]),
  );
  if (!all || internal === undefined || purgeable === undefined || wired === undefined || compressed === undefined)
    return undefined;
  return percent(internal - purgeable + wired + compressed, all);
};

/** Filesystems that are not a drive of the machine's own: network shares and automounts. */
const NOT_A_DRIVE = new Set(["autofs", "smbfs", "cifs", "nfs", "nfs4", "afpfs", "webdav"]);

/**
 * The percentage used of each filesystem or drive, by mount point. Unless asked for by name, network shares,
 * macOS's system volumes and Windows volumes without a drive letter are left out.
 */
const diskPercents = (samples: readonly Sample[], mount?: string): Record<string, number> => {
  const disks: Record<string, number> = {};
  for (const { name, labels, value: size } of samples) {
    const windows = name === "windows_logical_disk_size_bytes";
    if (!windows && name !== "node_filesystem_size_bytes") continue;
    const label = windows ? "volume" : "mountpoint";
    const at = labels[label];
    const other = windows
      ? !/^[A-Z]:$/i.test(at ?? "")
      : NOT_A_DRIVE.has(labels.fstype ?? "") || at?.startsWith("/System/Volumes/");
    if (at === undefined || (mount !== undefined ? at !== mount : other)) continue;
    const free = sampleValue(samples, [windows ? "windows_logical_disk_free_bytes" : "node_filesystem_avail_bytes"], {
      [label]: at,
    });
    if (free !== undefined && size > 0) disks[at] = percent(size - free, size);
  }
  return disks;
};

/** A network device's byte counters at one scrape, and its speed in bytes a second if the exporter reports one. */
interface InterfaceReading {
  readonly at: number;
  readonly received: number;
  readonly transmitted: number;
  readonly speed?: number | undefined;
}

/** The counters for one network device; undefined if the scrape has none for it. */
const interfaceOf = (samples: readonly Sample[], name: string, at: number): InterfaceReading | undefined => {
  const on = (node: string, windows: string) =>
    sampleValue(samples, [node], { device: name }) ?? sampleValue(samples, [windows], { nic: name });
  const received = on("node_network_receive_bytes_total", "windows_net_bytes_received_total");
  const transmitted = on("node_network_transmit_bytes_total", "windows_net_bytes_sent_total");
  if (received === undefined || transmitted === undefined) return undefined;
  return { at, received, transmitted, speed: on("node_network_speed_bytes", "windows_net_current_bandwidth_bytes") };
};

/** The bytes a second each way between two readings; undefined if no time has passed or a counter went back. */
const rates = (before: InterfaceReading, after: InterfaceReading): { up: number; down: number } | undefined => {
  const seconds = (after.at - before.at) / 1000;
  const up = after.transmitted - before.transmitted;
  const down = after.received - before.received;
  if (seconds <= 0 || up < 0 || down < 0) return undefined;
  return { up: up / seconds, down: down / seconds };
};

/** Bytes a second as Mbit/s to one decimal place, shown beside an arrow for its direction. */
const speedOf = (bytes: number): LiveValue => ({ value: Math.round((bytes * 8) / 100_000) / 10, unit: "Mbit/s" });

export interface PollerOptions {
  readonly config: PollerConfig;
  /** How the poller reaches exporters and Mariner; injectable so a test can stand in for both. */
  readonly fetch: typeof globalThis.fetch;
  /** The clock, in milliseconds since the epoch: it says what is due, and a Link's rate needs the time between scrapes. */
  readonly now?: () => number;
}

export interface Poller {
  /**
   * Scrapes at once every target that has something due, then posts one batch to the update endpoint.
   * Call it as often as the shortest interval needs: what isn't due is left out, as is a target still
   * being polled. Resolves to what went wrong: config errors, a refused update and unknown ids.
   */
  pollOnce(): Promise<string[]>;
  /** Replaces the config for the next poll, keeping history only for unchanged exporters and interfaces. */
  reload(config: PollerConfig): void;
}

/** How early a reading may be taken, so that a timer that fires a little soon doesn't put it off a whole turn. */
const EARLY_MS = 500;

/** What the poller keeps of one target between scrapes, by the mapping it belongs to. */
interface State {
  /** When each was last asked for; `up` under the empty key. */
  readonly asked: Map<string, number>;
  /** Counters from the last good scrape, to turn into a rate with the next. */
  readonly cpu: Map<string, CpuCounters>;
  readonly interfaces: Map<string, InterfaceReading>;
}

const keyOf = ({ calculate, metric, name, mount, labels }: MetricMapping) =>
  JSON.stringify([calculate, metric, name, mount, labels]);

export const createPoller = ({ config: initial, fetch, now = () => Date.now() }: PollerOptions): Poller => {
  let config = initial;
  const states = new Map<string, State>();
  const stateOf = (id: string): State => {
    const state = states.get(id) ?? { asked: new Map(), cpu: new Map(), interfaces: new Map() };
    states.set(id, state);
    return state;
  };
  /** The targets whose scrape, or its post, has not finished: they are not scraped again until it has. */
  const busy = new Set<string>();
  const signal = (cycle: PollerConfig) => AbortSignal.timeout(Math.ceil(1000 * (cycle.timeout ?? DEFAULT_TIMEOUT_S)));

  const scrape = async (target: Target, cycle: PollerConfig): Promise<string | undefined> => {
    try {
      const response = await fetch(`http://${target.host}:${target.port}/metrics`, { signal: signal(cycle) });
      return response.ok ? await response.text() : undefined;
    } catch {
      return undefined;
    }
  };

  /** What one mapping reads from a scrape, as metrics to send; a problem with it goes on `problems`. */
  const read = (
    target: Target,
    mapping: MetricMapping,
    samples: readonly Sample[],
    problems: string[],
    state: State,
  ): [string, LiveValue][] => {
    const key = keyOf(mapping);
    const { calculate, name } = mapping;
    const problem = (why: string): [string, LiveValue][] => (problems.push(`${target.id}: ${why}`), []);
    // A default mapping is for whatever the exporter has; one written out is expected to be there.
    const missing = (what: string) => (target.metrics ? problem(`${what} is not in the scrape`) : []);
    const percents = (values: Readonly<Record<string, number | undefined>>): [string, LiveValue][] =>
      Object.entries(values).flatMap(([metric, value]) =>
        value === undefined ? [] : [[metric, { value, unit: "%" }]],
      );
    switch (calculate) {
      case "cpu": {
        const counters = cpuCounters(samples);
        if (!counters) return missing("cpu");
        const before = state.cpu.get(key);
        state.cpu.set(key, counters);
        return percents({ [name ?? "cpu"]: before && busyPercent(before, counters) });
      }
      case "ram": {
        const ram = ramPercent(samples);
        return ram === undefined ? missing("ram") : percents({ [name ?? "ram"]: ram });
      }
      case "uptime": {
        const uptime = uptimeOf(samples, now());
        return uptime === undefined ? missing("uptime") : [[name ?? "uptime", { value: uptime }]];
      }
      case "disk": {
        const disks = Object.entries(diskPercents(samples, mapping.mount));
        if (disks.length === 0) return missing(mapping.mount === undefined ? "disk" : `disk ${mapping.mount}`);
        // A name given for one drive is the whole name; otherwise the mount point follows it.
        return percents(
          Object.fromEntries(
            disks.map(([mount, value]) => [
              mapping.mount !== undefined && name !== undefined ? name : `${name ?? "disk"}.${mount}`,
              value,
            ]),
          ),
        );
      }
      case "bandwidth": {
        const device = target.interface!;
        const reading = interfaceOf(samples, device, now());
        if (reading === undefined) return problem(`interface ${device} is not in the scrape`);
        const before = state.interfaces.get(key);
        state.interfaces.set(key, reading);
        const rate = before && rates(before, reading);
        const speeds: [string, LiveValue][] = rate
          ? [
              ["↑", speedOf(rate.up)],
              ["↓", speedOf(rate.down)],
            ]
          : [];
        // An exporter reports zero or less for a speed it doesn't know.
        const speed = target.speed === undefined ? reading.speed : (target.speed * 1_000_000) / 8;
        if (speed === undefined || !(speed > 0)) {
          problems.push(`${target.id}: interface ${device} has no speed in the scrape`);
          return speeds;
        }
        const shares = rate && { [BW_DOWN]: percent(rate.down, speed), [BW_UP]: percent(rate.up, speed) };
        return [...percents(shares ?? {}), ...speeds];
      }
      default: {
        const metric = mapping.metric!;
        const labels = Object.entries(mapping.labels ?? {});
        const matches = samples.filter(
          (s) => s.name === metric && labels.every(([label, value]) => s.labels[label] === String(value)),
        );
        if (matches.length === 0) return problem(`${metric} is not in the scrape`);
        if (matches.length > 1) return problem(`${metric} matches ${matches.length} samples: narrow it with labels`);
        return [[name!, { value: matches[0]!.value, ...(mapping.unit !== undefined && { unit: mapping.unit }) }]];
      }
    }
  };

  /** A target's work if anything of it is due: what to read, and how to read it. */
  const dueOf = (target: Target, at: number, cycle: PollerConfig) => {
    const { asked } = stateOf(target.id);
    const every = target.interval ?? cycle.interval ?? DEFAULT_POLL_INTERVAL / 1000;
    const isDue = (key: string, seconds: number) => at - (asked.get(key) ?? -Infinity) >= 1000 * seconds - EARLY_MS;
    const mappings = (target.metrics ?? (target.interface === undefined ? HOST_METRICS : LINK_METRICS)).filter(
      (mapping) => isDue(keyOf(mapping), mapping.interval ?? every),
    );
    return mappings.length > 0 || isDue("", every) ? { target, mappings } : undefined;
  };

  const poll = async (
    { target, mappings }: NonNullable<ReturnType<typeof dueOf>>,
    at: number,
    cycle: PollerConfig,
    problems: string[],
  ): Promise<LiveBatch[string]> => {
    const state = stateOf(target.id);
    for (const key of ["", ...mappings.map(keyOf)]) state.asked.set(key, at);
    const exposition = await scrape(target, cycle);
    if (exposition === undefined) {
      state.cpu.clear();
      state.interfaces.clear();
      return { [UP]: { value: false } };
    }
    const samples = samplesOf(exposition);
    const readings = mappings.flatMap((mapping) => read(target, mapping, samples, problems, state));
    // A value that isn't a number would become `null` in JSON and get the whole batch refused.
    const sent = readings.filter(([, { value }]) => typeof value !== "number" || Number.isFinite(value));
    return { [UP]: { value: true }, ...Object.fromEntries(sent) };
  };

  /** Posts the batch, and puts on `problems` what Mariner did not take. */
  const post = async (batch: LiveBatch, problems: string[], cycle: PollerConfig) => {
    try {
      const response = await fetch(cycle.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", [TOKEN_HEADER]: cycle.token },
        body: JSON.stringify(batch),
        signal: signal(cycle),
      });
      if (!response.ok) return void problems.push(`update refused: ${response.status} ${await response.text()}`);
      const { rejected } = (await response.json()) as LiveReply;
      for (const { id, reason } of rejected) problems.push(`${id}: ${reason}, so Mariner did not apply its values`);
    } catch (error) {
      problems.push(`could not send to ${cycle.endpoint}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  return {
    reload(next) {
      const previous = new Map(config.targets.map((target) => [target.id, target]));
      const replacements = new Map(next.targets.map((target) => [target.id, target]));
      for (const id of states.keys()) {
        const before = previous.get(id);
        const after = replacements.get(id);
        if (
          !before ||
          !after ||
          before.host !== after.host ||
          before.port !== after.port ||
          before.interface !== after.interface
        )
          states.delete(id);
      }
      config = next;
    },
    async pollOnce() {
      const cycle = config;
      const at = now();
      const due = cycle.targets.flatMap((target) => (busy.has(target.id) ? [] : (dueOf(target, at, cycle) ?? [])));
      if (due.length === 0) return [];
      for (const { target } of due) busy.add(target.id);
      try {
        const problems: string[] = [];
        const polled = await Promise.all(
          due.map(async (work) => [work.target.id, await poll(work, at, cycle, problems)] as const),
        );
        await post(Object.fromEntries(polled), problems, cycle);
        return problems;
      } finally {
        for (const { target } of due) busy.delete(target.id);
      }
    },
  };
};
