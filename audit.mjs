// This utility intentionally accepts UTC timestamps only, not every ISO format.
export function parseUtc(value) {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  const canonical = value.includes('.') ? value : value.replace('Z', '.000Z');
  return new Date(time).toISOString() === canonical ? time : null;
}

export function audit(records, now, maxAgeSeconds) {
  if (!Array.isArray(records)) throw new TypeError('Input must be a JSON array');
  const nowMs = parseUtc(now);
  if (nowMs === null) throw new TypeError('now must be a valid UTC timestamp');
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 0) {
    throw new TypeError('maxAgeSeconds must be a non-negative safe integer');
  }
  return records.map((row, index) => {
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      return {index, status: 'invalid-row', ageSeconds: null};
    }
    if (!Object.hasOwn(row, 'capturedAt') || row.capturedAt === null || row.capturedAt === '') {
      return {index, status: 'missing', ageSeconds: null};
    }
    const capturedMs = parseUtc(row.capturedAt);
    if (capturedMs === null) return {index, status: 'invalid', ageSeconds: null};
    const ageSeconds = (nowMs - capturedMs) / 1000;
    const status = ageSeconds < 0 ? 'future' : ageSeconds > maxAgeSeconds ? 'stale' : 'fresh';
    return {index, status, ageSeconds};
  });
}
