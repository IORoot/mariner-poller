# Config file

The poller takes one argument, the path of a YAML file:

```sh
npx mariner-poller poller.yaml
```

It [applies changes](../learn#reload) to the file while it runs.

::: warning
Keys the poller doesn't know are ignored without a message. If a setting seems to do nothing, check its spelling.
:::

## Top level

| Key | Required | Default | What it sets |
|---|---|---|---|
| [`endpoint`](#endpoint) | yes | | Mariner's update URL |
| [`token`](#token) | yes | | The token Mariner's update server expects |
| [`targets`](#targets) | yes | | The list of [targets](../learn#targets) |
| [`interval`](#interval) | no | `30` | Seconds between readings |
| [`timeout`](#timeout) | no | `10` | Seconds before a scrape or post is given up |

### `endpoint` {#endpoint}

An HTTP or HTTPS URL. It can't contain a username or password.

### `token` {#token}

Sent with every batch in the `x-mariner-token` header. It must be valid as an HTTP header value.

Over plain HTTP the token travels unencrypted, so use HTTPS beyond a network you trust. Keep a config with a real token out of Git.

### `targets` {#targets}

A list. No two targets may have the same `id`.

### `interval` {#interval}

A positive number of seconds. It can also be set on a target or a metric, and [the nearest one wins](../learn#cycles). The poller looks for work once a second, so a shorter interval has no effect.

### `timeout` {#timeout}

A positive number of seconds, up to 2,147,483.647. It applies separately to each scrape and to the post.

## Target

| Key | Required | What it sets |
|---|---|---|
| `id` | yes | The id of an Object or Link in the diagram |
| `host` | yes | The exporter's hostname or IP address. Put IPv6 in brackets and quotes: `"[::1]"` |
| `port` | yes | The exporter's port, from 1 to 65535 |
| `interface` | no | The network interface to measure. It makes this a [Link target](../learn#targets) |
| `speed` | no | The interface's speed in Mbit/s. It overrides what the exporter reports |
| `interval` | no | Seconds between readings for this target |
| `metrics` | no | What to send, in place of the [defaults](../learn#targets) |

The poller always scrapes `http://<host>:<port>/metrics`. It can't use HTTPS, a password or another path to reach an exporter.

## Metric

Each entry of `metrics` has either `calculate` or `metric`, never both.

| Key | Goes with | What it sets |
|---|---|---|
| `calculate` | | One of the [calculations](./calculations): `cpu`, `ram`, `disk`, `uptime` or `bandwidth` |
| `metric` | | The exporter's name for a metric to send as it is. It needs a `name` |
| `name` | both | The name Mariner sees. A calculation has its own by default |
| `labels` | `metric` | The labels that pick out one sample. Every value must be a string |
| `unit` | `metric` | The unit to show |
| `mount` | `disk` | One mount point or drive, such as `/` or `"C:"` |
| `interval` | both | Seconds between readings for this metric |

Names must be different within a target. The poller sends `up`, `bw-up`, `bw-down`, `↑` and `↓` itself, so you can't use them as names.

A Link target accepts only `calculate: bandwidth`, which can't be renamed.

## Example

<<< ../../examples/poller-nomad.yaml
