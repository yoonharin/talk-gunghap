import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/common/SiteFooter";
import { PRODUCTS } from "@/core/payment/products";
import { BUSINESS, POLICY_EFFECTIVE_DATE } from "@/lib/business-info";

export const metadata: Metadata = { title: "이용약관 - 톡궁합" };

/**
 * 이용약관 (초안). 최종 문구는 법률 검토 권장.
 * 환불 조항은 /refund 와 결제 버튼 아래 안내(PayButton)와 어긋나지 않게 함께 고친다.
 */

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-base font-black">{children}</h2>;
}

export default function TermsPage() {
  const price = PRODUCTS.basic.amount.toLocaleString();
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-16">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>

      <article className="text-sm leading-relaxed text-foreground [&_li]:mt-1 [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="pt-4 text-2xl font-black">이용약관</h1>
        <p className="text-xs text-muted">시행일: {POLICY_EFFECTIVE_DATE}</p>

        <H>제1조 (목적)</H>
        <p>
          이 약관은 {BUSINESS.name}(이하 &ldquo;회사&rdquo;)가 제공하는 톡궁합 서비스(이하 &ldquo;서비스&rdquo;)의 이용
          조건과 절차, 회사와 이용자의 권리·의무 및 책임 사항을 정합니다.
        </p>

        <H>제2조 (서비스의 내용)</H>
        <ol>
          <li>
            서비스는 이용자가 직접 올린 카카오톡 대화 내보내기 파일을 바탕으로, 대화 습관 통계와 AI 분석을 통해 두 사람의
            대화 스타일과 관계를 재미있게 풀어 보는 <b>엔터테인먼트용 디지털 콘텐츠</b>입니다.
          </li>
          <li>
            서비스는 생년월일·사주 등 개인의 운세 정보를 받거나 점술·운세를 제공하지 않으며, 대화에 나타난 패턴만을 분석
            대상으로 합니다.
          </li>
          <li>
            분석 결과(동물 캐릭터, 궁합 점수, 애착 성향·MBTI 해석 등)는 재미를 위한 해석이며, 실제 관계나 심리 상태,
            성격을 진단하거나 보증하지 않습니다.
          </li>
        </ol>

        <H>제3조 (상품과 가격)</H>
        <ul>
          <li>무료 미리보기: 동물 캐릭터, 관계 유형, 궁합 점수, 관계 별명과 총평</li>
          <li>
            유료 상품: {PRODUCTS.basic.orderName} — {price}원 (부가가치세 포함, 1회 결제, 정기결제·자동결제 없음)
          </li>
          <li>
            유료 상품 내용: 대화 습관 비교 통계, 자주 한 메시지 TOP 5, 각자의 대화 사고방식(애착 성향·MBTI 해석, 실제 대화
            예시), 잘 맞는 점과 엇갈리기 쉬운 점, 관계가 좋아지는 대화법, PDF 저장
          </li>
          <li>제공 방법: 결제 직후 웹 화면에서 바로 제공 (배송 없음)</li>
        </ul>

        <H>제4조 (이용자의 의무)</H>
        <ol>
          <li>이용자는 본인이 참여한 대화만 올려야 하며, 함께 대화한 사람이 원하지 않는 경우 분석하지 않아야 합니다.</li>
          <li>이용자는 분석 결과를 다른 사람을 비방하거나 괴롭히는 데 사용해서는 안 됩니다.</li>
          <li>서비스를 자동화된 방법으로 과도하게 요청하거나, 결제·보안 기능을 우회하려 해서는 안 됩니다.</li>
        </ol>

        <H>제5조 (개인정보 보호)</H>
        <p>
          회사는 대화 원본 파일을 서버로 받지 않으며, AI 분석에 필요한 최소한의 대화 일부만 개인정보를 가린 뒤 전송합니다.
          자세한 내용은{" "}
          <Link href="/privacy" className="font-bold underline">
            개인정보처리방침
          </Link>
          을 따릅니다.
        </p>

        <H>제6조 (청약철회와 환불)</H>
        <ol>
          <li>
            유료 상품은 결제 즉시 제공되는 디지털 콘텐츠로, 리포트를 열람한 이후에는 「전자상거래 등에서의 소비자보호에 관한
            법률」 제17조 제2항 제5호에 따라 단순 변심에 의한 청약철회(취소·환불)가 제한됩니다. 회사는 이 사실을 결제 버튼
            아래에 미리 안내합니다.
          </li>
          <li>
            결제 후 시스템 오류 등으로 리포트가 제공되지 않은 경우, 중복 결제된 경우, 리포트를 열람하지 않은 상태에서
            결제일로부터 7일 이내에 요청한 경우에는 전액 환불합니다.
          </li>
          <li>
            제공된 콘텐츠가 안내된 내용과 다르거나 제공 과정에 문제가 있었던 경우에는 같은 법 제17조 제3항에 따라 청약철회를
            요청할 수 있습니다.
          </li>
          <li>
            환불은 결제한 수단으로 취소 처리하며, 자세한 기준과 요청 방법은{" "}
            <Link href="/refund" className="font-bold underline">
              환불 정책
            </Link>
            을 따릅니다.
          </li>
        </ol>

        <H>제7조 (책임의 제한)</H>
        <ol>
          <li>분석 결과는 AI가 대화 패턴을 바탕으로 만든 재미용 해석으로, 회사는 그 정확성이나 특정 결과를 보증하지 않습니다.</li>
          <li>
            회사는 개인정보 보호를 위해 결과를 서버에 저장하지 않으므로, 이용자가 브라우저 탭을 닫아 사라진 결과는 다시 제공할
            수 없습니다. 필요한 경우 PDF 저장 기능을 이용해 주세요.
          </li>
          <li>천재지변, 외부 서비스(AI·결제·호스팅) 장애 등 회사가 통제할 수 없는 사유로 인한 서비스 중단에 대해서는 책임이 제한됩니다.</li>
        </ol>

        <H>제8조 (약관의 변경)</H>
        <p>회사는 관련 법령을 위반하지 않는 범위에서 약관을 변경할 수 있으며, 변경 시 시행일 7일 전부터 서비스 화면에 알립니다.</p>

        <H>제9조 (분쟁 해결)</H>
        <p>
          서비스 이용과 관련한 문의나 불만은 {BUSINESS.email} 또는 {BUSINESS.phone}로 접수하며, 회사는 성실히 답변합니다. 분쟁은 대한민국 법을
          따르고, 관할 법원은 민사소송법에 따릅니다.
        </p>
      </article>
      <SiteFooter className="mt-12" />
    </div>
  );
}
