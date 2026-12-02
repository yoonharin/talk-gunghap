import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as deepPOST } from "@/app/api/analysis/deep/route";
import { POST as confirmPOST } from "@/app/api/payment/confirm/route";
import { POST as preparePOST } from "@/app/api/payment/prepare/route";
import { getProduct, PRODUCTS } from "@/core/payment/products";
import { sha256Hex, signOrder, signReceipt, verifyOrder, verifyReceipt } from "@/core/payment/tokens";
import { signToken, verifyToken } from "@/lib/signed-token";

const ENV = { ...process.env };
const HASH = createHash("sha256").update("hello", "utf8").digest("hex");

let ipCounter = 0;
function req(url: string, body: unknown) {
  ipCounter++;
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", host: "localhost", "x-forwarded-for": `10.0.0.${ipCounter % 250}` },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  process.env.PAYMENT_TOKEN_SECRET = "x".repeat(40);
  process.env.TOSS_SECRET_KEY = "test_sk_dummy";
  process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY = "test_ck_dummy";
});
afterEach(() => {
  process.env = { ...ENV };
  vi.unstubAllGlobals();
});

describe("서명 토큰", () => {
  it("서명·검증", () => {
    const t = signToken({ t: "order", v: 1 }, 60);
    expect(verifyToken<{ t: "order"; v: number }>(t, "order")?.v).toBe(1);
  });
  it("내용을 바꾸면 검증 실패", () => {
    const t = signToken({ t: "order", amount: 990 }, 60);
    const [, sig] = t.split(".");
    const forged = `${Buffer.from(JSON.stringify({ t: "order", amount: 10, exp: 9_999_999_999 })).toString("base64url")}.${sig}`;
    expect(verifyToken(forged, "order")).toBeNull();
  });
  it("만료되면 실패", () => {
    const t = signToken({ t: "order" }, 60, Date.now() - 120_000);
    expect(verifyToken(t, "order")).toBeNull();
  });
  it("종류가 다르면 실패 (주문 토큰을 영수증으로 못 씀)", () => {
    const order = signOrder({ orderId: "tg-1", productCode: "basic", amount: 990, inputHash: HASH });
    expect(verifyReceipt(order)).toBeNull();
    expect(verifyOrder(order)?.amount).toBe(990);
  });
  it("비밀값이 없으면 오류", () => {
    delete process.env.PAYMENT_TOKEN_SECRET;
    expect(() => signToken({ t: "order" }, 60)).toThrow();
  });
});

describe("상품표·해시", () => {
  it("금액은 서버 상품표에서", () => {
    expect(getProduct("basic")?.amount).toBe(990);
    expect(getProduct("free")).toBeNull();
    expect(PRODUCTS.basic.orderName.length).toBeLessThanOrEqual(100);
  });
  it("sha256Hex는 소문자 hex", () => {
    expect(sha256Hex("hello")).toBe(HASH);
  });
});

describe("POST /api/payment/prepare", () => {
  it("금액은 브라우저가 보낸 값이 아니라 상품표 값", async () => {
    const res = await preparePOST(req("/api/payment/prepare", { productCode: "basic", inputHash: HASH, amount: 1 }));
    const json = await res.json();
    expect(json.mode).toBe("toss");
    expect(json.amount).toBe(990);
    expect(json.orderId).toMatch(/^[A-Za-z0-9_=-]{6,64}$/);
    expect(verifyOrder(json.orderToken)?.inputHash).toBe(HASH);
  });
  it("잘못된 상품·해시는 거절", async () => {
    expect((await preparePOST(req("/api/payment/prepare", { productCode: "vip", inputHash: HASH }))).status).toBe(400);
    expect((await preparePOST(req("/api/payment/prepare", { productCode: "basic", inputHash: "abc" }))).status).toBe(400);
  });
  it("토스 키가 없으면 배포 환경에서는 503 (개발 모드 우회는 production 에서 동작하지 않음)", async () => {
    delete process.env.TOSS_SECRET_KEY;
    vi.stubEnv("NODE_ENV", "production");
    const res = await preparePOST(req("/api/payment/prepare", { productCode: "basic", inputHash: HASH }));
    expect(res.status).toBe(503);
    vi.unstubAllEnvs();
  });
  it("다른 사이트에서 호출하면 403", async () => {
    const r = new Request("http://localhost/api/payment/prepare", {
      method: "POST",
      headers: { "content-type": "application/json", host: "localhost", origin: "https://evil.example" },
      body: JSON.stringify({ productCode: "basic", inputHash: HASH }),
    });
    expect((await preparePOST(r)).status).toBe(403);
  });
});

describe("POST /api/payment/confirm", () => {
  const orderToken = () => signOrder({ orderId: "tg-order1", productCode: "basic", amount: 990, inputHash: HASH });

  function mockToss(responses: { status: number; body: unknown }[]) {
    const fetchMock = vi.fn();
    for (const r of responses) fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(r.body), { status: r.status }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("금액을 바꾸면 토스 호출 없이 거절 (위변조)", async () => {
    const fetchMock = mockToss([]);
    const res = await confirmPOST(
      req("/api/payment/confirm", { paymentKey: "pk", orderId: "tg-order1", amount: 10, orderToken: orderToken() }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("AMOUNT_MISMATCH");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("주문번호가 다르면 거절", async () => {
    const res = await confirmPOST(
      req("/api/payment/confirm", { paymentKey: "pk", orderId: "tg-other", amount: 990, orderToken: orderToken() }),
    );
    expect((await res.json()).error.code).toBe("ORDER_MISMATCH");
  });

  it("정상 승인 → 영수증 발급, 멱등키·Basic 인증 헤더 사용", async () => {
    const fetchMock = mockToss([
      { status: 200, body: { paymentKey: "pk", orderId: "tg-order1", orderName: "x", status: "DONE", totalAmount: 990 } },
    ]);
    const res = await confirmPOST(
      req("/api/payment/confirm", { paymentKey: "pk", orderId: "tg-order1", amount: 990, orderToken: orderToken() }),
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(verifyReceipt(json.receiptToken)?.inputHash).toBe(HASH);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.tosspayments.com/v1/payments/confirm");
    expect(init.headers["Idempotency-Key"]).toBe("confirm-tg-order1");
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from("test_sk_dummy:").toString("base64")}`);
  });

  it("이미 승인된 결제(중복 요청)는 조회로 확인 후 영수증 발급", async () => {
    mockToss([
      { status: 400, body: { code: "ALREADY_PROCESSED_PAYMENT", message: "이미 처리된 결제 입니다." } },
      { status: 200, body: { paymentKey: "pk", orderId: "tg-order1", orderName: "x", status: "DONE", totalAmount: 990 } },
    ]);
    const res = await confirmPOST(
      req("/api/payment/confirm", { paymentKey: "pk", orderId: "tg-order1", amount: 990, orderToken: orderToken() }),
    );
    expect(res.status).toBe(200);
  });

  it("토스 승인 실패는 영수증 없음", async () => {
    mockToss([{ status: 403, body: { code: "REJECT_CARD_COMPANY", message: "카드 거절" } }]);
    const res = await confirmPOST(
      req("/api/payment/confirm", { paymentKey: "pk", orderId: "tg-order1", amount: 990, orderToken: orderToken() }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).receiptToken).toBeUndefined();
  });

  it("승인 응답 금액이 다르면 영수증 없음", async () => {
    mockToss([
      { status: 200, body: { paymentKey: "pk", orderId: "tg-order1", orderName: "x", status: "DONE", totalAmount: 10 } },
    ]);
    const res = await confirmPOST(
      req("/api/payment/confirm", { paymentKey: "pk", orderId: "tg-order1", amount: 990, orderToken: orderToken() }),
    );
    expect(res.status).toBe(409);
  });
});

describe("POST /api/analysis/deep (결제 확인 후에만)", () => {
  it("영수증 없으면 402", async () => {
    const res = await deepPOST(req("/api/analysis/deep", { inputJson: "hello" }));
    expect(res.status).toBe(402);
  });
  it("다른 대화에 영수증을 쓰면 403", async () => {
    const receiptToken = signReceipt({ orderId: "tg-1", productCode: "basic", inputHash: HASH });
    const res = await deepPOST(req("/api/analysis/deep", { inputJson: "other chat", receiptToken }));
    expect(res.status).toBe(403);
  });
  it("위조된 영수증은 402", async () => {
    const res = await deepPOST(req("/api/analysis/deep", { inputJson: "hello", receiptToken: "abc.def" }));
    expect(res.status).toBe(402);
  });
});
