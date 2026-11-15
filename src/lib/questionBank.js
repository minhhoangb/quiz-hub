export const EDITED_BANKS_KEY = 'quiz_edited_banks_v1';
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;

export function optionLetter(index) {
  return String.fromCharCode(65 + index);
}

// correctAnswer là một số (một đáp án đúng) hoặc mảng số (nhiều đáp án đúng, ví dụ [0, 2] = A và C).
export function correctAnswers(question) {
  const value = question?.correctAnswer;
  return [...new Set(Array.isArray(value) ? value : [value])].filter(Number.isInteger).sort((a, b) => a - b);
}

export function isMultiAnswer(question) {
  return correctAnswers(question).length > 1;
}

// chosen: null (không biết), một chỉ số, hoặc mảng chỉ số. Đúng khi tập đã chọn trùng khớp tập đáp án đúng.
export function isCorrectChoice(question, chosen) {
  if (chosen === null || chosen === undefined) return false;
  const picked = [...new Set(Array.isArray(chosen) ? chosen : [chosen])].sort((a, b) => a - b);
  const correct = correctAnswers(question);
  return picked.length === correct.length && picked.every((value, index) => value === correct[index]);
}

// Lưu dạng số khi chỉ có một đáp án đúng để giữ nguyên schema cũ.
export function normalizeCorrectAnswer(indexes) {
  const sorted = [...new Set(indexes)].sort((a, b) => a - b);
  return sorted.length === 1 ? sorted[0] : sorted;
}

export function questionsForDifficulty(questions, difficulty) {
  return questions.filter(question => question.difficulty === difficulty);
}

export function validateQuestions(questions) {
  if (!Array.isArray(questions)) return 'Ngân hàng câu hỏi phải là một mảng.';
  const ids = new Set();
  for (const [index, question] of questions.entries()) {
    const label = `Câu ${index + 1}`;
    if (!question || !Number.isSafeInteger(question.id) || question.id < 1 || ids.has(question.id)) return `${label}: ID phải là số nguyên dương và không trùng.`;
    ids.add(question.id);
    if (['topic', 'question', 'explanation'].some(key => typeof question[key] !== 'string' || !question[key].trim())) return `${label}: hãy nhập chủ đề, câu hỏi và giải thích.`;
    if (!['Easy', 'Medium', 'Hard'].includes(question.difficulty)) return `${label}: mức độ không hợp lệ.`;
    if (!Array.isArray(question.options) || question.options.length < MIN_OPTIONS || question.options.length > MAX_OPTIONS || question.options.some(option => typeof option !== 'string' || !option.trim())) return `${label}: cần từ ${MIN_OPTIONS} đến ${MAX_OPTIONS} đáp án và không để trống.`;
    const answer = question.correctAnswer;
    const answers = Array.isArray(answer) ? answer : [answer];
    if (!answers.length || new Set(answers).size !== answers.length || answers.some(index => !Number.isInteger(index) || index < 0 || index >= question.options.length)) return `${label}: hãy chọn ít nhất một đáp án đúng hợp lệ.`;
  }
  return '';
}

export function getEditedBank(editedBanks, subjectId) {
  const edited = editedBanks?.[subjectId];
  return edited && !validateQuestions(edited.questions) ? edited : null;
}

export function editedFilename(file) {
  return `${file.replace(/\.json$/i, '')}_edited.json`;
}

export function downloadQuestions(file, questions) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(questions, null, 2) + '\n'], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = editedFilename(file);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
