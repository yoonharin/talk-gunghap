/**
 * POST /api/payment/prepare — 결제 준비 (주문 생성).
 * 본문: { productCode: "basic", inputHash: string(sha256 hex) }
 *
 * - 금액·상품명은 서버 상품표에서 정한다 (브라우저 값 무시).
 * - 주문번호는 서버가 무작위로 만든다.
 * - 개발 환경에서 포트원 설정이 없으면 결제 없이 영수증을 바로 준다 (배포 환경에서는 절대 동작하지 않음).
 */

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getProduct } from "@/core/payment/products";
import { isPortOneConfigured } from "@/core/payment/portone";
import { isSha256Hex, signOrder, signReceipt } from "@/core/payment/tokens";
import { apiError, guardJsonRequest } from "@/lib/api-guard";
import { hasBetaAccess, isBetaFreePayment } from "@/lib/beta-access";
import { TokenConfigError } from "@/lib/signed-token";

export async function POST(req: Request) {
  const guard = await guardJsonRequest(req, { bucket: "pay-prepare", limit: 10, windowMs: 60_000, maxBytes: 2000 });
  if (!guard.ok) return guard.response;
  const body = guard.json as { productCode?: unknown; inputHash?: unknown };

  const product = getProduct(body?.productCode);
  if (!product || !isSha256Hex(body.inputHash)) return apiError(400, "BAD_REQUEST", "요청 형식이 올바르지 않아요.");

  try {
    // 베타 테스트: 초대 코드를 확인한 테스터(쿠키)는 결제 없이 영수증을 받는다. 나머지는 일반 결제
    if (isBetaFreePayment() && (await hasBetaAccess(req))) {
      const orderId = `beta-${randomUUID().replaceAll("-", "")}`;
      const receiptToken = signReceipt({ orderId, productCode: product.code, inputHash: body.inputHash, free: "beta" });
      console.info(`[payment] beta free order=${orderId}`);
      return NextResponse.json({ mode: "free", free: "beta", orderId, receiptToken });
    }

    if (!isPortOneConfigured()) {
      if (process.env.NODE_ENV === "development") {
        const orderId = `dev-${randomUUID().replaceAll("-", "")}`;
        const receiptToken = signReceipt({ orderId, productCode: product.code, inputHash: body.inputHash, free: "dev" });
        return NextResponse.json({ mode: "free", free: "dev", orderId, receiptToken });
      }
      return apiError(503, "PAYMENT_NOT_CONFIGURED", "결제가 아직 준비되지 않았어요.");
    }

    // 포트원 결제 ID = 주문번호. KICC 규칙: 40자 이내, 영문·숫자·-·_ (여기서는 35자)
    const orderId = `tg-${randomUUID().replaceAll("-", "")}`;
    const orderToken = signOrder({ orderId, productCode: product.code, amount: product.amount, inputHash: body.inputHash });
    return NextResponse.json({
      mode: "portone",
      orderId,
      orderName: product.orderName,
      amount: product.amount,
      orderToken,
    });
  } catch (e) {
    if (e instanceof TokenConfigError) return apiError(503, "PAYMENT_NOT_CONFIGURED", "결제 설정이 완료되지 않았어요.");
    throw e;
  }
}
