/**
 * POST /api/payment/confirm — 결제 승인 검증 (기획서 18장).
 * 본문: { paymentKey, orderId, amount, orderToken }
 *
 * 1. 주문 토큰 서명·만료 확인 → 서버가 정한 주문인지
 * 2. 주문번호·금액이 토큰과 같은지 확인 → 금액 위변조 차단
 * 3. 토스 승인 API 호출 (같은 주문은 같은 Idempotency-Key → 중복 승인 방지)
 * 4. 승인 결과(상태 DONE, 금액, 주문번호)를 다시 확인한 뒤 영수증 토큰 발급
 */

import { NextResponse } from "next/server";
import { confirmPayment, PaymentConfigError, PaymentError } from "@/core/payment/toss";
import { signReceipt, verifyOrder } from "@/core/payment/tokens";
import { apiError, guardJsonRequest } from "@/lib/api-guard";
import { TokenConfigError } from "@/lib/signed-token";

export const maxDuration = 60;

export async function POST(req: Request) {
  const guard = await guardJsonRequest(req, { bucket: "pay-confirm", limit: 10, windowMs: 60_000, maxBytes: 3000 });
  if (!guard.ok) return guard.response;
  const body = guard.json as { paymentKey?: unknown; orderId?: unknown; amount?: unknown; orderToken?: unknown };

  if (
    typeof body?.paymentKey !== "string" ||
    body.paymentKey.length > 200 ||
    typeof body.orderId !== "string" ||
    typeof body.orderToken !== "string"
  ) {
    return apiError(400, "BAD_REQUEST", "요청 형식이 올바르지 않아요.");
  }
  const amount = Number(body.amount);

  try {
    const order = verifyOrder(body.orderToken);
    if (!order) return apiError(400, "ORDER_EXPIRED", "주문 정보가 만료되었어요. 처음부터 다시 결제해 주세요.");
    if (order.orderId !== body.orderId) return apiError(400, "ORDER_MISMATCH", "주문 정보가 일치하지 않아요.");
    if (!Number.isFinite(amount) || amount !== order.amount) {
      console.warn(`[payment] amount mismatch order=${order.orderId}`);
      return apiError(400, "AMOUNT_MISMATCH", "결제 금액이 올바르지 않아요.");
    }

    const payment = await confirmPayment({ paymentKey: body.paymentKey, orderId: order.orderId, amount: order.amount });
    if (payment.status !== "DONE" || payment.orderId !== order.orderId || payment.totalAmount !== order.amount) {
      console.warn(`[payment] unexpected state order=${order.orderId} status=${payment.status}`);
      return apiError(409, "PAYMENT_NOT_DONE", "결제가 완료되지 않았어요.");
    }

    console.info(`[payment] confirmed order=${order.orderId} amount=${order.amount} method=${payment.method ?? "-"}`);
    const receiptToken = signReceipt({ orderId: order.orderId, productCode: order.productCode, inputHash: order.inputHash });
    return NextResponse.json({ receiptToken, orderId: order.orderId, amount: order.amount });
  } catch (e) {
    if (e instanceof PaymentError) {
      console.warn(`[payment] confirm failed code=${e.code} status=${e.status}`);
      return apiError(e.status >= 500 ? 502 : 400, e.code, e.message);
    }
    if (e instanceof PaymentConfigError || e instanceof TokenConfigError) {
      return apiError(503, "PAYMENT_NOT_CONFIGURED", "결제 설정이 완료되지 않았어요.");
    }
    console.error("[payment] unexpected error", e instanceof Error ? e.name : "unknown");
    return apiError(500, "INTERNAL", "결제 확인 중 문제가 생겼어요.");
  }
}
