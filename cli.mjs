import {readFile} from 'node:fs/promises';
import {audit} from './audit.mjs';

const [filename, now, limit, ...extra] = process.argv.slice(2);
try {
  if (!filename || !now || limit === undefined || extra.length || !/^\d+$/.test(limit)) {
    throw new Error('Usage: node cli.mjs INPUT.json UTC_NOW MAX_AGE_SECONDS');
  }
  const records = JSON.parse(await readFile(filename, 'utf8'));
  const report = audit(records, now, Number(limit));
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.every(row => row.status === 'fresh') ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
