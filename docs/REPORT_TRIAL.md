# Dùng thử báo cáo theo kỳ / Monthly report trial

## Tiếng Việt

Trên Windows, cần Node.js 22.18+ và pnpm 10.29.2. Cài thư viện một lần bằng `pnpm install --frozen-lockfile`. Từ thư mục dự án, chạy `scripts\start-report-trial.cmd`. Launcher mở deck mẫu tháng 11 và dùng cơ sở dữ liệu riêng trong `artifacts/report-demo/trial.sqlite`. Giữ cửa sổ lệnh mở trong lúc dùng Studio. PowerPoint chỉ cần cho bước mở và kiểm tra PPTX.

1. Mở **Dữ liệu báo cáo**, nhập tên deck tháng 12 và chọn **Tạo bản sao cho kỳ mới**.
2. Trên bản sao, mở **Dữ liệu báo cáo**, chọn `fixtures/public/report-demo/december.csv`, đổi **Kỳ trước** thành **Tháng 11** và **Kỳ này** thành **Tháng 12**. Xem trước. Kiểm tra biểu đồ, bảng và KPI. Tổng giảm từ 120 xuống 90 triệu đồng, Huế có giá trị 0.
3. Chọn **Áp dụng và lưu dữ liệu báo cáo**. Đối chiếu hai tổng trong cảnh báo, rồi dùng tiêu đề tiếng Việt đề xuất hoặc tự viết. Có thể chủ động giữ tiêu đề sau khi rà.
4. Mở lại deck tháng 12. Chọn **Xuất**, định dạng **PPTX**, bật phần ghi chú nếu cần và tải file cùng báo cáo fidelity. Mở PPTX trong PowerPoint, bấm biểu đồ và dùng **Edit Data** để sửa bản sao thử.

Nếu cột đổi tên, chọn tên mới trong ô ánh xạ rồi xem trước lại. Kiểm tra mã hóa UTF-8, khóa dòng trùng, ô giá trị số và dấu phân tách nếu preview báo lỗi. Ô trống của nguồn bảng giữ nguyên trạng thái trống. Biểu đồ và KPI hàng đơn yêu cầu giá trị số, còn cột kỳ đối chiếu bị thiếu sẽ tạo cảnh báo riêng. Khi Studio báo revision mới, mở lại deck, chọn lại tệp và xem trước. Nếu cổng 4173 đã được dùng, đặt `SLIDEFORGE_PORT` sang cổng khác rồi chạy lại. `pnpm build` cập nhật bản build.

## English

On Windows, install Node.js 22.18+ and pnpm 10.29.2, then run `pnpm install --frozen-lockfile` once. Run `scripts\start-report-trial.cmd` from the project folder. Keep its window open. The launcher opens the November sample and uses a separate database in `artifacts/report-demo/trial.sqlite`. PowerPoint is only needed to inspect the exported file.

1. In **Report data**, enter a December presentation name and select **Make a period copy**.
2. In the copy, choose `fixtures/public/report-demo/december.csv` and change **Previous period** to **November** and **Current period** to **December**. Preview the changes. The chart, table, and KPI update from the same file. The total falls from 120 to 90 million VND, with a genuine zero for Huế.
3. Apply the report data. Compare the totals and use the suggested title or write your own. Use **Keep this title** after explicitly reviewing a title you wish to retain.
4. Reopen the December deck and download **PPTX** plus the fidelity report from **Export**. Include speaker notes if desired. In PowerPoint, select the chart and use **Edit Data** on a trial copy.

If a column was renamed, select its new name and preview again. For parse errors, check UTF-8, duplicate row keys, numeric cells, and delimiters. Reopen and repeat the preview after a revision conflict. Set `SLIDEFORGE_PORT` to a different port if 4173 is occupied. Run `pnpm build` to refresh the build. The exported chart has an embedded workbook. The next CSV refresh happens in SlideForge.

## Reproduce / Tái hiện

```powershell
pnpm build
pnpm demo:report
pnpm exec playwright test tests/e2e/report-source.spec.mjs
powershell.exe -NoProfile -File scripts/report-office-edit.ps1
powershell.exe -NoProfile -File scripts/report-pilot-rehearsal.ps1
```

The tests write the November native deck and PPTX, December PPTX, fidelity JSON, and Studio screenshots under `artifacts/report-demo`. The optional Windows Office check uses the installed Microsoft PowerPoint and Excel apps to edit a disposable copy, then validates the saved chart and workbook. The Office rehearsal applies the same December CSV to a November PPTX using four separate Office edits.
