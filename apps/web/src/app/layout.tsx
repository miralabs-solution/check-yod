import { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, Noto_Sans_Thai } from "next/font/google";
import { Toaster } from "sonner";
import { NavigationProgress } from "@/components/NavigationProgress";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "check-yod — เช็กยอดผู้เข้าร่วมงาน",
  description:
    "ระบบเช็กยอดจำนวนผู้เข้าร่วมงานแยกตามกลุ่มหรือรุ่น สะดวก รวดเร็ว ไม่ต้องล็อกอิน",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${inter.variable} ${notoSansThai.variable}`}>
      <body className="min-h-screen bg-[#fafafa] text-neutral-950 antialiased selection:bg-[#7a1228]/15 selection:text-[#7a1228]">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
