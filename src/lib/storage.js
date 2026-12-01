export const STORAGE_KEY = 'quiz_practice_v1';
export const initialState = {
  session: null, reviewSession: null, wrong: {}, reviewIndex: {}, stats: {},
  answeredIds: {}, reviewFlipped: {}, wrongCounts: {}, studyParts: {},
};

export function readAll() {
  if (typeof window === 'undefined') return structuredClone(initialState);
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return structuredClone(initialState);
    const state = { ...structuredClone(initialState), ...raw };
    for (const key of ['wrong', 'reviewIndex', 'stats', 'answeredIds', 'reviewFlipped', 'wrongCounts', 'studyParts']) {
      if (!state[key] || typeof state[key] !== 'object' || Array.isArray(state[key])) state[key] = {};
    }
    state.studyParts = Object.fromEntries(Object.entries(state.studyParts).filter(([, config]) => config &&
      Number.isSafeInteger(config.partCount) && config.partCount > 0 &&
      (config.size === null || (Number.isSafeInteger(config.size) && config.size > 0))));
    for (const key of ['wrong', 'answeredIds']) {
      state[key] = Object.fromEntries(Object.entries(state[key]).map(([id, ids]) => [id, Array.isArray(ids) ? [...new Set(ids.filter(Number.isFinite))] : []]));
    }
    state.wrongCounts = Object.fromEntries(Object.entries(state.wrongCounts).map(([subjectId, counts]) => [subjectId,
      counts && typeof counts === 'object' && !Array.isArray(counts)
        ? Object.fromEntries(Object.entries(counts).filter(([, count]) => Number.isSafeInteger(count) && count > 0)) : {},
    ]));
    // Dữ liệu cũ chỉ lưu câu sai, nên bắt đầu từ một lần sai đã biết.
    for (const [subjectId, ids] of Object.entries(state.wrong)) {
      const counts = { ...state.wrongCounts[subjectId] };
      for (const id of ids) counts[id] ??= 1;
      state.wrongCounts = { ...state.wrongCounts, [subjectId]: counts };
    }
    // Khôi phục cả câu từng ôn đúng và bị gỡ khỏi bộ trong phiên bản cũ.
    for (const [subjectId, counts] of Object.entries(state.wrongCounts)) {
      const ids = Object.keys(counts).map(Number).filter(Number.isFinite);
      if (ids.length) state.wrong[subjectId] = [...new Set([...(state.wrong[subjectId] ?? []), ...ids])];
    }
    state.reviewIndex = Object.fromEntries(Object.entries(state.reviewIndex).map(([id, index]) => [id, Number.isInteger(index) && index >= 0 ? index : 0]));
    state.stats = Object.fromEntries(Object.entries(state.stats).filter(([, stats]) => stats && ['totalAnswered', 'totalCorrect', 'sessionsDone'].every(key => Number.isFinite(stats[key]) && stats[key] >= 0)));
    for (const key of ['session', 'reviewSession']) {
      const session = state[key];
      if (session && (!Array.isArray(session.questionIds) || !session.questionIds.length || !Array.isArray(session.answers) || !Number.isInteger(session.currentIndex) || session.currentIndex < 0 || session.currentIndex >= session.questionIds.length || session.totalPlanned !== session.questionIds.length || !['active', 'done'].includes(session.status))) state[key] = null;
    }
    return state;
  } catch { return structuredClone(initialState); }
}

export function writeAll(state) {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch { return false; }
}

export function getWrongIds(subjectId, state = readAll()) {
  return Array.isArray(state.wrong[subjectId]) ? state.wrong[subjectId] : [];
}

function getWrongAttempts(subjectId, questionId, state) {
  return state.wrongCounts?.[subjectId]?.[questionId] ?? (getWrongIds(subjectId, state).includes(questionId) ? 1 : 0);
}

export function getWrongCount(subjectId, questionId, state = readAll()) {
  // Giữ tổng lượt sai trong dữ liệu cũ; lượt đầu không cộng vào bộ đếm.
  return Math.max(0, getWrongAttempts(subjectId, questionId, state) - 1);
}

// Ghi toàn bộ gốc dữ liệu; Set ngăn câu sai bị thêm trùng.
export function addWrong(subjectId, questionId, state) {
  const source = state ?? readAll();
  const next = {
    ...source,
    wrong: { ...source.wrong, [subjectId]: [...new Set([...getWrongIds(subjectId, source), questionId])] },
    wrongCounts: { ...source.wrongCounts, [subjectId]: { ...source.wrongCounts?.[subjectId], [questionId]: getWrongAttempts(subjectId, questionId, source) + 1 } },
  };
  if (!state) writeAll(next);
  return next;
}

export function removeWrong(subjectId, questionId, state) {
  const source = state ?? readAll();
  const next = { ...source, wrong: { ...source.wrong, [subjectId]: getWrongIds(subjectId, source).filter(id => id !== questionId) } };
  if (!state) writeAll(next);
  return next;
}

export function hasActiveSession(subjectId, state = readAll()) {
  return state.session?.status === 'active' && state.session.subjectId === subjectId;
}
