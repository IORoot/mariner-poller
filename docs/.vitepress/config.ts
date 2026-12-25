import { readFileSync } from "node:fs";
import { defineConfig } from "vitepress";

const repo = "https://github.com/IORoot/mariner-poller";
const base = "/mariner-poller/";

// The versions this project runs, shown beside the title on every page.
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const marinerJs = pkg.dependencies?.["mariner-js"] ?? pkg.devDependencies["mariner-js"];
const versions = `Poller ${pkg.version} · Mariner.js ${marinerJs}`;

export default defineConfig({
  title: "Mariner Poller",
  description: "Scrapes Prometheus-format exporters and posts their values to a Mariner diagram.",
  base,
  head: [
    [
      "style",
      {},
      ".versions{display:block;width:max-content;padding:0 7px;border:1px solid var(--vp-c-divider);border-radius:999px;font-size:10px;line-height:14px;font-weight:500;color:var(--vp-c-text-2)}",
    ],
    ["link", { rel: "icon", href: `${base}favicon.svg`, type: "image/svg+xml" }],
    ["link", { rel: "icon", href: `${base}favicon-32.png`, type: "image/png", sizes: "32x32" }],
    ["link", { rel: "apple-touch-icon", href: `${base}apple-touch-icon.png` }],
  ],
  // Design specs live in docs/superpowers and are not part of the site.
  srcExclude: ["superpowers/**"],
  themeConfig: {
    siteTitle: `Mariner Poller <span class="versions">${versions}</span>`,
    logo: { light: "/logo.svg", dark: "/logo-dark.svg", alt: "" },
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
      { text: "Architecture", link: "/architecture" },
      { text: "Changelog", link: "/changelog" },
    ],
    socialLinks: [{ icon: "github", link: repo }],
    editLink: { pattern: `${repo}/edit/docs/docs/:path`, text: "Edit this page on GitHub" },
    outline: [2, 3],
    search: { provider: "local" },
  },
});
