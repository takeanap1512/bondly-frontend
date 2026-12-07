# Bondly Frontend

Giao diện của **Bondly**, chatbot hóa sinh có mô hình phân tử 3D. Next.js (App Router) + three.js.

Hỏi về ATP, glucose, dopamine, cholesterol… → nhận câu trả lời tiếng Việt kèm mô hình 3D xoay được:
bi-que / que / đặc, bật nhãn nguyên tố, tải `.glb` hoặc `.sdf`.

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
| `components/BondlyApp.tsx` | Chat nhiều lượt, bảng thông tin phân tử, thanh công cụ |
| `lib/molecule.ts` | Dựng phân tử bằng three.js, xuất `.glb` |
| `lib/config.ts` | Đọc `NEXT_PUBLIC_API_URL` |
| `lib/types.ts` | Kiểu dùng chung (bản sao của `src/types.ts` bên backend, sửa cả hai) |

## Deploy lên Vercel

1. *Add New → Project* → chọn repo này (preset Next.js tự nhận).
2. Thêm biến `NEXT_PUBLIC_API_URL` = URL backend trên Vercel. Deploy.
3. Đặt `FRONTEND_ORIGIN` ở backend = URL frontend vừa có, rồi redeploy backend.
