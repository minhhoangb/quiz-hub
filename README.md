# Quiz Hub

Ứng dụng luyện trắc nghiệm đa môn, giao diện tiếng Việt. Chạy hoàn toàn trong trình duyệt, không cần backend.

## Chạy ứng dụng

Trong thư mục `quiz-hub`:

```sh
npm install
npm run dev
```

Mở [localhost:5173](http://localhost:5173). Tạo bản phát hành bằng `npm run build`, kiểm tra bản phát hành bằng `npm run preview`. Chạy kiểm tra logic bằng `npm test`.

## Thêm môn học

1. Tạo `src/data/questions/ten-mon.json` chứa mảng câu hỏi theo mẫu bên dưới.
2. Thêm một dòng vào mảng trong `src/data/subjects.js`:

```js
{ id: 'ten-mon', name: 'Tên môn học', icon: '📚', file: 'ten-mon' },
```

Vite tự tìm file JSON, không cần thêm import. `id` môn phải duy nhất; `file` là tên file không có `.json`.

## Thêm câu hỏi

Thêm phần tử vào mảng JSON của môn tương ứng. Mỗi câu phải có `id` số duy nhất trong môn, từ 2 đến 10 lựa chọn (A–J), và `difficulty` là `Easy`, `Medium` hoặc `Hard`.

```json
{
  "id": 9,
  "topic": "Chủ đề",
  "difficulty": "Easy",
  "question": "Câu hỏi của bạn?",
  "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
  "correctAnswer": 0,
  "explanation": "Giải thích đáp án."
}
```

`correctAnswer` bắt đầu từ **0**: A = 0, B = 1, C = 2, D = 3, E = 4, F = 5… Câu có **nhiều đáp án đúng** dùng mảng, ví dụ đáp án A, B, C trong 6 lựa chọn:

```json
"options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D", "Đáp án E", "Đáp án F"],
"correctAnswer": [0, 1, 2]
```

Câu nhiều đáp án chỉ được tính đúng khi chọn đủ và không chọn thừa. Giữ nguyên ID câu hỏi đã dùng để tiến độ cũ vẫn khớp. Ứng dụng có MDS301 (`src/data/questions/mds_questions.json`, 500 câu), DHV301 (`src/data/questions/dhv_questions.json`, 500 câu) và SWD392 (`src/data/questions/swd392_questions.json`, 346 câu). ID môn lần lượt là `mds`, `dhv` và `swd`; tiến độ và bộ ôn tập được lưu riêng theo môn.

## Cách học và lưu tiến độ

- Chọn **Học theo số câu** để mở bộ chọn Cơ bản, Trung bình, Nâng cao bên dưới; số câu và tiến độ cập nhật theo mức đã chọn. Khi đổi mức, số câu được giảm về giới hạn hợp lệ nếu cần. **Học tất cả** ẩn bộ chọn mức và lấy toàn bộ câu hỏi ở cả ba mức. Câu chưa học được ưu tiên; nếu thiếu, bổ sung câu đã học, không trùng câu trong phiên.
- Phím **1–9** chọn đáp án; **Enter** chuyển câu sau khi trả lời. Với câu nhiều đáp án, phím số hoặc bấm vào đáp án để chọn/bỏ chọn, rồi nhấn **Kiểm tra** (hoặc **Enter**) để chấm. Có thể tạm dừng hoặc quay lại mà không mất phiên.
- Trong **Ôn tập**, chọn môn rồi chọn **Ôn lại câu sai** hoặc **Ôn tất cả câu đã học**. Có thể chọn từng phần hoặc ôn toàn bộ. Danh sách những câu từng sai hiển thị số lần sai và xếp câu sai nhiều nhất lên trước.
- Lần trả lời sai đầu tiên lưu câu để ôn nhưng chưa cộng bộ đếm; sai lần thứ 2 tính 1 lần, lần thứ 3 tính 2 lần, và tiếp tục cộng mỗi lần sai sau đó. Ôn đúng, học lại hoặc đặt lại tiến độ đã học không xoá câu hay số lần sai. Bộ đếm hiển thị trong câu hỏi và danh sách ôn tập, lưu trong localStorage. Dữ liệu cũ giữ tổng lượt sai đã ghi nhận và trừ lượt đầu khi hiển thị; câu cũ chỉ có trong danh sách sai được coi là đã sai một lần và chưa tính vào bộ đếm.
- Chỉ có một phiên đang học tại một thời điểm. Khi thay thế phiên dở, ứng dụng yêu cầu xác nhận; câu đã khám phá và bộ thẻ vẫn được giữ.
- Tất cả dữ liệu được ghi ngay dưới một khóa `quiz_practice_v1` trong localStorage. Khóa được giữ theo schema của yêu cầu. `answeredIds` bổ sung để ưu tiên câu chưa học và `reviewFlipped` lưu mặt hiện tại của thẻ. Thống kê cộng một lần khi hoàn thành phiên.
- Khi mở lại, màn hình môn học hiển thị banner tiếp tục phiên dở. Mở bộ ôn tập để trở về đúng vị trí và mặt thẻ đã lưu.
- Dữ liệu thuộc trình duyệt và địa chỉ đang mở; xóa dữ liệu trình duyệt sẽ xóa tiến độ. Nếu trình duyệt chặn lưu trữ hoặc hết dung lượng, ứng dụng hiển thị thông báo.

## Xóa tạm và hiện lại card

- Biểu tượng thùng rác **Xóa** ở góc phải card môn học ẩn môn khỏi danh sách. Biểu tượng **Xóa** ở góc phải thẻ trong bộ ôn tập ẩn riêng thẻ đó, không đánh dấu đã nhớ và không xóa câu hỏi khỏi ngân hàng.
- Trạng thái ẩn được lưu bằng localStorage trên trình duyệt hiện tại, không dùng database. Tải lại trang vẫn giữ trạng thái; nội dung, tiến độ và phiên đang học được giữ nguyên.
- Muốn hiện lại tất cả card đã ẩn, tăng `CARD_VISIBILITY_VERSION` trong `src/data/cardVisibility.js` (ví dụ từ `2` thành `3`) rồi build và triển khai lại. Không cần xóa dữ liệu tiến độ.

## Xem và chỉnh sửa câu hỏi

- Trên card môn, chọn **Xem câu hỏi & đáp án** để xem nội dung, 4 lựa chọn, đáp án đúng và giải thích. Có tìm kiếm và phân trang.
- **Chỉnh sửa** hoặc **Thêm câu hỏi** mở biểu mẫu sửa nội dung, chủ đề, mức độ, các lựa chọn, đáp án đúng và giải thích. Chọn **Lưu vào bản nháp**, sau đó **Cập nhật** để áp dụng. Biểu tượng **Xóa** ở góc phải card câu hỏi chỉ xóa trong bản nháp cho đến khi cập nhật.
- **Cập nhật** tải toàn bộ mảng câu hỏi theo schema gốc thành `mds_questions_edited.json`, đồng thời lưu bản đã sửa trong localStorage (`quiz_edited_banks_v1`). File gốc không bị ghi đè; không có database hay tài khoản.
- Chỉ trình duyệt đã cập nhật mới có lựa chọn **JSON có sẵn / JSON đã chỉnh sửa** trong màn hình câu hỏi. Lựa chọn được lưu và áp dụng cho các phiên học mới cùng bộ ôn tập. Phiên học đang dở giữ bản câu hỏi lúc bắt đầu.
- Bản sửa thuộc trình duyệt và địa chỉ hiện tại. Trình duyệt khác không thấy bản sửa; xóa dữ liệu trình duyệt sẽ mất bản lưu, vì vậy hãy giữ file JSON đã tải.

## Thiết kế

Phong cách góc học tập nhẹ nhàng: nền ngà, xanh lá trầm, minh họa thẻ học và nhịp khoảng cách 8px. Font hệ thống hiển thị tiếng Việt ngay, không tải font ngoài. Animation CSS ngắn; hỗ trợ giảm chuyển động, thao tác bàn phím và bố cục di động.

Tailwind được tích hợp trực tiếp bằng [plugin Vite chính thức](https://tailwindcss.com/docs/installation/using-vite), và nạp animation từ `tailwind.config.js` qua `@config`. Không cần cấu hình PostCSS riêng.
