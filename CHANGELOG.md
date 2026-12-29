# Changelog

## Unreleased

Built with Mariner.js 0.8.1.

### Changes

- Updates Mariner.js to 0.8.1.

## 0.2.1 (2026-12-28)

The Nomad example now sends this Mac's readings to the template's Laptop.

Built with Mariner.js 0.8.0.

### Changes

- Updates Mariner.js to 0.8.0.
- The Nomad example sends this Mac's readings to the template's Laptop and its Wi-Fi, not to the Client.

## 0.2.0 (2026-12-28)

The poller can now be run from npm.

Built with Mariner.js 0.7.1.

### New features

- Runs from npm, with `npx mariner-poller poller.yaml`.
- Add a VitePress documentation site with a changelog.

### Changes

- Updates Mariner.js to 0.7.1.
- Publish the docs from the docs branch with GitHub Actions.

## 0.1.0 (2026-12-24)

The first version: live values from Prometheus-format exporters.

### New features

- Scrapes exporters on each machine and posts their values to a Mariner update endpoint.
- Reads its YAML config again when the file changes.
- Sends the speeds of a Link in Mbit/s.
- Sends how long a machine has been up.
- Adds an example config for the Nomad template.
- Adds a fake exporter to try it with.

### Bug fixes

- A config change no longer affects a poll that is under way.

### Changes

- Checks the config strictly, and refuses bad URLs, ports, intervals and labels.
