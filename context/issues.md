## Issues

`docs/` describes the project as it is now. What we want to do (features, changes, tech debt, ideas) lives as issues in Forum, one Markdown file each, under `mp-lb/mp-lb::projects/simplkode/issues/`:

- `issues/`: written but not picked up;
- `issues/_wip/`: being worked on;
- `issues/_done/`: shipped.

When you pick an issue up, move it to `_wip/` (`fm mv`). When it ships, update `docs/` to describe the new current state, then move it to `_done/`. File big tech debt as an issue here rather than in `docs/tech-debt`. Read and write issues with `fm`, e.g. `fm ls projects/simplkode/issues --store mp-lb/mp-lb`.
