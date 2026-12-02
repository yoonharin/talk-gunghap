"use client";

import { useState, useSyncExternalStore } from "react";
import { currentPlatform, type Platform } from "@/lib/device";

/**
 * 기기별 카카오톡 대화 내보내기 안내.
 * ⚠️ 카카오톡 버전에 따라 메뉴 이름·위치가 다를 수 있다. 실제 화면을 보고 문구를 맞춰야 한다.
 */

interface Step {
  title: string;
  detail?: string;
  /** 사람들이 가장 많이 헤매는 단계 */
  key?: boolean;
}

const GUIDES: Record<Platform, { label: string; steps: Step[]; extra?: { title: string; steps: Step[] } }> = {
  ios: {
    label: "📱 iPhone",
    steps: [
      { title: "분석할 대화방에 들어가요", detail: "오른쪽 위 ☰(메뉴)를 눌러요." },
      { title: "아래쪽 ⚙️(설정) → '대화 내용 내보내기'", detail: "'텍스트 메시지만 보내기'를 골라요." },
      {
        title: "공유 창에서 '파일에 저장'을 눌러요",
        detail: "저장 위치는 'iPhone' 안의 '다운로드'처럼 찾기 쉬운 곳으로 골라 주세요. 위치를 기억해 두세요!",
        key: true,
      },
      { title: "톡궁합으로 돌아와 '대화 파일 선택하기'", detail: "'찾아보기' → 방금 저장한 위치에서 파일을 골라요." },
    ],
    extra: {
      title: "공유 창에 메일만 보인다면",
      steps: [
        { title: "내 메일 주소로 보내요" },
        { title: "메일 앱에서 받은 메일을 열고 첨부파일을 꾹 눌러요" },
        { title: "'파일에 저장' → 톡궁합에서 그 파일을 골라요", key: true },
      ],
    },
  },
  android: {
    label: "🤖 안드로이드",
    steps: [
      { title: "분석할 대화방에 들어가요", detail: "오른쪽 위 ☰(메뉴)를 눌러요." },
      { title: "아래쪽 ⚙️(설정) → '대화 내보내기'" },
      {
        title: "'텍스트만 보내기' 또는 '내부 저장소에 저장'",
        detail: "내부 저장소에 저장하면 보통 '다운로드' 또는 'KakaoTalk' 폴더에 저장돼요.",
        key: true,
      },
      { title: "톡궁합으로 돌아와 '대화 파일 선택하기'", detail: "'내 파일' → 저장한 폴더에서 파일을 골라요." },
    ],
  },
  desktop: {
    label: "💻 PC",
    steps: [
      { title: "PC 카카오톡에서 분석할 대화방을 열어요" },
      { title: "오른쪽 위 ☰(메뉴) → '대화 내보내기'(또는 '대화 내용 저장')" },
      { title: "TXT로 저장한 파일을 여기에 끌어다 놓아요", key: true },
    ],
  },
};

const noop = () => () => {};

export default function ExportGuide() {
  // 서버 렌더링에서는 PC 안내, 브라우저에서 실제 기기로 바꾼다 (화면 불일치 오류 방지)
  const detected = useSyncExternalStore(noop, currentPlatform, () => "desktop" as Platform);
  const [picked, setPicked] = useState<Platform | null>(null);
  const platform = picked ?? detected;
  const guide = GUIDES[platform];

  return (
    <section aria-labelledby="export-guide-title" className="rounded-2xl border border-line bg-card p-4">
      <h2 id="export-guide-title" className="text-sm font-black">
        카톡 대화는 이렇게 내보내요
      </h2>

      <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-background p-1" role="tablist">
        {(Object.keys(GUIDES) as Platform[]).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={platform === p}
            onClick={() => setPicked(p)}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              platform === p ? "bg-card text-foreground shadow-sm" : "text-muted"
            }`}
          >
            {GUIDES[p].label}
          </button>
        ))}
      </div>

      <ol className="mt-4 flex flex-col gap-3">
        {guide.steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                s.key ? "bg-brand text-white" : "bg-brand-soft text-brand-strong"
              }`}
            >
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className={`text-sm font-bold ${s.key ? "text-brand-strong" : ""}`}>{s.title}</p>
              {s.detail && <p className="mt-0.5 text-xs leading-relaxed text-muted">{s.detail}</p>}
            </div>
          </li>
        ))}
      </ol>

      {guide.extra && (
        <div className="mt-4 rounded-xl bg-background p-3">
          <p className="text-xs font-black">💌 {guide.extra.title}</p>
          <ol className="mt-2 flex flex-col gap-1.5 text-xs leading-relaxed text-muted">
            {guide.extra.steps.map((s, i) => (
              <li key={s.title} className={s.key ? "font-bold text-brand-strong" : ""}>
                {i + 1}. {s.title}
              </li>
            ))}
          </ol>
        </div>
      )}

      <p className="mt-4 text-[11px] leading-relaxed text-muted">
        TXT·ZIP·CSV 파일 모두 올릴 수 있어요. 카카오톡 버전에 따라 메뉴 이름이 조금 다를 수 있어요.
      </p>
    </section>
  );
}
