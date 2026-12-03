/**
 * 브라우저 쪽 결제 흐름 (포트원 V2 결제창, 카드).
 *  1. /api/payment/prepare 로 주문 생성 (금액·주문번호는 서버가 정함)
 *  2. 주문 정보를 이 탭에 남기고 포트원 결제창 호출
 *     - PC: 결제창이 끝나면 결과를 돌려받고 /payment/success 로 이동
 *     - 모바일: 결제사 화면을 거쳐 /payment/success?paymentId=... 로 돌아옴
 *  3. /payment/success 에서 /api/payment/confirm 으로 서버 검증 → 영수증 토큰
 */

import * as PortOne from "@portone/browser-sdk/v2";
import type { AiContext, PaymentState } from "@/lib/chat-store";
import { setPendingOrder } from "@/lib/chat-store";

export type StartPaymentResult =
  | { kind: "redirecting" }
  | { kind: "paid"; payment: PaymentState } // 개발 모드·베타 테스트: 결제 생략
  | { kind: "error"; message: string };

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

  const storeId = process.env.NEXT_PUBLIC_PORTONE_STORE_ID;
  const channelKey = process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY;
  if (!storeId || !channelKey) return { kind: "error", message: "결제 설정이 완료되지 않았어요." };

  const paymentId = String(prep.orderId);
  const amount = Number(prep.amount);
  setPendingOrder({ orderId: paymentId, orderToken: String(prep.orderToken), amount });

  try {
    const response = await PortOne.requestPayment({
      storeId,
      channelKey,
      paymentId,
      orderName: String(prep.orderName),
      totalAmount: amount,
      currency: "KRW",
      payMethod: "CARD",
      // 모바일은 결제사 화면으로 이동했다가 이 주소로 돌아온다
      redirectUrl: `${window.location.origin}/payment/success`,
    });
    // 모바일 리디렉션 방식이면 여기까지 오지 않거나 응답이 없다
    if (!response) return { kind: "redirecting" };
    if (response.code !== undefined) {
      setPendingOrder(null);
      return { kind: "error", message: response.message?.slice(0, 200) || "결제가 완료되지 않았어요." };
    }
    window.location.assign(`/payment/success?paymentId=${encodeURIComponent(response.paymentId)}`);
    return { kind: "redirecting" };
  } catch (e) {
    setPendingOrder(null);
    const message = e instanceof Error && e.message ? e.message : "결제창을 열지 못했어요.";
    return { kind: "error", message };
  }
}

export async function confirmPaymentOnServer(p: {
  paymentId: string;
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
