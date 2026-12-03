/**
 * GET /api/beta/status — 결제 버튼에서 초대 코드 입력칸을 보여 줄지 정한다.
 * 코드 목록은 절대 내보내지 않고, 켜짐 여부와 "이 브라우저가 이미 코드를 확인했는지"만 알려 준다.
 */

import { NextResponse } from "next/server";
import { hasBetaAccess, isBetaFreePayment } from "@/lib/beta-access";

export async function GET(req: Request) {
  const freePayment = isBetaFreePayment();
  const verified = freePayment ? await hasBetaAccess(req) : false;
  return NextResponse.json({ freePayment, verified }, { headers: { "Cache-Control": "no-store" } });
}
