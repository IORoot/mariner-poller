import { defineConfig } from "vitepress";

const repo = "https://github.com/IORoot/mariner-poller";

export default defineConfig({
  title: "Mariner Poller",
  description: "Scrapes Prometheus-format exporters and posts their values to a Mariner diagram.",
  base: "/mariner-poller/",
  // Design specs live in docs/superpowers and are not part of the site.
  srcExclude: ["superpowers/**"],
  themeConfig: {
    nav: [
      { text: "Quick start", link: "/quick-start" },
      { text: "Learn", link: "/learn" },
      { text: "Config", link: "/reference/config" },
      { text: "Changelog", link: "/changelog" },
    ],
    sidebar: [
      {
        text: "Start here",
        items: [
          { text: "Quick start", link: "/quick-start" },
          { text: "Learn: how it works", link: "/learn" },
        ],
      },
      {
        text: "Guides",
        items: [
          { text: "Monitor a machine", link: "/guides/monitor-a-machine" },
          { text: "Show bandwidth on a Link", link: "/guides/link-bandwidth" },
          { text: "Send any exporter metric", link: "/guides/custom-metric" },
        ],
      },
      {
        text: "Reference",
        items: [
          { text: "Config file", link: "/reference/config" },
          { text: "Calculations", link: "/reference/calculations" },
          { text: "Messages", link: "/reference/messages" },
          { text: "Update request", link: "/reference/update-request" },
        ],
      },
      { text: "Changelog", link: "/changelog" },
    ],
    socialLinks: [{ icon: "github", link: repo }],
    editLink: { pattern: `${repo}/edit/docs/docs/:path`, text: "Edit this page on GitHub" },
    outline: [2, 3],
    search: { provider: "local" },
  },
});
