# Monitor a Linux, macOS or Windows machine

Show a real machine's CPU, RAM, disks and uptime on your diagram.

This assumes you have done the [quick start](../quick-start) and know what a [target](../learn#targets) is.

## 1. Run an exporter on the machine

**Linux:** install [node_exporter](https://github.com/prometheus/node_exporter) and start it. It listens on port 9100.

**macOS:**

```sh
brew install node_exporter
node_exporter --web.listen-address=127.0.0.1:9101
```

That address accepts connections only from the same Mac. To poll it from another machine, listen on an address that machine can reach.

**Windows:** install [windows_exporter](https://github.com/prometheus-community/windows_exporter). It listens on port 9182. Enable the `cpu`, `memory`, `logical_disk`, `net` and `system` collectors.

::: warning
Exporters serve their metrics to anyone who can reach the port. Use a firewall to limit it to the machine that runs the poller.
:::

## 2. Check the poller can reach it

From the machine that runs the poller:

```sh
curl http://192.168.1.20:9100/metrics
```

You should see lines of metrics.

## 3. Add the target

Use the id of the machine in your diagram:

```yaml
endpoint: http://127.0.0.1:8787/update
token: dev-token
targets:
  - id: web
    host: 192.168.1.20
    port: 9100
```

Save it as `poller.yaml` and run `npx mariner-poller poller.yaml`. If the poller is already running with that file, saving is enough.

## 4. Choose what to send (optional)

List `metrics` to replace the defaults. This sends CPU, RAM under another name, and one drive:

```yaml
endpoint: http://127.0.0.1:8787/update
token: dev-token
interval: 10
targets:
  - id: office-pc
    host: 192.168.1.30
    port: 9182
    metrics:
      - calculate: cpu
      - { calculate: ram, name: memory }
      - { calculate: disk, mount: "C:", name: system-drive, interval: 300 }
```

See [Calculations](../reference/calculations) for the rest.

## A complete example for a Mac

This polls a Mac and its `en0` network interface:

<<< ../../examples/poller-mac.yaml
