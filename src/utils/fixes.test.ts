import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMathNotes, migrateLegacyLabel, migrateLegacyLabels } from './notes-logic';

test('math notes solve a line ending with =', () => {
  assert.equal(evaluateMathNotes('250 * 1.08 ='), '250 * 1.08 = 270');
  assert.equal(evaluateMathNotes('Total 250 * 1.08 ='), 'Total 250 * 1.08 = 270');
});

test('math notes are idempotent', () => {
  assert.equal(evaluateMathNotes('250 * 1.08 = 270'), '250 * 1.08 = 270');
});

test('math notes solve every line in a note', () => {
  const input = 'Budget: 250 * 1.08 =\nSplit: 1800 / 3 =';
  assert.equal(evaluateMathNotes(input), 'Budget: 250 * 1.08 = 270\nSplit: 1800 / 3 = 600');
});

test('legacy iCloud folder names are migrated', () => {
  assert.equal(migrateLegacyLabel('All iCloud'), 'All Notes');
  assert.equal(migrateLegacyLabel('iCloud'), 'Folders');
  assert.equal(migrateLegacyLabel('Notes'), 'Notes');
});

test('legacy labels are migrated across notes and folders', () => {
  const folders = migrateLegacyLabels([{ id: 'all', name: 'All iCloud' }, { id: 'x', name: 'iCloud' }]);
  assert.deepEqual(folders.map(f => f.name), ['All Notes', 'Folders']);

  const notes = migrateLegacyLabels([{ id: 'n', title: 'iCloud', tags: ['apple'] }]);
  assert.equal(notes[0].title, 'Folders');
});
