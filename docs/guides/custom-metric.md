# Send any exporter metric

Show a value the poller has no calculation for, such as load or temperature.

This assumes you know how [readings](../learn#readings) work.

## 1. Find the metric

```sh
curl -s http://192.168.1.20:9100/metrics | grep temp
```

You might see:

```text
node_hwmon_temp_celsius{chip="cpu",sensor="temp1"} 54
node_hwmon_temp_celsius{chip="nvme",sensor="temp1"} 41
```

## 2. Pick one sample

An entry must match exactly one line. When there are several, narrow it with `labels`. You only need enough labels to pick one:

```yaml
endpoint: http://127.0.0.1:8787/update
token: dev-token
targets:
  - id: web
    host: 192.168.1.20
    port: 9100
    metrics:
      - calculate: cpu
      - calculate: ram
      - { metric: node_load1, name: load }
      - { metric: node_hwmon_temp_celsius, labels: { chip: cpu }, name: temp, unit: C, interval: 300 }
```

`metrics` replaces the defaults, so list `cpu`, `ram` and any others you still want.

Quote a label value that looks like a number: `labels: { cpu: "0" }`.

## 3. Check it arrived

If the entry matches nothing, or more than one line, the poller [prints a message](../reference/messages#readings) and leaves that value out. The others are still sent.

::: tip
The value is sent as the exporter gives it. A counter, such as a total number of bytes, is sent as an ever-growing total and not as a rate.
:::
