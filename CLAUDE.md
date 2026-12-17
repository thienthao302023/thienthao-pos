# Ghi chú cho Claude – App bán hàng Phụ tùng Thiên Thảo

POS một file `index.html` trên GitHub Pages, dữ liệu Supabase (gói miễn phí). Trả lời chủ tiệm bằng tiếng Việt, dễ hiểu, ít từ kỹ thuật. Ngày ghi trong ngoặc = ngày chủ tiệm chốt. File này giữ NGẮN: chỉ ghi quy tắc + tên hàm cần biết, không ghi lịch sử (đã có trong commit).

## Quy tắc bắt buộc

1. **Egress Supabase** (5 GB/tháng): mọi thay đổi tự kiểm có tốn egress không; CHỈ báo khi có tốn (ước lượng + cách rẻ hơn để chọn).
2. Không tải toàn bộ bảng lớn khi kiểm tra (vd `gia_de_xuat` ~55.000 dòng).
3. Thay đổi dữ liệu hàng loạt (xóa, đổi tên, kết sổ…) phải hỏi trước.
4. Trước khi sửa: `git pull`; sửa xong chạy thử rồi mới đẩy lên. Sửa xong ghi ngắn vào file này.
5. Icon: chỉ line icon trong bảng `IC` (`ii`/`io`/`ico`), KHÔNG emoji. Toast/dòng trạng thái thì không icon.
6. Nút ẩn/hiện giá gốc / tiền lời CHỈ icon con mắt, không chữ (`io`, có `aria-label`). Nút ẩn/hiện (con mắt, Lịch sử, Giá gốc, Giá gần đây, tiền lời…) MẶC ĐỊNH ẨN mỗi lần mở bảng; `closeM` trả `ui.hs`, `ui.pf`, `ui.eye` về ẩn.
7. Enter = Lưu/Xác nhận ở mọi bảng (`OKRX`, chỉ nút chính có chữ Lưu/Xác nhận/Đồng ý/Thêm/Xong/Áp dụng/Tạo/Đặt/Cập nhật/Tiếp – không In/Trả/Xóa); hộp hỏi (tiêu đề có "?") Enter bấm nút cuối. Trừ màn In tem (`#pq_*`, nút `pq…`/`pt…`) vì súng bắn mã gửi Enter. Ô ghi chú luôn là `<textarea class="nt">` (Shift+Enter xuống dòng), hiển thị `.ntx` (pre-line); tem gộp dòng (`withNote`).
8. Mọi thao tác ghi dữ liệu phải `logAct` (Nợ NCC `k:'ncc'` + `ref`; cài đặt `k:'cfg'`). Xóa nhật ký cũ: `A.logclr`, cfg `logcut` (`LOGCUT`).
9. Xóa gì cũng phải xác nhận: xóa nhỏ = bấm 2 lần (`armDel`, 4 giây tự huỷ); xóa quan trọng = hộp thoại.
10. Không gì nằm dưới thanh trạng thái: mép trên luôn dùng `var(--sat)`, không viết thẳng `env(safe-area-inset-top)`. APK cũ (UA `TTPOSApp` không có `TTIns`) → `--sat:40px`.
11. **Tiết kiệm token**: `index.html` ~330 KB (~100.000 token) — KHÔNG đọc cả file. Dùng `grep -n` tìm tên hàm/mục (tên có trong file này) rồi chỉ đọc đoạn quanh đó (vài chục–vài trăm dòng). Sửa bằng thay đoạn nhỏ, không viết lại cả file. Trả lời ngắn, không giải thích dài nếu chủ tiệm không hỏi.
12. (17/12/2026) Mọi sửa đổi phải kiểm tra trên CẢ 4 bản: web Android (Chrome), app Android (WebView `TTPOSApp`), app PC (Electron `TTPOSDesktop`), trình duyệt iOS (Safari). Chú ý khác biệt: iOS bấm nút KHÔNG làm ô nhập mất chọn (không có `change`), không tự mở bàn phím khi `focus()` ngoài thao tác bấm; Android dễ mất ký tự nếu vẽ lại ô đang gõ. Không thử thật được bản nào → báo rõ.

## Đồng bộ dữ liệu (đừng làm hỏng)

- Bảng `docs` (`coll`, `id`, `data`, `ts`, `updated_at`). coll: `it` hàng, `inv` hóa đơn, `carts`, `log`, `cfg`, `ncc`, `nccg`, `nh`.
- Lưu sẵn IndexedDB; mở app chỉ tải phần mới (`updated_at`, lùi 15 phút), tải toàn bộ tối đa 6 tiếng/lần; `carts`, `cfg` luôn tải đủ.
- Đơn bị xóa/gộp ở máy khác nhận biết qua `log` (`logPrune`, chạy khi nạp nhật ký VÀ nạp hóa đơn; chỉ bỏ đơn có `invLastT` ≤ thời gian log). Xóa hàng loạt/khôi phục → `bumpEpoch()`.
- Lệnh ghi qua hàng đợi `tt_wq` (tự gửi lại).
- Đếm egress ước tính: `egFetch`/`EgWS` → localStorage `tt_eg` → cfg `eg.<máy>`; mốc nhập tay cfg `egbase`. KHÔNG đưa chìa khóa quản trị Supabase vào trang.

## Tài khoản, phiên, giao diện

- Ghi nhớ đăng nhập: localStorage `lg_e`, `lg_p` (base64, không bảo mật), `lg_r`; thoát không xóa.
- Phiên: cfg `ses.<tt_dev>`; xóa máy phải gõ mật khẩu, `kick:true` + `signOut({scope:'others'})`. Hàm `A.ses*` phải đặt SAU khai báo `A` (đặt sớm → trắng trang).
- Quản lý tài khoản (chỉ `OWN`): Edge Function `admin-users` (`supabase/functions/admin-users/index.ts`, dùng service role trên máy chủ, kiểm `OWNERS`). Thêm chủ: sửa cả `OWN` lẫn `OWNERS`.
- Tab chính luôn vào tab con đầu tiên trong `GRP`. Tab bảo mật: `SET.lock`, mặc định `LOCK0`, mở theo nhóm (`privKey`).
- iOS popup giật: `touchmove` trong `#modal` chỉ cho vuốt phần tử cuộn được. (17/12/2026) PC: `wheel` trong `#modal` cùng quy tắc (bảng ngắn lăn chuột không cuộn nền; Ctrl+lăn giữ nguyên).
- (17/12/2026) Thông báo + ô chọn theo mẫu A chủ tiệm chọn: KHÔNG dùng `confirm`/`alert` của máy → `await askOk(tiêu đề, dòng phụ, chữ nút, icon)` (lớp `#pop`, trên `#modal`); `<select>` giữ trong trang nhưng chạm/bấm mở bảng giữa màn hình `selOpen` (tiêu đề = `<label>` ngay trước ô hoặc `aria-label`; dòng "tên · giờ · tiền đ" tự tách 2 dòng + tiền bên phải), chọn → phát `change`; `popClose`. Hộp hỏi `M()` tiêu đề có "?" mà không có ô nhập/danh sách tự thêm lớp `.mq` (giữa, nút to). Esc đóng, Enter đồng ý (trừ màn In tem), nút Quay lại đóng `#pop` trước.
- (17/12/2026) Kiểu giao diện `SKINS` (Mặc định + 10 kiểu: g1, g4, dm, xd, navy, tpc, tương phản cao nền tối hcg/hcb/hcr/hcc; đã xóa g2, g3, kem, pas, reu, cam, vang, sep). Máy lưu kiểu đã xóa → tự về Mặc định (ngay sau `saveSet`). Kính (`data-glass`, trừ `dm`): bảng nổi/hộp hỏi/ô chọn/ô nhập cũng trong suốt; `.mb` KHÔNG `backdrop-filter` (lồng với `.ihd`/`.ibot` dính bị lỗi vẽ), làm mờ nền bằng `#modal::before`. Tab Kho giao diện bình thường như tab khác (đã bỏ `body.vkho` nền sọc), riêng dòng hàng `#main .row.kh` viền đỏ đậm.
- Cài đặt giao diện lưu `tt_set` từng máy. Tab Cần sửa có mục "Có ghi chú" (`gc`).
- (16/12/2026) MỌI ô tìm kiếm dùng chung cách của tab Hàng: `phr(q)` + `hit(chuỗi đã nrm, gộp khoảng trắng)` = đúng cụm, ở vị trí nào cũng được, không dấu, không hoa/thường (Hàng, Kho, Cần sửa, Hóa đơn/Chờ xử lý `fi`, Nhật ký, Đã bán, gợi ý tên khách, Thêm sản phẩm, In tem `pqFind`). Thêm ô tìm mới → dùng `phr`/`hit`.
- (16/12/2026) Quét camera (`scanModal`, `scanCfg`, `scanFilter`): CHỈ đọc QR, CODE128, CODE39 — chủ tiệm chốt chỉ cần QR, tem 35×22 (CODE128; mã tự sinh `genCode` = 13 số ngẫu nhiên; app KHÔNG còn gì về EAN-13 — chủ tiệm chốt 17/12/2026), tem hãng (Honda/Yamaha CODE39, SYM CODE128); `scanItem` CHỈ khớp đúng y mã vạch (KHÔNG bỏ dấu gạch/"00": Honda có gạch = hàng Thái, không gạch = hàng VN, là 2 hàng khác nhau); mã vạch phải đọc trùng liên tiếp (cách < 1,5s): có trong kho 2 lần, mã lạ hoặc CODE39 3 lần, mã lạ < 4 ký tự bỏ. Nút Bật đèn (`#rt`, góc trên phải khung camera, `A.torch` ra lệnh thẳng cho track, `scnCam`) chỉ hiện khi camera có đèn; (17/12/2026) màn quét chung (`scnRun` mở/mở lại camera) KHÔNG có chọn camera (chủ tiệm bỏ: Android chỉ cho web thấy cam trước/sau), xin `zoom:true` khi mở (thiếu thì Chrome/WebView không cho zoom; lỗi → mở lại không zoom), nút Khóa nét `#rf` (`A.flock`, manual/single-shot, mở khóa = continuous), thanh zoom `#rz` (mặc định 2× vì máy camera lớn không lấy nét gần); zoom nhớ theo máy ở localStorage `tt_cam` (`CAM`/`camSave`); phần nào máy không cho thì ẩn; không cần build lại APK. Giá gần đây (`recent`) theo mã hoặc đúng tên.

## Hàng, Kho, Nhập hàng

- Nhập hàng (`A.nh`, `nhCost`): giá nhập ≥ giá gốc (hoặc chưa có) → đổi giá gốc; thấp hơn → chỉ ghi; 2 lần liền thấp hơn → giá gốc = giá lớn hơn của 2 lần. Lần nhập gần nhất `ln:{p,ts}`; lịch sử coll `nh` (id `<id hàng>.<ts>`), chỉ tải 30 dòng khi mở. Sửa hàng phải giữ `ln`, `cpx`, `mk`.
- (16/12/2026) Tab Kho có 3 nút lọc `kfChips` (Tất cả / Mới tạo gần đây / Mới sửa gần đây, `ui.kf`, `A.kf`, `khoRecent`): thời điểm lấy từ `hist` món hàng (`itCre` = mục 'Tạo hàng…', `itEd` = lần ghi khác mới nhất), mới nhất ở trên, có ô tìm, dòng hiện "Tạo/Sửa hh:mm dd/mm/yy" (`.ktm`). Không tốn egress.
- Cảnh báo giá (`costWarn`, lớp `.pwn`, KHÔNG `.cw`): gấp ≥5 lần hoặc ≤1/5 → đỏ; trong ngày đã nhập/đổi giá gốc → vàng.
- Tab Kho: sửa nhanh giá gốc → giá bán theo `keepMk` (giữ % làm tròn 500đ, nhớ `mk:{pct,c,p}`; hoặc giữ tiền theo `xm`). Nhãn `mkTag`, `A.kmk`. Gợi ý đổi giá bán khi 3 lần bán gần nhất cùng giá (`sold3`, `A.kcp`, Bỏ qua `A.cpx`).
- (16/12/2026) Sửa/Thêm hàng (`form`) có bảng phụ "Tính từ giá niêm yết" (nút mũi tên `A.nytog`, `ui.ny` nhớ đóng/mở – ngoại lệ quy tắc 6, `nyBox`/`nyCalc`/`nyFit`): 2 trang song song MỌI thiết bị (màn < 640px thêm lớp `.nyn` thu gọn). Ô trống = 0, chỉ giá sau tăng làm tròn 500đ, giá gốc KHÔNG làm tròn (chủ tiệm yêu cầu 16/12/2026): gốc = NY×(1−CK), sau tăng = NY×(1+tăng), % so gốc = sau tăng/gốc − 1; nút `A.nygoc` → `#f_cost`, `A.nypct` → Theo % + `#f_ex`; `A.nyclr` chỉ xóa 3 ô bảng phụ. Số tự tính thấp hơn ô bên trái → chữ đỏ `.nylo` (gốc↔Giá gốc, sau tăng↔Giá bán, %↔% lời hiện tại; `psumSet` gọi `nyCalc`). KHÔNG lưu Supabase (chủ tiệm chốt): chỉ nhớ tạm %CK + %tăng (`ui.nyMem`, `nyMem`); đóng/mở + 2 số % lưu sessionStorage `tt_ny` (`nySave`): tải lại vẫn còn, đóng hẳn tab/app thì mất, mặc định đóng, giá niêm yết chỉ giữ trong bảng đang mở (`ui.nyP`). Phần CK cho thợ: KHÔNG làm (công thức ghi trong chú thích ở `nyBox`). Lớp `.k` đã có sẵn (lưới) → không dùng tên này.
- (16/12/2026) Bảng Sửa/Thêm hàng: dòng đỏ "Mã hàng này đã có: …" (`#w_code`, `A.chk`) bấm được → `A.dupedit` mở Sửa hàng của món trùng mã.
- (16/12/2026) Bảng Sửa/Thêm hàng có giá đề xuất (mẫu C chủ tiệm chọn): chữ `#f_gdx` "Giá đề xuất: **…**" (chữ xám, số đậm, không khung) bên phải nhãn Giá bán (CHỈ ĐỂ XEM, không bấm được — chủ tiệm chốt), dòng Lời/Lỗ thêm `#f_gdcmp` "cao/thấp hơn đề xuất …" (vàng) hoặc "bằng giá đề xuất". `fgdx`/`fgdPaint`/`fgdCmp`, kết quả `ui.fgd`. Sửa hàng tra khi mở; Thêm hàng chỉ tra khi gõ mã (ngừng 450ms, mã ≥4 ký tự) hoặc quét — KHÔNG tra mã tự sinh. Dùng chung `gdx` + bộ nhớ `GDX` (mỗi mã tra 1 lần/phiên, ~1 KB). Không có giá đề xuất → ẩn hết.
- Thêm vào giỏ (`A.add`): nút "Giá gần đây" (`A.adrp`, bấm dòng `A.adpick` = thêm luôn) + nút Giá gốc (con mắt, quy tắc 6), cao 34px, cách 16px. Bảng sửa 1 dòng (`lineEdit`): nút con mắt giá gốc nằm góc phải dòng tên hàng (`.mh` + `.adb`), KHÔNG để cạnh ô Đơn giá (dễ bấm nhầm nút +). Bán dưới giá gốc → icon đỏ `.lw` (`apWarn`, `lineCard`), không lộ giá gốc.

## Hóa đơn, Gộp đơn

- Tiền lời (`A.pf`) → `pfDetail` 4 cột (tên | lời 1 cái | ×SL | tiền), không giá gốc = tạm 30%, lỗ đỏ.
- (17/12/2026) Giá gốc tính lời `lineCost`: giá gốc lưu trên dòng lúc bán; dòng không có (hóa đơn cũ nhập JSON) → giá gốc hiện tại trong kho theo mã; vẫn không có → tạm 30%. KHÔNG ghi giá gốc vào hóa đơn cũ (chủ tiệm chốt).
- Chi tiết hóa đơn: `.ihd` dính trên, `.ibot` dính dưới, cao tối đa 85%. Chân: "In bill" TRÁI, "Đóng" (`.main`, dài) PHẢI. Nút trả chỉ hiện khi bấm "Khách trả" (`ui.pe`). Phần dính dùng nền đặc.
- Đơn đã gửi: icon bút ở góc tiêu đề (`A.iedon`, `ui.ie`) mở chế độ sửa như đơn chờ (sửa dòng, thêm hàng, đổi tên khách) → "Lưu thay đổi"; không có Tách đơn. `ipd` cho phép sửa khi `ui.ie===id`; `closeM`/`ddisc`/`dsaveok` trả `ui.ie` về null. Trạng thái vẫn Đã gửi.
- Bấm "Gửi" (danh sách) hoặc "In bill" (chi tiết) với đơn chờ gửi → hỏi "Chuyển sang đã gửi?" TRƯỚC (`A.billask`): Đã gửi (`A.billyes`, không `refreshInv` để khỏi đọc trạng thái cũ) / Chưa, chỉ in (`A.billno`, `ui.billNo` để `doneShare` không hỏi lại). Đơn đã gửi thì mở In bill luôn.
- Giỏ: `.ccust`, `.cbar` dính. Đơn chờ/đơn đang sửa dùng `lineB` (16/12/2026: 1 hàng lưới tên+mã nhỏ | giá × SL | thành tiền | thùng rác, KHÔNG nút ±, bấm hàng → `lineEdit`), giỏ dùng `lineCard`. "N loại · M cái" (`lnCnt`).
- (16/12/2026) Bấm nền ngoài KHÔNG đóng khi đang mở `lineEdit` (có `#le_p`) hoặc hóa đơn có thay đổi chưa lưu (có nút `dsave`) hoặc bảng Thêm/Sửa hàng (`saveitem`, 17/12/2026 — chỉ đóng bằng Hủy) → bỏ qua im lặng, KHÔNG toast nhắc (chủ tiệm chốt).
- (17/12/2026) Ô Khách trả (`#amt`): gõ → `payLive` ghi thẳng `ui.dr.paid` và chỉ thay `.g3`/`.tbar`/`.pbs`/`.mf` (HTML từ `invHtml`), KHÔNG blur/vẽ lại cả bảng mỗi phím (làm bàn phím Android mất số, mất nút Lưu); `change` chỉ `setPaid` khi số khác bản nháp.
- (17/12/2026) Mở bàn phím ở MỌI bảng (`.kb` CHỈ thêm/bỏ khi bàn phím mở/đóng xong: `kbOff` trên visualViewport resize, `kbUp`/`kbOn`; `focusin` chỉ thêm khi bàn phím đã mở sẵn → bảng dời 1 lần, không giật); bảng trượt mượt .22s tới chỗ mới (`mbMark` trong `fitVV` ghi vị trí cũ, `mbSlide`): bảng nằm sát ngay trên bàn phím (`align-items:flex-end`, cao tối đa 100% vùng nhìn thấy nhờ `fitVV`), ô chỉ cuộn `block:'nearest'`; KHÔNG kéo ô lên đầu, KHÔNG chừa khoảng trống 65vh. App Android: WebView tự co trên bàn phím (`MainActivity`). Ẩn bàn phím mà ô vẫn chọn → `kbOff` bỏ `.kb` ngay + bỏ chọn ô để bảng về giữa.
- Lọc theo tên khách: Hóa đơn `.hcn`/`A.hdcust`/`ui.hc`; Chờ xử lý `ui.cc` (không dòng tổng công nợ).
- Tách đơn (`A.isplit`/`A.isplitok`, `spTargets`, ô `#sp_to`): tách ra đơn mới cùng khách HOẶC vào 1 đơn chờ gửi có sẵn của bất kỳ khách (cùng khách lên đầu); dòng trùng mã+tên+giá thì cộng SL. Khách trả (`paid`) không đổi. Bấm Tách → hộp "Xác nhận tách đơn?" (`A.isplitcf`, nơi nhận lưu `ui.spTo`; Quay lại `A.isplitbk` giữ lựa chọn).
- (17/12/2026) Tách giỏ (nút "Tách giỏ" cạnh tiêu đề Sản phẩm, `A.csplit`/`A.csplitcf`/`A.csplitok`, `ui.cs`, `ui.csTo`, `csSum`/`csQty`): chọn dòng + số lượng → giỏ mới (cùng khách) / giỏ khác / hóa đơn chờ gửi (`spTargets(null,khách)`); trùng mã+tên+giá thì cộng SL; giỏ gốc trống thì xóa giỏ; vào hóa đơn thì ghi `hist` + `logAct`. Giỏ đổi ở máy khác giữa chừng (`csSig`) → bắt chọn lại.
- Gộp đơn: chỉ đơn chờ cùng khách, 2 nhóm `mrgKind` ('du' trả đúng tiền / 'no' còn lại). Nhật ký gộp dựng từ `snaps` (`mrgHtml`). Ghi chú "Trả tiền" chỉ khi đơn không có hàng (`invNote`).

## Nợ NCC (Báo cáo → Nợ NCC, nợ với công ty cung cấp)

- coll `ncc` (~20 dòng, luôn đồng bộ): `{id,name,phone,lay,tra,due,dueNote,…}`; coll `nccg` (ghi chép, id `<cty>.<ts>`) CHỈ tải khi mở 1 công ty; mở thì tính lại tổng (`ncSum`, `ncLoad`).
- Hạn trả theo CÔNG TY `c.due` (`A.ncdue`, nhanh `A.ncdq`); ≤3 ngày vàng, quá hạn đỏ, lên đầu, chấm đỏ (`nccOver`); trả hết → bỏ hạn + ghi chú (`ncPaid`). `dues` (hạn theo từng lần lấy hàng) vẫn được ghi kèm, chỉ dùng tạm khi công ty chưa đặt `due`.
- ĐÃ BỎ (chủ tiệm chọn 16/12/2026 13:5x, quay về như lúc đầu): ô Trả trước khi lấy hàng, hình thức trả Tiền mặt/Chuyển khoản/Cả hai, lịch sử gộp trả trước + số đỏ/xanh kiểu mới, ghi chú chữ vàng trong NCC, quy tắc ngày trả trước.  Dữ liệu cũ còn trường `pm`/`tm`/`ck`/`pre`/`of` trên ghi chép nhưng app không dùng (số tiền `amt` vẫn đúng). GIỮ: hạn trả theo công ty, kết sổ + nhật ký NCC. Không tự làm lại các phần đã bỏ nếu chủ tiệm chưa yêu cầu.
- (16/12/2026 14h) Lịch sử NCC có lọc Tất cả/Lấy hàng/Trả tiền (`ui.ncK`, `A.nck`, về Tất cả khi mở công ty) và mỗi dòng hiện "Còn nợ" lũy kế tới ghi chép đó (cộng dồn theo ngày `d` rồi `ts`, tính trên toàn bộ ghi chép, không phụ thuộc lọc). Hiển thị dạng bảng 4 cột Ngày | Loại | Số tiền | Còn nợ (mẫu C chủ tiệm chọn, lớp `.nct`, dòng tiêu đề `.nth`, dòng xen kẽ `.z`, ghi chú nằm dòng dưới). Lọc theo ngày Từ/Đến (`ui.ncF`/`ui.ncT` qua `data-st`, `.ncdf`, `A.ncdclr`), kết hợp với lọc loại; Còn nợ vẫn tính trên toàn bộ ghi chép. Không tốn thêm egress.
- Xóa công ty chưa có ghi chép: bấm xóa là xong. Công ty còn ghi chép: phải nhập mật khẩu tài khoản đang đăng nhập (`signInWithPassword` như xóa phiên), xóa luôn toàn bộ `nccg` của công ty (`A.ncdelcok`), ghi nhật ký số ghi chép + tổng. Kết sổ cuối năm kết luôn NCC (`ksNcc`: dồn nợ còn thành 1 dòng).

## Các bản app

- `app.html` = trang mở đầu app Android; `beta/` chỉ chuyển hướng.
- App Android `android-app/` (Capacitor, UA `TTPOSApp`, plugin `TtPrinterPlugin`: `send`, `btList`, `share`; workflow `android.yml`; không đăng ký service worker trong WebView). Nút Quay lại: `window.ttBack()`.
- App Windows `desktop-app/` (Electron, UA `TTPOSDesktop`, `window.ttDesktop.send`, chỉ IP nội bộ; workflow `desktop.yml`, tag `pc-app`, make_latest false). Tên/thư mục KHÔNG DẤU (`ThienThaoPOS`). `PRN=APP||DESK`. iOS chưa in thẳng được.

## In tem / in bill

- Mục "6b. IN TEM" trong `index.html`. (16/12/2026) Màn In tem: tiêu đề + ô tìm dính trên (`.pqh`), nút Xuất Excel/Xóa hết/In tất cả (+ chọn máy in) dính dưới (`.pqf`); `.mb.pqb` bỏ khoảng trống 65vh khi mở bàn phím và ô trong `.pqh` không `scrollIntoView`. (16/12/2026) In nhanh 1 món (`A.pt`/`A.ptgo`): gộp luôn MỌI tem cùng khổ đang có trong danh sách in (món nào, mã hay chữ đều được) (`ptDup`, dòng `#pt_dq`), in thành công thì bỏ các tem đó khỏi `PQ` (Huỷ in thì giữ); báo lẻ (xem trước + hộp "Số tem lẻ") tính theo TỔNG, hình xem trước vẽ cả tem gộp; góc phải trên hiện "Tổng in N tem" (`#pt_tot`, vàng khi lẻ), ô Số tem vẫn ở dưới Khổ tem. 
- **An toàn máy in:** máy Tem CHỈ TSPL, máy Bill CHỈ ESC/POS; không gửi lệnh cài đặt hệ thống.
- Mọi lệnh in qua `prnSend` (hỏi bằng `askOk`, Huỷ → 'Đã huỷ in'). "In PC" chỉ hiện khi không có `PRN`.
- Tem: OFFSET 35×22 = -2 mm, 54×92 = 0; (16/12/2026) khổ có `dy` = dời nội dung xuống (mm, âm = lên, ô "Dời nội dung xuống" khi Sửa khổ tem, áp trong `rowCv`); 35×22 mặc định dy 1 (tem in lệch lên), máy cũ chưa có dy tự nhận 1; tem đôi 35×22: lề trái 36, cách 282, vùng in 252 điểm. Bố cục `drawCell` (QR trái ~60%, (17/12/2026) QR LUÔN cùng cỡ, KHÔNG co theo mã vạch (mã dài vẫn đủ cỡ, `drawQR` làm tròn mép ô) — mã vạch dài thì bị cắt; tên hàng đo nét chữ thật (`drawT` tham số `ex`) để dấu không đè đường kẻ; khung đỏ xem trước dời theo dy; phải: chữ đầu tem, mã vạch, mã; dưới: tên). Màn In tem `A.pq`, `pqBump`, 3 kiểu `pkKind`, màu `PS.kcol`, âm thanh `SOK`/`SER` (`PS.sOk`/`PS.sEr`/`PS.snd`), `tt_pqk`, `tt_pq`, `tt_prn`.
- (17/12/2026) Bill `drawB` theo mẫu A2 (giống mẫu gộp đơn, KHÔNG bảng kẻ ô, KHÔNG số thứ tự): Khách hàng/Ngày mua canh trái thẳng cột; món: tên đậm TỐI ĐA 2 dòng (dài hơn → "…", `nm2`), dòng dưới "SL x Đ.GIÁ" + thành tiền đậm phải, món cách nét đứt; Tổng đơn/Đơn cũ còn/Đã thanh toán/TỔNG CÔNG NỢ (chữ 40); không nợ cũ + chưa trả → TỔNG CỘNG. Tiền không ghi "VNĐ". Thông tin cửa hàng `shopCard` ở Hệ thống → Máy in. Lời cảm ơn `S.cfg.thanks` (chưa lưu = mặc định, lưu trống = không in).
- Chia sẻ bill: ảnh/PDF làm sẵn khi mở bảng (`preBill`/`preGet`, `ui.pre`) để bấm là mở app ngay. Máy tính (`PCW`): "Sao chép ảnh" (Ctrl+V vào Zalo PC) và "Tải PDF".
- Máy tem Xprinter XP-365B 203 dpi 192.168.1.199:9100; máy bill ZyWell Zy-Q822 K80 192.168.1.198:9100.
