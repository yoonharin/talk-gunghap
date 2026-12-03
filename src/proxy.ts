/**
 * 모든 요청 앞에서 도는 1차 처리 (Next.js 16 에서 middleware 가 proxy 로 이름이 바뀜).
 *
 * 베타 테스트 방식: 화면(업로드 → 미리보기 → 리포트)은 누구나 쓸 수 있고,
 * 초대 코드는 990원 결제를 건너뛸 때만 쓴다 (/api/payment/prepare 에서 확인).
 * 그래서 여기서는 예전 주소를 대표 도메인으로 보내는 일만 한다.
 */

import { NextResponse, type NextRequest } from "next/server";

/** 예전 기본 주소. 자체 도메인이 대표 주소가 되면 여기로 들어온 사람을 대표 주소로 보낸다 */
const LEGACY_HOST = "talk-gunghap.vercel.app";

export function proxy(request: NextRequest) {
  // Vercel 은 자체 도메인을 연결하면 대표 주소(VERCEL_PROJECT_PRODUCTION_URL)를 그 도메인으로 바꿔 준다
  const primaryHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (primaryHost && primaryHost !== LEGACY_HOST && request.headers.get("host") === LEGACY_HOST) {
    const url = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${primaryHost}`);
    return NextResponse.redirect(url, 308);
  }
  return NextResponse.next();
}

export const config = {
  // 정적 파일(빌드 결과·이미지·아이콘)과 링크 미리보기 이미지는 거치지 않는다
  matcher: ["/((?!_next/static|_next/image|favicon.ico|characters/|samples/|opengraph-image|twitter-image).*)"],
};
