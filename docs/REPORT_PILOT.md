# Pilot báo cáo định kỳ / Recurring-report pilot

**Trạng thái** · Chờ tuyển người và có sự đồng ý. Dữ liệu deck demo luôn là tổng hợp.

Tuyển 5 người đang nhận số liệu định kỳ trong Excel và tự cập nhật PPTX có ít nhất ba trang dùng chung bộ số. Mỗi người cần có một kỳ gần nhất để lấy baseline và một kỳ tiếp theo để đo tự quay lại. Xin đồng ý trước khi liên hệ, quan sát hoặc ghi số liệu. Dùng mã P01–P05, giữ tệp dữ liệu và deck tại máy của người tham gia. Chỉ ghi chỉ số được đồng ý chia sẻ.

1. Dùng một kỳ có deck và dữ liệu của chính người tham gia. Bắt đầu bấm giờ khi họ nhận tệp số mới, kể cả thời gian chuẩn hóa cột. Dừng khi PPTX đã qua danh sách kiểm chất lượng. Cho làm một lượt bằng Excel và PowerPoint như thường lệ. Đo baseline quan sát được và ghi rõ kỳ, số slide, nguồn dữ liệu, loại thao tác. Nếu tái hiện kỳ cũ, ghi là tái hiện và dùng bộ slide kỳ liền kề có độ phức tạp tương đương cho SlideForge.
2. Cho người tham gia dùng hướng dẫn thử nghiệm. Sau bước tìm demo, cho họ thực hiện cùng công việc trên bộ báo cáo thật tại máy của họ. Đo bằng cùng mốc thời gian và danh sách kiểm. Tách thời gian cài đặt khỏi thời gian cập nhật báo cáo và ghi riêng. Người quan sát chỉ can thiệp khi được hỏi hoặc sau khi đã ghi một lần mắc kẹt.
3. Ở kỳ tiếp theo, kiểm tra người tham gia có tự mở SlideForge, cập nhật và xuất deck trước khi được hướng dẫn lại hay không. Ghi ngày, kênh ghi nhận và mức trợ giúp. Trường hợp rút lui hoặc không tới kỳ vẫn nằm trong mẫu số năm người.

Danh sách kiểm đầu ra gồm số slide dự kiến, tổng và từng điểm mẫu khớp Excel, kết luận phản ánh số mới hoặc có lý do giữ lại, ghi chú có mặt nếu cần, bố cục đọc được và biểu đồ hỗ trợ sửa được trong PowerPoint. Đếm vị trí sửa tay riêng theo đối tượng slide. Phân loại lỗi dữ liệu, lỗi kết luận và lỗi trình bày. Chấm trợ giúp theo thang 0 tự làm, 1 tra hướng dẫn, 2 cần chỉ bước, 3 người quan sát thao tác.

| Mã | Kỳ và số slide | Baseline phút | SlideForge phút | Cài đặt phút | Vị trí sửa tay trước/sau | Lỗi trước/sau | Trợ giúp | Đầu ra đạt | Tự quay lại và ngày | Lý do bỏ dở |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: | --- | --- | --- |
| P01 | | | | | | | | | | |
| P02 | | | | | | | | | | |
| P03 | | | | | | | | | | |
| P04 | | | | | | | | | | |
| P05 | | | | | | | | | | |

Mức giảm theo người = `100 × (phút baseline − phút SlideForge) / phút baseline`. Lấy trung vị trên các cặp đủ phút, baseline dương và cả hai đầu ra đạt. Luôn báo `n/5` cặp hợp lệ, số ca bỏ dở và lý do. Tiêu chí đề xuất đạt khi có ít nhất 3/5 người tự quay lại và trung vị giảm từ 30% trở lên, kèm kết quả chất lượng. Báo riêng diễn tập bằng dữ liệu mẫu. Diễn tập có thể kiểm quy trình đo, và cần ghi rõ thời gian riêng của lượt thử cũng như baseline còn thiếu nếu chưa thực hiện.

Diễn tập Windows đã dùng cùng hai kỳ của demo. Bài kiểm tra trình duyệt ghi số thao tác và thời gian đến khi kiểm xong PPTX. Lệnh `scripts/report-pilot-rehearsal.ps1` cập nhật thủ công từng đối tượng qua API Office theo kịch bản, mở lại file và ghi thời gian đến lúc lưu. Các số này đo hai luồng tự động hóa trên máy thử, với hai mốc dừng được ghi riêng. Baseline do người tham gia thực hiện và tỷ lệ quay lại vẫn chờ pilot.
