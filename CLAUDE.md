# mariner-poller

## Changelog

A change that a user would notice adds one line to the `Unreleased` section of `CHANGELOG.md` in the same pull request, under `New features`, `Bug fixes` or `Changes`. For internal work, put `Changelog: none` on a line of its own in a commit message; otherwise CI lists the commit messages. To release: `node ../mariner/scripts/changelog.mjs release 0.2.0 "<one short sentence>"` in the commit that bumps the version.
