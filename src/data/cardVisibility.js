// Tăng số này rồi build lại để hiện lại tất cả card đã xóa tạm.
export const CARD_VISIBILITY_VERSION = 2;
export const CARD_VISIBILITY_KEY = `quiz_hidden_cards_v${CARD_VISIBILITY_VERSION}`;

// Đổi riêng khóa MDS để hiện lại card đã ẩn, vẫn có thể ẩn lại sau này.
export const subjectVisibilityKey = id => id === 'mds' ? 'subject:mds:v2' : `subject:${id}`;
