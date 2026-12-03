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
  process.env.NEXT_PUBLIC_PORTONE_STORE_ID = "store-test";
  process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY = "channel-key-test";
  process.env.PORTONE_API_SECRET = "secret-dummy";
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
    expect(json.mode).toBe("portone");
    expect(json.amount).toBe(990);
    // KICC 결제 ID 규칙: 40자 이내, 영문·숫자·-·_
    expect(json.orderId).toMatch(/^[A-Za-z0-9_-]{1,40}$/);
    expect(verifyOrder(json.orderToken)?.inputHash).toBe(HASH);
  });
  it("잘못된 상품·해시는 거절", async () => {
    expect((await preparePOST(req("/api/payment/prepare", { productCode: "vip", inputHash: HASH }))).status).toBe(400);
    expect((await preparePOST(req("/api/payment/prepare", { productCode: "basic", inputHash: "abc" }))).status).toBe(400);
  });
  it("포트원 설정이 없으면 배포 환경에서는 503 (개발 모드 우회는 production 에서 동작하지 않음)", async () => {
    delete process.env.PORTONE_API_SECRET;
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

describe("POST /api/payment/confirm (포트원 조회 검증)", () => {
  const orderToken = () => signOrder({ orderId: "tg-order1", productCode: "basic", amount: 990, inputHash: HASH });
  const paid = (over: Record<string, unknown> = {}) => ({
    id: "tg-order1",
    status: "PAID",
    storeId: "store-test",
    orderName: "x",
    currency: "KRW",
    amount: { total: 990 },
    channel: { type: "LIVE", key: "channel-key-test", pgProvider: "KICC_V2" },
    ...over,
  });

  function mockPortOne(responses: { status: number; body: unknown }[]) {
    const fetchMock = vi.fn();
    for (const r of responses) fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(r.body), { status: r.status }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }
  const confirm = (paymentId = "tg-order1") => confirmPOST(req("/api/payment/confirm", { paymentId, orderToken: orderToken() }));

  it("결제 ID가 주문과 다르면 포트원 호출 없이 거절", async () => {
    const fetchMock = mockPortOne([]);
    const res = await confirm("tg-other");
    expect((await res.json()).error.code).toBe("ORDER_MISMATCH");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("정상 결제 → 영수증 발급, PortOne 인증 헤더로 조회", async () => {
    const fetchMock = mockPortOne([{ status: 200, body: paid() }]);
    const res = await confirm();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(verifyReceipt(json.receiptToken)?.inputHash).toBe(HASH);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.portone.io/payments/tg-order1");
    expect(init.headers.Authorization).toBe("PortOne secret-dummy");
  });

  it("같은 결제를 다시 확인해도(새로고침) 영수증 발급", async () => {
    mockPortOne([{ status: 200, body: paid() }, { status: 200, body: paid() }]);
    expect((await confirm()).status).toBe(200);
    expect((await confirm()).status).toBe(200);
  });

  it("결제 완료 상태가 아니면 409", async () => {
    mockPortOne([{ status: 200, body: paid({ status: "FAILED" }) }]);
    const res = await confirm();
    expect(res.status).toBe(409);
    expect((await res.json()).receiptToken).toBeUndefined();
  });

  it("금액·통화·상점·채널이 다르면 영수증 없음 (위변조)", async () => {
    for (const over of [
      { amount: { total: 10 } },
      { currency: "USD" },
      { storeId: "store-other" },
      { channel: { type: "LIVE", key: "channel-key-other" } },
    ]) {
      mockPortOne([{ status: 200, body: paid(over) }]);
      const res = await confirm();
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("PAYMENT_MISMATCH");
    }
  });

  it("테스트 채널 결제는 배포 환경에서 거절, 허용 설정이 있으면 통과", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockPortOne([{ status: 200, body: paid({ channel: { type: "TEST", key: "channel-key-test" } }) }]);
    expect((await (await confirm()).json()).error.code).toBe("TEST_PAYMENT");

    process.env.PORTONE_ALLOW_TEST_PAYMENTS = "true";
    mockPortOne([{ status: 200, body: paid({ channel: { type: "TEST", key: "channel-key-test" } }) }]);
    expect((await confirm()).status).toBe(200);
    vi.unstubAllEnvs();
  });

  it("포트원에 없는 결제는 404", async () => {
    mockPortOne([{ status: 404, body: { type: "PAYMENT_NOT_FOUND", message: "not found" } }]);
    expect((await confirm()).status).toBe(404);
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
