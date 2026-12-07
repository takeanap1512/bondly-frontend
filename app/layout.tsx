import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bondly · Hóa học sự sống 3D",
  description: "Chatbot hóa học sự sống: hóa hữu cơ, hóa sinh, neuroscience, dược lý, công nghệ sinh học. Mô hình phân tử 3D và cơ chế từng bước.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
