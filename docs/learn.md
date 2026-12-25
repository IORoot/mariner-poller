# How it works

## The problem {#problem}

A Mariner diagram shows what your infrastructure is. It doesn't know how that infrastructure is doing.

Exporters such as `node_exporter` know, but they don't speak Mariner's language. They report raw counters: seconds of CPU time since boot, or bytes received since boot. A diagram needs "42% busy".

The poller sits between the two. It reads the exporters, does the arithmetic, and sends Mariner finished values.

```text
exporter  <-- scrape --  poller  -- batch -->  Mariner update server  -->  diagram
```

## Targets {#targets}

The poller has to know which machine belongs to which part of the diagram. A **target** says so. It pairs the `id` of something in the diagram with the address of an exporter:

```yaml
endpoint: http://127.0.0.1:8787/update
token: dev-token
targets:
  - id: web
    host: 192.168.1.20
    port: 9100
```

This is a complete config. The poller reads `http://192.168.1.20:9100/metrics` and sends the values to whatever has the id `web`.

There are two kinds of target:

- An **Object target** is a machine. By default it sends CPU, RAM, uptime and every disk.
- A **Link target** is a network connection. A target becomes one when it has an `interface`. It sends only that interface's bandwidth.

One machine often needs both: one target for the machine and one for its cable, with the same `host` and `port`.

## Readings {#readings}

The defaults may be more than you want, or miss something you need. A target's `metrics` list replaces them. Each entry is one of two things:

- A **calculation**, which the poller works out for you, such as `cpu`.
- An **exporter metric**, sent just as the exporter gives it, under a name you choose.

```yaml
endpoint: http://127.0.0.1:8787/update
token: dev-token
targets:
  - id: web
    host: 192.168.1.20
    port: 9100
    metrics:
      - calculate: cpu
      - { metric: node_load1, name: load }
```

See [Calculations](./reference/calculations) for what each one reads.

## Why some values arrive late {#counters}

A counter means nothing alone. "9,000 seconds idle since boot" doesn't say how busy the CPU is now. The poller needs two scrapes, and measures what changed between them.

So CPU and bandwidth are missing from a target's first batch, and appear with its second. RAM, disk and uptime are there from the start.

The same gap follows anything that breaks the history:

- a failed scrape
- a counter that goes backwards, as it does when a machine restarts
- a [config change](#reload) that points the target at a different exporter or interface

## Cycles and intervals {#cycles}

Some values change every second, and some hardly change in a day. An **interval** says how often to read. You can set it for the whole config, a target or one metric, and the nearest one wins. The default is 30 seconds.

Once a second, the poller looks for what is due. That is a **cycle**:

1. It scrapes every target with something due, all at once.
2. It waits for those scrapes to finish or time out.
3. It posts one **batch** with all their values.

If nothing is due, it sends nothing. A target still being polled from an earlier cycle is left out, so a slow machine never has two scrapes running.

::: details A slow target delays the others in its batch
The batch waits for every scrape in its cycle. An unreachable machine can hold it back for the whole `timeout`, which is 10 seconds by default. Lower [`timeout`](./reference/config#timeout) if that matters.
:::

::: details Values that look stale between readings
Mariner marks a value stale after 60 seconds by default. For a longer interval, raise the limit in the diagram's header, in seconds: `%%{ stale-after: 600 }%%`.
:::

## Up and down {#up}

A machine that is off can't report that it is off. The poller does it instead. Every time it scrapes a target it sends `up`: true if the scrape worked, and false if it failed.

When a scrape fails, `up` is the only value sent for that target.

## Changing the config while it runs {#reload}

Restarting the poller would throw away its counter history. You don't have to: it re-reads its config file every second and applies any change.

- **A mistake is safe.** The poller prints the line at fault and keeps the last good config. There is [one exception](./architecture#known-problems), an undefined YAML alias.
- **A cycle already running finishes as it began**, with its original endpoint, token and timeout.
- **History is kept** for each target whose `id`, `host`, `port` and `interface` are unchanged.

::: warning
This protection starts once the poller is running. If the config is wrong when you start it, the poller exits with the error. If the file is moved or deleted while it runs, polling stops until the file is back.
:::
