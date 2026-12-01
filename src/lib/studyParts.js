export function savedPartConfig(total, config) {
  return {
    size: Number.isSafeInteger(config?.size) && config.size > 0 ? Math.min(config.size, total) || null : null,
    partCount: Number.isSafeInteger(config?.partCount) && config.partCount > 0 ? Math.min(config.partCount, total) || 1 : Math.max(1, Math.ceil(total / 100)),
  };
}

// Phạm vi dựa trên vị trí trong ngân hàng, không dựa trên ID hoặc độ khó.
export function splitQuestionIds(questionIds, { size = null, partCount = Math.ceil(questionIds.length / 100) } = {}) {
  if (!questionIds.length) return [];
  if (size !== null && (!Number.isSafeInteger(size) || size < 1 || size > questionIds.length)) throw new Error('Số câu mỗi phần không hợp lệ.');
  if (size === null && (!Number.isSafeInteger(partCount) || partCount < 1 || partCount > questionIds.length)) throw new Error('Số phần không hợp lệ.');
  const count = size === null ? partCount : Math.ceil(questionIds.length / size);
  const base = Math.floor(questionIds.length / count);
  const extra = questionIds.length % count;
  let offset = 0;
  return Array.from({ length: count }, (_, index) => {
    const length = size ?? base + (index < extra ? 1 : 0);
    const ids = questionIds.slice(offset, offset + length);
    const part = { id: index + 1, start: offset + 1, end: offset + ids.length, questionIds: ids };
    offset += ids.length;
    return part;
  });
}

export function questionIdsForParts(parts, selectedPartIds = []) {
  const selected = new Set(selectedPartIds);
  return parts.filter(part => !selected.size || selected.has(part.id)).flatMap(part => part.questionIds);
}
