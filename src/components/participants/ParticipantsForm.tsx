"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { filterChat } from "@/core/parser/filter";
import {
  defaultSelection,
  GROUP_MAX_PARTICIPANTS,
  GROUP_MIN_PARTICIPANTS,
  validateSelection,
} from "@/core/parser/validator";
import { getUploadedChat, setAnalysisSelection } from "@/lib/chat-store";
import { RELATIONSHIP_LABEL } from "@/lib/relationship";

const POLICY_VERSION = "2026-12-draft";

function dayOf(ts: string | null) {
  return ts ? ts.slice(0, 10) : "";
}

function dotDate(day: string) {
  if (!day) return "-";
  const [y, m, d] = day.split("-");
  return `${y}.${Number(m)}.${Number(d)}`;
}

export default function ParticipantsForm() {
  const router = useRouter();
  const [uploaded] = useState(() => getUploadedChat());

  const chat = uploaded?.chat;
  const type = uploaded?.relationshipType ?? "couple";
  const isGroup = type === "friend_group";

  const [selected, setSelected] = useState<string[]>(() => (chat ? defaultSelection(chat, type) : []));
  const [names, setNames] = useState<Record<string, string>>(() =>
    Object.fromEntries((chat?.participants ?? []).map((p) => [p.id, p.displayName])),
  );
  const [from, setFrom] = useState(dayOf(chat?.startDate ?? null));
  const [to, setTo] = useState(dayOf(chat?.endDate ?? null));
  const [consent, setConsent] = useState(false);

  const filtered = useMemo(
    () => (chat ? filterChat(chat, { participantIds: selected, from: from || undefined, to: to || undefined }) : null),
    [chat, selected, from, to],
  );
  const check = useMemo(() => (chat ? validateSelection(chat, type, selected) : null), [chat, type, selected]);

  if (!uploaded || !chat || !filtered || !check) {
    return (
      <div className="rounded-2xl border border-line bg-card p-6 text-center">
        <p className="text-sm text-muted">
          올린 대화가 없어요.
          <br />
          (새로고침하면 보안을 위해 대화가 지워져요)
        </p>
        <Link href="/" className="mt-4 inline-block font-bold text-brand">
          처음부터 다시 올리기
        </Link>
      </div>
    );
  }

  const label = RELATIONSHIP_LABEL[type];
  const maxCount = Math.max(...chat.participants.map((p) => p.messageCount), 1);
  const lockedPair = !isGroup && chat.participants.length === 2;
  const tooFewInRange = filtered.totalMessages < 30;
  const badRange = !!from && !!to && from > to;
  const canStart = check.ok && consent && !tooFewInRange && !badRange;

  function toggle(id: string) {
    if (lockedPair) return;
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (!isGroup && prev.length >= 2) return [prev[1], id]; // 1:1은 최근 두 명 유지
      if (isGroup && prev.length >= GROUP_MAX_PARTICIPANTS) return prev;
      return [...prev, id];
    });
  }

  function start() {
    if (!canStart) return;
    setAnalysisSelection({
      participantIds: selected,
      displayNames: Object.fromEntries(
        selected.map((id) => [
          id,
          names[id]?.trim() || chat!.participants.find((p) => p.id === id)?.originalName || id,
        ]),
      ),
      from,
      to,
      consentedAt: new Date().toISOString(),
    });
    router.push("/analyzing");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
        <span className="text-sm">
          <span aria-hidden>{label.emoji}</span> <b>{label.title}</b> 분석
        </span>
        <span className="max-w-[45%] truncate text-xs text-muted">{uploaded.fileName}</span>
      </div>

      <div>
        <h1 className="text-2xl font-black leading-snug">
          {isGroup ? (
            <>
              분석할 친구들을
              <br />
              골라 주세요
            </>
          ) : (
            <>
              분석할 두 사람을
              <br />
              확인해 주세요
            </>
          )}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {isGroup
            ? `${GROUP_MIN_PARTICIPANTS}명~${GROUP_MAX_PARTICIPANTS}명까지 고를 수 있어요. 결과에 보일 이름도 바꿀 수 있어요.`
            : lockedPair
              ? "대화한 두 사람이에요. 결과에 보일 이름을 바꿀 수 있어요."
              : "대화에 여러 사람이 있어요. 분석할 두 사람을 골라 주세요."}
        </p>
      </div>

      <section aria-labelledby="people-title">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 id="people-title" className="text-sm font-bold">
            참여자 {chat.participants.length}명
          </h2>
          <span className="text-xs text-muted">{selected.length}명 선택됨</span>
        </div>
        <ul className="flex flex-col gap-2">
          {chat.participants.map((p) => {
            const on = selected.includes(p.id);
            return (
              <li
                key={p.id}
                className={`rounded-2xl border-2 bg-card p-3 transition ${on ? "border-brand" : "border-line opacity-70"}`}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${p.originalName} 선택`}
                    disabled={lockedPair}
                    onClick={() => toggle(p.id)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black ${
                      on ? "border-brand bg-brand text-white" : "border-line bg-card"
                    }`}
                  >
                    {on ? "✓" : ""}
                  </button>
                  <input
                    value={names[p.id] ?? ""}
                    onChange={(e) => setNames((n) => ({ ...n, [p.id]: e.target.value }))}
                    maxLength={12}
                    aria-label={`${p.originalName}의 표시 이름`}
                    className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-0.5 text-sm font-bold outline-none focus:bg-background"
                  />
                  <span className="shrink-0 text-xs text-muted">{p.messageCount.toLocaleString()}개</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
                  <div
                    className={`h-full rounded-full ${on ? "bg-brand" : "bg-line"}`}
                    style={{ width: `${(p.messageCount / maxCount) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {check.errors.map((e) => (
          <p key={e.message} className="mt-2 text-xs font-bold text-brand-strong">
            {e.message}
          </p>
        ))}
        {check.warnings.map((w) => (
          <p key={w.message} className="mt-2 text-xs text-muted">
            ⚠️ {w.message}
          </p>
        ))}
      </section>

      <section aria-labelledby="range-title" className="rounded-2xl border border-line bg-card p-4">
        <h2 id="range-title" className="text-sm font-bold">
          분석할 기간
        </h2>
        <div className="mt-3 flex items-center gap-2">
          <input
            type="date"
            value={from}
            min={dayOf(chat.startDate)}
            max={dayOf(chat.endDate)}
            onChange={(e) => setFrom(e.target.value)}
            aria-label="시작일"
            className="min-w-0 flex-1 rounded-xl border border-line bg-background px-3 py-2 text-sm"
          />
          <span className="text-muted">~</span>
          <input
            type="date"
            value={to}
            min={dayOf(chat.startDate)}
            max={dayOf(chat.endDate)}
            onChange={(e) => setTo(e.target.value)}
            aria-label="종료일"
            className="min-w-0 flex-1 rounded-xl border border-line bg-background px-3 py-2 text-sm"
          />
        </div>
        {badRange && <p className="mt-2 text-xs font-bold text-brand-strong">시작일이 종료일보다 늦어요.</p>}
      </section>

      <section aria-labelledby="summary-title" className="rounded-2xl bg-brand-soft p-4">
        <h2 id="summary-title" className="text-sm font-bold">
          이렇게 분석할게요
        </h2>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-card p-3">
            <dt className="text-[11px] text-muted">메시지</dt>
            <dd className="font-black">{filtered.totalMessages.toLocaleString()}개</dd>
          </div>
          <div className="rounded-xl bg-card p-3">
            <dt className="text-[11px] text-muted">참여자</dt>
            <dd className="font-black">{selected.length}명</dd>
          </div>
          <div className="rounded-xl bg-card p-3">
            <dt className="text-[11px] text-muted">기간</dt>
            <dd className="text-xs font-bold leading-5">
              {dotDate(from)}
              <br />~ {dotDate(to)}
            </dd>
          </div>
        </dl>
        {tooFewInRange && (
          <p className="mt-2 text-xs font-bold text-brand-strong">
            이 기간에는 메시지가 너무 적어요. 기간을 넓혀 주세요. (최소 30개)
          </p>
        )}
      </section>

      <section aria-labelledby="privacy-title" className="rounded-2xl border border-line bg-card p-4">
        <h2 id="privacy-title" className="text-sm font-bold">
          <span aria-hidden>🔒</span> 분석 전에 확인해 주세요
        </h2>
        <p className="mt-3 rounded-xl border-2 border-brand/30 bg-brand-soft px-3 py-2.5 text-sm leading-relaxed text-foreground">
          <span aria-hidden>🛡️</span>{" "}
          <b className="font-black">전화번호·이메일·계좌번호·주민번호는 자동으로 가리고, 이름은 A·B로 바꿔서</b> 분석해요.
        </p>
        <ul className="mt-3 flex flex-col gap-1 text-xs leading-relaxed text-muted">
          <li>• 대화에는 상대방의 개인정보도 들어 있어요. 함께 대화한 사람이 원하지 않으면 분석하지 말아 주세요.</li>
          <li>• 원본 파일과 분석 결과는 톡궁합 서버에 저장하지 않아요. 결과는 이 브라우저 탭에만 잠시 남고, 탭을 닫으면 사라져요.</li>
        </ul>

        <div className="mt-3 rounded-xl bg-background p-3 text-xs leading-relaxed">
          <p className="font-bold text-foreground">🌏 AI 분석을 위한 대화 일부 국외 전송 안내</p>
          <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1 text-muted">
            <dt className="font-bold">받는 곳</dt>
            <dd>Anthropic, PBC (미국) — Claude AI 제공 회사</dd>
            <dt className="font-bold">보내는 내용</dt>
            <dd>
              <b className="text-foreground">전화번호 등을 가리고 이름을 A·B로 바꾼</b> 대화 일부(최대 1,600개 메시지)와 메시지
              통계. <b className="text-foreground">원본 파일은 보내지 않아요.</b>
            </dd>
            <dt className="font-bold">목적</dt>
            <dd>대화 분석 리포트 생성</dd>
            <dt className="font-bold">보내는 때</dt>
            <dd>아래 &ldquo;분석 시작하기&rdquo;를 누를 때, 그리고 결제 후 상세 리포트를 만들 때 인터넷으로 전송</dd>
            <dt className="font-bold">보관</dt>
            <dd>Anthropic의 API 데이터 처리 정책에 따라 처리되며, 톡궁합은 따로 보관하지 않아요.</dd>
          </dl>
          <p className="mt-2 text-muted">
            동의하지 않으면 분석을 진행할 수 없어요. 자세한 내용은{" "}
            <a href="/privacy" target="_blank" rel="noopener" className="font-bold text-foreground underline">
              개인정보처리방침
            </a>
            에서 확인할 수 있어요.
          </p>
        </div>
        <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"
          />
          <span>
            위 내용을 확인했고, 대화 분석과 Anthropic(미국)으로의 대화 일부 전송에 동의해요.{" "}
            <span className="text-xs text-muted">(필수)</span>
          </span>
        </label>
      </section>

      <button
        type="button"
        onClick={start}
        disabled={!canStart}
        className="flex h-14 w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-md shadow-brand/30 transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-brand/40 disabled:shadow-none"
      >
        분석 시작하기
      </button>
      <p className="-mt-3 text-center text-[11px] text-muted">동의 버전 {POLICY_VERSION}</p>
    </div>
  );
}
