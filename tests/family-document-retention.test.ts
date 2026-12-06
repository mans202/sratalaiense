import test from 'node:test';
import assert from 'node:assert/strict';
import { canDownloadAthleteDocument, canUploadAthleteDocument } from '../lib/family-document-retention';

test('document cannot be downloaded on or after its retention date', () => {
  const now = new Date('2026-12-06T15:00:00.000Z');
  assert.equal(canDownloadAthleteDocument('SUBMITTED', new Date('2026-12-05T00:00:00.000Z'), now), false);
  assert.equal(canDownloadAthleteDocument('SUBMITTED', new Date('2026-12-06T00:00:00.000Z'), now), false);
  assert.equal(canDownloadAthleteDocument('SUBMITTED', new Date('2026-12-07T00:00:00.000Z'), now), true);
});

test('expired documents cannot be downloaded even if a blob path remains for retry', () => {
  const now = new Date('2026-12-06T15:00:00.000Z');
  assert.equal(canDownloadAthleteDocument('EXPIRED', new Date('2026-12-10T00:00:00.000Z'), now), false);
});

test('documents without a retention date remain downloadable until explicitly expired', () => {
  const now = new Date('2026-12-06T15:00:00.000Z');
  assert.equal(canDownloadAthleteDocument('APPROVED', null, now), true);
  assert.equal(canDownloadAthleteDocument('EXPIRED', null, now), false);
});

test('uploads are denied for approved, expired, or out-of-retention documents', () => {
  const now = new Date('2026-12-06T15:00:00.000Z');
  assert.equal(canUploadAthleteDocument('APPROVED', new Date('2026-12-07T00:00:00.000Z'), now), false);
  assert.equal(canUploadAthleteDocument('EXPIRED', new Date('2026-12-10T00:00:00.000Z'), now), false);
  assert.equal(canUploadAthleteDocument('REJECTED', new Date('2026-12-06T00:00:00.000Z'), now), false);
  assert.equal(canUploadAthleteDocument('REJECTED', new Date('2026-12-07T00:00:00.000Z'), now), true);
});
