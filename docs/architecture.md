# Architecture

How the code is organised, for anyone who wants to change it. To use the poller, read [How it works](./learn) instead.

## The modules {#modules}

```text
cli.ts      reads the config file, ticks once a second, prints messages
   |
index.ts    parseConfig:  YAML text in, a checked config out
            createPoller: pollOnce() and reload()
   |
protocol.ts the shapes shared with Mariner
```

| Module | What it hides |
|---|---|
| `parseConfig` | YAML parsing, every check, and finding the line at fault |
| `createPoller` | What is due, scraping, counter history, overlapping cycles and posting |
| Metric readers, inside `createPoller` | The differences between `node_exporter`, `windows_exporter` and macOS |
| `protocol.ts` | Nothing. It is a copy of Mariner's contract, and must be kept in step with it |
| `cli.ts` | The file, the clock and the console |

## Where tests plug in {#seams}

`createPoller` is given its `fetch` and its clock, `now`. Tests pass in fakes, so they cover scraping, timing and posting with no network and little waiting. Test new poller behaviour the same way, through `pollOnce()`, and not by reaching inside.

`cli.ts` has no such opening. It starts working as soon as it is loaded, so it has no tests.

## Adding a calculation {#adding-a-calculation}

All of this is in `src/index.ts`:

1. Add its name to `CALCULATIONS`.
2. Write a function that reads it from a scrape.
3. Add a `case` for it in `read`. The compiler doesn't notice if you forget.
4. If it needs the previous scrape, keep that in `State` and clear it when a scrape fails.
5. If every machine should send it, add it to `HOST_METRICS`.

Then add a test, and describe it in [Calculations](./reference/calculations).

## Review, 24 December 2026 {#review}

This review looked for places where one rule is spread out, or can't be tested. It covers the code at [`c1e021c`](https://github.com/IORoot/mariner-poller/tree/c1e021c341da3b2618d28b90821a9e8227ada9a8). These are proposals. None has been made yet.

| | Proposal | Why | Strength |
|---|---|---|---|
| 1 | Move config reloading out of `cli.ts` into a module of its own | It has three bugs, and no test can reach it | Strong |
| 2 | Use one rule for the name a value is sent under | The config check and the sending code work it out separately, and disagree | Strong |
| 3 | Make the compiler catch a calculation with no `case` | Today it compiles, then fails while running | Worth exploring |
| 4 | Settle the smallest interval | Three places each hold part of the rule, and they conflict | Worth exploring |

Start with the first. Two of its bugs stop all polling.

### Known problems {#known-problems}

Each of these was reproduced.

| Problem | Until it is fixed |
|---|---|
| Saving a config with an undefined YAML alias, such as `host: *nope`, stops polling | Correct the file, and polling resumes |
| Moving or deleting the config file stops polling | Put the file back |
| Making the same config mistake twice, with a good save between, reports it only once | Check for `config reloaded` after a save |
| Two `disk` entries with different mounts and the same `name` are accepted, but only one is sent | Give each its own `name` |
| A `disk` entry can be refused as "mapped twice" when its `name` and `mount` together spell another entry's name | Change one of the names |
| An interval of 1.5 seconds polls about every second | Use whole seconds |
| CPU can be slightly below zero if one of the exporter's counters goes backwards | Ignore that reading |
| An exporter metric with a colon in its name is never found | None |

### Leave as it is {#leave-alone}

- **`createPoller` and `parseConfig`.** Each does a lot behind a small interface.
- **One file for the poller.** Splitting `index.ts` by size would move code around without hiding any more of it.
- **No adapter for each exporter.** The quirks belong to the calculations, such as how macOS counts memory. Adapters would scatter them.
