import Link from "next/link";
import InAppBrowserNotice from "@/components/common/InAppBrowserNotice";
import SiteFooter from "@/components/common/SiteFooter";
import RelationshipPicker from "@/components/home/RelationshipPicker";
import { PRODUCTS } from "@/core/payment/products";

const STEPS = [
  { emoji: "📤", title: "카톡 대화 내보내기", desc: "대화방 설정 → 대화 내보내기 → 텍스트로 저장" },
  { emoji: "📄", title: "TXT 파일 올리기", desc: "분석할 사람과 기간을 골라요" },
  { emoji: "✨", title: "결과 확인 & 공유", desc: "우리 사이 캐릭터와 궁합을 확인해요" },
];

const PRICES = [
  { name: "무료 미리보기", price: "무료", desc: "두 사람의 동물 캐릭터 · 관계 유형 · 궁합 점수 · 관계 별명과 총평" },
  {
    name: PRODUCTS.basic.orderName,
    price: `${PRODUCTS.basic.amount.toLocaleString()}원`,
    desc: "대화 습관 비교 통계 · 자주 한 메시지 TOP 5 · 각자의 대화 사고방식(애착 성향·MBTI 해석, 실제 대화 예시) · 잘 맞는 점과 엇갈리기 쉬운 점 · 관계가 좋아지는 대화법 · PDF 저장",
    highlight: true,
  },
];

function ExampleCard() {
  return (
    <div className="relative w-full rounded-3xl border border-line bg-card p-5 shadow-lg shadow-brand/10">
      <span className="absolute -top-3 left-5 rounded-full bg-foreground px-3 py-1 text-[11px] font-bold text-white">
        결과 예시
      </span>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-1 flex-col items-center gap-1">
          <span className="text-4xl" aria-hidden>🐱</span>
          <span className="text-xs font-bold">츤데레 고양이</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-[11px] text-muted">궁합</span>
          <span className="text-3xl font-black text-brand">87</span>
          <span className="text-[11px] text-muted">점</span>
        </div>
        <div className="flex flex-1 flex-col items-center gap-1">
          <span className="text-4xl" aria-hidden>🐶</span>
          <span className="text-xs font-bold">관심 많은 강아지</span>
        </div>
      </div>
      <p className="mt-4 rounded-2xl bg-brand-soft px-4 py-3 text-center text-sm font-medium">
        “질문은 강아지가, 결정은 고양이가 하는 사이”
      </p>
    </div>
  );
}

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12">
      <header className="flex h-14 items-center">
        <span className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </span>
      </header>

      <section className="pt-6 text-center">
        <p className="mb-3 inline-block rounded-full bg-kakao px-3 py-1 text-xs font-bold">
          카톡 대화로 보는 우리 사이
        </p>
        <h1 className="text-[28px] font-black leading-tight">
          우리 사이,
          <br />
          <span className="text-brand">AI</span>는 어떻게 생각할까?
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          카톡 대화만 올리면 우리가 어떤 사이인지
          <br />
          재미있게 분석해 드려요.
        </p>
      </section>

      <div className="mt-6 empty:hidden">
        <InAppBrowserNotice />
      </div>

      <div className="mt-8">
        <ExampleCard />
      </div>

      <div className="mt-8">
        <RelationshipPicker />
      </div>

      <section className="mt-12" aria-labelledby="how-title">
        <h2 id="how-title" className="mb-4 text-lg font-black">이렇게 분석해요</h2>
        <ol className="flex flex-col gap-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex items-center gap-4 rounded-2xl border border-line bg-card p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl" aria-hidden>
                {s.emoji}
              </span>
              <div>
                <p className="text-sm font-bold">
                  <span className="mr-1 text-brand">{i + 1}.</span>
                  {s.title}
                </p>
                <p className="text-xs text-muted">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12" aria-labelledby="price-title">
        <h2 id="price-title" className="mb-4 text-lg font-black">가격 안내</h2>
        <ul className="flex flex-col gap-3">
          {PRICES.map((p) => (
            <li
              key={p.name}
              className={`rounded-2xl border p-4 ${p.highlight ? "border-brand bg-brand-soft" : "border-line bg-card"}`}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold">{p.name}</span>
                <span className={`text-lg font-black ${p.highlight ? "text-brand" : ""}`}>{p.price}</span>
              </div>
              <p className="mt-1 text-xs text-muted">{p.desc}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          1회 결제 상품이며 정기결제는 없어요. 결제 직후 웹 화면에서 바로 제공되는 디지털 콘텐츠예요. 생년월일·사주 정보는
          받지 않고, 카톡 대화 패턴만 AI로 분석하는 재미용 콘텐츠예요.{" "}
          <Link href="/refund" className="underline">
            환불 정책 보기
          </Link>
        </p>
      </section>

      <section className="mt-12 rounded-2xl border border-line bg-card p-5" aria-labelledby="privacy-title">
        <h2 id="privacy-title" className="mb-3 text-base font-black">
          <span aria-hidden>🔒</span> 개인정보는 이렇게 지켜요
        </h2>
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li>• 올린 대화 원본 파일은 서버로 보내지 않고, 브라우저에서 바로 읽어요.</li>
          <li>• 전화번호·이메일 같은 정보는 자동으로 가리고, 이름은 A·B로 바꿔요.</li>
          <li>
            • AI 분석을 위해 가린 대화 일부만 Anthropic(미국, Claude AI 제공 회사)으로 보내요. 분석 전에 꼭 동의를
            받아요.
          </li>
          <li>• 분석 결과는 톡궁합 서버에 저장하지 않아요. 브라우저 탭을 닫으면 사라져요.</li>
        </ul>
      </section>

      <p className="mt-10 text-center text-[11px] leading-relaxed text-muted">
        톡궁합의 분석 결과는 재미를 위한 콘텐츠이며,
        <br />
        실제 관계나 심리 상태를 판단하지 않아요.
      </p>
      <SiteFooter className="mt-4" />
    </div>
  );
}
