/**
 * 서버 비밀값(PAYMENT_TOKEN_SECRET)으로 서명한 짧은 수명의 토큰 (서버 전용).
 * DB 없이 "이 주문 금액은 서버가 정했다", "이 대화는 결제되었다"를 확인하는 데 쓴다.
 * 형식: base64url(JSON payload) + "." + base64url(HMAC-SHA256)
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export class TokenConfigError extends Error {
  constructor() {
    super("PAYMENT_TOKEN_SECRET이 설정되지 않았거나 너무 짧습니다");
    this.name = "TokenConfigError";
  }
}

function secret(): string {
  const s = process.env.PAYMENT_TOKEN_SECRET ?? "";
  if (s.length < 32) throw new TokenConfigError();
  return s;
}

const b64 = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");
const mac = (data: string, key: string) => createHmac("sha256", key).update(data).digest();

export function signToken<T extends { t: string }>(payload: T, ttlSeconds: number, now = Date.now()): string {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(now / 1000) + ttlSeconds }));
  return `${body}.${b64(mac(body, secret()))}`;
}

/** 서명·만료·종류(t)를 확인한다. 하나라도 틀리면 null */
export function verifyToken<T extends { t: string }>(token: string, kind: T["t"], now = Date.now()): (T & { exp: number }) | null {
  if (typeof token !== "string" || token.length > 2000) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = mac(body, secret());
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp: number };
    if (payload.t !== kind) return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < now) return null;
    return payload;
  } catch {
    return null;
  }
}
