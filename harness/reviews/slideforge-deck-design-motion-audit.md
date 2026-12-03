# Đánh giá SlideForge qua deck Less Is More

Ngày 2/12/2026 · Deck nguồn revision 3 · Mẫu gồm sáu slide tiếng Anh cho bài nói trên lớp, khung 16:9.

## Kết luận

Ưu tiên nâng **cách chọn phương án thiết kế** và **cách kiểm tra bản trình chiếu**. SlideForge đã có scene dùng chung, preview theo revision, theme, font đo theo kích thước, semantic layout và evaluator motion. Deck mẫu cũng đã có timeline và transition. Khoảng cách về chất lượng nằm ở việc hệ thống chấp nhận phương án đầu tiên vừa khung, điểm preflight bỏ lọt những vấn đề thấy rõ khi chiếu, và các trình phát giữ lại những phần motion khác nhau.

Qua sáu ảnh, deck có chữ lớn, lề nhất quán, câu chuyện rõ và hai bố cục so sánh đúng mục đích. Slide 4 có phân cấp tốt nhất. Dải tiến độ, nhãn bài học, logo và footer cùng lặp qua nhiều trang. Hình học mạnh ở trang bìa thiếu một yếu tố xuyên suốt ở các trang còn lại. Các góp ý về thẩm mỹ dưới đây dựa trên ảnh người dùng cung cấp và bối cảnh bài nói trên lớp.

## Soi từng slide

| Slide | Vấn đề quan sát được | Sửa visual và nội dung | Motion đề xuất |
| --- | --- | --- | --- |
| 1 · Less Is More | Các đường và mảng bên trái đi sau chữ. Tên trường xuất hiện trong cụm logo và thông tin môn học. Khối môn học chạm vào vùng lưới minh họa. | Giữ hình học bên phải, dọn nền dưới chữ và đưa thông tin tác giả, môn học về chung lưới với tiêu đề. Nếu rubric yêu cầu đủ nhận diện, đặt chúng trong một cụm gọn. | Tiêu đề đọc được ngay. Fade nhẹ hình bên phải khoảng 300 ms. |
| 2 · Which is easier to read? | Hai ô trung tính là lựa chọn đúng cho câu hỏi A/B. Cụm ô cách khá xa câu hỏi và phần chữ phụ lặp ý. | Đưa hai câu lên gần câu hỏi, giữ cỡ chữ, bề rộng và trọng lượng hai phương án ngang nhau. Chuyển lời dẫn sang notes nếu người nói đã giải thích. | Hiện A/B cùng lúc, dừng để khán giả chọn. Nếu cần giải thích kết quả, bấm một lần để làm nổi B. |
| 3 · Too much. Too fast. | Hai nguyên nhân và một phản hồi có cùng trọng lượng thị giác. Dòng đỏ nêu bài học trước khi kể câu chuyện. | Dẫn theo nhịp chuẩn bị quá nhiều → nói quá nhanh → lời góp ý. Dùng một họ icon và một màu nhấn ở lời góp ý hoặc kết luận. | Hiện nguyên nhân đầu, bấm cho nguyên nhân thứ hai, bấm cho lời góp ý và bài học. |
| 4 · One task at a time | “Homework first” đã đủ mạnh. Icon sách đứng giữa hai vùng, phần mô tả từng dòng chờ kéo sự chú ý sang cột phụ. | Đưa icon sát “Homework first” hoặc bỏ icon. Rút cột phụ về tên các việc, đưa chi tiết khi nào làm vào notes nếu không cần chiếu. | Hiện việc chính ngay. Hiện danh sách chờ như một nhóm hoặc giữ cả trang tĩnh. |
| 5 · Keep what matters | Ví dụ trước/sau rõ. Phía sau có cùng lúc viền đỏ, nhãn đỏ, icon và mũi tên. Ba lớp chữ phía trên kéo dài thời gian vào ví dụ. | Giữ một tín hiệu nhấn mạnh cho câu rút gọn. Đưa ví dụ lên gần tiêu đề và đọc phần giải thích bằng notes. | Cho đọc câu dài trước, bấm một lần để hiện câu ngắn. Mũi tên và câu ngắn xuất hiện cùng nhau. |
| 6 · Do less. Do it better. | Câu chốt đã đủ lớn. “KEY TAKEAWAY”, footer dài và câu phụ trải gần hết chiều ngang làm loãng đoạn kết. | Giữ headline và một câu hành động, chẳng hạn “Finish one task. Present one idea.” nếu được phép sửa câu chữ. Có thể lặp lại một chi tiết hình học từ bìa. | Fade khi sang trang, giữ câu chốt trên màn hình. |

Deck này chỉ cần một bộ nhận diện gọn và một ngữ pháp motion ổn định. Cấu hình đề xuất khi dựng lại là cut cho phần lớn slide, fade 300–400 ms ở một hoặc hai điểm đổi nhịp, dùng click build khi khán giả cần đọc, suy nghĩ hoặc theo thứ tự. Đây là nhịp đề xuất cho bài nói này, có thể điều chỉnh khi tập nói.

## Kiểm tra engine và preflight

| Phát hiện | Bằng chứng | Nâng cấp đề xuất và tiêu chí nghiệm thu |
| --- | --- | --- |
| **P0 · Điểm cao che khuất việc duyệt thiết kế.** | Deck revision 3 đạt **100/100**, `ready: true`, 0 cảnh báo và `heuristic-unreviewed`. Điểm brand dựa một phần vào sự hiện diện của cấu hình, điểm export dựa vào vài tín hiệu từ scene. Những điểm này không đo được độ nhiễu giữa nền ảnh và chữ hay kết quả ở trình phát. | Hiển thị riêng trạng thái hợp lệ, kết quả review qua ảnh và fidelity của từng bản xuất. Dùng cặp ảnh A/B để hiệu chỉnh rubric cho nền đằng sau chữ, vùng nhận diện cạnh tranh với nội dung và cụm trang có cùng nhịp. Giữ đánh giá bằng mắt cho các quyết định như khoảng trắng có chủ ý. [Rubric và trạng thái preflight](../../packages/quality/src/audit.ts#L719) |
| **P1 · Bộ chọn layout dừng ở phương án hợp lệ đầu tiên.** | `generateOffline` xếp hạng theo cấu trúc outline, thử đến khi `checkDraftSlide` trả về SHA của SVG rồi lưu. Check này kiểm dữ liệu, hình học và chữ bị cắt. Thử một outline tiếng Việt ba slide nội dung và một bìa, kết quả vẫn `created` với cảnh báo lặp template và bố cục, cùng thông báo thiếu notes. | Với slide có nhiều cách diễn đạt, render tối đa 2–3 ứng viên qua cùng scene compiler, loại lỗi hình học, rồi chọn theo quan hệ nội dung, độ đọc được và nhịp toàn deck. Trả về lý do chọn trong trace. Kiểm tra cùng brief tiếng Việt và tiếng Anh, giữ số slide, dữ liệu, title lock và tính xác định. [Bộ chọn](../../packages/agent/src/index.ts#L267) · [Kiểm tra ứng viên](../../packages/service/src/index.ts#L446) |
| **P1 · Repair có thể đánh giá trong bối cảnh khác với render thật.** | Đọc mã cho thấy `repairSlideOffline` gọi `inspectQuality(slide, locale)` cho hiện trạng và ứng viên. Kiểm tra deck thật truyền thêm bản địa hóa, theme, Slide Master, vị trí và context dữ liệu. Đây là chênh lệch đường gọi. Chưa tái hiện một lần repair làm hỏng chính deck mẫu. | Cho repair dùng chính context của snapshot cần sửa và preview command thật trước khi apply. Thêm fixture có title tiếng Việt dài, font/theme khác mặc định và master đang bật. Kết quả preview, save và reopen phải cùng bố cục, giữ locks và notes. [Repair](../../packages/agent/src/repair.ts#L27) · [Validate với context](../../packages/service/src/index.ts#L391) |
| **P2 · Bố cục có điểm neo cố định.** | Layout có đo dòng, song vẫn dùng nhiều mốc theo loại trang. Ảnh slide 2 cho thấy đầu đề và cặp câu ở hai vùng rời nhau. Chưa cô lập được nguyên nhân riêng của template này qua thử nghiệm tham số. | Bổ sung ứng viên nén nhịp dọc cho dạng hỏi/đáp, kết hợp chiều cao chữ đo được với trọng tâm thị giác, thay đổi trong layout hiện có. Đánh giá cả nội dung rất ngắn, dài và song ngữ ở khung 1920×1080 lẫn kích cỡ trình chiếu nhỏ hơn. [Layout](../../packages/layout/src/index.ts#L10) |

## Kiểm tra brainstorm và skill

- Skill đang có sườn tốt về brief, nhịp câu chuyện, `SlideIntent`, preview ứng viên và vòng render. Chỗ cần sửa là yêu cầu xác nhận blueprint theo ngưỡng số slide và ba hướng dẫn soạn chưa thống nhất gồm 5 lượt, 10 giai đoạn và skeleton placeholder. Với brief rõ hoặc người dùng giao quyền chọn, chạy một luồng duy nhất từ brief đến bản nháp. Chỉ hỏi cho dữ kiện bắt buộc như rubric, nội dung khóa hoặc deadline ảnh hưởng đến đầu ra. [.agents slide-authoring](../../.agents/skills/slide-authoring/SKILL.md#L15) · [Presentation planning](../../.agents/skills/slide-authoring/presentation-planning.md)
- Thêm ba trường vào blueprint ngay ở skill hiện có trước khi mở rộng schema gồm **mục đích của slide**, **khán giả thấy gì sau mỗi lần bấm**, và **hiệu ứng nào phải giữ ở đích xuất**. Mỗi slide cần một ý, một quan hệ thị giác và notes cho nội dung nói. Chỉ render nhiều ứng viên ở các trang chưa rõ cách kể hoặc có rủi ro đọc khó. Thêm một ví dụ hoàn chỉnh từ poll trung tính đến proof với `update_motion`, preview và kiểm tra trên viewer.
- Giữ quick reference dùng cho tra cứu. Eval skill nên kiểm đầu ra từ brief và asset giống nhau, dùng ảnh A/B ẩn tên phương án, so sánh ý chính, thứ tự đọc, độ rõ khi chiếu và replay. Bộ eval hiện hành có giá trị về tính xác định, giữ dữ liệu và các đường lỗi. Bổ sung đánh giá art direction giúp tách deck hợp lệ khỏi deck được chọn để trình bày. [Eval hiện có](../../tests/eval/offline-agent.test.mjs)

## Kiểm tra animation, transition và xuất file

**Native và Studio.** Deck có **47 tracks** trên sáu slide, transition theo thứ tự fade, fade, push, push, wipe, fade. Cả sáu slide có notes. Chỉ slide 3 có hai click build, các slide còn lại có một stage tự động khi vào. Bộ motion unit test và E2E Presenter đã qua. E2E Presenter dùng fixture của repo, còn kiểm tra số track và stage lấy trực tiếp từ deck mẫu.

**HTML.** Artifacts mở offline trong Chromium. Điều hướng bàn phím, lùi và Home hoạt động. Có transition khi chuyển slide, với reduced motion thì bỏ transition và vẫn giữ đủ hai lần bấm. Hai lần bấm trên slide 3 đổi ảnh ngay. Năm slide còn lại có một frame trạng thái. Bản export thử từ chính revision này báo `HTML_SAMPLED_STAGE_PLAYBACK` và `HTML_SAMPLED_TRANSITIONS`. Đây là chênh lệch cụ thể với mục tiêu phát motion đầy đủ trong offline player. [Player HTML](../../packages/exporter/src/rendered.ts#L46) · [Phạm vi sản phẩm](../../docs/PRODUCT.md)

**PPTX.** Sáu trang có timing và transition trong XML. PowerPoint desktop 16.0 mở được file và nhận hiệu ứng native trên cả sáu trang. Slide 3 chạy từ 0/2 đến 1/2, 2/2, sang slide 4 rồi có thể quay lại phát build đầu. Trong một lần thử gửi lệnh ngay khi click index đổi, lệnh tiếp theo chưa đưa sang slide 4. Lần chạy có khoảng chờ mỗi thao tác hoàn thành đúng chuỗi. Kết quả xác nhận đường phát và số build, chưa đo pixel hoặc easing theo từng frame. Bản xuất lại báo track rơi về tĩnh, font chưa nhúng và tốc độ transition xấp xỉ. [Timing và transition native](../../packages/exporter/src/pptx.ts#L260) · [Chẩn đoán fidelity](../../packages/exporter/src/structured.ts)

**PDF và PNG.** Dùng làm bản đọc và duyệt bố cục tĩnh. Cần kiểm từng key state trên trình phát nếu thứ tự xuất hiện mang ý nghĩa. [Hợp đồng export](../../docs/EXPORT.md)

**Thứ tự nâng cấp motion**

1. **P0 · Phát theo timeline thật trong HTML.** Dùng dữ liệu đã validate và evaluator hoặc cùng đầu ra timeline của Studio. Bắt đầu với entrance/fade và click group. Kiểm start/mid/end, click nhanh, lùi, replay, offline và reduced motion. Tránh tải thêm runtime bên ngoài hoặc tạo nhánh định nghĩa timing riêng.
2. **P0 · Báo fidelity ở cấp slide, stage và target.** Hiển thị trước khi xuất phần nào giữ được, phần nào xấp xỉ hoặc thành tĩnh. Ví dụ người dùng cần thấy “Slide 3, lần bấm 2: nhóm lời góp ý giữ fade, chuyển động đi lên thành tĩnh”. Đối chiếu cảnh báo với replay trong Chromium và desktop PowerPoint. [Hợp đồng fidelity](../../docs/EXPORT.md)
3. **P1 · Tạo preset theo mục đích.** Chọn `none`, reveal tuần tự, nhấn kết luận hoặc before/after theo blueprint. Dùng ID semantic ổn định, giữ chrome tĩnh, ưu tiên 1–3 nhóm có ý nghĩa. Chỉ áp dụng tự động khi brief yêu cầu hoặc đã chọn preset. Một lần chạy thử `generateOffline` tạo đúng deck nhưng có 0 track và 0 transition. Hiện cần tạo timeline qua thao tác riêng. [Generation](../../packages/agent/src/index.ts#L226) · [Hợp đồng timeline](../../docs/MOTION.md)

## Quy trình dựng một deck chuyên nghiệp bằng SlideForge hiện tại

1. **Chốt brief.** Xác định người xem cần hiểu hoặc làm gì, thời lượng, ngôn ngữ, nội dung khóa và trình phát đích. Tách điều bắt buộc trên màn hình khỏi lời giải thích trong notes.
2. **Lập storyboard.** Với mẫu này, dùng một câu hỏi → câu chuyện → một cách học → ví dụ sửa slide → câu chốt. Đặt một mục tiêu, layout, nguồn và cue trình bày cho từng trang.
3. **Chọn hướng thị giác.** Một theme, lề nhất quán, một màu nhấn nội dung. Dùng master mức tối thiểu theo rubric. Chọn hình vì nó giúp hiểu ý, giữ chữ và các đối tượng cần sửa ở dạng editable.
4. **Dựng và so sánh ảnh sớm.** Preview 2 phương án cho bìa, slide kể chuyện và ví dụ trước/sau. Xem thumbnail cả deck để đọc nhịp, mở ảnh tại kích thước chiếu để kiểm chữ, khoảng cách và hướng đọc. Sau đó chạy preflight ở revision sẽ xuất.
5. **Biên đạo phần bấm.** Trên mỗi slide, xác định khán giả đọc gì ngay, bước nào cần chờ người nói và bước nào cần kích hoạt. Dùng Studio để tập đầy đủ. Với PPTX, chạy slideshow từ chính file nộp trên PowerPoint. Với HTML, kiểm xem stage snapshot có đủ cho bài trình bày.
6. **Giao bản có thể sửa và bản trình chiếu đã thử.** Giữ `.slideforge` làm nguồn. Chọn PPTX khi cần chỉnh sửa hoặc trình chiếu bằng PowerPoint, PDF khi nộp tĩnh, HTML khi cần bản xem offline và chấp nhận fidelity đã xác minh.

## Bằng chứng và phạm vi

- Checkout kiểm tra tại `038bea0`, cùng các chỉnh sửa skill/MCP/catalog đã hiện diện trong worktree. `node scripts/preflight.mjs`, `node scripts/audit-kit.mjs`, `pnpm typecheck`, `pnpm lint` và `pnpm build` đều thoát 0. Build có cảnh báo annotation từ Zod.
- Chạy chung architecture, motion, skill contracts, export format và offline agent bằng `node --test` đạt 26/26. `pnpm test:mcp` đạt 5/5 và `pnpm test:presenter` đạt 1/1.
- HTML được kiểm offline ở 1280×720 bằng Chromium với hai chế độ motion. PowerPoint desktop được kiểm bằng Presentations API và SlideShowView. SHA-256 của file PPTX được kiểm là `a99b0c6c6ed2e3e1dcc6bd7a333650ab21955423bfcc52908cd2aeae160089ef`. SHA-256 của HTML là `50e78e1825810a621d16e3436572c6895f4b85f5c4cbeb54cce6ff1424267a48`.
- Cuộc kiểm tra có phạm vi chẩn đoán và đề xuất. Chưa có bản thiết kế lại, thay đổi engine, đối chiếu frame-by-frame giữa các viewer, hoặc kiểm thử phát hành toàn bộ từ clean checkout. Khi triển khai, slice đầu tiên có thể dùng slide 3 làm fixture cho MOT-05, MOT-06 và EXP-03, sau đó thêm đối chứng thiết kế cho DES-01 và luồng chọn ứng viên cho AGT-01/02.
