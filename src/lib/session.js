import { readAll } from './storage.js';
import { MAX_OPTIONS } from './questionBank.js';

export function shuffle(items, random = Math.random) {
  const result = [...items];
  // Fisher–Yates: mỗi vị trí có xác suất được chọn như nhau, không sửa mảng gốc.
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createSession(subjectId, mode, count, allQuestionIds, answeredIds = []) {
  if (!['count', 'all', 'parts'].includes(mode) || !allQuestionIds.length) throw new Error('Không có câu hỏi hợp lệ.');
  if (mode === 'count' && (!Number.isInteger(count) || count < 1 || count > allQuestionIds.length)) throw new Error(`Chọn từ 1 đến ${allQuestionIds.length} câu hỏi.`);
  let questionIds;
  if (mode === 'parts') {
    questionIds = [...allQuestionIds];
  } else if (mode === 'all') {
    // Học tất cả luôn lấy toàn bộ ngân hàng, kể cả câu đã trả lời.
    questionIds = shuffle(allQuestionIds);
  } else {
    const answered = new Set(answeredIds);
    const unseen = shuffle(allQuestionIds.filter(id => !answered.has(id)));
    // Khi thiếu câu mới, quay vòng câu đã học; không trùng câu trong cùng phiên.
    questionIds = [...unseen, ...shuffle(allQuestionIds.filter(id => answered.has(id)))].slice(0, count);
  }
  return { subjectId, createdAt: new Date().toISOString(), mode, totalPlanned: questionIds.length, questionIds, currentIndex: 0, answers: [], status: 'active' };
}

export function resumeSession(subjectId, state = readAll()) {
  // Khôi phục cả đáp án hiện tại để không phải trả lời lại sau khi mở app.
  return state.session?.status === 'active' && state.session.subjectId === subjectId ? state.session : null;
}

const validIndex = value => Number.isInteger(value) && value >= 0 && value < MAX_OPTIONS;

// chosen: null (Không biết), một chỉ số, hoặc mảng chỉ số không trùng (câu nhiều đáp án).
function validChoice(chosen) {
  if (chosen === null) return true;
  if (Array.isArray(chosen)) return chosen.length > 0 && new Set(chosen).size === chosen.length && chosen.every(validIndex);
  return validIndex(chosen);
}

export function recordAnswer(session, questionId, chosen, correct) {
  if (session.status !== 'active' || session.questionIds[session.currentIndex] !== questionId || session.answers.some(answer => answer.questionId === questionId) || !validChoice(chosen)) return session;
  // App lưu session trả về cùng wrong/answeredIds trong một lần ghi nguyên tử.
  return { ...session, answers: [...session.answers, { questionId, chosen: Array.isArray(chosen) ? chosen.toSorted((a, b) => a - b) : chosen, correct: chosen !== null && correct }] };
}

export function finishSession(session, stats = {}) {
  if (session.status === 'done' || session.answers.length !== session.totalPlanned) return { session, stats };
  const previous = stats[session.subjectId] ?? { totalAnswered: 0, totalCorrect: 0, sessionsDone: 0 };
  return {
    session: { ...session, status: 'done' },
    stats: { ...stats, [session.subjectId]: {
      totalAnswered: previous.totalAnswered + session.answers.length,
      totalCorrect: previous.totalCorrect + session.answers.filter(answer => answer.correct).length,
      sessionsDone: previous.sessionsDone + 1,
    } },
  };
}
