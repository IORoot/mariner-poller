# Quick start

Run the poller against a fake exporter and see live values on a Mariner diagram. You don't need a real exporter yet.

You need Node 22.18 or later, [pnpm](https://pnpm.io), and a checkout of [mariner.js](https://github.com/IORoot/mariner.js).

## 1. Install the poller

The fake exporter and example config are in the poller's repository, so clone it for this page. With your own config you only need `npx mariner-poller poller.yaml`.

```sh
git clone https://github.com/IORoot/mariner-poller.git
cd mariner-poller
pnpm install
```

## 2. Start Mariner's update server

In your mariner.js checkout, run `pnpm install`, then `pnpm dev`. In the playground, switch on **Settings → Live data → Update server**. It listens on `127.0.0.1:8787` with the token `dev-token`, which is what the example config uses.

Give the playground a diagram with the ids the example sends:

```text
cloud internet "Internet"
server web "Web"
database db "Database"
internet --> web [id: wan1]
web --> db
```

## 3. Start the fake exporter

In a second terminal, in `mariner-poller`:

```sh
pnpm fake-exporter
```

## 4. Start the poller

In a third terminal, in `mariner-poller`:

```sh
pnpm poller examples/poller.yaml
```

The poller prints nothing while all is well. In the playground, select **Web**, **Database** or the link between Internet and Web, and tick the values to show.

After about five seconds, `web` reads 42% CPU, 75% RAM and 95% disk, and `wan1` runs 80% full downwards.

## The config you just ran

<<< ../examples/poller.yaml

## Next

- [Learn how the poller works](./learn).
- [Monitor a real machine](./guides/monitor-a-machine).
- [Fix a message the poller printed](./reference/messages).
