import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseConfig } from "../src/index.ts";

const pages = readdirSync("docs", { recursive: true, encoding: "utf8" }).filter(
  (path) => path.endsWith(".md") && !path.startsWith("superpowers"),
);
const configs = [
  ...pages.flatMap((path) =>
    [...readFileSync(`docs/${path}`, "utf8").matchAll(/^```yaml\n([\s\S]*?)^```$/gm)].map(
      ([, text], index) => [`docs/${path} #${index + 1}`, text!] as const,
    ),
  ),
  ...readdirSync("examples").map((path) => [`examples/${path}`, readFileSync(`examples/${path}`, "utf8")] as const),
];

test.each(configs)("the config in %s is valid", (_, text) => {
  expect(parseConfig(text).targets.length).toBeGreaterThan(0);
});
