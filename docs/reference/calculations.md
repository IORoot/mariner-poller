# Calculations

What each `calculate` value sends, and what it reads. Percentages are rounded to one decimal place. See [Readings](../learn#readings) for how to use them.

| Calculation | Sends | Example | Sent from |
|---|---|---|---|
| [`cpu`](#cpu) | `cpu` | `42` % | second reading |
| [`ram`](#ram) | `ram` | `75` % | first reading |
| [`disk`](#disk) | `disk.<mount point>` | `95` % | first reading |
| [`uptime`](#uptime) | `uptime` | `3d 4h` | first reading |
| [`bandwidth`](#bandwidth) | `bw-up`, `bw-down`, `↑`, `↓` | `80` %, `800` Mbit/s | second reading |

[Why some wait for a second reading](../learn#counters).

## `cpu` {#cpu}

The percentage of time the CPU was busy since the last reading, across all cores.

- **node_exporter:** `node_cpu_seconds_total`
- **windows_exporter:** `windows_cpu_time_total`

## `ram` {#ram}

The percentage of memory in use.

- **node_exporter on Linux:** total memory less available memory.
- **node_exporter on macOS:** app, wired and compressed memory, which is what Activity Monitor counts.
- **windows_exporter:** total physical memory less available memory. Names from older versions of the exporter work too.

## `disk` {#disk}

The percentage used of each filesystem or drive. Each is named after its mount point, such as `disk./` or `disk.C:`.

With `mount`, only that one is sent. With `mount` and `name`, the `name` is used on its own. With only `name`, it takes the place of `disk`, as in `drive./`.

Without `mount`, these are left out:

- network shares and automounts (`autofs`, `smbfs`, `cifs`, `nfs`, `nfs4`, `afpfs`, `webdav`)
- macOS system volumes under `/System/Volumes/`
- Windows volumes with no drive letter

Give a filesystem's `mount` to send it anyway.

## `uptime` {#uptime}

The time since the machine booted, in days and hours. Days are always written, as in `0d 5h`, so that uptimes sort correctly.

It is worked out from the exporter's boot time and the clock of the machine running the poller.

## `bandwidth` {#bandwidth}

The traffic on a [Link target's](../learn#targets) `interface` since the last reading.

| Name | Value |
|---|---|
| `bw-up` | Percentage of the interface's speed used by data sent |
| `bw-down` | Percentage of the interface's speed used by data received |
| `↑` | Data sent, in Mbit/s |
| `↓` | Data received, in Mbit/s |

The percentages need the interface's speed. If the exporter doesn't report it, set [`speed`](./config#target).
