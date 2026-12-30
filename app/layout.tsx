import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";

import { themeScript } from "@/components/converter/theme";
import { cn } from "@/lib/utils";

import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "URL → Markdown",
  description: "웹 페이지 주소를 붙여넣으면 본문을 Markdown으로 바꿔 드립니다.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={cn("h-full antialiased font-sans", geistMono.variable, inter.variable)}
      // 테마 스크립트가 hydration 전에 class를 바꾼다.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
