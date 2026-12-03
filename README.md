# rachetta

`0.0.2` tracks one metric: line coverage must not fall below the baseline in `rachetta.json`.

Jest and Vitest write the report this command reads when the `json-summary` reporter is enabled. The default file is `coverage/coverage-summary.json`, field `total.lines.pct`.

```bash
npx rachetta init
npx rachetta check
npx rachetta update
```

`check` never writes the baseline. It exits `1` when coverage is below the baseline and `0` when coverage holds or rises. `update` raises the baseline to the new value and refuses to lower it. A second `init` will not overwrite an existing baseline.

Custom paths:

```bash
rachetta check --summary coverage/coverage-summary.json --baseline rachetta.json
```
