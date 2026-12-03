/**
 * 포트원 V2 서버 API (서버 전용).
 *  - 결제 단건 조회: GET https://api.portone.io/payments/{paymentId}
 * 인증: Authorization: PortOne {V2 API Secret}
 *
 * V2 결제창은 결제 완료와 동시에 승인까지 끝난다. 그래서 서버는 "승인"이 아니라
 * 포트원에 직접 조회해서 상태·금액·상점·채널이 우리가 요청한 것과 같은지 "검증"한다.
 */

const API_BASE = "https://api.portone.io";

export class PaymentConfigError extends Error {
  constructor() {
    super("포트원 결제 설정(PORTONE_API_SECRET 등)이 비어 있습니다");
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

/** 검증에 쓰는 필드만 골라 둔 결제 응답 */
export interface PortOnePayment {
  id: string;
  status: string; // READY | PENDING | VIRTUAL_ACCOUNT_ISSUED | PAID | FAILED | PARTIAL_CANCELLED | CANCELLED
  storeId: string;
  orderName: string;
  currency: string;
  amount: { total: number };
  channel?: { type?: "LIVE" | "TEST"; key?: string; pgProvider?: string };
  method?: { type?: string };
}

export function portoneConfig() {
  return {
    storeId: process.env.NEXT_PUBLIC_PORTONE_STORE_ID ?? "",
    channelKey: process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY ?? "",
    apiSecret: process.env.PORTONE_API_SECRET ?? "",
  };
}

export function isPortOneConfigured(): boolean {
  const c = portoneConfig();
  return !!(c.storeId && c.channelKey && c.apiSecret);
}

/**
 * 테스트 채널 결제(실제 돈이 나가지 않음)를 받아 줄지.
 * 개발 환경이거나 PORTONE_ALLOW_TEST_PAYMENTS=true 일 때만 허용 → 실서비스에서 테스트 결제로 리포트를 받는 것을 막는다.
 */
export function allowTestPayments(): boolean {
  return process.env.NODE_ENV === "development" || process.env.PORTONE_ALLOW_TEST_PAYMENTS === "true";
}

export async function getPayment(paymentId: string): Promise<PortOnePayment> {
  const { apiSecret } = portoneConfig();
  if (!apiSecret) throw new PaymentConfigError();
  const res = await fetch(`${API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: { Authorization: `PortOne ${apiSecret}` },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as (PortOnePayment & { type?: string; message?: string }) | null;
  if (!res.ok || !body) {
    throw new PaymentError(body?.message ?? "결제 서버 응답 오류", body?.type ?? "UNKNOWN", res.status);
  }
  return body;
}

export type VerifyFailure = "NOT_PAID" | "AMOUNT" | "CURRENCY" | "STORE" | "CHANNEL" | "TEST_CHANNEL";

/** 조회한 결제가 이 주문의 정상 결제인지 확인한다. 문제가 없으면 null */
export function checkPayment(
  p: PortOnePayment,
  expected: { paymentId: string; amount: number },
  opts = { allowTest: allowTestPayments(), ...portoneConfig() },
): VerifyFailure | null {
  if (p.id !== expected.paymentId || p.status !== "PAID") return "NOT_PAID";
  if (p.amount?.total !== expected.amount) return "AMOUNT";
  if (p.currency !== "KRW") return "CURRENCY";
  if (p.storeId !== opts.storeId) return "STORE";
  if (p.channel?.key && p.channel.key !== opts.channelKey) return "CHANNEL";
  if (p.channel?.type !== "LIVE" && !opts.allowTest) return "TEST_CHANNEL";
  return null;
}
