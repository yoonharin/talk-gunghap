import CharacterAvatar from "@/components/character/CharacterAvatar";
import type { PairReportData } from "@/lib/report-data";
import type { DeepReport } from "@/types/report";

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

const SCORE_ITEMS: { key: keyof Omit<DeepReport["compatibility"], "total">; label: string; weight: string }[] = [
  { key: "chemistry", label: "대화 케미", weight: "30%" },
  { key: "expression", label: "표현 궁합", weight: "25%" },
  { key: "interests", label: "관심사 교집합", weight: "20%" },
  { key: "humor", label: "유머 궁합", weight: "15%" },
  { key: "balance", label: "대화 균형", weight: "10%" },
];

/** 궁합 점수: 총점(동물 조합으로 정해진 값) + 세부 항목(예시) */
export function CompatibilityScore({ data }: { data: PairReportData }) {
  const { pair, report } = data;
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
        <span className="text-[10px] text-muted">동물 조합 기준 참고값</span>
      </div>
      <ul className="mt-2 flex flex-col gap-3">
        {SCORE_ITEMS.map((item) => {
          const v = report.compatibility[item.key];
          return (
            <li key={item.key}>
              <div className="flex justify-between text-xs">
                <span className="font-bold">
                  {item.label} <span className="font-normal text-muted">({item.weight})</span>
                </span>
                <span className="font-bold">{v ?? "데이터 부족"}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-background">
                <div className="h-full rounded-full bg-brand" style={{ width: `${v ?? 0}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[11px] text-muted">점수는 두 동물의 기질 조합으로 정한 재미용 지표예요.</p>
    </Section>
  );
}
