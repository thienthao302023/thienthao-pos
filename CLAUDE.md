# Ghi chú cho Claude – App bán hàng Phụ tùng Thiên Thảo

App POS chạy trên GitHub Pages (`index.html` một file), dữ liệu trên Supabase (gói miễn phí). Chủ tiệm nói tiếng Việt: luôn trả lời bằng tiếng Việt, dễ hiểu, không dùng từ kỹ thuật khi không cần.

## Quy tắc bắt buộc

1. **Egress Supabase:** với MỌI yêu cầu, tự kiểm tra thay đổi có ảnh hưởng tới Egress (lưu lượng tải xuống) của Supabase không. CHỈ nói với chủ tiệm khi CÓ tốn (chủ tiệm dặn 16/12/2026: không tốn thì khỏi ghi): ước lượng tốn khoảng bao nhiêu và đưa cách làm tiết kiệm hơn để chủ tiệm chọn. Gói miễn phí chỉ có 5 GB egress/tháng.
2. Không tự ý tải toàn bộ bảng lớn từ Supabase khi kiểm tra (ví dụ bảng `gia_de_xuat` ~55.000 dòng) – chỉ truy vấn đúng phần cần.
3. Thay đổi dữ liệu hàng loạt (xóa, đổi tên, kết sổ…) phải hỏi trước.
4. Trước khi sửa code luôn lấy bản mới nhất từ GitHub (có thể có người khác vừa sửa), sửa xong chạy thử rồi mới đẩy lên.
5. **Biểu tượng (icon):** luôn dùng kiểu nét mảnh đơn giản (simple, line icon) – KHÔNG dùng emoji (👁 📝 ✔ 📷 …) ở bất kỳ giao diện nào. Thêm đường vẽ vào bảng `IC` rồi dùng `ii(IC.x)` (icon đi kèm chữ), `io(IC.x)` (nút chỉ có icon) hoặc `ico(IC.x)`. Chỗ chỉ hiện được chữ (toast, dòng trạng thái) thì bỏ icon đi. Mũi tên → trong nội dung chữ (lịch sử thay đổi) vẫn giữ.
6. **Nút ẩn/hiện (con mắt, Lịch sử, Giá gốc, Giá gần đây, tiền lời…):** MẶC ĐỊNH LUÔN ẨN mỗi lần mở bảng (chủ tiệm yêu cầu 16/12/2026). Đóng bảng (`closeM`) trả `ui.hs`, `ui.pf`, `ui.eye` về ẩn. Thêm nút ẩn/hiện mới cũng phải mặc định ẩn.

7. **Phím Enter / ghi chú (chủ tiệm yêu cầu 16/12/2026):** Enter = Lưu / Xác nhận ở MỌI bảng (bộ bắt phím cuối file, `OKRX`: chỉ tự bấm nút chính có chữ Lưu/Xác nhận/Đồng ý/Thêm/Xong/Áp dụng/Tạo/Đặt/Cập nhật/Tiếp – KHÔNG tự bấm In, Trả, Xóa); hộp xác nhận (tiêu đề có "?") Enter bấm nút cuối. TRỪ các màn In tem (có `#pq_*` hoặc nút `pq…`/`pt…`): Enter không lưu/xác nhận gì vì súng bắn mã gửi Enter. MỌI ô ghi chú là `<textarea class="nt">`: Shift+Enter xuống dòng (điện thoại Enter vẫn xuống dòng), hiển thị ghi chú dùng `white-space:pre-line` (`.ntx`); bill in từng dòng; tem gộp xuống dòng thành dấu cách (`withNote`). Thêm bảng/ghi chú mới phải theo đúng quy tắc này.

## Cách app đồng bộ dữ liệu (đừng làm hỏng)

- Đếm Egress ƯỚC TÍNH (16/12/2026): `createClient` dùng `egFetch` (content-length hoặc kích thước nội dung +400B) và `EgWS` (kênh thời gian thực) để mỗi máy cộng byte vào localStorage `tt_eg`; ~15 phút / khi ẩn app gửi cfg `eg.<mã máy>` {k,b}. Tổng hiện cạnh "Đã đồng bộ" (`egTxt`, vàng ≥70%, đỏ ≥90%, mốc 5 GB). Cài đặt → Egress Supabase: gõ số GB trên trang Supabase + ngày đầu chu kỳ → cfg `egbase` {k,v,off,day}; tổng = v + (tổng máy − off). Không có API đọc Egress thật; KHÔNG đưa chìa khóa quản trị Supabase vào trang.

- Mọi dữ liệu nằm trong bảng `docs` (cột `coll`, `id`, `data`, `ts`, `updated_at`). Các `coll`: `it` (hàng), `inv` (hóa đơn), `carts` (giỏ), `log` (nhật ký), `cfg` (cài đặt cửa hàng, `epoch`).
- Dữ liệu được lưu sẵn trên máy (IndexedDB). Mở app / vuốt xuống chỉ tải phần mới (`updated_at` mới hơn, lùi 15 phút), tải toàn bộ tối đa 6 tiếng/lần. `carts` và `cfg` nhỏ nên luôn tải đủ.
- Hóa đơn bị xóa/gộp ở máy khác được nhận biết qua `log` (vì tải phần mới không thấy dòng đã xóa). Đối chiếu bằng `logPrune` mỗi khi nạp nhật ký VÀ mỗi khi nạp hóa đơn (lỗi 16/12/2026: trước chỉ chạy khi nạp nhật ký, hóa đơn nạp sau làm đơn đã gộp hiện lại); chỉ bỏ đơn có lần sửa cuối (`invLastT`) ≤ thời gian nhật ký, và gửi lại lệnh xóa lên máy chủ. Xóa hàng loạt / khôi phục thì gọi `bumpEpoch()` để các máy khác tải lại toàn bộ.
- Mọi lệnh ghi đi qua hàng đợi `tt_wq` (localStorage), tự gửi lại khi lỗi. Dòng trạng thái báo "Đang lưu…" / "Chưa lưu lên máy chủ".

## Lưu ý khác

- iOS – bảng (popup) giật khi vuốt (16/12/2026): nội dung ngắn không cuộn được thì Safari đẩy cú vuốt xuống trang phía sau. Có 1 `touchmove` (passive:false) cạnh chỗ khóa thu phóng: trong `#modal` chỉ cho vuốt khi có phần tử thật sự cuộn được (dọc/ngang) hoặc thanh trượt, còn lại `preventDefault`.

- Đăng nhập (16/12/2026): ô "Ghi nhớ email và mật khẩu" (`#lg_r`, mặc định bật). Đăng nhập đúng thì lưu localStorage `lg_e` (email), `lg_p` (mật khẩu, chỉ mã hoá base64 – KHÔNG phải bảo mật), `lg_r` ('0' = bỏ ghi nhớ thì xóa `lg_p`). Thoát tài khoản KHÔNG xóa các khóa này (để đăng nhập nhanh). Sai mật khẩu thì không lưu.
- Mã 13 số cũ do app tạo không đúng số kiểm tra EAN-13; quét mã vạch khớp theo 12 số đầu (`scanItem`). Mã mới tạo đã đúng chuẩn.
- Giá bán gần đây (`recent`) tìm theo mã hàng hoặc đúng tên hàng.
- Kiểu giao diện, cỡ chữ… lưu trong trình duyệt từng máy (`tt_set`), không tốn Supabase.
- Bấm tab chính (thanh dưới / nút Hệ thống) luôn vào tab con ĐẦU TIÊN trong `GRP` (Đơn hàng → Hóa đơn, Báo cáo → Lợi nhuận, Hệ thống → Kho), không nhớ tab con lần trước (chủ tiệm yêu cầu 16/12/2026). `A.tab`, `A.grp`.
- Tab cần bảo mật (Cài đặt, chủ tiệm yêu cầu 15/12/2026): tích chọn từng tab, lưu `SET.lock` (mảng mã tab, từng máy). Máy chưa chọn lần nào dùng `LOCK0` (cả nhóm Báo cáo, Hệ thống trừ Kho). Mở khóa theo nhóm (`privKey` trả mã nhóm cho tab con).

## Nhập hàng (giá gốc tự tính)

- Nút "Nhập hàng" ở chi tiết sản phẩm (`A.nh`, `A.nhok`). Quy tắc chủ tiệm chốt 15/12/2026 (`nhCost`):
  giá nhập ≥ giá gốc (hoặc chưa có giá gốc) → đổi giá gốc ngay; giá nhập < giá gốc → chỉ ghi lại; nếu lần nhập TRƯỚC cũng thấp hơn giá gốc → giá gốc = giá lớn hơn trong 2 lần.
- Mặt hàng giữ lần nhập gần nhất ở `ln: {p, ts}` (sửa hàng phải giữ lại `ln`). Lịch sử nhập: coll `nh`, id = `<id hàng>.<thời gian>`, KHÔNG đồng bộ khi mở app, chỉ tải 30 dòng khi mở màn Nhập hàng của 1 món. Nhà cung cấp gần đây lưu localStorage `tt_ncc`.
- Đổi mã hàng thì lịch sử nhập cũ không đi theo (id hàng đổi).
- Cảnh báo giá (`costWarn`, chủ tiệm yêu cầu 16/12/2026): giá nhập / giá gốc mới gấp ≥5 lần hoặc ≤1/5 giá gốc (hoặc lần nhập trước) → khung đỏ "CẢNH BÁO NGHIÊM TRỌNG" (lớp `.pwn` – KHÔNG dùng `.cw`, `.cw` là ô nhập tên khách) (gõ thừa/thiếu số 0); trong cùng ngày đã nhập hàng (`ln.ts`) hoặc đã đổi giá gốc (trong `hist`) → khung vàng. Nhập hàng: hiện bảng cảnh báo trước khi lưu (`ui.nhw`, `A.nhback`, `A.nhforce`); sửa nhanh giá gốc và bảng sửa hàng: hiện trong bảng xác nhận.
- Tab Kho: nền vàng cam sọc chéo (`body.vkho`) để không nhầm tab Hàng. Sửa nhanh giá gốc trên dòng → giá bán tính lại theo `keepMk` (giữ % hoặc giữ số tiền theo `xm` của món; kiểu % làm tròn 500đ và nhớ % chính xác ở `mk:{pct,c,p}` để không trôi – chủ tiệm chọn 15/12/2026; giá gốc giảm thì giá bán cũng giảm – chủ tiệm chốt 15/12/2026). Nút Nhập hàng vẫn chỉ đổi giá gốc. Nhãn cộng thêm (`mkTag`): phần đúng kiểu của món (`xm`: % hoặc tiền) có lớp phủ, phần kia chữ nhạt. Bấm nhãn gõ "30%" → món chuyển theo %, gõ số tiền → món chuyển theo tiền (`A.kmk`). Bảng sửa hàng cũng làm tròn 500đ khi theo % (`A.xcalc`), bấm nút Theo % / Theo tiền (`.seg.xms`, nút chọn tô xanh) chỉ đổi cách hiện (không đổi giá bán), lưu thì nhớ `mk` và ghi lịch sử khi đổi kiểu.
- Tab Kho: mỗi dòng có nút Nhập hàng (`.knh`). Mở sửa hàng (`form`): nếu 3 lần bán gần nhất cùng 1 giá và khác giá bán mặc định (`sold3`, dùng hóa đơn trên máy) thì hiện khung gợi ý "Đổi giá bán thành …" (`A.kcp` → `A.cpok`). Nút "Bỏ qua" (`A.cpx`) lưu `cpx` = thời gian lần bán mới nhất trên món (sửa hàng phải giữ `cpx`), chỉ nhắc lại khi có lần bán mới hơn. Khi thêm vào giỏ vẫn còn gợi ý cũ theo 2 lần bán.

- Bảng Thêm vào giỏ (`A.add`, 16/12/2026): không còn ô chọn giá xổ xuống; nút "Giá gần đây" (`A.adrp`) cạnh nút Giá gốc ẩn/hiện bảng `#ad_rp` (dòng Mặc định + tối đa 10 giá gần đây, giống bảng sửa dòng trong đơn), bấm dòng → `A.adpick` điền giá. Hai nút trong `.adb`: "Giá gần đây" có chữ, nút Giá gốc CHỈ có con mắt (không chữ), cùng cao 34px, cách nhau 16px cho khỏi bấm nhầm.
- Giá bán thấp hơn giá gốc: biểu tượng cảnh báo đỏ (`.lw`) cạnh giá bán ở bảng Thêm vào giỏ (`apWarn`, cập nhật khi đổi giá) và ở từng dòng trong giỏ / đơn chờ (`lineCard`). Không hiện giá gốc (giá gốc vẫn ẩn sau nút con mắt).

## Gộp đơn (chủ tiệm chốt 15/12/2026)

- Màn hóa đơn: không còn chữ "Tiền lời", chỉ nút con mắt (`A.pf`); bấm thì hiện khung chi tiết lời từng sản phẩm (`pfDetail`, 1 dòng/sản phẩm, 4 cột: tên (tự cắt) | lời 1 cái (căn phải) | ×SL | số tiền, chữ số đều (tabular-nums) để thẳng hàng: "Tên… · lời 1 cái×SL" (vd "· 3.700đ×5", bán 1 cái thì chỉ ghi tên (tên chiếm luôn 2 cột giữa, colspan); dòng cuối "Tổng"; lỗ = "−3.000đ" đỏ; không giá gốc = "tạm 30%") + số tiền, tên tự cắt, phần lời luôn hiện đủ; không có giá gốc = tạm 30%; bán dưới giá gốc = lỗ, không tính) + tổng.

- Giữ cố định khi cuộn (16/12/2026): giỏ – ô Khách hàng (`.ccust`, dính dưới thanh trên) + thanh Tổng cộng (`.cbar`); chi tiết hóa đơn – đầu (`.ihd`: khách, ngày, số loại) dính trên, phần Đơn này/Tổng nợ/nút trả/Lịch sử/con mắt/Đóng-In bill (`.ibot`) dính dưới, chỉ danh sách hàng cuộn. Đầu đơn chờ gọn: ô tên khách không nhãn. Tên khách căn giữa (cả đơn chờ lẫn đã gửi). Bảng chi tiết hóa đơn cao tối đa 85% màn hình, nằm giữa (`.mb[data-k^="i:"]`). Nút Trả đơn này / Trả hết nợ + ô nhập số chỉ hiện khi bấm ô "Khách trả" (`ui.pe`), bỏ nút "Nhập số khác". Số khách trả = tiền đơn → nút "Trả đơn này" sáng xanh có dấu tích (= đơn + nợ cũ → "Trả hết nợ"); bấm nút đang đúng số thì chỉ báo, không hỏi xác nhận. Các phần đứng yên dùng nền đặc (card chồng lên --bg; kiểu kính dùng rgb(24,26,34)) vì --card ở các kiểu kính/tối là màu trong suốt.
- Đơn chưa gửi: sản phẩm hiện kiểu B 2 dòng (`lineB`: tên + thành tiền / giá 1 cái + nút ± `.qs` + thùng rác), bấm dòng vẫn mở sửa (`iedit`). Giỏ hàng vẫn dùng `lineCard`.
- Giỏ (tiêu đề Sản phẩm) và chi tiết hóa đơn (cạnh ngày giờ) hiện "N loại · M cái" (`lnCnt`: số dòng hàng · tổng số lượng).

- Tab Hóa đơn: bấm vào TÊN KHÁCH (gạch chấm, `.hcn`, `A.hdcust`) → chỉ hiện hóa đơn của khách đó (`ui.hc`), nút "Tất cả hóa đơn" để quay lại; bấm chỗ khác trên dòng vẫn mở hóa đơn. Đổi tab / nút Quay lại xóa lọc.
- Chờ xử lý: bấm 1 khách (`ui.cc`) chỉ hiện nút "Tất cả đơn chờ" + danh sách hóa đơn của khách, không có dòng tổng công nợ (chủ tiệm bỏ 16/12/2026).

- Nhật ký gộp đơn (16/12/2026): hiện "Gộp N đơn chờ:" + từng đơn "Đơn <ngày giờ>: <tiền> · khách trả <tiền>" + "Sau gộp: <tiền> · khách trả <tiền> (giữ lại đơn <ngày giờ>)" – dựng từ `snaps` (`mrgLines`/`mrgHtml`) nên nhật ký cũ cũng hiện đủ; không ghi mã hóa đơn.
- Ghi chú "Trả tiền" (đơn chỉ thu tiền, tạo ở Công nợ) chỉ hiện/in khi đơn không có sản phẩm (`invNote`); gộp đơn có hàng thì bỏ "Trả tiền" khỏi ghi chú.
- Chỉ gộp đơn chờ cùng khách, theo 2 nhóm (`mrgKind`): 'du' = trả đúng bằng tiền hóa đơn; 'no' = mọi đơn còn lại (thiếu, dư, nợ, chỉ trả tiền). Mỗi nhóm có nút riêng khi có ≥2 đơn. Bill đơn gộp in như đơn thường (đã thử tách theo đơn gốc nhưng chủ tiệm bỏ).

## Nợ NCC (tab con trong Báo cáo, nợ với công ty cung cấp hàng)

- 15/12/2026 chủ tiệm chuyển: Công nợ + Nợ NCC vào Báo cáo, Đã bán vào Đơn hàng (`GRP`). Thanh dưới còn 4 nút; chấm đỏ quá hạn NCC hiện trên nút Báo cáo và nút Nợ NCC. `LOCK0` che Công nợ thay cho Đã bán (theo nhóm Báo cáo).

- Khác với "Công nợ" trong Đơn hàng (nợ của khách). Chỉ ghi tổng tiền hóa đơn, không liên quan kho. Bị che cùng nhóm Báo cáo (`privKey` trả 'bao').
- coll `ncc` (công ty, ~20 dòng, đồng bộ `.small()`): `{id,name,phone,lay,tra,dues:[{e,d,c}]}` – lay/tra là tổng lấy hàng/đã trả. coll `nccg` (từng ghi chép, id = `<id cty>.<thời gian>`): KHÔNG đồng bộ khi mở app, chỉ tải khi mở 1 công ty (chủ tiệm chọn để tiết kiệm Egress). Mở công ty thì tính lại tổng từ ghi chép và tự sửa nếu lệch (`ncSum`, `ncLoad`).
- Hạn trả là của CÔNG TY (chủ tiệm chốt 16/12/2026, thay cách cũ theo từng lần lấy hàng): `c.due` (ngày), nút "Đặt hạn trả / Hạn trả: … · đổi" trong màn công ty (`A.ncdue`): chọn nhanh 2/3/5/7/10/15/30 ngày từ hôm nay (`A.ncdq`) hoặc chọn ngày, nút Bỏ hạn; lưu `dueSet:1` + `hist`. Ô Ghi chú hạn trả (`c.dueNote`, 16/12/2026) hiện dưới dòng hạn ở danh sách công ty và màn công ty; bỏ hạn / trả hết nợ thì xóa luôn ghi chú. Còn ≤3 ngày → vàng, quá hạn → đỏ (chỉ khi còn nợ), công ty quá hạn lên đầu, chấm đỏ = số công ty quá hạn (`nccOver`). Trả hết nợ → tự bỏ `due` (`ncPaid`). Bảng lấy hàng không còn ô Hạn trả. Hạn cũ theo hóa đơn (`dues`, `e.due`) chỉ dùng để chuyển 1 lần sang `c.due` (hạn sớm nhất còn nợ) trong `ncSum` khi chưa có `dueSet`.
- Kết sổ cuối năm cũng kết sổ Nợ NCC (chủ tiệm chọn 16/12/2026, gộp chung 1 nút): `ksNcc` tải hết `nccg` (nhỏ), tính lại nợ từng công ty, xóa hết ghi chép cũ; còn nợ → 1 dòng Lấy hàng "Nợ cũ chuyển sang (kết sổ …)", trả dư → 1 dòng Trả tiền "Trả dư chuyển sang"; giữ hạn trả + ghi chú (hết nợ thì bỏ); ghi `hist` công ty + nhật ký. File sao lưu có thêm trang "Nợ NCC" và "Ghi chép NCC" (dữ liệu gốc vẫn có `ncc`/`nccg` để khôi phục).
- Chỉ xóa được công ty chưa có ghi chép. Sửa ghi chép lưu `hist` trong ghi chép.

## In tem / in bill trực tiếp (app Android)

- Phần in nằm trong `index.html`, mục "6b. IN TEM" (đã đưa vào chính thức 15/12/2026). `app.html` là trang mở đầu của app Android, chuyển vào `./`. `beta/index.html` chỉ còn chuyển hướng về app chính (giữ lại để máy nào còn mở bản thử không bị trang trắng); muốn thử nghiệm lần sau thì làm lại bản beta như cũ.
- Điểm dừng tem (lệnh OFFSET) đã in thử chuẩn: 35×22 là -2 mm, 54×92 là 0.
- Khổ 35×22 tem đôi đã in thử chuẩn (15/12/2026): lề trái 36, khoảng cách 2 tem 282, vùng in 252 điểm (cuộn thật bước ~35,3 mm, không phải 37). Mặc định chỉ áp dụng máy mới; máy đã có khổ lưu trong `tt_prn` thì sửa tay.
- App Android: `android-app/` (Capacitor, mở thẳng GitHub Pages, user agent có `TTPOSApp`). Bộ in `native/TtPrinterPlugin.java`: `send` (LAN/Bluetooth, gửi nguyên byte), `btList`, `share`. Build bằng `.github/workflows/android.yml` (chỉ khi sửa `android-app/`), APK lên Releases. Cần 3 secret: ANDROID_KEYSTORE_B64, ANDROID_KEY_PASS, ANDROID_KEY_ALIAS.
- Trên Android có thể có 2 biểu tượng "Thiên Thảo": app APK thật (phiên bản 1.0.x, có `TTPOSApp` + Capacitor) và biểu tượng do Chrome/Brave tạo (WebAPK, phiên bản "1") – bản này không in thẳng được, chỉ hiện "In PC". Trong WebView của app không đăng ký service worker (nếu không app mất bộ in).
- App máy tính Windows: `desktop-app/` (Electron, mở thẳng GitHub Pages, user agent có `TTPOSDesktop`, bộ in `window.ttDesktop.send` → main.js gửi byte qua TCP). Chỉ in qua LAN, chỉ gửi tới IP nội bộ (10.x, 172.16–31.x, 192.168.x) và chỉ nhận lệnh từ trang của tiệm. Trong index: `DESK`, `PRN=APP||DESK` (APP vẫn chỉ là Android). Build bằng `.github/workflows/desktop.yml` (chỉ khi sửa `desktop-app/`), file `ThienThao-POS-Setup.exe` lên bản phát hành cố định tag `pc-app` (make_latest: false để không đè link APK). Không ký số nên Windows báo SmartScreen lần đầu. productName / thư mục cài / userData phải KHÔNG DẤU (ThienThaoPOS): tên có dấu làm renderer crash ngay (exitCode 3) trên Win10. Nhật ký lỗi: %APPDATA%\ThienThaoPOS\nhat-ky-loi.txt; mức an toàn (tắt sandbox, jitless…) trong muc-an-toan.txt.
- iOS: chưa in thẳng được (cần app iOS riêng, tài khoản Apple Developer + máy Mac).
- Nút Quay lại trong app Android: `MainActivity` gọi `window.ttBack()` (trả false = thoát app). Trình duyệt dùng lịch sử (popstate). Thứ tự: bảng (nút Quay lại / đóng) → mục đầu của tab → tab Hàng → xóa tìm kiếm → báo bấm lần nữa để thoát.
- **An toàn máy in:** máy loại Tem CHỈ nhận lệnh TSPL (SIZE/GAP/DIRECTION/REFERENCE/CLS/BITMAP/PRINT), máy loại Bill CHỈ nhận ESC/POS. Không bao giờ gửi ESC/POS tới máy tem (từng làm máy tem chuyển chế độ, phải reset). Không gửi lệnh cài đặt hệ thống.
- Màn In tem (`A.pq`, nút máy in trên thanh trên cùng): súng bắn mã gắn điện thoại (gõ mã + Enter) → `pqBump` thêm vào danh sách, bắn lại cùng món + cùng kiểu thì +1; bắt được cả khi con trỏ không ở ô nhập (phím gõ nhanh <100ms kết thúc bằng Enter). 3 kiểu tem (`pkKind`): Mã (mã vạch, tem nhỏ), Tên nhỏ (chữ, tem nhỏ), Tem lớn (khổ có h≥40 hoặc w≥50 mm); màu từng kiểu chọn ở Hệ thống → Máy in, lưu `PS.kcol`. Ghi chú dòng in thành "Tên (ghi chú)", mã giữ nguyên. Dòng `kind:'free'` = tên ngoài danh sách hàng (mã tùy chọn). Kiểu "Bắn vào" lưu localStorage `tt_pqk`. Âm thanh khi bắn (Web Audio, `beep`): danh sách tiếng `SOK`/`SER` (tiếng là chuỗi = file trong `sounds/`, mặc định lỗi là `sounds/error-pixabay.mp3` – Pixabay, chủ tiệm chọn), chọn ở Hệ thống → Máy in, lưu `PS.sOk`/`PS.sEr`, `PS.snd=false` là tắt. Nút Bắn vào hiện tổng số tem từng kiểu.
- Bố cục tem mã vạch (`drawCell`, chủ tiệm chốt 15/12/2026): QR trái ~60% chiều cao, nhích vào 6 chấm từ mép trái/trên, tự nhỏ lại cho mã vạch đủ chỗ; bên phải: chữ đầu tem, mã vạch (cắt tại mép nếu quá dài), mã hàng; dưới: tên hàng tự xuống dòng, tự cỡ chữ. Đã thử bố cục giống tem cũ (chữ đầu tem chạy hết ngang) nhưng chủ tiệm chọn bố cục này.
- Bill (`drawB`, chủ tiệm chọn 16/12/2026 theo mẫu cũ): HOÁ ĐƠN to giữa, "Khách hàng: …", "Ngày bán: …", bảng kẻ ô SẢN PHẨM | SL | Đ.GIÁ | T.TIỀN (tên tự xuống dòng trong ô), dòng Tổng cộng / Đơn cũ còn / Khách trả / Tổng cộng còn (nhãn rộng bằng cột SẢN PHẨM, số chiếm 3 cột còn lại) dạng "… VNĐ"; số dài tự thu nhỏ chữ (`fit`). Đường kẻ mảnh LW=1.5 (3 thì chủ tiệm chê quá đậm). Đã xem 16 mẫu khác (gọn, chữ to, nền đen…) nhưng chủ tiệm chọn mẫu này.
- Lời cảm ơn cuối bill (`S.cfg.thanks`, 16/12/2026): chưa lưu lần nào thì in mặc định "Cảm ơn quý khách!"; đã lưu để trống thì KHÔNG in dòng này.
- Hỏi xác nhận trước khi in (chủ tiệm yêu cầu 16/12/2026): MỌI lệnh in (bill, tem, tên, in thử) đều qua `prnSend`, trong đó gọi `confirm('In … tới máy …?')`; bấm Huỷ thì ném lỗi 'Đã huỷ in' (`errMsg` hiện đúng chữ đó, không có "Lỗi in:"). Thêm kiểu in mới thì phải đi qua `prnSend` (tham số thứ 4 `what` = nội dung hiện trong câu hỏi). In PC dùng hộp thoại in của trình duyệt nên đã có bước xác nhận sẵn. Nút "In PC" chỉ hiện trên trình duyệt thường: app Android và app máy tính (`PRN`) đã có "Máy in" nên ẩn In PC (chủ tiệm yêu cầu 16/12/2026).
- Phần in chỉ đọc dữ liệu, không ghi Supabase. Máy in, khổ tem (`tt_prn`), danh sách in (`tt_pq`) lưu localStorage từng máy.
- Máy tem: Xprinter XP-365B 203 dpi, 192.168.1.199:9100. Máy bill: ZyWell Zy-Q822 K80 có dao cắt, 192.168.1.198:9100.
