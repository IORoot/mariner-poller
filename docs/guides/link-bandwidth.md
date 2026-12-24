# Show bandwidth on a Link

Show how full a network connection is, and its speed each way.

This assumes you know what a [Link target](../learn#targets) is, and have an [exporter running](./monitor-a-machine).

## 1. Give the link an id

In the diagram, add an `id` to the connection:

```text
internet --> web [id: wan1]
```

## 2. Find the interface's name

Ask the exporter which interfaces it knows. For `node_exporter`:

```sh
curl -s http://192.168.1.20:9100/metrics | grep node_network_receive_bytes_total
```

The name is in the `device` label, such as `eth0`. For `windows_exporter`, look for `windows_net_bytes_received_total` and use its `nic` label.

## 3. Add a Link target

```yaml
endpoint: http://127.0.0.1:8787/update
token: dev-token
targets:
  - id: wan1
    host: 192.168.1.20
    port: 9100
    interface: eth0
```

The values appear with the [second reading](../learn#counters).

## 4. Set the speed if it is missing

The poller needs the interface's top speed to work out a percentage. If the exporter doesn't report one, as on macOS, the poller prints `interface en0 has no speed in the scrape`. Mbit/s values still arrive, but percentages don't.

Give the speed yourself, in Mbit/s:

```yaml
endpoint: http://127.0.0.1:8787/update
token: dev-token
targets:
  - id: wan1
    host: 192.168.1.20
    port: 9100
    interface: en0
    speed: 1000
```

`speed` overrides what the exporter reports. That makes it useful for an internet connection slower than the network card: set it to your broadband speed. It is one number for both directions.
