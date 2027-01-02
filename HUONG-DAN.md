# Sala — Tiếng Khmer mỗi ngày

PWA học 390 câu tiếng Khmer thực dụng (65 ngày × 6 câu/ngày) với **phiên âm bồi**, chữ Khmer, nghĩa tiếng Việt, lộ trình, 12 đoạn hội thoại **đọc nhại**, Sổ tay nhắc lại theo kiểu lặp ngắt quãng, gia sư AI **Sokha** và giọng đọc tiếng Khmer.

- 210 câu gốc (giữ nguyên thứ tự, idx 0–209).
- 180 câu mở rộng: 90 câu **kinh doanh** (chợ & mặc cả, bán hàng, mua sỉ, giao hàng, thanh toán, ngân hàng, vay vốn, hợp đồng, kinh doanh mủ cao su) và 90 câu **cuộc sống** (gia đình, sức khỏe, gọi món, thuê phòng, thời tiết, xe cộ, chùa & lễ hội, học tập, giấy tờ, an toàn).

## Đường dẫn

- Bản chạy: https://tonyhunggemini.github.io/khmer-flashcard/
- Toàn bộ đường dẫn trong app đều là đường dẫn tương đối (`./`) nên chạy được ở thư mục con của GitHub Pages.

## Tính năng chính

1. **Hôm nay** — mỗi ngày một buổi học 6 câu mới, gồm các bước:
   - **Làm quen**: lật thẻ xem phiên âm bồi, chữ Khmer, nghĩa; nghe đọc; vuốt trái/phải (hoặc bấm mũi tên) để qua lại giữa các thẻ; đánh dấu “Thuộc rồi” / “Chưa thuộc”.
   - **Nghe & chọn nghĩa**: nghe câu Khmer rồi chọn nghĩa tiếng Việt đúng (3 lựa chọn).
   - **Nhại theo**: nghe mẫu rồi nhại; có thể bấm micro để máy so khớp (trình duyệt hỗ trợ nhận giọng nói).
   - **Gặp lại**: ôn nhanh các câu đến hạn (nếu có).
   - **Sổ tay**: chọn câu muốn giữ lại để ôn tiếp.
2. **Lộ trình** — 65 ngày theo chủ đề (40 nhóm câu), lọc theo nhóm câu, mở chi tiết từng ngày, ôn nhanh: đến hạn / câu chưa thuộc / trộn ngẫu nhiên.
3. **Đọc nhại** — 12 đoạn hội thoại dài (6 đoạn kinh doanh, 6 đoạn cuộc sống), ghép từ các câu trong bộ câu và vài câu nối ngắn, lọc theo chủ đề:
   - **Đọc đoạn**: nghe cả đoạn hoặc nghe chậm; chạm từng dòng để nghe lại; bật **Ẩn chữ** để luyện tai (chạm để hiện chữ). Hai vai được đọc bằng hai giọng neural khác nhau (Sreymom/Piseth) — có sẵn trong app, không cần khoá.
   - **Nhại theo từng câu**: nghe câu mẫu, nghe chậm, nói theo và bấm micro để máy chấm thử; lưu câu hay vào Sổ tay (đánh dấu “Từ đoạn đọc”).
   - Đọc xong một đoạn được đánh dấu **Đã đọc** (không tính thay buổi học của ngày, không làm mất chuỗi ngày).
   - Cuối trang có phần **Nguồn tham khảo** ghi rõ các tài liệu đã dùng để biên soạn.
4. **Sổ tay** — mọi câu đã lưu + câu AI thêm vào + câu lưu từ đoạn đọc; tìm kiếm tiếng Việt không dấu, chữ Khmer, phiên âm bồi; lọc đã lưu / đến hạn / chưa thuộc / tất cả.
5. **Gia sư (Sokha)** — cần khoá Gemini miễn phí (lấy tại https://aistudio.google.com/apikey):
   - **Trò chuyện**: 5 cảnh (Tán gẫu, Giao việc trong vườn, Lương & hợp đồng, Đi chợ, Hỏi nghĩa); Sokha trả lời theo định dạng 3 dòng `ខ្មែរ:` / `Bồi:` / `Nghĩa:`.
   - **Tình huống AI**: tạo hội thoại thực dụng 5–6 lượt cho 6 tình huống (chào hỏi, nhận việc, hỏi lương, xin nghỉ ốm, đi chợ, chỉ đường); lưu cả tình huống vào Sổ tay.
   - **Hỏi Sokha về câu này**: giải thích từng phần, khi nào dùng, câu tương tự, mẹo nhớ (hiện khi bấm trong thẻ bài học).
6. **Hành trình** — vườn sen lớn dần theo chuỗi ngày học, thống kê 14 ngày qua, tiến độ theo chủ đề, lời nhắn mỗi ngày.
7. **Cài đặt** — khoá Gemini, mô hình, giọng đọc Gemini (30 giọng nam/nữ, mặc định **Sulafat**), **giọng neural Microsoft cho tiếng Khmer** (Sreymom/Piseth, có sẵn 461 câu trong app, tải sẵn về máy một lần), tốc độ đọc, giọng hệ thống, **giọng Khmer offline miễn phí** (tải một lần), tên & mục tiêu, sao lưu / nhập dữ liệu, cài vào màn hình chính, xoá dữ liệu học.

## Giọng đọc tiếng Khmer

Thứ tự ưu tiên khi bấm loa:

1. **Giọng neural Microsoft** (tự nhiên nhất, miễn phí, có sẵn trong app) — **Cài đặt → Nghe & phát âm → Giọng Microsoft neural**.
   - Hai giọng tiếng Khmer: **Sreymom** (nữ, tươi rõ chữ) và **Piseth** (nam, trầm điềm đạm). Đoạn đọc nhại dùng hai giọng cho vai A/B nên nghe như hai người thật nói chuyện.
   - Toàn bộ 390 câu + 132 dòng đọc nhại (441 câu riêng biệt) đã được tạo sẵn cho cả hai giọng bằng kênh Edge TTS của Microsoft (cùng hai giọng `km-KH-SreymomNeural`, `km-KH-PisethNeural`) và đóng gói trong app (`audio/edge/`) — **không cần khoá, không giới hạn lượt**.
   - **Tải sẵn toàn bộ giọng**: bấm một lần để lưu đủ 461 đoạn vào Cache Storage (`sala-tts-v2`); sau đó mọi nút nghe phát tức thì, kể cả khi không có mạng. Có thanh tiến độ, dừng giữa chừng được và lần sau chạy tiếp phần còn lại.
   - Nút **“Đang bật: ưu tiên giọng neural Microsoft”** (mặc định bật) cho phép tắt để Sala dùng lại thứ tự Gemini → offline. Trong mục **Giọng Khmer offline**, dòng ghi chú cũng cho biết đoạn đọc nhại đang dùng giọng nào.
   - Ô **Khoá Azure Speech (không bắt buộc)**: chỉ cần khi muốn Sala tự tạo giọng cho câu mới ngoài 461 câu có sẵn (ví dụ câu do gia sư AI soạn). Khoá chỉ nằm trong `localStorage` trên máy bạn và **không** đi vào tệp sao lưu. Nếu Azure lỗi (sai khoá/vùng, vượt hạn mức, mất mạng), Sala báo một lần rồi tự chuyển sang giọng tiếp theo và tạm nghỉ 5 phút.
   - Tạo lại toàn bộ clip: `node tools/gen-edge-clips.mjs` (cần Python có gói `edge-tts`; bỏ qua clip đã có, thêm `--force` để tạo lại từ đầu).
2. **Giọng Gemini TTS** (khi đã có khoá AI) — 30 giọng con người của Gemini 3.8 Flash TTS (nam/nữ), mặc định **Sulafat** (ấm áp, gần gũi).
   - Trong 12 đoạn đọc nhại, cả đoạn được đọc trong **một lượt hai giọng** (giọng bạn chọn cho vai chính + một giọng khác cho vai còn lại, ví dụ Sulafat & Orus) nên hai nhân vật tách nhau rõ và giọng không bị đổi giữa các câu.
   - Bấm từng dòng hoặc nghe chậm: âm thanh đã lưu được phát lại; dòng mới dùng đúng giọng của nhân vật nói dòng đó.
   - Âm thanh lưu vào Cache Storage (khoá theo mô hình + giọng + nội dung) để nghe lại không tốn lượt và không trộn giọng cũ.
   - **Xem giọng nào còn lượt**: danh sách giọng ghi rõ `· còn lượt` hoặc `· hết lượt hôm nay`. Lượt miễn phí của Gemini tính **theo mô hình** (2 mô hình: `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`) và dùng chung cho cả 30 giọng — đổi giọng không thêm lượt, nhưng Sala tự thử mô hình còn lượt trước. Ngay dưới ô chọn giọng có bảng trạng thái từng mô hình và nút **Kiểm tra lượt còn lại** (gửi một câu chào ngắn tới từng mô hình; câu đó được lưu cache nên không phí). Trạng thái lưu trong `localStorage` (`sala_tts_quota_v1`) theo ngày, tự đặt lại sang ngày mới.
3. **Giọng Khmer offline** (miễn phí, không giới hạn lượt) — bật trong **Cài đặt → Nghe & phát âm → Tải giọng offline (~124 MB)**.
   - Mô hình VITS `sengtha/khmer-tts-female-v2` (CC BY-SA 4.0) chạy ngay trong trình duyệt bằng onnxruntime-web (WebAssembly, 1 luồng) trong Web Worker; phần xử lý chữ Khmer, đọc số và chia câu tham khảo ứng dụng iAny (Apache-2.0).
   - Tải một lần, lưu trong Cache Storage (`sala-local-tts-v1`); sau đó đọc được **cả khi không có mạng** và **không cần khoá Gemini**.
   - **Dùng cho Đọc nhại**: khi đã tải giọng offline (và chưa bật giọng Azure), mục Đọc nhại (Nghe cả đoạn, Nghe chậm, chạm từng dòng, Nhại theo) **ưu tiên giọng offline** để không tốn lượt Gemini — đổi được bằng nút **“Đang bật: Đọc nhại dùng giọng offline”** trong Cài đặt (mặc định bật).
   - Khi giọng Gemini hết lượt trong ngày (hoặc chưa có khoá), Sala tự chuyển sang giọng offline trong khoảng 10 phút trước khi thử lại Gemini; câu đã đọc lưu lại thành WAV nên nghe lại không phải tổng hợp lại.
   - Vì sao khoá Gemini hết lượt nhanh: lượt miễn phí TTS chỉ ~10 lượt/ngày/mô hình (2 mô hình ≈ 20 lượt), và **mỗi lần bấm nghe một câu/dòng là 1 lượt**; “Nghe cả đoạn” bằng hội thoại Gemini tốn 1 lượt, nhưng bấm từng dòng hoặc nghe lại trong bước Nhại theo tốn thêm 1 lượt mỗi dòng (một đoạn 9–13 dòng có thể hết sạch lượt trong ngày). Với giọng offline bật cho Đọc nhại, các thao tác đó không tốn lượt nữa.
   - Chỉ có một giọng nữ: các đoạn đọc nhại offline dùng chung một giọng; chất lượng thấp hơn Gemini (đọc rõ, hơi máy) nhưng đủ nghe để học và nhại.
4. **Giọng Khmer của máy** (Web Speech `km-KH`) nếu thiết bị có cài.
5. **Giọng Google Dịch** (cần mạng) khi không có ba cách trên.

Nguồn mở dùng cho giọng offline: mô hình `https://huggingface.co/sengtha/khmer-tts-female-v2`, cách chạy tham khảo `https://github.com/sengtha/iAny`, runtime `onnxruntime-web` (`https://github.com/microsoft/onnxruntime`).

## Dữ liệu & đồng bộ từ bản cũ

- Dữ liệu học lưu trong `localStorage` của trình duyệt với khoá `sala_state_v1`.
- Lần đầu mở Sala trên máy đã dùng bản Khmer-Flashcard cũ: tiến độ cũ trong `khmer_state` (`results` + `currentDay`) được **tự động chuyển** sang Sala; khoá cũ `khmer_state` được giữ nguyên, không xoá.
- Nút **Sao lưu** tải tệp `sala-sao-luu-YYYY-MM-DD.json` (không gồm khoá Gemini và khoá Azure). **Nhập bản sao lưu** đọc tệp đó để khôi phục.
- Nút **Xoá dữ liệu học** giữ lại khoá AI và giọng đọc, chỉ xoá tiến độ, thẻ, Sổ tay, lịch sử trò chuyện.

## Cài như ứng dụng (PWA)

- Điện thoại: mở trang → trình đơn trình duyệt → **Thêm vào màn hình chính**.
- Máy tính (Chrome/Edge): biểu tượng cài đặt trên thanh địa chỉ, hoặc **Cài đặt → Cài Sala vào máy này**.
- Service worker (`sw.js`) lưu các tệp giao diện để mở nhanh / xem được khi mạng yếu; phần gọi AI và giọng Gemini cần mạng. Riêng giọng offline đã tải thì dùng được khi không có mạng.

## Chạy thử & kiểm thử

Yêu cầu: Node.js 22+ (không cần cài thêm gói nào).

```bash
# Chạy máy chủ tĩnh tại http://127.0.0.1:4175/
npm start
# hoặc đổi cổng: PORT=8080 npm start

# Chạy 110 bài kiểm thử đơn vị
npm test
```

Kiểm tra nhanh trước khi phát hành:

1. `npm test` — tất cả xanh.
2. Mở `http://127.0.0.1:4175/` trên trình duyệt, hoàn tất 4 bước đầu vào, học thử một ngày.
3. Mở DevTools → Application → kiểm tra `manifest.webmanifest`, service worker và `sala_state_v1`.

## Cấu trúc thư mục

```
index.html            Khung trang (chỉ có cấu trúc, không chứa dữ liệu câu)
styles.css            Giao diện "Sala" (giấy gạo, chàm, nghệ, ngọc), có chế độ tối
app.js                Điều khiển giao diện, buổi học, giọng đọc, cài đặt
js/sentences.data.js  390 câu {vi, p, k, g}: 210 câu gốc + 180 câu kinh doanh & cuộc sống
js/passages.data.js   12 đoạn hội thoại đọc nhại (ghép câu theo idx + câu nối)
js/content.js         Chia ngày, nhóm câu, cấp độ, cảnh trò chuyện, tình huống, đoạn đọc nhại, nguồn tham khảo
js/text.js            Tìm kiếm không dấu, so khớp phát âm, ngày tháng
js/store.js           Lưu trữ, chuyển dữ liệu cũ, SRS, thống kê, sao lưu
js/ai.js              Gọi Gemini: trò chuyện, tình huống, giải thích câu
js/tts.js             Gemini TTS → WAV (đơn giọng & hội thoại 2 giọng)
js/azure.js           Giọng neural Microsoft cho tiếng Khmer (khoá Azure tuỳ chọn, SSML, đọc clip đóng gói sẵn, cache)
js/edgeclips.data.js  Danh sách clip đơn (shortHash) của hai giọng, sinh bởi tools/gen-edge-clips.mjs
audio/edge/           Clip MP3 đã tạo sẵn (km-KH-SreymomNeural, km-KH-PisethNeural) — không cần khoá
js/localtts.js        Giọng Khmer offline: tải/nạp model ONNX, chữ Khmer → token, ghép WAV
js/localtts.worker.js Worker chạy VITS ONNX bằng onnxruntime-web (wasm)
js/speech.js          Web Speech + giọng Google Dịch dự phòng, nhận giọng nói
js/quiz.js            Tạo câu hỏi nghe & chọn, chọn câu nhại, chọn câu ôn
js/icons.js           Bộ biểu tượng SVG nét mảnh
sw.js                 Service worker
manifest.webmanifest  Khai báo PWA
server.mjs            Máy chủ tĩnh để chạy thử
icons/                Biểu tượng SVG + PNG 192/512 + apple-touch-icon
tools/                Script Node/Python sinh lại clip giọng Edge TTS (gen-edge-clips.mjs, edge_gen.py)
tests/                Bài kiểm thử (node --test)
```

## Nguồn tham khảo

Chủ đề kinh doanh & cuộc sống và cách ghép đoạn được biên soạn theo khung các tài liệu dạy tiếng Khmer uy tín (cũng hiển thị trong app ở trang **Đọc nhại**):

- **Basic Khmer** — Đại học Michigan State (MSU) Open Books: https://openbooks.lib.msu.edu/basickhmer/
- **FSI Cambodian Basic Course** — Foreign Service Institute: https://www.fsi-language-courses.org/fsi-cambodian-basic-course/
- **Peace Corps Khmer** — Live Lingua: https://www.livelingua.com/peace-corps/
- **Khmer Words for Beginners** — Preply: https://preply.com/en/blog/khmer-words/
- **Khmer Talk School** — câu giao tiếp theo tình huống hằng ngày (tham khảo cách chọn chủ đề; không hiển thị link trong app).

Giọng đọc:
- **Microsoft Edge TTS / Azure Speech** (giọng neural tiếng Khmer `km-KH-SreymomNeural`, `km-KH-PisethNeural`; clip đóng gói sẵn sinh qua kênh Edge TTS miễn phí, khoá Azure Speech F0 tuỳ chọn cho câu mới): https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech · https://github.com/rany2/edge-tts
- **Gemini TTS** (30 giọng, ~10 lượt/ngày/mô hình ở mức miễn phí): https://ai.google.dev/gemini-api/docs/speech-generation
- Giọng offline: https://huggingface.co/sengtha/khmer-tts-female-v2 · https://github.com/sengtha/iAny · https://github.com/microsoft/onnxruntime

## Phát hành lên GitHub Pages

Kho: `https://github.com/TonyHungGemini/khmer-flashcard` (nhánh `main`).

Đưa các tệp mới lên thẳng thư mục gốc của kho (xoá `manifest.json` và bộ biểu tượng base64 cũ), giữ nguyên tên kho vì đường dẫn Pages vẫn là `/khmer-flashcard/`. Sau khi đẩy lên, GitHub Pages tự phục vụ bản mới; người dùng đã cài có thể cần mở lại một hai lần để service worker cập nhật.
