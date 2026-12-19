import type { Metadata } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "เช็กยอดผู้เข้าร่วมงาน — ระบบแจ้งจำนวนผู้เข้าร่วมแต่ละกลุ่ม",
  description: "เช็กยอดจำนวนผู้เข้าร่วมงานของแต่ละกลุ่มหรือรุ่นได้อย่างสะดวก รวดเร็ว ไม่ต้องล็อกอิน",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={notoSansThai.variable}>
      <body className="min-h-screen bg-[#faf8f6] text-stone-900 antialiased">
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
