/**
 * 베타 테스트 기간: 초대 코드로 들어온 사람만 서비스를 쓸 수 있게 한다.
 * (Next.js 16 에서 middleware 가 proxy 로 이름이 바뀜)
 *
 * BETA_ACCESS_CODES 가 비어 있으면 아무것도 막지 않는다.
 * API 는 각 라우트에서도 한 번 더 확인한다 (proxy 는 1차 확인용).
 */

import { NextResponse, type NextRequest } from "next/server";
import { BETA_COOKIE, isBetaGateEnabled, verifyBetaCookie } from "@/lib/beta-access";

/**
 * 코드 없이도 열리는 경로: 메인(서비스·가격 소개)과 약관·정책 페이지.
 * 결제 심사와 검색엔진이 상품·약관을 볼 수 있게 열어 두고, 업로드부터 분석·결제까지만 초대 코드로 막는다.
 */
const PUBLIC_PATHS = ["/beta", "/api/beta/login", "/privacy", "/refund", "/terms"];
const PUBLIC_EXACT = ["/"];

/** 예전 기본 주소. 자체 도메인이 대표 주소가 되면 여기로 들어온 사람을 대표 주소로 보낸다 */
const LEGACY_HOST = "talk-gunghap.vercel.app";

export async function proxy(request: NextRequest) {
  // Vercel 은 자체 도메인을 연결하면 대표 주소(VERCEL_PROJECT_PRODUCTION_URL)를 그 도메인으로 바꿔 준다
  const primaryHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (primaryHost && primaryHost !== LEGACY_HOST && request.headers.get("host") === LEGACY_HOST) {
    const url = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${primaryHost}`);
    return NextResponse.redirect(url, 308);
  }

  if (!isBetaGateEnabled()) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (PUBLIC_EXACT.includes(pathname)) return NextResponse.next();
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();

  if (await verifyBetaCookie(request.cookies.get(BETA_COOKIE)?.value)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: { code: "BETA_ONLY", message: "초대받은 베타 테스터만 이용할 수 있어요." } },
      { status: 401 },
    );
  }
  const url = request.nextUrl.clone();
  url.pathname = "/beta";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // 정적 파일(빌드 결과·이미지·아이콘)과 링크 미리보기 이미지는 검사하지 않는다
  // (카카오톡 등 미리보기 수집기는 초대 코드가 없으므로)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|characters/|opengraph-image|twitter-image).*)"],
};
