"use client";

import { useEffect, useRef, useState } from "react";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { SUB_SCORE_ITEMS, type SubScoreKey, type SubScoreReason } from "@/core/analysis/sub-scores";
import type { PairReportData } from "@/lib/report-data";

export function SampleBadge() {
  return (
    <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-white">예시 · AI 연결 전</span>
  );
}

export function Section({
  title,
  emoji,
  sample,
  long,
  children,
}: {
  title: string;
  emoji: string;
  sample?: boolean;
  /** 내용이 길어 PDF에서 페이지를 넘어가도 되는 섹션 */
  long?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-3xl border border-line bg-card p-5 ${long ? "" : "print-keep"}`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-black">
          <span aria-hidden>{emoji}</span> {title}
        </h2>
        {sample && <SampleBadge />}
      </div>
      {children}
    </section>
  );
}

/** 표지: 두 동물 + 별명 + 총평 */
export function ReportCover({ data }: { data: PairReportData }) {
  const { a, b, report, roles, isFamily } = data;

  // 두 사람 칸의 높이와 줄 위치를 똑같이 맞추기 위해, 줄마다 고정 높이를 준다
  const personBox = (p: typeof a) => {
    const role = roles?.[p.participantId];
    return (
      <div className="flex h-full min-w-0 flex-col items-center rounded-2xl border border-line bg-background px-2 pb-3 pt-4">
        <CharacterAvatar character={p.character} size="lg" />
        <span className="mt-2 h-4 w-full truncate text-xs leading-4 text-muted">{p.name}</span>
        {role ? (
          <>
            <span className="mt-1.5 flex min-h-[2.75rem] w-full items-center justify-center">
              <span className="line-clamp-2 text-[15px] font-black leading-snug text-brand-strong">
                <span aria-hidden>{role.emoji}</span> {role.name}
              </span>
            </span>
            <span className="mt-1 h-4 w-full truncate text-xs font-bold leading-4">{p.character.name}</span>
            <span className="mt-1 line-clamp-2 min-h-[2rem] w-full text-[11px] leading-4 text-muted">{role.tagline}</span>
          </>
        ) : (
          <span className="mt-1.5 flex min-h-[2.75rem] w-full items-center justify-center">
            <span className="line-clamp-2 text-sm font-black leading-snug">{p.character.name}</span>
          </span>
        )}
      </div>
    );
  };

  return (
    <section className="print-keep rounded-3xl bg-card p-5 text-center shadow-lg shadow-brand/10">
      <p className="text-xs font-bold text-muted">{isFamily ? "우리 가족 한 장 분석" : "우리 사이 한 장 분석"}</p>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
        {personBox(a)}
        <span className="self-start pt-14 text-xl font-black text-brand" aria-hidden>
          ×
        </span>
        {personBox(b)}
      </div>
      <p className="mt-5 text-xs text-muted">{isFamily ? "우리 가족 별명" : "우리 사이 별명"}</p>
      <p className="text-2xl font-black text-brand">“{report.nickname}”</p>
      <p className="mt-4 text-left text-sm leading-relaxed">{report.overview}</p>
      {data.previewIsSample && (
        <div className="mt-3 flex justify-end">
          <SampleBadge />
        </div>
      )}
    </section>
  );
}

/** 세부 항목을 누르면 뜨는 "왜 이 점수인지" 팝업 */
function ScoreReasonDialog({
  item,
  score,
  reason,
  onClose,
}: {
  item: { label: string; weight: number } | null;
  score: number | null;
  reason: SubScoreReason | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = !!item && !!reason;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="score-reason-title"
      className="print-hide m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-card p-0 text-left text-foreground shadow-xl backdrop:bg-black/40"
    >
      {item && reason && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted">비중 {Math.round(item.weight * 100)}%</p>
              <h2 id="score-reason-title" className="text-lg font-black">
                {item.label} <span className="text-brand">{score}점</span>
              </h2>
            </div>
            <button type="button" onClick={onClose} className="rounded-full px-2 text-xl leading-none text-muted" aria-label="닫기">
              ×
            </button>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-background">
            <div className="h-full rounded-full bg-brand" style={{ width: `${score ?? 0}%` }} />
          </div>

          <p className="mt-4 text-xs font-bold text-muted">무엇을 보나요</p>
          <p className="mt-1 text-sm leading-relaxed">{reason.measures}</p>

          <p className="mt-4 text-xs font-bold text-muted">우리 대화에서는</p>
          <ul className="mt-1 flex flex-col gap-1 rounded-2xl bg-background px-3 py-2.5 text-sm">
            {reason.facts.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-relaxed">{reason.summary}</p>
          <p className="mt-1 text-sm font-bold leading-relaxed text-brand-strong">{reason.versusTotal}</p>

          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            총점은 두 동물의 기질 조합으로 정하고, 세부 항목은 실제 대화 숫자로 위아래를 조정했어요. 재미로 보는 지표예요.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-4 h-11 w-full rounded-2xl bg-foreground text-sm font-bold text-white"
          >
            확인
          </button>
        </div>
      )}
    </dialog>
  );
}

/** 궁합 점수: 총점(동물 조합으로 정해진 값) + 세부 항목(실제 대화로 조정, 누르면 이유) */
export function CompatibilityScore({ data }: { data: PairReportData }) {
  const { pair, report, scoreReasons } = data;
  const [openKey, setOpenKey] = useState<SubScoreKey | null>(null);
  const openItem = SUB_SCORE_ITEMS.find((i) => i.key === openKey) ?? null;

  return (
    <Section title="궁합 점수" emoji="💯">
      <div className="text-center">
        <span className="text-5xl font-black text-brand">{pair.score}</span>
        <span className="ml-1 text-sm text-muted">/ 100</span>
        <div className="mt-2">
          <span className="inline-block rounded-full bg-brand-soft px-3 py-1 text-sm font-black text-brand-strong">
            {pair.grade}
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed">{pair.headline}</p>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <span className="text-xs font-bold text-muted">세부 항목</span>
        <span className="print-hide text-[10px] text-muted">👆 점수를 누르면 이유가 보여요</span>
      </div>
      <ul className="mt-2 flex flex-col gap-1">
        {SUB_SCORE_ITEMS.map((item) => {
          const v = report.compatibility[item.key];
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => setOpenKey(item.key)}
                className="group -mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-1.5 text-left transition hover:bg-brand-soft/60 focus-visible:bg-brand-soft/60"
                aria-label={`${item.label} ${v ?? "데이터 부족"}점, 이유 보기`}
              >
                <span className="flex justify-between text-xs">
                  <span className="font-bold">
                    {item.label} <span className="font-normal text-muted">({Math.round(item.weight * 100)}%)</span>
                  </span>
                  <span className="flex items-center gap-1 font-black text-brand-strong underline decoration-brand/50 decoration-2 underline-offset-4">
                    {v ?? "데이터 부족"}
                    <span aria-hidden className="print-hide text-[10px] font-bold no-underline">
                      ⓘ
                    </span>
                  </span>
                </span>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-background">
                  <span className="block h-full rounded-full bg-brand transition group-hover:bg-brand-strong" style={{ width: `${v ?? 0}%` }} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[11px] text-muted">
        총점은 두 동물의 기질 조합으로, 세부 항목은 실제 대화 습관으로 조정한 재미용 지표예요.
      </p>
      <ScoreReasonDialog
        item={openItem}
        score={openKey ? report.compatibility[openKey] : null}
        reason={openKey ? scoreReasons[openKey] : null}
        onClose={() => setOpenKey(null)}
      />
    </Section>
  );
}
