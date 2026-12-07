/** URL của backend. Đặt NEXT_PUBLIC_API_URL khi deploy (ví dụ https://bondly-api.vercel.app). */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
