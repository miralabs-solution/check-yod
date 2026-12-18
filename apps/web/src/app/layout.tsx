import type { Metadata } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "นับโต๊ะ — ระบบแจ้งยอดและจัดโต๊ะงานสมาคมศิษย์เก่า",
  description: "แจ้งยอดจำนวนผู้เข้าร่วมงานของแต่ละรุ่น เพื่อคำนวณและจัดเตรียมโต๊ะได้อย่างสะดวก รวดเร็ว",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={notoSansThai.variable}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
