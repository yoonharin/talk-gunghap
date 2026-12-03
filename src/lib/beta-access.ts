/**
 * 베타 테스터 초대 코드 (서버 전용).
 * 서비스 화면은 누구나 쓰고, 초대 코드는 990원 결제를 건너뛸 때만 확인한다.
 *
 *  BETA_ACCESS_CODES="코드1,코드2,..."  테스터별 초대 코드. 비어 있으면 초대 코드 기능 꺼짐.
 *  BETA_FREE_PAYMENT="true"            초대 코드를 확인한 테스터는 결제 없이 리포트를 연다.
 *
 * 쿠키 값: <코드 해시 앞 16자>.<서명>
 *  - 서명은 PAYMENT_TOKEN_SECRET 으로 만든 HMAC-SHA256 (위조 불가)
 *  - 코드 해시가 지금 목록에 없으면 거절 → 목록에서 코드를 지우면 즉시 차단
 * Web Crypto(crypto.subtle)만 써서 proxy 와 API 어디서든 동작한다.
 */

export const BETA_COOKIE = "tg_beta";
export const BETA_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // 30일

const enc = new TextEncoder();

function codes(): string[] {
  return (process.env.BETA_ACCESS_CODES ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter((c) => c.length >= 4);
}

export function isBetaGateEnabled(): boolean {
  return codes().length > 0;
}

export function isBetaFreePayment(): boolean {
  return isBetaGateEnabled() && process.env.BETA_FREE_PAYMENT === "true";
}

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function codeHash(code: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(`tg-beta:${code}`))).slice(0, 16);
}

async function hmacKey(): Promise<CryptoKey> {
  const secret = process.env.PAYMENT_TOKEN_SECRET ?? "";
  if (secret.length < 32) throw new Error("PAYMENT_TOKEN_SECRET이 설정되지 않았습니다");
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function sign(data: string): Promise<string> {
  return hex(await crypto.subtle.sign("HMAC", await hmacKey(), enc.encode(`beta:${data}`)));
}

/** 입력한 코드가 맞으면 쿠키 값을, 아니면 null */
export async function issueBetaCookie(inputCode: string): Promise<string | null> {
  const code = inputCode.trim();
  if (!code || code.length > 100) return null;
  const given = await codeHash(code);
  const allowed = await Promise.all(codes().map(codeHash));
  // 해시끼리 비교 (원문 길이·내용이 비교 시간에 드러나지 않게)
  if (!allowed.includes(given)) return null;
  return `${given}.${await sign(given)}`;
}

/** 쿠키가 유효한지 (서명 + 지금 목록에 있는 코드인지) */
export async function verifyBetaCookie(value: string | undefined | null): Promise<boolean> {
  if (!value) return false;
  const [hash, sig] = value.split(".");
  if (!hash || !sig || hash.length !== 16 || !/^[0-9a-f]+$/.test(sig)) return false;
  try {
    const key = await hmacKey();
    const sigBytes = new Uint8Array(sig.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
    const ok = await crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(`beta:${hash}`));
    if (!ok) return false;
  } catch {
    return false;
  }
  const allowed = await Promise.all(codes().map(codeHash));
  return allowed.includes(hash);
}

/** Request 의 Cookie 헤더에서 베타 쿠키를 읽는다 */
export function readBetaCookie(req: Request): string | null {
  const cookie = req.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === BETA_COOKIE) return decodeURIComponent(v.join("="));
  }
  return null;
}

/** 베타 제한이 켜져 있으면 쿠키를 확인한다. 제한이 꺼져 있으면 항상 true */
export async function hasBetaAccess(req: Request): Promise<boolean> {
  if (!isBetaGateEnabled()) return true;
  return verifyBetaCookie(readBetaCookie(req));
}
