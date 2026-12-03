import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as loginPOST } from "@/app/api/beta/login/route";
import { POST as preparePOST } from "@/app/api/payment/prepare/route";
import { verifyReceipt } from "@/core/payment/tokens";
import { BETA_COOKIE, issueBetaCookie, verifyBetaCookie } from "@/lib/beta-access";
import { proxy } from "@/proxy";

const ENV = { ...process.env };
const HASH = "a".repeat(64);
let ip = 0;

beforeEach(() => {
  process.env.PAYMENT_TOKEN_SECRET = "s".repeat(40);
  process.env.BETA_ACCESS_CODES = "tester-one,tester-two";
  process.env.BETA_FREE_PAYMENT = "true";
});
afterEach(() => {
  process.env = { ...ENV };
});

function apiReq(url: string, body: unknown, cookie?: string) {
  ip++;
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "localhost",
      "x-forwarded-for": `10.1.0.${ip % 250}`,
      ...(cookie ? { cookie: `${BETA_COOKIE}=${cookie}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("베타 초대 코드", () => {
  it("맞는 코드만 쿠키 발급, 쿠키는 검증 통과", async () => {
    expect(await issueBetaCookie("wrong")).toBeNull();
    const c = await issueBetaCookie("tester-one");
    expect(c).toBeTruthy();
    expect(await verifyBetaCookie(c)).toBe(true);
  });

  it("쿠키를 위조하면 실패", async () => {
    const c = (await issueBetaCookie("tester-one"))!;
    const [hash] = c.split(".");
    expect(await verifyBetaCookie(`${hash}.${"0".repeat(64)}`)).toBe(false);
    expect(await verifyBetaCookie("garbage")).toBe(false);
  });

  it("목록에서 코드를 지우면 기존 쿠키도 바로 무효", async () => {
    const c = (await issueBetaCookie("tester-two"))!;
    process.env.BETA_ACCESS_CODES = "tester-one";
    expect(await verifyBetaCookie(c)).toBe(false);
  });

  it("로그인 API: 틀린 코드 401, 맞는 코드는 httpOnly 쿠키", async () => {
    expect((await loginPOST(apiReq("/api/beta/login", { code: "nope" }))).status).toBe(401);
    const res = await loginPOST(apiReq("/api/beta/login", { code: "tester-one" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/tg_beta=.*HttpOnly/i);
  });
});

describe("proxy (접근 제한)", () => {
  it("쿠키 없으면 페이지는 /beta 로, API 는 401", async () => {
    const page = await proxy(new NextRequest("http://localhost/upload?type=couple"));
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toContain("/beta?next=%2Fupload%3Ftype%3Dcouple");
    const api = await proxy(new NextRequest("http://localhost/api/analysis", { method: "POST" }));
    expect(api.status).toBe(401);
  });

  it("메인·약관·정책과 베타 입장 페이지는 열려 있음", async () => {
    for (const p of ["/", "/terms", "/privacy", "/refund", "/beta", "/api/beta/login"]) {
      const res = await proxy(new NextRequest(`http://localhost${p}`));
      expect(res.headers.get("location")).toBeNull();
      expect(res.status).toBe(200);
    }
  });

  it("메인만 열리고 그 아래 기능 화면은 막힘", async () => {
    for (const p of ["/upload", "/participants", "/analyzing", "/preview", "/report", "/payment/success"]) {
      const res = await proxy(new NextRequest(`http://localhost${p}`));
      expect(res.status).toBe(307);
    }
  });

  it("예전 vercel.app 주소는 대표 도메인으로 이동", async () => {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "talkgunghap.com";
    try {
      const res = await proxy(
        new NextRequest("https://talk-gunghap.vercel.app/refund?x=1", { headers: { host: "talk-gunghap.vercel.app" } }),
      );
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe("https://talkgunghap.com/refund?x=1");
    } finally {
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    }
  });

  it("유효한 쿠키면 통과", async () => {
    const c = (await issueBetaCookie("tester-one"))!;
    const res = await proxy(new NextRequest("http://localhost/upload", { headers: { cookie: `${BETA_COOKIE}=${c}` } }));
    expect(res.headers.get("location")).toBeNull();
  });

  it("초대 코드 목록이 비어 있으면 제한하지 않음", async () => {
    process.env.BETA_ACCESS_CODES = "";
    const res = await proxy(new NextRequest("http://localhost/upload"));
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("베타 테스터 결제 생략", () => {
  it("쿠키 없이는 API 자체가 막힘 (비용 악용 방지)", async () => {
    const res = await preparePOST(apiReq("/api/payment/prepare", { productCode: "basic", inputHash: HASH }));
    expect(res.status).toBe(401);
  });

  it("테스터는 결제 없이 이 대화에 묶인 영수증을 받음", async () => {
    const c = (await issueBetaCookie("tester-one"))!;
    const res = await preparePOST(apiReq("/api/payment/prepare", { productCode: "basic", inputHash: HASH }, c));
    const json = await res.json();
    expect(json.mode).toBe("free");
    expect(json.free).toBe("beta");
    const receipt = verifyReceipt(json.receiptToken);
    expect(receipt?.inputHash).toBe(HASH);
    expect(receipt?.free).toBe("beta");
  });

  it("BETA_FREE_PAYMENT 가 꺼져 있으면 일반 결제(포트원)로", async () => {
    process.env.BETA_FREE_PAYMENT = "false";
    process.env.NEXT_PUBLIC_PORTONE_STORE_ID = "store-x";
    process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY = "channel-key-x";
    process.env.PORTONE_API_SECRET = "secret-x";
    const c = (await issueBetaCookie("tester-one"))!;
    const json = await (await preparePOST(apiReq("/api/payment/prepare", { productCode: "basic", inputHash: HASH }, c))).json();
    expect(json.mode).toBe("portone");
  });
});
