import { Progress } from './UI.jsx';

export default function StudyPartPicker({ parts, selectedIds, onChange, answeredIds, eligibleIds }) {
  const answered = new Set(answeredIds);
  const eligible = eligibleIds ? new Set(eligibleIds) : null;
  return <fieldset className="study-parts">
    <legend className="field-label">Chọn phần {eligible ? 'muốn ôn' : 'muốn học'}</legend>
    <p className="field-help">Có thể chọn nhiều phần. Không chọn phần nào = {eligible ? 'ôn toàn bộ phạm vi bên trên' : 'học hết cả bộ'}.</p>
    {selectedIds.length > 0 && <button type="button" className="text-button part-clear" onClick={() => onChange([])}>Bỏ chọn tất cả</button>}
    <div className="part-list">{parts.map(part => {
      const learned = part.questionIds.filter(id => answered.has(id)).length;
      const available = eligible ? part.questionIds.filter(id => eligible.has(id)).length : part.questionIds.length;
      const selected = selectedIds.includes(part.id);
      return <label key={part.id} className={`part-option ${selected ? 'selected' : ''} ${!available ? 'is-disabled' : ''}`}>
        <input type="checkbox" checked={selected} disabled={!available} onChange={() => onChange(selected ? selectedIds.filter(id => id !== part.id) : [...selectedIds, part.id])} />
        <span className="part-details"><strong>Phần {part.id} <span>· Câu {part.start}–{part.end}</span></strong>
          <span>{learned}/{part.questionIds.length} câu đã học{learned === part.questionIds.length ? ' · Đã học hết' : learned ? ' · Đang học' : ' · Chưa học'}{eligible && ` · ${available} câu để ôn`}</span>
          <Progress value={learned / part.questionIds.length * 100} label={`Tiến độ phần ${part.id}`} />
        </span>
      </label>;
    })}</div>
  </fieldset>;
}
