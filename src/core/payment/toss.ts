/**
 * 토스페이먼츠 서버 API (서버 전용). 결제창(API 개별 연동 키) 기준.
 *  - 승인: POST /v1/payments/confirm
 *  - 조회: GET  /v1/payments/{paymentKey}
 * 인증: Basic base64(시크릿키 + ":")
 */

const API_BASE = "https://api.tosspayments.com";

export class PaymentConfigError extends Error {
  constructor() {
    super("TOSS_SECRET_KEY가 설정되지 않았습니다");
    this.name = "PaymentConfigError";
  }
}

export class PaymentError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export interface TossPayment {
  paymentKey: string;
  orderId: string;
  orderName: string;
  status: string;
  totalAmount: number;
  method?: string;
  approvedAt?: string;
}

export function isTossConfigured(): boolean {
  return !!process.env.TOSS_SECRET_KEY && !!process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
}

function authHeader(): string {
  const key = process.env.TOSS_SECRET_KEY;
  if (!key) throw new PaymentConfigError();
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}

async function call<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { Authorization: authHeader(), "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => null)) as (T & { code?: string; message?: string }) | null;
  if (!res.ok || !body) {
    throw new PaymentError(body?.message ?? "결제 서버 응답 오류", body?.code ?? "UNKNOWN", res.status);
  }
  return body;
}

export function getPayment(paymentKey: string): Promise<TossPayment> {
  return call<TossPayment>(`/v1/payments/${encodeURIComponent(paymentKey)}`, { method: "GET" });
}

/**
 * 결제를 승인한다. 같은 주문을 두 번 승인하려 하면(새로고침·중복 클릭)
 * 토스가 ALREADY_PROCESSED_PAYMENT 를 돌려주므로, 그때는 조회해서 이미 완료된 결제인지 확인한다.
 */
export async function confirmPayment(p: { paymentKey: string; orderId: string; amount: number }): Promise<TossPayment> {
  try {
    return await call<TossPayment>("/v1/payments/confirm", {
      method: "POST",
      // 같은 주문의 승인 요청은 같은 키로 보내 중복 승인을 막는다 (멱등성)
      headers: { "Idempotency-Key": `confirm-${p.orderId}` },
      body: JSON.stringify(p),
    });
  } catch (e) {
    if (e instanceof PaymentError && e.code === "ALREADY_PROCESSED_PAYMENT") {
      return getPayment(p.paymentKey);
    }
    throw e;
  }
}
