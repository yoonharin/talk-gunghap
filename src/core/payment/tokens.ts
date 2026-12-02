/**
 * 결제 관련 서명 토큰 (서버 전용).
 *  - 주문 토큰: 결제 준비 때 발급. 서버가 정한 금액과 주문번호, 분석할 대화(해시)를 묶는다.
 *  - 영수증 토큰: 결제 승인 후 발급. 이 대화(해시)에 대해 심층 리포트를 만들 수 있다는 증표.
 */

import { createHash } from "node:crypto";
import { signToken, verifyToken } from "@/lib/signed-token";
import type { ProductCode } from "./products";

export const ORDER_TTL_SECONDS = 30 * 60;
export const RECEIPT_TTL_SECONDS = 2 * 60 * 60;

export interface OrderTokenPayload {
  t: "order";
  orderId: string;
  productCode: ProductCode;
  amount: number;
  inputHash: string;
}

export interface ReceiptTokenPayload {
  t: "receipt";
  orderId: string;
  productCode: ProductCode;
  inputHash: string;
  /** 결제 없이 발급된 영수증: dev = 개발 환경, beta = 베타 테스터 */
  free?: "dev" | "beta";
}

export const signOrder = (p: Omit<OrderTokenPayload, "t">) => signToken<OrderTokenPayload>({ t: "order", ...p }, ORDER_TTL_SECONDS);
export const verifyOrder = (token: string) => verifyToken<OrderTokenPayload>(token, "order");

export const signReceipt = (p: Omit<ReceiptTokenPayload, "t">) =>
  signToken<ReceiptTokenPayload>({ t: "receipt", ...p }, RECEIPT_TTL_SECONDS);
export const verifyReceipt = (token: string) => verifyToken<ReceiptTokenPayload>(token, "receipt");

/** 브라우저의 crypto.subtle SHA-256 결과(소문자 hex)와 같은 값 */
export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export const isSha256Hex = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
