import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const statuses = ['fresh', 'stale', 'future', 'missing', 'invalid', 'invalid-row'];

// Summarize a saved audit report without retaining per-row data.
export function summarize(report) {
  if (!Array.isArray(report)) throw new TypeError('Report must be an array');
  const counts = Object.fromEntries(statuses.map(status => [status, 0]));
  const seen = new Set();
  for (const row of report) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        !Number.isSafeInteger(row.index) || row.index < 0 || seen.has(row.index) ||
        !statuses.includes(row.status)) throw new TypeError('Invalid report row or duplicate index');
    const timed = ['fresh', 'stale', 'future'].includes(row.status);
    if (timed ? typeof row.ageSeconds !== 'number' || !Number.isFinite(row.ageSeconds) ||
        (row.status === 'future' ? row.ageSeconds >= 0 : row.ageSeconds < 0) : row.ageSeconds !== null) {
      throw new TypeError('Report age does not match status');
    }
    seen.add(row.index);
    counts[row.status]++;
  }
  return {total: report.length, counts, nonFresh: report.length - counts.fresh};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node summarize-report.mjs REPORT.json');
    const result = summarize(JSON.parse(await readFile(process.argv[2], 'utf8')));
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.nonFresh ? 1 : 0;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
