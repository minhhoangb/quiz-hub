import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import subjects from '../src/data/subjects.js';
import { validateQuestions } from '../src/lib/questionBank.js';
import { createSession, finishSession, recordAnswer, resumeSession, shuffle } from '../src/lib/session.js';
import { addWrong, getWrongCount, getWrongIds, hasActiveSession, initialState, readAll, removeWrong, writeAll } from '../src/lib/storage.js';

test('shuffle preserves input and produces a permutation, including edge cases', () => {
  const ids = [1, 2, 3, 4];
  assert.deepEqual(shuffle(ids, () => 0), [2, 3, 4, 1]);
  assert.deepEqual(ids, [1, 2, 3, 4]);
  assert.deepEqual(shuffle([]), []);
  assert.deepEqual(shuffle([1]), [1]);
});

test('count sessions prefer unseen questions and cycle without duplicates', () => {
  const session = createSession('ml', 'count', 4, [1, 2, 3, 4, 5], [1, 2, 3]);
  assert.deepEqual(session.questionIds.slice(0, 2).sort(), [4, 5]);
  assert.equal(new Set(session.questionIds).size, 4);
  assert.equal(session.totalPlanned, 4);
  for (const count of [0, -1, 1.5, 6, NaN]) assert.throws(() => createSession('ml', 'count', count, [1, 2, 3, 4, 5]));
});

test('all mode includes every ID regardless of previously answered questions', () => {
  const session = createSession('network', 'all', 1, [1, 2, 3, 4], [1, 2]);
  assert.equal(session.mode, 'all');
  assert.equal(session.totalPlanned, 4);
  assert.deepEqual(session.questionIds.toSorted(), [1, 2, 3, 4]);
  assert.throws(() => createSession('ml', 'all', 0, []));
});

test('answer recording guards against repeated, invalid and out-of-order answers', () => {
  const session = createSession('ml', 'count', 1, [7]);
  assert.equal(recordAnswer(session, 8, 0, true), session);
  for (const invalid of [10, -1, 1.5, '1', [], [1, 1], [0, 10]]) assert.equal(recordAnswer(session, 7, invalid, true), session);
  const answered = recordAnswer(session, 7, 2, false);
  assert.equal(answered.currentIndex, 0);
  assert.deepEqual(answered.answers, [{ questionId: 7, chosen: 2, correct: false }]);
  assert.equal(recordAnswer(answered, 7, 1, true), answered);
});

test('multi-answer choices are stored sorted and count once', () => {
  const session = createSession('ml', 'count', 1, [7]);
  const answered = recordAnswer(session, 7, [5, 0, 2], true);
  assert.deepEqual(answered.answers, [{ questionId: 7, chosen: [0, 2, 5], correct: true }]);
  assert.equal(recordAnswer(answered, 7, [0], false), answered);
  assert.deepEqual(finishSession(answered).stats.ml, { totalAnswered: 1, totalCorrect: 1, sessionsDone: 1 });
});

test('resume and finalization preserve state and count completed sessions once', () => {
  const session = createSession('ml', 'count', 1, [1]);
  const state = { ...initialState, session };
  assert.equal(resumeSession('ml', state), session);
  assert.equal(resumeSession('network', state), null);
  assert.equal(hasActiveSession('ml', state), true);
  assert.equal(finishSession(session).session.status, 'active');
  const answered = recordAnswer(session, 1, 1, true);
  const first = finishSession(answered);
  assert.equal(first.session.status, 'done');
  assert.deepEqual(first.stats.ml, { totalAnswered: 1, totalCorrect: 1, sessionsDone: 1 });
  assert.deepEqual(finishSession(first.session, first.stats), first);
});

test('unknown answers count as wrong, survive reload, and cannot be answered twice', () => {
  const session = createSession('ml', 'count', 1, [7]);
  const answered = recordAnswer(session, 7, null, true);
  assert.deepEqual(answered.answers, [{ questionId: 7, chosen: null, correct: false }]);
  assert.equal(recordAnswer(answered, 7, 0, true), answered);
  const saved = new Map();
  globalThis.window = { localStorage: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) } };
  try {
    const state = addWrong('ml', 7, { ...structuredClone(initialState), session: answered });
    assert.equal(writeAll(state), true);
    const restored = readAll();
    assert.deepEqual(resumeSession('ml', restored).answers, [{ questionId: 7, chosen: null, correct: false }]);
    assert.deepEqual(getWrongIds('ml', restored), [7]);
    assert.equal(getWrongCount('ml', 7, restored), 0);
    assert.deepEqual(finishSession(restored.session).stats.ml, { totalAnswered: 1, totalCorrect: 0, sessionsDone: 1 });
  } finally { delete globalThis.window; }
});

test('the first mistake is free and later mistakes count across reloads', () => {
  const saved = new Map();
  globalThis.window = { localStorage: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) } };
  try {
    for (const expected of [0, 1, 2, 3]) {
      addWrong('mds', 7);
      const restored = readAll();
      assert.equal(getWrongCount('mds', 7, restored), expected);
      assert.deepEqual(getWrongIds('mds', restored), [7]);
    }
  } finally { delete globalThis.window; }
});

test('wrong pools are deduplicated and counts are isolated by subject', () => {
  let state = addWrong('ml', 1, structuredClone(initialState));
  state = addWrong('ml', 1, state);
  state = addWrong('network', 1, state);
  assert.deepEqual(getWrongIds('ml', state), [1]);
  assert.equal(getWrongCount('ml', 1, state), 1);
  assert.equal(getWrongCount('network', 1, state), 0);
  assert.equal(getWrongCount('ml', 2, state), 0);
  state = removeWrong('ml', 1, state);
  assert.deepEqual(getWrongIds('ml', state), []);
  assert.deepEqual(getWrongIds('network', state), [1]);
  assert.equal(getWrongCount('ml', 1, state), 1);
  state = addWrong('ml', 1, state);
  assert.equal(getWrongCount('ml', 1, state), 2);
});

test('wrong counts survive reload and migrate old wrong pools without losing progress', () => {
  const saved = new Map();
  globalThis.window = { localStorage: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) } };
  try {
    const legacy = { ...structuredClone(initialState), wrong: { mds: [1] }, answeredIds: { mds: [1, 2] } };
    delete legacy.wrongCounts;
    assert.equal(writeAll(legacy), true);
    const restored = readAll();
    assert.equal(getWrongCount('mds', 1, restored), 0);
    assert.deepEqual(restored.answeredIds, legacy.answeredIds);
    addWrong('mds', 1);
    addWrong('mds', 1);
    assert.equal(getWrongCount('mds', 1, readAll()), 2);
    assert.deepEqual(getWrongIds('mds', readAll()), [1]);
    removeWrong('mds', 1);
    assert.equal(getWrongCount('mds', 1, readAll()), 2);
    assert.deepEqual(getWrongIds('mds', readAll()), [1]);
    saved.set('quiz_practice_v1', JSON.stringify({ wrong: { mds: [1, 2] }, wrongCounts: { mds: { 1: -3, 2: 4, 3: '5', 4: 1.5 }, dhv: null } }));
    assert.deepEqual(readAll().wrongCounts, { mds: { 1: 1, 2: 4 }, dhv: {} });
  } finally { delete globalThis.window; }
});

test('storage is safe without window and recovers malformed JSON', () => {
  assert.equal(writeAll(initialState), false);
  assert.deepEqual(readAll(), initialState);
  const saved = new Map();
  globalThis.window = { localStorage: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) } };
  try {
    const state = { ...initialState, reviewIndex: { ml: 2 }, reviewFlipped: { ml: true } };
    assert.equal(writeAll(state), true);
    assert.equal(saved.size, 1);
    assert.deepEqual(readAll(), state);
    saved.set('quiz_practice_v1', '{bad');
    assert.deepEqual(readAll(), initialState);
    saved.set('quiz_practice_v1', JSON.stringify({ wrong: null, session: {} }));
    assert.deepEqual(readAll(), initialState);
    saved.set('quiz_practice_v1', JSON.stringify({ wrong: { ml: 'bad', network: [1, 1, null] }, reviewIndex: { ml: -2 }, stats: { ml: {} } }));
    assert.deepEqual(readAll().wrong, { ml: [], network: [1] });
    assert.equal(readAll().reviewIndex.ml, 0);
    assert.deepEqual(readAll().stats, {});
    addWrong('ml', 7);
    assert.deepEqual(getWrongIds('ml'), [7]);
    removeWrong('ml', 7);
    assert.deepEqual(getWrongIds('ml'), [7]);
    window.localStorage.setItem = () => { throw new Error('Quota'); };
    assert.equal(writeAll(state), false);
  } finally { delete globalThis.window; }
});

test('every registered subject has a valid question bank with unique IDs and at least one difficulty', () => {
  assert.equal(new Set(subjects.map(subject => subject.id)).size, subjects.length);
  for (const { file } of subjects) {
    const questions = JSON.parse(fs.readFileSync(new URL(`../src/data/questions/${file}.json`, import.meta.url)));
    assert.ok(questions.length >= 5);
    assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
    assert.ok(new Set(questions.map(q => q.difficulty)).size >= 1);
    for (const q of questions) {
      assert.equal(typeof q.id, 'number');
    }
    assert.equal(validateQuestions(questions), '');
  }
});
