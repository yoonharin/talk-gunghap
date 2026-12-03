/**
 * POST /api/payment/confirm — 결제 완료 검증 (포트원 V2).
 * 본문: { paymentId, orderToken }
 *
 * 1. 주문 토큰 서명·만료 확인 → 서버가 만든 주문인지, 금액·대화(해시)는 무엇인지
 * 2. 결제 ID가 토큰의 주문번호와 같은지 확인
 * 3. 포트원에 결제를 직접 조회해서 상태 PAID, 금액, 통화, 상점, 채널(테스트/실결제)을 확인
 *    → 브라우저가 보낸 "결제 성공"은 믿지 않는다
 * 4. 통과하면 영수증 토큰 발급 (같은 결제를 다시 확인해도 같은 결과 → 새로고침에 안전)
 */

import { NextResponse } from "next/server";
import { checkPayment, getPayment, PaymentConfigError, PaymentError } from "@/core/payment/portone";
import { signReceipt, verifyOrder } from "@/core/payment/tokens";
import { apiError, guardJsonRequest } from "@/lib/api-guard";
import { TokenConfigError } from "@/lib/signed-token";

export const maxDuration = 60;

export async function POST(req: Request) {
  const guard = await guardJsonRequest(req, { bucket: "pay-confirm", limit: 10, windowMs: 60_000, maxBytes: 3000 });
  if (!guard.ok) return guard.response;
  const body = guard.json as { paymentId?: unknown; orderToken?: unknown };

  if (typeof body?.paymentId !== "string" || body.paymentId.length > 64 || typeof body.orderToken !== "string") {
    return apiError(400, "BAD_REQUEST", "요청 형식이 올바르지 않아요.");
  }

  try {
    const order = verifyOrder(body.orderToken);
    if (!order) return apiError(400, "ORDER_EXPIRED", "주문 정보가 만료되었어요. 처음부터 다시 결제해 주세요.");
    if (order.orderId !== body.paymentId) return apiError(400, "ORDER_MISMATCH", "주문 정보가 일치하지 않아요.");

    const payment = await getPayment(order.orderId);
    const failure = checkPayment(payment, { paymentId: order.orderId, amount: order.amount });
    if (failure) {
      console.warn(`[payment] verify failed order=${order.orderId} reason=${failure} status=${payment.status}`);
      if (failure === "NOT_PAID") return apiError(409, "PAYMENT_NOT_DONE", "결제가 완료되지 않았어요.");
      if (failure === "TEST_CHANNEL") return apiError(400, "TEST_PAYMENT", "테스트 결제는 이 서비스에서 사용할 수 없어요.");
      return apiError(400, "PAYMENT_MISMATCH", "결제 정보가 주문과 달라요. 문의해 주세요.");
    }

    console.info(
      `[payment] confirmed order=${order.orderId} amount=${order.amount} channel=${payment.channel?.type ?? "-"} method=${payment.method?.type ?? "-"}`,
    );
    const receiptToken = signReceipt({ orderId: order.orderId, productCode: order.productCode, inputHash: order.inputHash });
    return NextResponse.json({ receiptToken, orderId: order.orderId, amount: order.amount });
  } catch (e) {
    if (e instanceof PaymentError) {
      console.warn(`[payment] lookup failed code=${e.code} status=${e.status}`);
      if (e.status === 404) return apiError(404, "PAYMENT_NOT_FOUND", "결제 내역을 찾을 수 없어요.");
      return apiError(e.status >= 500 ? 502 : 400, e.code, "결제 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
    if (e instanceof PaymentConfigError || e instanceof TokenConfigError) {
      return apiError(503, "PAYMENT_NOT_CONFIGURED", "결제 설정이 완료되지 않았어요.");
    }
    console.error("[payment] unexpected error", e instanceof Error ? e.name : "unknown");
    return apiError(500, "INTERNAL", "결제 확인 중 문제가 생겼어요.");
  }
}
