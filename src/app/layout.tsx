import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";

const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  weight: ["400", "500", "700", "900"],
  preload: false,
});

/** 링크 미리보기 이미지가 절대 주소로 나가도록 사이트 주소를 정한다 */
function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL; // 자체 도메인을 연결하면 여기에 넣는다
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL; // Vercel 이 자동으로 넣어 주는 대표 주소
  if (vercel) return new URL(`https://${vercel}`);
  return new URL("http://localhost:3000");
}

const TITLE = "톡궁합 - 우리 사이를 AI에게 물어봤다";
const DESCRIPTION = "카톡 대화만 올리면 우리 사이를 동물 궁합으로 재미있게 분석해 드려요.";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: "톡궁합",
    locale: "ko_KR",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: "#fff7f3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${notoSansKr.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
