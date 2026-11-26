# DANH SÁCH LỖI PHÁT HIỆN KHI CHẠY E2E (ANIMORA)

| Mã lỗi | Mã ca liên quan | Mô tả | Bước tái hiện | Kỳ vọng | Thực tế |
|---|---|---|---|---|---|
| **BUG-001** | `SEC-DN02` | Không có cơ chế giới hạn số lần đăng nhập sai (Rate Limit / Brute Force protection) | Gửi 12 request `POST /api/auth/login` liên tiếp với mật khẩu sai | Trả về `429 Too Many Requests` hoặc khóa tạm thời sau N lần sai | Cả 12 lần đều trả về `401 Unauthorized` với thời gian phản hồi ~100ms, không bị chặn hay làm chậm |
| **BUG-002** | `FUNC-DN18` | Đăng ký thành công nhưng đôi lúc bị kẹt ở `/dang-nhap` do race condition `router.push` + `router.refresh()` | Mở `/dang-nhap` -> Đăng ký -> Gửi OTP -> Nhập OTP đúng + mật khẩu -> Xác nhận | Tạo tài khoản `CUSTOMER` và chuyển hướng vào `/tai-khoan` | `POST /api/auth/register` trả 200 nhưng `router.refresh()` gọi ngay sau `router.push("/tai-khoan")` hủy điều hướng, trang kẹt ở `/dang-nhap` với nút disabled |
