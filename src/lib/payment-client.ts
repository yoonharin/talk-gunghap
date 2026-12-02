/**
 * 브라우저 쪽 결제 흐름 (토스페이먼츠 결제창, 카드).
 *  1. /api/payment/prepare 로 주문 생성 (금액은 서버가 정함)
 *  2. 주문 정보를 이 탭에 남기고 토스 결제창 호출 → 결제 후 /payment/success 로 이동
 *  3. /payment/success 에서 /api/payment/confirm 으로 서버 승인 → 영수증 토큰
 */

import { loadTossPayments } from "@tosspayments/tosspayments-sdk";
import type { AiContext, PaymentState } from "@/lib/chat-store";
import { setPendingOrder } from "@/lib/chat-store";

export type StartPaymentResult =
  | { kind: "redirecting" }
  | { kind: "paid"; payment: PaymentState } // 개발 모드·베타 테스트: 결제 생략
  | { kind: "error"; message: string };

function randomCustomerKey(): string {
  // 비회원 결제용 무작위 식별자 (추측 불가한 UUID, 규칙: 2~50자)
  return `guest-${crypto.randomUUID()}`;
}

export async function startPayment(ctx: AiContext): Promise<StartPaymentResult> {
  let prep: Record<string, unknown> | null;
  try {
    const res = await fetch("/api/payment/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productCode: "basic", inputHash: ctx.inputHash }),
    });
    prep = await res.json().catch(() => null);
    if (!res.ok || !prep) {
      return { kind: "error", message: (prep?.error as { message?: string })?.message ?? "결제를 준비하지 못했어요." };
    }
  } catch {
    return { kind: "error", message: "결제 서버에 연결하지 못했어요." };
  }

  if (prep.mode === "free") {
    return { kind: "paid", payment: { orderId: String(prep.orderId), receiptToken: String(prep.receiptToken), free: prep.free === "beta" ? "beta" : "dev" } };
  }

  const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
  if (!clientKey) return { kind: "error", message: "결제 설정이 완료되지 않았어요." };

  const orderId = String(prep.orderId);
  const amount = Number(prep.amount);
  setPendingOrder({ orderId, orderToken: String(prep.orderToken), amount });

  try {
    const toss = await loadTossPayments(clientKey);
    const payment = toss.payment({ customerKey: randomCustomerKey() });
    await payment.requestPayment({
      method: "CARD",
      amount: { currency: "KRW", value: amount },
      orderId,
      orderName: String(prep.orderName),
      successUrl: `${window.location.origin}/payment/success`,
      failUrl: `${window.location.origin}/payment/fail`,
    });
    return { kind: "redirecting" };
  } catch (e) {
    setPendingOrder(null);
    // 결제창을 닫은 경우 등
    const message = e instanceof Error && e.message ? e.message : "결제창을 열지 못했어요.";
    return { kind: "error", message };
  }
}

export async function confirmPaymentOnServer(p: {
  paymentKey: string;
  orderId: string;
  amount: number;
  orderToken: string;
}): Promise<{ ok: true; payment: PaymentState } | { ok: false; message: string }> {
  try {
    const res = await fetch("/api/payment/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.receiptToken) {
      return { ok: false, message: json?.error?.message ?? "결제를 확인하지 못했어요." };
    }
    return { ok: true, payment: { orderId: String(json.orderId), receiptToken: String(json.receiptToken) } };
  } catch {
    return { ok: false, message: "결제 확인 중 연결이 끊겼어요. 잠시 후 이 페이지를 새로고침해 주세요." };
  }
}
