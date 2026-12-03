import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/common/SiteFooter";
import { PRODUCTS } from "@/core/payment/products";
import { BUSINESS, POLICY_EFFECTIVE_DATE } from "@/lib/business-info";

export const metadata: Metadata = { title: "환불 정책 - 톡궁합" };

/**
 * 환불 정책. 최종 문구는 법률 검토 권장.
 * 결제 버튼 아래 안내(PayButton)와 내용이 어긋나지 않게 함께 고친다.
 */

const OPERATOR = BUSINESS.name;
const REPRESENTATIVE = BUSINESS.representative;
const CONTACT = `${BUSINESS.email} · ${BUSINESS.phone}`;
const EFFECTIVE_DATE = POLICY_EFFECTIVE_DATE;

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-base font-black">{children}</h2>;
}

export default function RefundPage() {
  const price = PRODUCTS.basic.amount.toLocaleString();
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-16">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>

      <article className="text-sm leading-relaxed text-foreground [&_li]:mt-1 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="pt-4 text-2xl font-black">환불 정책</h1>
        <p className="text-xs text-muted">시행일: {EFFECTIVE_DATE}</p>

        <H>1. 상품 안내</H>
        <ul>
          <li>상품명: {PRODUCTS.basic.orderName}</li>
          <li>가격: {price}원 (1회 결제, 정기결제·자동결제 없음)</li>
          <li>
            제공 내용: 대화 습관 비교 통계, 각자의 대화 사고방식, 잘 맞는 점, 엇갈리기 쉬운 점, 관계가 좋아지는 대화법
            등 AI 상세 리포트
          </li>
          <li>제공 방법: 결제 직후 웹 화면에서 바로 제공되는 디지털 콘텐츠 (배송 없음)</li>
          <li>
            결제 전 무료 미리보기(동물 캐릭터, 관계 유형, 궁합 점수, 관계 별명·총평)로 콘텐츠를 미리 확인할 수 있습니다.
          </li>
        </ul>

        <H>2. 전액 환불되는 경우</H>
        <ul>
          <li>결제 후 시스템 오류 등으로 상세 리포트가 제공되지 않은 경우</li>
          <li>같은 대화에 대해 중복 결제된 경우</li>
          <li>결제 후 상세 리포트를 열람하지 않은 상태에서 결제일로부터 7일 이내에 환불을 요청한 경우</li>
        </ul>

        <H>3. 환불이 제한되는 경우</H>
        <p>
          상세 리포트는 결제 즉시 제공되는 디지털 콘텐츠로, <b>리포트를 열람한 이후에는</b> 「전자상거래 등에서의
          소비자보호에 관한 법률」 제17조 제2항 제5호에 따라 <b>단순 변심에 의한 청약철회(환불)가 제한</b>됩니다. 이
          내용은 결제 버튼 바로 아래에 미리 안내됩니다.
        </p>
        <p>
          다만 리포트 내용이 안내된 상품 내용과 다르거나 제공 과정에 문제가 있었던 경우에는 같은 법 제17조 제3항에 따라
          환불을 요청할 수 있습니다.
        </p>

        <H>4. 꼭 알아 두세요</H>
        <ul>
          <li>
            톡궁합은 개인정보 보호를 위해 대화와 리포트를 서버에 저장하지 않습니다. 결제 후 리포트는 결제한 브라우저
            탭에서만 볼 수 있고, <b>탭을 닫으면 다시 볼 수 없습니다.</b>
          </li>
          <li>리포트는 대화 패턴을 바탕으로 한 재미용 콘텐츠이며, 결과 내용에 대한 주관적 불만은 환불 사유가 되지 않습니다.</li>
        </ul>

        <H>5. 환불 요청 방법</H>
        <ul>
          <li>문의: {CONTACT}</li>
          <li>결제일, 결제 금액, 주문번호(결제 완료 문자 또는 카드 내역에서 확인)를 함께 보내 주세요.</li>
          <li>
            확인 후 영업일 기준 3일 이내에 결제 수단으로 취소 처리합니다. 카드사 사정에 따라 환불 반영까지 3~7영업일이
            걸릴 수 있습니다.
          </li>
        </ul>

        <H>6. 판매자 정보</H>
        <ul>
          <li>상호: {OPERATOR}</li>
          <li>대표자: {REPRESENTATIVE}</li>
          <li>사업자등록번호: {BUSINESS.registrationNumber}</li>
          {BUSINESS.mailOrderNumber && <li>통신판매업 신고번호: {BUSINESS.mailOrderNumber}</li>}
          <li>사업장 주소: {BUSINESS.address}</li>
          <li>문의: {CONTACT}</li>
        </ul>

        <p className="mt-8 text-xs text-muted">
          <Link href="/privacy" className="underline">
            개인정보처리방침
          </Link>
        </p>
      </article>
      <SiteFooter className="mt-12" />
    </div>
  );
}
