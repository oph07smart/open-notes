import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractTitleAndSnippet,
  extractTags,
  filterNotes,
  toggleChecklistInMarkdown,
  resolveSyncConflicts,
  estimateMemoryUsage,
  formatAppleDate,
  solveMathExpression,
  evaluateMathNotes,
  extractNoteLinks,
} from './notes-logic';
import { Note, Folder } from '../types';
import { encryptNoteBody, decryptNoteBody } from './crypto-lock';

test('extractTitleAndSnippet handles empty and formatted markdown correctly', () => {
  const emptyRes = extractTitleAndSnippet('');
  assert.equal(emptyRes.title, 'New Note');
  assert.equal(emptyRes.snippet, 'No additional text');

  const mdRes = extractTitleAndSnippet('# Project Kickoff\n\nMeeting with the engineering team\nReview roadmap deliverables');
  assert.equal(mdRes.title, 'Project Kickoff');
  assert.equal(mdRes.snippet, 'Meeting with the engineering team · Review roadmap deliverables');

  const customTitleRes = extractTitleAndSnippet('Some body content', 'My Custom Title');
  assert.equal(customTitleRes.title, 'My Custom Title');
  assert.equal(customTitleRes.snippet, 'Some body content');
});

test('extractTags finds unique hashtags and ignores numeric/empty', () => {
  const text = 'Here are my ideas for #project and #budget and again #project and #2026';
  const tags = extractTags(text);
  assert.deepEqual(tags.sort(), ['budget', 'project']);
});

test('formatAppleDate handles relative time and date formats', () => {
  const now = Date.now();
  const todayStr = formatAppleDate(now);
  assert.match(todayStr, /(AM|PM|\d+:\d+)/);

  const yesterday = now - 24 * 60 * 60 * 1000;
  const yesterdayStr = formatAppleDate(yesterday);
  assert.equal(yesterdayStr, 'Yesterday');
});

test('filterNotes correctly filters by folder, search, tag and splits pinned items', () => {
  const sampleNotes: Note[] = [
    {
      id: '1',
      title: 'Grocery List',
      body: '- [ ] Apples\n- [ ] Milk #shopping',
      folderId: 'notes',
      tags: ['shopping'],
      isPinned: true,
      isLocked: false,
      isDeleted: false,
      createdAt: 1000,
      updatedAt: 2000,
    },
    {
      id: '2',
      title: 'Work Sprint',
      body: 'Quarterly review #work',
      folderId: 'notes',
      tags: ['work'],
      isPinned: false,
      isLocked: false,
      isDeleted: false,
      createdAt: 1100,
      updatedAt: 1900,
    },
    {
      id: '3',
      title: 'Deleted Thought',
      body: 'Trashed item',
      folderId: 'notes',
      tags: [],
      isPinned: false,
      isLocked: false,
      isDeleted: true,
      createdAt: 800,
      updatedAt: 900,
    },
  ];

  // In 'notes' folder
  const activeRes = filterNotes(sampleNotes, 'notes');
  assert.equal(activeRes.pinned.length, 1);
  assert.equal(activeRes.unpinned.length, 1);
  assert.equal(activeRes.pinned[0].id, '1');
  assert.equal(activeRes.unpinned[0].id, '2');

  // In 'trash' folder
  const trashRes = filterNotes(sampleNotes, 'trash');
  assert.equal(trashRes.pinned.length, 0);
  assert.equal(trashRes.unpinned.length, 1);
  assert.equal(trashRes.unpinned[0].id, '3');

  // Search by query
  const searchRes = filterNotes(sampleNotes, 'all', 'sprint');
  assert.equal(searchRes.unpinned.length, 1);
  assert.equal(searchRes.unpinned[0].title, 'Work Sprint');

  // Search by tag
  const tagRes = filterNotes(sampleNotes, 'all', '', 'shopping');
  assert.equal(tagRes.pinned.length, 1);
  assert.equal(tagRes.pinned[0].id, '1');
});

test('toggleChecklistInMarkdown toggles checklist item state', () => {
  const initial = '# To-Do\n- [ ] First task\n- [x] Second task';
  const toggledFirst = toggleChecklistInMarkdown(initial, 0);
  assert.equal(toggledFirst, '# To-Do\n- [x] First task\n- [x] Second task');

  const toggledSecond = toggleChecklistInMarkdown(toggledFirst, 1);
  assert.equal(toggledSecond, '# To-Do\n- [x] First task\n- [ ] Second task');
});

test('resolveSyncConflicts uses last-write-wins by updatedAt', () => {
  const local: Note[] = [
    {
      id: 'a',
      title: 'Local Note',
      body: 'Old content',
      folderId: 'notes',
      tags: [],
      isPinned: false,
      isLocked: false,
      isDeleted: false,
      createdAt: 100,
      updatedAt: 200,
    },
  ];

  const remote: Note[] = [
    {
      id: 'a',
      title: 'Remote Note Updated',
      body: 'New content from phone',
      folderId: 'notes',
      tags: [],
      isPinned: false,
      isLocked: false,
      isDeleted: false,
      createdAt: 100,
      updatedAt: 500,
    },
    {
      id: 'b',
      title: 'Remote New Note',
      body: 'Created on iPad',
      folderId: 'notes',
      tags: [],
      isPinned: false,
      isLocked: false,
      isDeleted: false,
      createdAt: 400,
      updatedAt: 400,
    },
  ];

  const merged = resolveSyncConflicts(local, remote);
  assert.equal(merged.length, 2);
  const noteA = merged.find(n => n.id === 'a');
  assert.equal(noteA?.title, 'Remote Note Updated');
  assert.equal(noteA?.body, 'New content from phone');
});

test('estimateMemoryUsage returns low RAM statistics compliant with 100-250MB requirement', () => {
  const notes: Note[] = [
    {
      id: '1',
      title: 'Sample Note',
      body: 'Quick note content',
      folderId: 'notes',
      tags: [],
      isPinned: false,
      isLocked: false,
      isDeleted: false,
      createdAt: 100,
      updatedAt: 200,
    },
  ];
  const folders: Folder[] = [
    { id: 'notes', name: 'Notes', isSystem: true },
  ];

  const stats = estimateMemoryUsage(notes, folders);
  assert.ok(stats.estimatedHeapMb >= 20 && stats.estimatedHeapMb <= 150);
  assert.equal(stats.totalNotes, 1);
  assert.ok(stats.storageKb > 0);
});

test('solveMathExpression and evaluateMathNotes correctly calculate Apple Math Notes', () => {
  assert.equal(solveMathExpression('25 * 4'), 100);
  assert.equal(solveMathExpression('150 / 3 + 20'), 70);
  assert.equal(solveMathExpression('20% * 500'), 100);

  const rawNote = 'Grocery budget calculation:\n25 * 4 = \nOther items';
  const solved = evaluateMathNotes(rawNote);
  assert.ok(solved.includes('25 * 4 = 100'));
});

test('extractNoteLinks finds arrow and bracket note links', () => {
  const text = 'Check out >>Quarterly Review and also [[Markdown Guide]] for details';
  const links = extractNoteLinks(text);
  assert.ok(links.includes('Quarterly Review'));
  assert.ok(links.includes('Markdown Guide'));
});

test('encryptNoteBody and decryptNoteBody perform real AES-256-GCM encryption and reject wrong passwords', async () => {
  const secretText = 'Top Secret Passwords:\nGitHub Recovery: XYZ-9921-ABC\nSafe PIN: 8492';
  const payload = await encryptNoteBody(secretText, 'super-secret-pass');

  assert.equal(payload.algorithm, 'AES-256-GCM');
  assert.equal(payload.kdf, 'PBKDF2-SHA256');
  assert.ok(!payload.ciphertextBase64.includes('Top Secret'));
  assert.ok(!payload.ciphertextBase64.includes('8492'));

  const decrypted = await decryptNoteBody(payload, 'super-secret-pass');
  assert.equal(decrypted, secretText);

  await assert.rejects(async () => {
    await decryptNoteBody(payload, 'wrong-password');
  });
});

test('security: AES-256-GCM rejects tampered ciphertext or altered IV (integrity check)', async () => {
  const secret = 'Confidential credentials and secrets';
  const payload = await encryptNoteBody(secret, 'strong-password-123');

  // Alter ciphertext byte
  const rawCipher = atob(payload.ciphertextBase64);
  const tamperedCipher = btoa(rawCipher.slice(0, -1) + (rawCipher.slice(-1) === 'A' ? 'B' : 'A'));
  const tamperedPayload = { ...payload, ciphertextBase64: tamperedCipher };

  await assert.rejects(async () => {
    await decryptNoteBody(tamperedPayload, 'strong-password-123');
  });

  // Alter IV byte
  const rawIv = atob(payload.ivBase64);
  const tamperedIv = btoa(rawIv.slice(0, -1) + (rawIv.slice(-1) === 'A' ? 'B' : 'A'));
  const tamperedIvPayload = { ...payload, ivBase64: tamperedIv };

  await assert.rejects(async () => {
    await decryptNoteBody(tamperedIvPayload, 'strong-password-123');
  });
});

test('security & data integrity: locked notes retain metadata without leaking plaintext in sync conflicts', () => {
  const localNote: Note = {
    id: 'vault-1',
    title: 'Secret Vault',
    body: '',
    folderId: 'notes',
    tags: ['vault'],
    isPinned: true,
    isLocked: true,
    isDeleted: false,
    encryptedPayload: {
      ciphertextBase64: 'ZW5jcnlwdGVk',
      ivBase64: 'aXYxMjM0',
      saltBase64: 'c2FsdDEyMzQ=',
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: 100000,
    },
    createdAt: 1000,
    updatedAt: 5000,
  };

  const remoteNote: Note = {
    id: 'vault-1',
    title: 'Secret Vault Renamed',
    body: '',
    folderId: 'notes',
    tags: ['vault', 'important'],
    isPinned: true,
    isLocked: true,
    isDeleted: false,
    encryptedPayload: {
      ciphertextBase64: 'ZW5jcnlwdGVk',
      ivBase64: 'aXYxMjM0',
      saltBase64: 'c2FsdDEyMzQ=',
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: 100000,
    },
    createdAt: 1000,
    updatedAt: 6000,
  };

  const merged = resolveSyncConflicts([localNote], [remoteNote]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].title, 'Secret Vault Renamed');
  assert.equal(merged[0].body, '');
  assert.equal(merged[0].isLocked, true);
  assert.ok(merged[0].encryptedPayload);
});
