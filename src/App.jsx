import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, PanelLeftClose, PanelLeftOpen, ChartNoAxesCombined, Check, GraduationCap, Layers, Leaf, ShieldCheck, Target } from 'lucide-react';
import allSubjects from './data/subjects.js';
import { CARD_VISIBILITY_KEY, subjectVisibilityKey } from './data/cardVisibility.js';
import { downloadQuestions, EDITED_BANKS_KEY, getEditedBank, isCorrectChoice, questionsForDifficulty, validateQuestions } from './lib/questionBank.js';
import usePersistedState from './hooks/usePersistedState.js';
import { addWrong, getWrongCount, initialState, STORAGE_KEY } from './lib/storage.js';
import { shuffle } from './lib/session.js';
import { createSession, finishSession, recordAnswer, resumeSession } from './lib/session.js';
import { splitQuestionIds, questionIdsForParts, savedPartConfig } from './lib/studyParts.js';
import ScreenSubjects from './components/ScreenSubjects.jsx';
import ScreenSetup from './components/ScreenSetup.jsx';
import ScreenQuiz from './components/ScreenQuiz.jsx';
import ScreenSummary from './components/ScreenSummary.jsx';
import ScreenQuestions from './components/ScreenQuestions.jsx';
import ScreenReviewSetup from './components/ScreenReviewSetup.jsx';
import { SaveStatus } from './components/UI.jsx';

// Vite tự tìm JSON: thêm môn chỉ cần thêm file và một dòng trong registry.
const files = import.meta.glob('./data/questions/*.json', { eager: true, import: 'default' });
const originalBanks = Object.fromEntries(allSubjects.map(subject => [subject.id, files[`./data/questions/${subject.file}.json`] ?? []]));

export default function App() {
  const [savedState, setState, storageError] = usePersistedState(STORAGE_KEY, initialState);
  const [hiddenCards, setHiddenCards, visibilityError] = usePersistedState(CARD_VISIBILITY_KEY, {});
  const [editedBanks, setEditedBanks, editedError] = usePersistedState(EDITED_BANKS_KEY, {});
  const [sidebarCollapsed, setSidebarCollapsed] = usePersistedState('quiz_sidebar_collapsed_v1', false);
  const banks = Object.fromEntries(allSubjects.map(subject => {
    const edited = getEditedBank(editedBanks, subject.id);
    return [subject.id, edited?.useEdited ? edited.questions : originalBanks[subject.id]];
  }));
  const subjects = allSubjects.filter(subject => hiddenCards?.[subjectVisibilityKey(subject.id)] !== true);
  const state = {
    ...savedState,
    wrong: Object.fromEntries(allSubjects.map(subject => [subject.id, (savedState.wrong[subject.id] ?? []).filter(id => hiddenCards?.[`review:${subject.id}:${id}`] !== true && banks[subject.id].some(q => q.id === id))])),
  };
  const [screen, setScreen] = useState('subjects');
  // 'session' = học mới, 'reviewSession' = ôn câu sai; hai phiên lưu riêng để không đè nhau.
  const [sessionKey, setSessionKey] = useState('session');
  const activeSession = state[sessionKey];
  const questionWrongCount = getWrongCount(activeSession?.subjectId, activeSession?.questionIds[activeSession.currentIndex], state);
  const [view, setView] = useState('subjects');
  const [editorDirty, setEditorDirty] = useState(false);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id);
  const mainRef = useRef(null);
  const subject = subjects.find(item => item.id === subjectId);
  const editedBank = getEditedBank(editedBanks, subjectId);
  const snapshot = ['quiz', 'summary'].includes(screen) && activeSession?.questionsSnapshot;
  const questions = snapshot && !validateQuestions(snapshot) ? snapshot : banks[subjectId] ?? [];
  const wrongCount = (state.wrong[subjectId] ?? []).filter(id => questions.some(q => q.id === id)).length;
  const remaining = questions.length - (state.answeredIds[subjectId] ?? []).filter(id => questions.some(q => q.id === id)).length;
  const answeredTotal = subjects.reduce((sum, subject) => sum + (state.answeredIds[subject.id] ?? []).filter(id => banks[subject.id].some(q => q.id === id)).length, 0);
  const navItems = [{ id: 'subjects', label: 'Môn học', icon: BookOpen }, { id: 'review', label: 'Ôn tập', icon: Layers }, { id: 'stats', label: 'Kết quả học tập', icon: ChartNoAxesCombined }];

  useEffect(() => { mainRef.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [screen, view, subjectId]);
  function goHome(nextView = 'subjects') {
    if (screen === 'questions' && editorDirty && !window.confirm('Bạn có thay đổi chưa cập nhật. Bỏ thay đổi và tiếp tục?')) return;
    setEditorDirty(false); setView(nextView); setScreen('subjects');
  }
  function setup(id) { setSubjectId(id); setScreen('setup'); }
  function showQuestions(id) { setSubjectId(id); setView('subjects'); setScreen('questions'); }
  function preserveSession() {
    if (savedState.session?.subjectId === subjectId && !savedState.session.questionsSnapshot) {
      setState(previous => ({ ...previous, session: { ...previous.session, questionsSnapshot: banks[subjectId] } }));
    }
  }
  function selectSource(useEdited) {
    preserveSession();
    setEditedBanks(previous => ({ ...previous, [subjectId]: { ...editedBank, useEdited } }));
  }
  function updateQuestions(nextQuestions) {
    downloadQuestions(subject.file, nextQuestions);
    preserveSession();
    const next = { ...editedBanks, [subjectId]: { questions: nextQuestions, useEdited: true } };
    setEditedBanks(next);
    try { return window.localStorage.getItem(EDITED_BANKS_KEY) === JSON.stringify(next); }
    catch { return false; }
  }
  function reviewSetup(id) { setSubjectId(id); setView('review'); setScreen('reviewSetup'); }
  function resumeReview() { setSessionKey('reviewSession'); setScreen('quiz'); }
  // kind 'wrong' = ôn câu sai, 'learned' = ôn tất cả câu đã học. fresh = luôn tạo lượt mới.
  function review(id, kind = 'wrong', fresh = false, partIds = []) {
    const mode = kind === 'learned' ? 'learned' : 'review';
    const parts = splitQuestionIds(banks[id].map(q => q.id), savedPartConfig(banks[id].length, state.studyParts[id]));
    const scope = new Set(questionIdsForParts(parts, partIds));
    const ids = ((kind === 'learned' ? state.answeredIds[id] : state.wrong[id]) ?? []).filter(qid => scope.has(qid));
    const current = state.reviewSession;
    setSubjectId(id); setView('review'); setSessionKey('reviewSession');
    // Đang ôn dở cùng môn, cùng kiểu thì học tiếp (trừ khi người dùng chọn bắt đầu lại).
    if (!fresh && current?.status === 'active' && current.subjectId === id && (current.mode ?? 'review') === mode) { setScreen('quiz'); return; }
    if (!ids.length) { setScreen('subjects'); return; }
    const questionIds = shuffle(ids);
    const snapshotQuestions = questionIds.map(qid => banks[id].find(q => q.id === qid));
    setState(previous => ({ ...previous, reviewSession: { subjectId: id, createdAt: new Date().toISOString(), mode, totalPlanned: questionIds.length, questionIds, currentIndex: 0, answers: [], status: 'active', questionsSnapshot: snapshotQuestions, partIds, partLabel: partIds.length ? `Phần ${[...partIds].sort((a, b) => a - b).join(', ')}` : null } }));
    setScreen('quiz');
  }
  // Đánh dấu các câu (thường là một mức độ) là chưa học; giữ nguyên bộ câu sai và thống kê.
  function resetProgress(questionIds) {
    const reset = new Set(questionIds);
    setState(previous => ({ ...previous, answeredIds: { ...previous.answeredIds, [subjectId]: (previous.answeredIds[subjectId] ?? []).filter(id => !reset.has(id)) } }));
  }
  function hideSubject(id) {
    setHiddenCards(previous => ({ ...previous, [subjectVisibilityKey(id)]: true }));
    mainRef.current?.focus({ preventScroll: true });
  }
  function resume() {
    const active = resumeSession(state.session?.subjectId, state);
    if (active) { setSubjectId(active.subjectId); setView('subjects'); setSessionKey('session'); setScreen('quiz'); }
  }
  function saveParts(config) {
    setState(previous => ({ ...previous, studyParts: { ...previous.studyParts, [subjectId]: config } }));
  }
  function start(mode, count, difficulty, partIds = []) {
    const parts = splitQuestionIds(questions.map(q => q.id), savedPartConfig(questions.length, state.studyParts[subjectId]));
    const partScope = new Set(questionIdsForParts(parts, partIds));
    const selectedQuestions = mode === 'parts' ? questions.filter(q => partScope.has(q.id)) : mode === 'all' ? questions : questionsForDifficulty(questions, difficulty);
    const session = createSession(subjectId, mode, count, selectedQuestions.map(q => q.id), state.answeredIds[subjectId] ?? []);
    setState(previous => ({ ...previous, session: { ...session, difficulty, questionsSnapshot: selectedQuestions, partIds: mode === 'parts' ? partIds : [], partLabel: mode === 'parts' ? (partIds.length ? `Phần ${[...partIds].sort((a, b) => a - b).join(', ')}` : 'Cả bộ') : null } }));
    setView('subjects'); setSessionKey('session'); setScreen('quiz');
  }
  function answer(question, chosen) {
    setState(previous => {
      const correct = isCorrectChoice(question, chosen);
      const session = recordAnswer(previous[sessionKey], question.id, chosen, correct);
      if (session === previous[sessionKey]) return previous;
      let next = { ...previous, [sessionKey]: session, answeredIds: { ...previous.answeredIds, [subjectId]: [...new Set([...(previous.answeredIds[subjectId] ?? []), question.id])] } };
      if (!correct) next = addWrong(subjectId, question.id, next);
      return next;
    });
  }
  function nextQuestion() {
    const current = state[sessionKey];
    if (!current.answers.some(answer => answer.questionId === current.questionIds[current.currentIndex])) return;
    if (current.currentIndex === current.totalPlanned - 1) {
      setState(previous => {
        const { session, stats } = finishSession(previous[sessionKey], previous.stats);
        return { ...previous, [sessionKey]: session, stats };
      });
      setScreen('summary');
    } else setState(previous => ({ ...previous, [sessionKey]: { ...previous[sessionKey], currentIndex: previous[sessionKey].currentIndex + 1 } }));
  }

  return <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}><a href="#main-content" className="skip-link">Đến nội dung chính</a><aside className="sidebar"><button className="sidebar-toggle" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'} title={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'} aria-expanded={!sidebarCollapsed}>{sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button><button className="brand" onClick={() => goHome()} aria-label="Quiz Hub — về trang môn học"><span className="brand-mark">Q<span /></span><span className="brand-text">Quiz Hub<span className="brand-dot">.</span></span></button><div className="sidebar-label">KHÔNG GIAN CỦA BẠN</div><nav aria-label="Điều hướng chính">{navItems.map(item => <button key={item.id} className={`nav-item ${view === item.id ? 'active' : ''}`} aria-current={view === item.id ? 'page' : undefined} onClick={() => goHome(item.id)} title={sidebarCollapsed ? item.label : undefined}><item.icon size={19} strokeWidth={1.8} /><span className="nav-label">{item.label}</span>{view === item.id && <span className="nav-active-dot" />}</button>)}</nav><div className="sidebar-goal"><span className="goal-icon"><Leaf size={23} /></span><h3>Tích tiểu thành đại.</h3><p>Mỗi câu hỏi là một bước gần hơn đến mục tiêu.</p><div className="goal-progress"><span>{Math.min(answeredTotal, 5)}/5 câu đầu tiên</span>{answeredTotal >= 5 ? <Check size={14} /> : <Target size={14} />}</div><div className="progress-track"><div style={{ width: `${Math.min(answeredTotal / 5 * 100, 100)}%` }} /></div><button className="goal-link" onClick={() => goHome('stats')}>Xem hành trình của bạn<ArrowUpRight size={14} /></button></div><div className="sidebar-bottom"><span className="local-icon"><ShieldCheck size={19} /></span><div><strong>Góc học tập cá nhân</strong><span>Dữ liệu lưu trên thiết bị này</span></div><span className="online-dot" /></div></aside><div className="main-shell"><header className="topbar"><div className="breadcrumb"><GraduationCap size={18} /><span>Góc học tập</span><span className="breadcrumb-slash">/</span><strong>{screen === 'subjects' ? navItems.find(item => item.id === view)?.label : subject?.name}</strong></div><SaveStatus /></header><main id="main-content" ref={mainRef} tabIndex={-1}>{(storageError || visibilityError || editedError) && <div className="storage-error" role="alert">Không thể lưu vào trình duyệt. Hãy cho phép lưu trữ hoặc giải phóng dung lượng trước khi đóng trang.</div>}{screen === 'subjects' && <ScreenSubjects subjects={subjects} banks={banks} state={state} view={view} onSetup={setup} onResume={resume} onReview={review} onReviewSetup={reviewSetup} onHide={hideSubject} onQuestions={showQuestions} />}{screen === 'questions' && subject && <ScreenQuestions key={subjectId} subject={subject} questions={questions} originalQuestions={originalBanks[subjectId]} hasEdited={editedBank} useEdited={Boolean(editedBank?.useEdited)} onSource={selectSource} onUpdate={updateQuestions} onBack={() => goHome()} onDirtyChange={setEditorDirty} />}{screen === 'reviewSetup' && subject && <ScreenReviewSetup key={subjectId} subject={subject} questions={banks[subjectId] ?? []} state={state} onBack={() => goHome('review')} onStart={(kind, partIds) => review(subjectId, kind, true, partIds)} onResume={resumeReview} />}{screen === 'setup' && subject && <ScreenSetup key={subjectId} subject={subject} questions={questions} state={state} onBack={() => goHome()} onStart={start} onReset={resetProgress} onPartsChange={saveParts} />}{screen === 'quiz' && subject && activeSession && <ScreenQuiz subject={subject} questions={questions} session={activeSession} wrongCount={wrongCount} questionWrongCount={questionWrongCount} remaining={remaining} onBack={() => goHome(sessionKey === 'reviewSession' ? 'review' : 'subjects')} onAnswer={answer} onNext={nextQuestion} />}{screen === 'summary' && subject && activeSession && <ScreenSummary subject={subject} questions={questions} session={activeSession} wrongCount={sessionKey === 'reviewSession' ? (state.wrong[subjectId] ?? []).length : wrongCount} remaining={sessionKey === 'reviewSession' ? (banks[subjectId] ?? []).filter(q => !(state.answeredIds[subjectId] ?? []).includes(q.id)).length : remaining} onBack={() => goHome(sessionKey === 'reviewSession' ? 'review' : 'subjects')} onReview={() => review(subjectId)} onNew={() => setup(subjectId)} />}</main><footer className="page-footer"><span>Học từng chút. Tiến xa hơn.</span><span>Được tạo cho sự tò mò của bạn <span aria-hidden="true">✦</span></span></footer></div></div>;
}
