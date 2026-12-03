import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/common/SiteFooter";
import { BUSINESS, POLICY_EFFECTIVE_DATE } from "@/lib/business-info";

export const metadata: Metadata = { title: "개인정보처리방침 - 톡궁합" };

/**
 * 개인정보처리방침 (베타 초안).
 * ⚠️ 출시 전 법률 전문가 검토 권장.
 * 실제 동작(무엇을 보내고 저장하는지)이 바뀌면 이 문서도 함께 고쳐야 한다.
 */

const EFFECTIVE_DATE = POLICY_EFFECTIVE_DATE;
const OPERATOR = BUSINESS.name;
const CONTACT = `${BUSINESS.email} · ${BUSINESS.phone}`;

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-base font-black">{children}</h2>;
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-16">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>

      <article className="text-sm leading-relaxed text-foreground [&_li]:mt-1 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="pt-4 text-2xl font-black">개인정보처리방침</h1>
        <p className="text-xs text-muted">
          시행일: {EFFECTIVE_DATE} · 베타 테스트 버전
        </p>

        <p>
          {OPERATOR}(이하 &ldquo;운영자&rdquo;)는 톡궁합 서비스(이하 &ldquo;서비스&rdquo;)를 제공하면서 이용자와,
          이용자가 올린 대화에 등장하는 사람의 개인정보를 소중히 다룹니다. 이 방침은 「개인정보 보호법」에 따라 서비스가
          어떤 정보를 어떻게 처리하는지 알려 드립니다.
        </p>

        <H>1. 처리하는 정보와 목적</H>
        <ul>
          <li>
            <b>이용자가 올린 카카오톡 대화 파일</b>: 대화 분석 리포트를 만들기 위해 이용자의 브라우저 안에서만 읽습니다.
            원본 파일은 운영자의 서버로 전송되거나 저장되지 않습니다.
          </li>
          <li>
            <b>AI 분석용 대화 일부</b>: 전화번호·이메일·계좌번호·주민등록번호·카드번호·링크를 자동으로 가리고, 분석 대상의
            이름을 A·B로 바꾼 대화 일부(최대 1,600개 메시지)와 메시지 통계를 AI 분석에 사용합니다.
          </li>
          <li>
            <b>결제 정보</b>(유료 이용 시): 주문번호, 결제 금액, 결제 결과. 카드번호 등 결제 수단 정보는 결제대행사가
            처리하며 운영자는 받지 않습니다.
          </li>
          <li>
            <b>공유 링크용 리포트</b>(이용자가 &lsquo;링크로 공유하기&rsquo;를 누른 경우에만): 리포트를 링크로 보여 주기 위해
            캐릭터·점수·대화 통계·AI 리포트 글과 표시 이름을 서버에 임시로 보관합니다. 실제 대화 원문(예시 대화), AI에 보낸
            대화 일부, 결제 정보는 보관하지 않습니다.
          </li>
          <li>
            <b>베타 접속 정보</b>: 초대받은 테스터인지 확인하기 위한 쿠키(초대 코드 확인값). 다른 용도로 쓰지 않습니다.
          </li>
          <li>
            <b>서비스 운영 기록</b>: 오류·이용량 확인을 위한 서버 기록(요청 시각, IP 주소, 사용한 AI 토큰 수, 주문번호). 대화
            내용은 기록하지 않습니다.
          </li>
        </ul>

        <H>2. 대화 속 다른 사람(제3자)의 정보</H>
        <p>
          대화 파일에는 이용자뿐 아니라 함께 대화한 사람의 정보도 들어 있습니다. 서비스는 위와 같이 식별 가능한 정보를
          가리고 최소한의 대화만 분석에 사용합니다. 이용자는 함께 대화한 사람이 원하지 않는 경우 대화를 분석하지 않아야
          합니다. 대화에 등장하는 분이 처리 중단을 원하시면 아래 문의처로 연락해 주세요. 다만 서비스는 대화와 결과를
          서버에 저장하지 않으므로(링크로 공유한 리포트만 1일 보관), 이미 끝난 분석의 내용을 운영자가 찾아볼 수는 없습니다.
        </p>

        <H>3. 보관 기간과 파기</H>
        <ul>
          <li>대화 원본은 운영자의 서버에 저장하지 않습니다.</li>
          <li>
            분석 결과는 서버에 저장하지 않습니다. 다만 이용자가 &lsquo;링크로 공유하기&rsquo;를 누른 경우, 위의 공유 링크용
            리포트를 <b>1일(24시간)</b> 보관한 뒤 자동으로 삭제하며, 그 뒤에는 링크가 열리지 않습니다.
          </li>
          <li>
            분석 결과는 결제창 이동 중에도 이어지도록 이용자 브라우저 탭의 임시 저장소(sessionStorage)에만 보관되며, 탭을
            닫으면 브라우저가 삭제합니다.
          </li>
          <li>서버 운영 기록(접속 시각, 오류 기록 등 대화 내용이 없는 기록)은 최대 30일 보관 후 삭제합니다.</li>
          <li>결제 기록은 「전자상거래 등에서의 소비자보호에 관한 법률」에 따라 정해진 기간 동안 보관합니다.</li>
        </ul>

        <H>4. 개인정보의 국외 이전</H>
        <p>AI 분석을 위해 아래와 같이 정보를 국외로 이전합니다. 이용자는 분석 시작 전 동의 화면에서 이를 확인하고 동의합니다.</p>
        <div className="mt-3 overflow-hidden rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <tbody className="[&_td]:px-3 [&_td]:py-2 [&_th]:w-28 [&_th]:bg-background [&_th]:px-3 [&_th]:py-2 [&_tr]:border-b [&_tr]:border-line">
              <tr>
                <th>이전받는 자</th>
                <td>Anthropic, PBC (AI 서비스 제공) · 연락처: privacy@anthropic.com</td>
              </tr>
              <tr>
                <th>이전 국가</th>
                <td>미국</td>
              </tr>
              <tr>
                <th>이전 항목</th>
                <td>개인정보를 가리고 이름을 A·B로 바꾼 대화 일부, 메시지 통계, 관계 유형</td>
              </tr>
              <tr>
                <th>이전 일시·방법</th>
                <td>분석 시작 시와 결제 후 상세 리포트 생성 시, 암호화된 인터넷 통신(HTTPS)으로 전송</td>
              </tr>
              <tr>
                <th>이용 목적</th>
                <td>대화 분석 리포트 생성</td>
              </tr>
              <tr>
                <th>보유·이용 기간</th>
                <td>Anthropic의 상업용 API 데이터 보관 정책에 따라 최대 30일 보관 후 삭제되며, AI 학습에는 사용되지 않습니다. (이용 정책 위반이 의심되는 경우에는 더 길게 보관될 수 있습니다)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">국외 이전을 원하지 않으면 분석을 진행하지 않을 수 있으며, 이 경우 서비스를 이용할 수 없습니다.</p>

        <p className="mt-4">
          이용자가 &lsquo;링크로 공유하기&rsquo;를 누른 경우에만, 공유 링크를 열 수 있도록 아래와 같이 정보를 국외로 이전합니다.
        </p>
        <div className="mt-3 overflow-hidden rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <tbody className="[&_td]:px-3 [&_td]:py-2 [&_th]:w-28 [&_th]:bg-background [&_th]:px-3 [&_th]:py-2 [&_tr]:border-b [&_tr]:border-line">
              <tr>
                <th>이전받는 자</th>
                <td>Redis Ltd. (Redis Cloud, 데이터 저장 서비스 제공) · 연락처: redis.io 고객지원</td>
              </tr>
              <tr>
                <th>이전 국가</th>
                <td>일본 (도쿄 리전)</td>
              </tr>
              <tr>
                <th>이전 항목</th>
                <td>공유 링크용 리포트: 표시 이름, 캐릭터, 점수, 대화 통계, AI 리포트 글 (실제 대화 원문·결제 정보 제외)</td>
              </tr>
              <tr>
                <th>이전 일시·방법</th>
                <td>&lsquo;링크로 공유하기&rsquo;를 누를 때, 암호화된 인터넷 통신(HTTPS)으로 전송</td>
              </tr>
              <tr>
                <th>이용 목적</th>
                <td>공유 링크로 리포트 보여 주기</td>
              </tr>
              <tr>
                <th>보유·이용 기간</th>
                <td>1일(24시간) 보관 후 자동 삭제</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">
          국외 이전을 원하지 않으면 링크로 공유하기를 사용하지 않으면 되며, 다른 기능은 그대로 이용할 수 있습니다.
        </p>


        <H>5. 처리 위탁</H>
        <ul>
          <li>코리아포트원(주)(포트원), 한국정보통신(주)(KICC 이지페이): 결제 처리 (유료 이용 시)</li>
          <li>Vercel Inc.: 서비스 서버 운영(호스팅)</li>
          <li>Redis Ltd.(Redis Cloud): 공유 링크용 리포트 임시 보관(1일 후 자동 삭제, 링크로 공유한 경우에만)</li>
        </ul>

        <H>6. 이용자의 권리</H>
        <p>
          이용자는 언제든지 개인정보의 열람·정정·삭제·처리정지를 요청할 수 있습니다. 서비스는 대화와 결과를 저장하지
          않으므로, 브라우저 탭을 닫는 것만으로 이용자 기기의 결과도 삭제됩니다. 링크로 공유한 리포트는 1일 뒤 자동
          삭제되며, 그 전에 삭제를 원하면 공유 링크 주소와 함께 문의처로 연락해 주세요. 결제 기록 등 보관 중인 정보에 대한 요청은
          아래 문의처로 연락해 주세요.
        </p>

        <H>7. 만 14세 미만 아동</H>
        <p>서비스는 만 14세 미만 아동을 대상으로 하지 않습니다. [법정대리인 동의 절차 여부 검토 필요]</p>

        <H>8. 안전성 확보 조치</H>
        <ul>
          <li>모든 통신은 HTTPS로 암호화합니다.</li>
          <li>AI 전송 전 개인정보 자동 가림, 이름 익명화, 전송 범위 최소화</li>
          <li>API 키 등 비밀값은 서버 환경변수로만 관리하며 브라우저에 노출하지 않습니다.</li>
          <li>요청 횟수 제한과 접근 제어를 적용합니다.</li>
        </ul>

        <H>9. 개인정보 보호책임자 및 문의</H>
        <ul>
          <li>책임자: {BUSINESS.representative} ({OPERATOR} 대표)</li>
          <li>문의: {CONTACT}</li>
        </ul>
        <p className="text-xs text-muted">
          개인정보 침해에 대한 신고·상담은 개인정보침해신고센터(privacy.kisa.or.kr, 국번 없이 118)에도 할 수 있습니다.
        </p>

        <H>10. 방침 변경</H>
        <p>이 방침이 바뀌면 서비스 화면을 통해 시행 7일 전에 알립니다.</p>
      </article>
      <SiteFooter className="mt-12" />
    </div>
  );
}
