/**
 * 상품표. 결제 금액은 반드시 여기(서버)에서 정한다. 브라우저가 보낸 금액은 믿지 않는다.
 */

export type ProductCode = "basic";

export interface Product {
  code: ProductCode;
  /** 결제창에 보이는 이름 (최대 100자) */
  orderName: string;
  amount: number;
}

export const PRODUCTS: Record<ProductCode, Product> = {
  basic: { code: "basic", orderName: "톡궁합 우리 사이 한 장 분석", amount: 990 },
};

export function getProduct(code: unknown): Product | null {
  return typeof code === "string" && code in PRODUCTS ? PRODUCTS[code as ProductCode] : null;
}
