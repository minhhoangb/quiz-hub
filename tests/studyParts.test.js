import test from 'node:test';
import assert from 'node:assert/strict';
import { splitQuestionIds, questionIdsForParts, savedPartConfig } from '../src/lib/studyParts.js';
import { createSession } from '../src/lib/session.js';
import { initialState, readAll, writeAll } from '../src/lib/storage.js';

const ids = Array.from({ length: 350 }, (_, i) => i * 2 + 1);

test('custom part sizes keep bank order and include the shorter final part', () => {
  const parts = splitQuestionIds(ids, { size: 100 });
  assert.deepEqual(parts.map(p => p.questionIds.length), [100, 100, 100, 50]);
  assert.deepEqual(parts.map(p => [p.start, p.end]), [[1, 100], [101, 200], [201, 300], [301, 350]]);
  assert.deepEqual(parts.flatMap(p => p.questionIds), ids);
});

test('without a size, the requested number of parts is balanced without omissions', () => {
  const parts = splitQuestionIds(ids, { partCount: 3 });
  assert.deepEqual(parts.map(p => p.questionIds.length), [117, 117, 116]);
  assert.deepEqual(parts.flatMap(p => p.questionIds), ids);
  assert.deepEqual(splitQuestionIds([]), []);
  assert.equal(splitQuestionIds([8])[0].end, 1);
  for (const size of [0, -1, 1.5, NaN, Infinity, '100']) assert.throws(() => splitQuestionIds(ids, { size }));
  for (const partCount of [0, -1, 1.5, 351]) assert.throws(() => splitQuestionIds(ids, { partCount }));
});

test('selecting parts 1 and 3 excludes part 2, while no selection includes the whole bank', () => {
  const parts = splitQuestionIds(ids, { size: 100 });
  assert.deepEqual(questionIdsForParts(parts, [3, 1, 3]), [...ids.slice(0, 100), ...ids.slice(200, 300)]);
  assert.deepEqual(questionIdsForParts(parts, []), ids);
  const learned = new Set([...ids.slice(0, 100), ...ids.slice(100, 120), ...ids.slice(200, 250)]);
  assert.deepEqual(questionIdsForParts(parts, [1, 3]).filter(id => learned.has(id)), [...ids.slice(0, 100), ...ids.slice(200, 250)]);
});

test('part learning includes exactly the selected questions in bank order, including learned questions', () => {
  const session = createSession('ml', 'parts', 3, [9, 3, 7], [9]);
  assert.deepEqual(session.questionIds, [9, 3, 7]);
  assert.equal(session.mode, 'parts');
  assert.throws(() => createSession('ml', 'parts', 0, []));
});

test('part configuration and part session survive reload alongside existing progress', () => {
  let saved;
  globalThis.window = { localStorage: { getItem: () => saved ?? null, setItem: (_, value) => { saved = value; } } };
  try {
    const state = { ...structuredClone(initialState), studyParts: { ml: { size: 100, partCount: 4 } }, answeredIds: { ml: [1, 3] }, session: { ...createSession('ml', 'parts', 2, [1, 3]), partIds: [1] } };
    assert.equal(writeAll(state), true);
    assert.deepEqual(readAll(), state);
    saved = JSON.stringify({ answeredIds: { ml: [1] }, studyParts: null });
    assert.deepEqual(readAll().studyParts, {});
    assert.deepEqual(readAll().answeredIds.ml, [1]);
    saved = JSON.stringify({ studyParts: { ml: { size: -1 }, bad: { partCount: '3' } } });
    assert.deepEqual(readAll().studyParts, {});
  } finally { delete globalThis.window; }
});

test('saved part settings adapt safely when switching to a shorter or empty edited bank', () => {
  assert.deepEqual(savedPartConfig(35, { size: 100, partCount: 4 }), { size: 35, partCount: 4 });
  assert.deepEqual(savedPartConfig(2, { size: null, partCount: 4 }), { size: null, partCount: 2 });
  assert.deepEqual(savedPartConfig(0, { size: 100, partCount: 4 }), { size: null, partCount: 1 });
  assert.deepEqual(savedPartConfig(350), { size: null, partCount: 4 });
  assert.deepEqual(savedPartConfig(350, { size: 'bad', partCount: -1 }), { size: null, partCount: 4 });
});
