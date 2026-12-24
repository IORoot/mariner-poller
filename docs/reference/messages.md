# Messages

The poller prints a message only when something needs attention or a new config is applied. Messages go to standard error.

An exporter that can't be reached prints nothing. It shows on the diagram as [`up` being false](../learn#up).

## Sending to Mariner {#sending}

| Message | What to do |
|---|---|
| `could not send to <endpoint>: …` | Check that the update server is running and `endpoint` is right. |
| `update refused: <status> …` | The server answered with an error. Check that `token` matches the server's. |
| `<id>: unknown id, so Mariner did not apply its values` | The diagram has nothing with that id. Correct the target's `id` or the diagram. Other targets are not affected. |

The values in a batch that fails are not sent again. The next readings go out as normal.

## Readings {#readings}

Each starts with the target's id. Only the value named is left out. See [Readings](../learn#readings).

| Message | What to do |
|---|---|
| `cpu is not in the scrape` (or `ram`, `uptime`, `disk …`) | You listed this calculation, but the exporter lacks its metrics. Check the exporter's collectors, or the `mount`. |
| `<metric> is not in the scrape` | Check the metric's name and `labels` against the exporter's `/metrics` page. |
| `<metric> matches 3 samples: narrow it with labels` | [Add labels](../guides/custom-metric) until only one matches. |
| `interface <name> is not in the scrape` | [Find the interface's name](../guides/link-bandwidth). |
| `interface <name> has no speed in the scrape` | [Set `speed`](../guides/link-bandwidth). Mbit/s values are still sent. |

The default calculations print nothing when an exporter lacks them.

## Config {#config}

| Message | Meaning |
|---|---|
| `config reloaded from <file>` | Your change is in use. |
| `config error in <file>, line 7: …; keeping the previous config` | Line 7 has a mistake. The [last good config](../learn#reload) is still in use. |
| `usage: cli.ts <config.yaml>` | Give the path of a config file. |

See [Config file](./config) for what each key accepts.
