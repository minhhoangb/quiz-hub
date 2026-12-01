import { mathTextLabel } from '../lib/mathText.js';
import MathText from './MathText.jsx';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, CircleCheck, CircleX, Lightbulb, Pause, Layers, ListChecks } from 'lucide-react';
import { Back, Progress } from './UI.jsx';
import { correctAnswers, isMultiAnswer, optionLetter } from '../lib/questionBank.js';

const difficulties = { Easy: 'Cơ bản', Medium: 'Trung bình', Hard: 'Nâng cao' };

export default function ScreenQuiz({ subject, questions, session, wrongCount, questionWrongCount, remaining, onBack, onAnswer, onNext }) {
  const question = questions.find(item => item.id === session.questionIds[session.currentIndex]);
  const answer = session.answers.find(item => item.questionId === question?.id);
  const multi = isMultiAnswer(question);
  const correctSet = new Set(correctAnswers(question));
  // Lựa chọn tạm của câu nhiều đáp án; gắn với ID câu để tự xóa khi sang câu mới.
  const [selection, setSelection] = useState({ questionId: null, picks: [] });
  const picks = selection.questionId === question?.id ? selection.picks : [];
  const chosenSet = new Set(answer ? (Array.isArray(answer.chosen) ? answer.chosen : answer.chosen === null ? [] : [answer.chosen]) : picks);

  function choose(index) {
    if (answer || !question || index >= question.options.length) return;
    if (!multi) { onAnswer(question, index); return; }
    setSelection({ questionId: question.id, picks: picks.includes(index) ? picks.filter(value => value !== index) : [...picks, index] });
  }
  function submit() {
    if (!answer && question && picks.length) onAnswer(question, picks.toSorted((a, b) => a - b));
  }

  useEffect(() => {
    function handleKey(event) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
      if (/^[1-9]$/.test(event.key) && !answer && question) { event.preventDefault(); choose(Number(event.key) - 1); }
      if (event.key === 'Enter' && (event.target.tagName !== 'BUTTON' || event.target.disabled)) {
        if (answer) { event.preventDefault(); onNext(); }
        else if (multi && picks.length) { event.preventDefault(); submit(); }
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });
  if (!question) return <div className="narrow-screen"><Back onClick={onBack} /><div className="work-card"><h1>Câu hỏi đã thay đổi</h1><p>Ngân hàng không còn câu hỏi này. Hãy tạo phiên mới để tiếp tục.</p></div></div>;
  const levelLabel = difficulties[session.difficulty];
  const learnedReview = session.mode === 'learned';
  const reviewing = session.mode === 'review' || learnedReview;
  const last = session.currentIndex === session.totalPlanned - 1;
  const maxKey = Math.min(question.options.length, 9);
  return <div className="quiz-screen animate-fade-in"><div className="quiz-top"><Back onClick={onBack} /><button className="button quiet small" onClick={onBack}><Pause size={15} />Tạm dừng</button></div><div className="quiz-subject"><span>{subject.icon} {subject.name}</span><span className="soft-badge">{learnedReview ? 'Ôn tất cả câu đã học' : session.mode === 'review' ? 'Ôn tập câu sai' : session.mode === 'all' ? 'Học tất cả' : 'Phiên luyện tập'}{levelLabel && <> · {levelLabel}</>}{session.partLabel && <> · {session.partLabel}</>}</span></div><div className="quiz-progress-label"><strong>Câu hỏi {session.currentIndex + 1}<span> / {session.totalPlanned}</span></strong><span>{session.answers.length} câu đã trả lời</span></div><Progress value={session.answers.length / session.totalPlanned * 100} label="Tiến độ phiên học" /><article className="work-card question-card" key={question.id}><div className="question-tags"><span className="soft-badge">{question.topic}</span><span className={`difficulty difficulty-${question.difficulty}`}>{difficulties[question.difficulty]}</span>{multi && <span className="soft-badge multi-badge"><ListChecks size={13} />Nhiều đáp án</span>}{((answer && !answer.correct) || questionWrongCount > 0) && <span className="soft-badge review-wrong-count">{questionWrongCount ? `Sai ${questionWrongCount} lần` : 'Sai lần đầu · Chưa tính'}</span>}</div><h1><MathText>{question.question}</MathText></h1><p className="question-instruction">{multi ? `Chọn tất cả đáp án đúng (${correctSet.size} đáp án), sau đó nhấn Kiểm tra.` : 'Chọn một đáp án đúng nhất.'}</p><div className="answer-options" role={multi ? 'group' : undefined} aria-label={multi ? 'Các đáp án, chọn nhiều' : undefined}>{question.options.map((option, index) => {
    const isCorrect = correctSet.has(index);
    const isChosen = chosenSet.has(index);
    const correct = answer && isCorrect;
    const incorrect = answer && isChosen && !isCorrect;
    const missed = answer && multi && isCorrect && !isChosen;
    const selected = !answer && isChosen;
    const status = correct ? (missed ? '. Đáp án đúng, bạn chưa chọn' : '. Đáp án đúng') : incorrect ? '. Đáp án đã chọn, chưa đúng' : selected ? '. Đã chọn' : '';
    return <button key={index} className={`answer-option ${multi ? 'is-multi' : ''} ${selected ? 'selected' : ''} ${correct ? 'correct' : ''} ${missed ? 'missed' : ''} ${incorrect ? 'incorrect animate-answer-pulse' : ''}`} disabled={Boolean(answer)} aria-pressed={multi && !answer ? selected : undefined} aria-label={`${optionLetter(index)}. ${mathTextLabel(option)}${status}`} onClick={() => choose(index)}><span className="answer-letter">{multi && selected ? <Check size={15} /> : optionLetter(index)}</span><span><MathText>{option}</MathText></span>{correct ? <CircleCheck size={21} /> : incorrect ? <CircleX size={21} /> : index < 9 && <kbd>{index + 1}</kbd>}</button>;
  })}</div>{answer && <div className={`answer-feedback animate-slide-up ${answer.correct ? 'feedback-correct' : 'feedback-wrong'}`} role="status"><strong>{answer.correct ? <><Check size={19} />Chính xác! Thêm một điều bạn đã nắm vững.</> : <><Lightbulb size={19} />Chưa đúng — mình cùng ghi nhớ nhé.</>}</strong>{multi && !answer.correct && <p className="answer-key">Đáp án đúng: {[...correctSet].map(optionLetter).join(', ')}</p>}<p><MathText>{question.explanation}</MathText></p>{!answer.correct ? <span><Layers size={13} />{questionWrongCount ? `Đã tính sai ${questionWrongCount} lần. Câu và lịch sử sai được giữ để ôn lại.` : 'Lần sai đầu tiên chưa tính vào bộ đếm. Đã lưu câu để ôn lại.'}</span> : reviewing && <span><Check size={13} />Đã lưu kết quả ôn tập. Câu và lịch sử sai vẫn được giữ.</span>}</div>}<div className="question-footer"><span className="keyboard-tip">Phím <kbd>1</kbd>–<kbd>{maxKey}</kbd> để {multi ? 'chọn/bỏ chọn' : 'chọn'} · <kbd>Enter</kbd> {multi ? 'kiểm tra / tiếp tục' : 'tiếp tục'}</span><div className="question-actions"><button className="button secondary" disabled={Boolean(answer)} onClick={() => onAnswer(question, null)}>Không biết</button>{multi && !answer ? <button className="button primary" disabled={!picks.length} onClick={submit}><Check size={17} />Kiểm tra{picks.length ? ` (${picks.length})` : ''}</button> : <button className="button primary" disabled={!answer} onClick={onNext}>{last ? 'Xem kết quả' : 'Câu tiếp theo'}<ArrowRight size={17} /></button>}</div></div></article><div className="quiz-bottom"><span><Layers size={14} />{wrongCount} câu cần ôn tập</span><span>{reviewing ? `${session.totalPlanned - session.answers.length} câu còn lại trong lượt ôn` : `${remaining} câu chưa học ${levelLabel ? 'ở mức ' + levelLabel : 'trong môn này'}`}</span><span className="save-dot">Đã lưu tiến độ</span></div></div>;
}
