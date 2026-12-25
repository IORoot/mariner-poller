# Changelog

<script setup>
import pkg from "../package.json";
</script>

Poller {{ pkg.version }} is built with Mariner.js {{ pkg.devDependencies["mariner-js"] }}.

Notable changes to the poller, newest first. There are no numbered releases yet, so changes are listed by date.

## 24 December 2026

### Added

- This documentation site.

### Changed

- **Config checks are stricter.** A config that worked before may now be refused. The poller now checks:
  - `endpoint` is an HTTP or HTTPS URL with no username or password in it.
  - `token` is valid as an HTTP header value.
  - `host` is a hostname or IP address, and `port` is a whole number from 1 to 65535.
  - Intervals, timeouts and speeds are positive, finite numbers.
  - Label values are strings. Put numeric ones in quotes.
- A target's counter history is dropped when it is removed or its `host`, `port` or `interface` changes. ([#1](https://github.com/IORoot/mariner-poller/pull/1))

### Fixed

- Changing the config during a cycle no longer affects that cycle. It finishes with its original endpoint, token and timeout. ([#1](https://github.com/IORoot/mariner-poller/pull/1))

## 22 December 2026

### Added

- [`uptime`](./reference/calculations#uptime), the time since a machine booted. It is sent by default.
- A Link's speed each way in Mbit/s, sent as `↑` and `↓`.
- `examples/poller-nomad.yaml`, a config for the Mariner playground's Nomad template.

## 20 December 2026

### Added

- The first version of the poller. It scrapes `node_exporter` and `windows_exporter`, and posts CPU, RAM, disk, bandwidth and any other exporter metric to Mariner.
- A config file that is applied again whenever it changes.
- A fake exporter for trying it out.
