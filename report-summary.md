# Count findings in a saved timestamp report

`summarize-report.mjs` turns the JSON array produced by `cli.mjs` into a small count report. It is useful when a review needs the number of stale or malformed observations without repeating every row. It uses Node.js built-ins and does not change the timestamp audit or its age policy.

Run the following commands from the repository directory. The sample records are invented and the reference time is fixed for reproducibility.

```sh
node cli.mjs sample.json 2026-11-30T12:00:00Z 3600 > report.json
node summarize-report.mjs report.json
```

The first command intentionally exits with status **1** because the sample includes findings. It still writes a valid report. Run the second command separately: joining the commands with `&&` would skip the summary after that expected nonzero result.

Expected summary for the repository sample:

```json
{
  "total": 5,
  "counts": {
    "fresh": 1,
    "stale": 1,
    "future": 1,
    "missing": 1,
    "invalid": 1,
    "invalid-row": 0
  },
  "nonFresh": 4
}
```

## Interpret both exit statuses

| Summary exit status | Meaning | Review action |
| --- | --- | --- |
| 0 | Valid report with no non-fresh rows, including an empty array | Check expected record coverage separately |
| 1 | Valid report with one or more non-fresh rows | Use the original report to locate the affected input positions |
| 2 | Usage, reading, JSON or report-validation error | Resolve the error before interpreting counts |

The source audit can exit with status 2 before it produces a report. Shell redirection may still create an empty file. The summary treats that file as invalid JSON; it does not invent an all-zero result. Preserve the audit's stderr and exit status alongside its report in an automated workflow. Do not ignore all failures just to keep a command chain running.

## Input validation and limits

The summary requires an array with unique non-negative safe-integer `index` values and one of the six documented audit statuses. Timed statuses require finite numeric ages: `future` must be negative, while `fresh` and `stale` must be non-negative. Other statuses require `ageSeconds: null`. Extra row fields are ignored. Indices need not be contiguous, allowing a deliberately filtered report, but a repeated index is rejected to prevent accidental double-counting.

These checks establish the shape of the supplied report. They do not re-run the original timestamp comparison. In particular, the summary cannot verify the boundary between `fresh` and `stale` without the original reference time and age limit. It also cannot prove who created the report or whether observations were omitted.

An empty array gives six zero counts, `total: 0`, `nonFresh: 0`, and exit status 0. This means there were no rows to count. A workflow expecting observations must compare `total` with its own documented coverage requirement. Neither a valid summary nor an all-fresh result proves the underlying values are accurate or current.

The output contains counts only. It excludes row indices, timestamps and extra fields. Counts can still be sensitive when combined with other information, so review a summary before sharing it. Keep the original report in the appropriate access-controlled location when someone needs to investigate a finding.

## Verify locally

```sh
node --test audit.test.mjs summarize-report.test.mjs
```

The new tests cover all six counts, zero counts, input non-mutation, duplicate indices, malformed rows, age/status consistency, and command-line exit behavior. They use synthetic records and local temporary files. No production service or performance measurement is involved.
