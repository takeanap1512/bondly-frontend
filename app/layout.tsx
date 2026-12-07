import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bondly · Trợ lý hóa sinh 3D",
  description: "Chatbot hóa sinh: hỏi về axit amin, đường, lipid, vitamin, hormone… và xem mô hình phân tử 3D.",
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
