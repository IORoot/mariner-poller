# Changelog

## Unreleased

Built with Mariner.js 0.5.3.

### New features

- Add a VitePress documentation site with a changelog.

### Changes

- Updates Mariner.js to 0.5.3.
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
