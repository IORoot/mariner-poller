---
layout: home
hero:
  name: Mariner Poller
  text: Live machine readings on your Mariner diagrams
  tagline: Scrapes Prometheus-format exporters, turns their counters into values, and posts them to Mariner.
  image:
    light: /logo.svg
    dark: /logo-dark.svg
    alt: ""
  actions:
    - theme: brand
      text: Quick start
      link: /quick-start
    - theme: alt
      text: How it works
      link: /learn
    - theme: alt
      text: Changelog
      link: /changelog
features:
  - title: Works with the exporters you have
    details: Reads node_exporter on Linux and macOS, and windows_exporter on Windows.
    link: /guides/monitor-a-machine
  - title: Machines and network links
    details: Sends CPU, RAM, disk and uptime for an Object, and bandwidth for a Link.
    link: /guides/link-bandwidth
  - title: One YAML file
    details: Edits apply while the poller runs. A mistake is reported with its line, and the last good config stays in use.
    link: /reference/config
---
