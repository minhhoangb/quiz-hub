import { useState } from 'react';
import { ArrowRight, BookCheck, Check, Layers, Play } from 'lucide-react';
import { Back } from './UI.jsx';
import StudyPartPicker from './StudyPartPicker.jsx';
import MathText from './MathText.jsx';
import { getWrongCount } from '../lib/storage.js';
import { splitQuestionIds, questionIdsForParts, savedPartConfig } from '../lib/studyParts.js';

// Chọn phạm vi ôn tập: chỉ câu sai, hoặc toàn bộ câu đã học của môn.
export default function ScreenReviewSetup({ subject, questions, state, onBack, onStart, onResume }) {
  const inBank = id => questions.some(q => q.id === id);
  const wrongCount = (state.wrong[subject.id] ?? []).filter(inBank).length;
  const learnedCount = (state.answeredIds[subject.id] ?? []).filter(inBank).length;
  const [kind, setKind] = useState(wrongCount ? 'wrong' : 'learned');
  const [selectedPartIds, setSelectedPartIds] = useState([]);
  const parts = splitQuestionIds(questions.map(q => q.id), savedPartConfig(questions.length, state.studyParts?.[subject.id]));
  const eligibleIds = ((kind === 'wrong' ? state.wrong[subject.id] : state.answeredIds[subject.id]) ?? []).filter(inBank);
  const eligible = new Set(eligibleIds);
  const active = state.reviewSession?.status === 'active' && state.reviewSession.subjectId === subject.id ? state.reviewSession : null;
  const total = questionIdsForParts(parts, selectedPartIds).filter(id => eligible.has(id)).length;
  const scope = new Set(questionIdsForParts(parts, selectedPartIds));
  const wrongIds = new Set(state.wrong[subject.id] ?? []);
  const wrongQuestions = questions.filter(question => wrongIds.has(question.id) && scope.has(question.id))
    .sort((a, b) => getWrongCount(subject.id, b.id, state) - getWrongCount(subject.id, a.id, state));
  const options = [
    { id: 'wrong', icon: Layers, title: 'Ôn lại câu sai', text: 'Tất cả câu từng trả lời sai, kể cả câu đã ôn đúng.', count: wrongCount },
    { id: 'learned', icon: BookCheck, title: 'Ôn tất cả câu đã học', text: 'Toàn bộ câu bạn đã trả lời, cả đúng lẫn sai.', count: learnedCount },
  ];
  return <div className="narrow-screen animate-slide-up"><Back onClick={onBack} label="Quay lại bộ ôn tập" /><div className="screen-intro"><span className="eyebrow"><Layers size={14} />ÔN TẬP ĐỂ NHỚ LÂU HƠN</span><h1>Hôm nay ôn lại phần nào?</h1><p>{subject.icon} {subject.name} <span className="dot-separator">·</span> {learnedCount} câu đã học <span className="dot-separator">·</span> {wrongCount} câu cần ôn</p></div>
    <form className="work-card" onSubmit={event => { event.preventDefault(); if (total) onStart(kind, selectedPartIds); }}>
      <div className="work-card-heading"><h2>Chọn phạm vi ôn tập</h2></div>
      <fieldset className="mode-options"><legend className="sr-only">Phạm vi ôn tập</legend>{options.map(option => <label key={option.id} className={`mode-option ${kind === option.id ? 'selected' : ''} ${!option.count ? 'is-disabled' : ''}`}><input type="radio" name="review-kind" value={option.id} checked={kind === option.id} disabled={!option.count} onChange={() => { setKind(option.id); setSelectedPartIds([]); }} /><option.icon size={24} /><strong>{option.title}</strong><span>{option.text} <b>{option.count} câu</b></span><i>{kind === option.id && <Check size={12} />}</i></label>)}</fieldset>
      <p className="field-help">Lần sai đầu tiên không tính. Sai lần thứ 2 tính 1 lần, lần thứ 3 tính 2 lần. Ôn đúng hoặc học lại vẫn giữ câu và số lần sai đã lưu.</p>
      <StudyPartPicker parts={parts} selectedIds={selectedPartIds} onChange={setSelectedPartIds} answeredIds={state.answeredIds[subject.id] ?? []} eligibleIds={eligibleIds} />
      <p className="field-help" role="status">{selectedPartIds.length ? `Đã chọn phần ${[...selectedPartIds].sort((a, b) => a - b).join(', ')} · ${total} câu để ôn.` : `Chưa chọn phần riêng · Ôn toàn bộ ${total} câu trong phạm vi đã chọn.`}</p>
      {active && <div className="info-note review-resume"><span>Bạn đang ôn dở {active.answers.length}/{active.totalPlanned} câu ({active.mode === 'learned' ? 'tất cả câu đã học' : 'câu sai'}).</span><button type="button" className="text-button" onClick={onResume}><Play size={13} />Tiếp tục lượt đang dở</button></div>}
      <button className="button primary start-button" type="submit" disabled={!total}>{total ? `Bắt đầu ôn ${total} câu` : 'Chưa có câu để ôn'}<ArrowRight size={17} /></button>
    </form>
    <section className="work-card review-history" aria-labelledby="wrong-history-heading">
      <div className="work-card-heading"><h2 id="wrong-history-heading">Những câu từng trả lời sai</h2></div>
      <p className="field-help">{wrongQuestions.length} câu trong phạm vi đã chọn · Câu có số lần sai cao nhất hiện trước.</p>
      {wrongQuestions.length ? <ol className="wrong-history-list">{wrongQuestions.map(question => {
        const count = getWrongCount(subject.id, question.id, state);
        return <li key={question.id}><span className="soft-badge review-wrong-count">{count ? `Sai ${count} lần` : 'Sai lần đầu · Chưa tính'}</span><p><MathText>{question.question}</MathText></p></li>;
      })}</ol> : <p className="field-help">Chưa có câu sai trong phạm vi này.</p>}
    </section></div>;
}
