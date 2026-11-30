# JSON timestamp audit

A small Node.js utility for checking the age of `capturedAt` timestamps in a JSON array. It distinguishes fresh, stale, future, missing, malformed and badly shaped records. It reads a local file and writes a report; it does not change the input, contact a service, or fetch current prices or other live data.

This is a standalone teaching project for snapshot and dashboard checks. The sample records are invented. A `fresh` result only means the supplied timestamp falls inside your chosen age window. It does not establish that the underlying data is accurate, complete, or safe for a business decision.

## Run it

Use Node.js 20 or later. There are no third-party packages to install.

```sh
node cli.mjs sample.json 2026-11-30T12:00:00Z 3600
node --test audit.test.mjs
```

The first command intentionally exits with status **1** because the sample contains records that are not fresh. It still prints a complete JSON report:

```json
[
  {"index":0,"status":"fresh","ageSeconds":1800},
  {"index":1,"status":"stale","ageSeconds":7200},
  {"index":2,"status":"future","ageSeconds":-60},
  {"index":3,"status":"missing","ageSeconds":null},
  {"index":4,"status":"invalid","ageSeconds":null}
]
```

Arguments are the input path, an explicit reference time, and a non-negative integer age limit in seconds. Pass the reference time explicitly to reproduce an earlier report; there is no hidden call to the system clock. Paths containing spaces should be quoted for your shell.

## Input contract

The top-level value must be an array. Each record must be a non-null object with a `capturedAt` property. Extra properties are ignored and are not copied into the report. `index` is the zero-based position in the input, so you can find a record without copying private identifiers into the output.

Accepted timestamps have this deliberately narrow UTC shape:

```text
2026-11-30T12:00:00Z
2026-11-30T12:00:00.123Z
```

Offsets, timezone-free dates, variable precision fractions, leap seconds and rolled-over calendar dates are rejected. This is **not** a general ISO 8601 parser. Normalize other formats upstream using an appropriate parser before using this tool.

| Result | Meaning |
| --- | --- |
| `fresh` | Age is between zero and the limit, inclusive. |
| `stale` | Age exceeds the limit. |
| `future` | Timestamp is later than the reference time. No clock-skew tolerance is assumed. |
| `missing` | Property is absent, null, or an empty string. |
| `invalid` | A non-empty value does not satisfy the timestamp contract. |
| `invalid-row` | Array element is null, an array, or a primitive. |

An empty array returns an empty report and exit status 0. Check record counts separately if your workflow requires at least one observation. Numeric zero and false are invalid timestamps, not missing values.

## Exit statuses

- `0`: every record is fresh, or the input array is empty.
- `1`: a report was produced and at least one record was not fresh.
- `2`: a usage, file, JSON or configuration error prevented the audit.

The CLI prints reports to stdout and configuration errors to stderr. The library function throws for invalid top-level input or configuration. Individual bad rows remain in the report, allowing a full-file review rather than stopping at the first row.

## Use as a function

```js
import {audit} from './audit.mjs';

const report = audit(
  [{capturedAt: '2026-11-30T11:30:00Z'}],
  '2026-11-30T12:00:00Z',
  3600,
);
console.log(report[0].status); // fresh
```

## Verification and limits

The test suite covers the exact freshness boundary, a one-millisecond overrun, future timestamps, missing and invalid values, calendar rollover, bad row shapes, invalid configuration, non-mutation, empty input, and command-line results. These are local deterministic tests using synthetic data. No production reliability or performance claim is made.

The CLI reads the complete file into memory. It is intended for small JSON exports, not streaming or very large datasets. It does not validate other fields, detect duplicate observations, repair dates, interpret business hours, or authenticate the source of a timestamp. Choose the age window for the dataset you actually have.

## References

- [Node.js test runner](https://nodejs.org/api/test.html)
- [MDN Date.prototype.toISOString](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/toISOString)

MIT licensed. Suggestions should include a minimal input, reference time, expected result and observed result so the behavior can be reproduced.
