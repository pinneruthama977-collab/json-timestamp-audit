import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtempSync, writeFileSync, unlinkSync, rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {audit, parseUtc} from './audit.mjs';
const now = '2026-11-30T12:00:00Z';
const status = value => audit([{capturedAt: value}], now, 3600)[0].status;

test('the exact age boundary is fresh; one millisecond beyond it is stale', () => {
  assert.equal(status('2026-11-30T11:00:00Z'), 'fresh');
  assert.equal(status('2026-11-30T10:59:59.999Z'), 'stale');
});
test('future timestamps are not treated as fresh', () => {
  assert.equal(status('2026-11-30T12:00:00.001Z'), 'future');
});
test('missing values remain distinct from malformed values', () => {
  assert.equal(status(null), 'missing');
  assert.equal(status(''), 'missing');
  assert.equal(audit([{}], now, 0)[0].status, 'missing');
  for (const value of [0, false, 'yesterday', '2026-11-30T12:00:00']) {
    assert.equal(status(value), 'invalid');
  }
});
test('calendar rollovers and non-UTC input are rejected', () => {
  for (const value of ['2026-02-30T00:00:00Z', '2026-11-30T24:00:00Z', '2026-11-30T12:00:00+01:00']) {
    assert.equal(parseUtc(value), null);
  }
  assert.notEqual(parseUtc('2024-02-29T00:00:00Z'), null);
});
test('bad row shapes do not crash the complete report', () => {
  assert.deepEqual(audit([null, [], 5], now, 0).map(r => r.status),
    ['invalid-row', 'invalid-row', 'invalid-row']);
});
test('invalid configuration is rejected', () => {
  assert.throws(() => audit({}, now, 1));
  assert.throws(() => audit([], 'not-a-date', 1));
  for (const limit of [-1, NaN, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => audit([], now, limit));
  }
});
test('input is not mutated and rows retain their source index', () => {
  const rows = [Object.freeze({capturedAt: now}), Object.freeze({})];
  Object.freeze(rows);
  assert.deepEqual(audit(rows, now, 0), [
    {index: 0, status: 'fresh', ageSeconds: 0},
    {index: 1, status: 'missing', ageSeconds: null},
  ]);
});
test('empty input produces an empty report', () => assert.deepEqual(audit([], now, 1), []));
const run = args => spawnSync(process.execPath, ['cli.mjs', ...args], {
  cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8',
});
test('CLI sample produces a useful report and exit status 1', () => {
  const result = run(['sample.json', now, '3600']);
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout).map(r => r.status),
    ['fresh', 'stale', 'future', 'missing', 'invalid']);
});
test('CLI invalid configuration uses stderr and exit status 2', () => {
  const result = run(['sample.json', now, '-1']);
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Usage/);
});
test('CLI uses exit status 0 when all records meet the chosen window', () => {
  const dir = mkdtempSync(join(tmpdir(), 'timestamp-audit-test-'));
  const file = join(dir, 'fresh.json');
  try {
    writeFileSync(file, JSON.stringify([{capturedAt: now}]));
    const result = run([file, now, '0']);
    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout)[0].status, 'fresh');
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
});
