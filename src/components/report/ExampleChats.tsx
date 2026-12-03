import type { ThinkingExample } from "@/types/report";

/** "YYYY-MM-DD HH:mm" → "2026년 11월 1일" */
function dateLabel(t: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : "";
}

/** "YYYY-MM-DD HH:mm" → "오후 3:15" */
function timeLabel(t: string): string {
  const m = / (\d{2}):(\d{2})$/.exec(t);
  if (!m) return "";
  const h = Number(m[1]);
  return `${h < 12 ? "오전" : "오후"} ${h % 12 === 0 ? 12 : h % 12}:${m[2]}`;
}

/**
 * 사고방식이 드러나는 실제 대화 장면. 리포트 주인공(ownerId)의 말풍선은 오른쪽.
 * 대화는 AI가 지어낸 것이 아니라, 개인정보를 가린 실제 대화 줄이다.
 */
export default function ExampleChats({
  examples,
  ownerId,
  names,
}: {
  examples: ThinkingExample[];
  ownerId: string;
  names: Record<string, string>;
}) {
  const shown = examples.filter((e) => e.lines?.length).slice(0, 3);
  if (shown.length === 0) return null;

  return (
    <div className="mt-4">
      <p className="text-xs font-bold text-muted">💬 이런 대화에서 보여요</p>
      <ol className="mt-2 flex flex-col gap-3">
        {shown.map((e, i) => (
          <li key={i} className="rounded-xl border border-line bg-card p-3">
            <p className="text-[11px] font-bold text-muted">
              {i + 1}. {dateLabel(e.lines![0].t)}
            </p>
            <div className="mt-2 flex flex-col gap-1.5">
              {e.lines!.map((l, j) => {
                const mine = l.who === ownerId;
                return (
                  <div key={j} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                    {!mine && <span className="mb-0.5 text-[10px] text-muted">{names[l.who] ?? ""}</span>}
                    <div className={`flex items-end gap-1 ${mine ? "flex-row-reverse" : ""}`}>
                      <span
                        data-pdf-nowrap
                        className={`max-w-[15rem] whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-[13px] leading-snug ${
                          mine ? "rounded-br-sm bg-kakao" : "rounded-bl-sm border border-line bg-background"
                        }`}
                      >
                        {l.text}
                      </span>
                      <span className="shrink-0 text-[9px] text-muted">{timeLabel(l.t)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed">
              <span className="font-bold text-brand-strong">→</span> {e.point}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
