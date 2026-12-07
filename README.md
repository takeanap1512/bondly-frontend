# Bondly Frontend

Giao diện của **Bondly**, chatbot hóa học sự sống có mô hình phân tử 3D và cơ chế từng bước. Next.js (App Router) + three.js.

- Hỏi bằng tiếng Việt, English hoặc Français; giao diện đổi VI / EN / FR ở thanh bên.
- Thanh chủ đề: hóa hữu cơ (SN2, cộng vào carbonyl, hình học methane), hóa sinh (enzyme), neuroscience (synapse), dược lý (chủ vận/đối kháng), công nghệ sinh học (PCR). Bấm một chủ đề để xem cơ chế từng bước.
- Cơ chế từng bước: cảnh 3D chuyển động mượt giữa các bước, có lời giải thích, nút phát/tạm dừng và dòng thời gian. Phân tử thật lấy từ PubChem, các vật khác là hình khối minh họa.
- Mô hình phân tử xoay được: bi-que / que / đặc, bật nhãn nguyên tố, tải `.glb` hoặc `.sdf`.

Backend: repo `bondly-backend` (Gemini nhận diện chất, PubChem cấp tọa độ).

## Chạy local

Cần Node ≥ 20.19. Chạy backend trước (cổng 4000).

```bash
npm install
cp .env.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev                    # http://localhost:3000
```

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | URL backend. Được nhúng lúc build: đổi thì phải redeploy |

## Cấu trúc

| File | Việc |
|---|---|
| `app/page.tsx`, `app/layout.tsx` | Trang chủ và metadata |
| `components/BondlyApp.tsx` | Thanh chủ đề, chat nhiều lượt, bảng thông tin phân tử, trình phát cơ chế |
| `lib/stage.ts` | Cảnh three.js dùng chung: chế độ một phân tử (xuất `.glb`) và chế độ cơ chế (chuyển động giữa các bước) |
| `lib/i18n.ts` | Chuỗi giao diện VI/EN/FR và danh sách chủ đề (id phải trùng `backend/src/topics.ts`) |
| `lib/config.ts` | Đọc `NEXT_PUBLIC_API_URL` |
| `lib/types.ts` | Kiểu dùng chung (bản sao của `src/types.ts` bên backend, sửa cả hai) |

## Deploy lên Vercel

1. *Add New → Project* → chọn repo này (preset Next.js tự nhận).
2. Thêm biến `NEXT_PUBLIC_API_URL` = URL backend trên Vercel. Deploy.
3. Đặt `FRONTEND_ORIGIN` ở backend = URL frontend vừa có, rồi redeploy backend.
