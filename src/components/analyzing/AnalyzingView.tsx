"use client";

import { useInputVersion } from "@/lib/use-input-version";
import { computeGroupChemistry } from "@/core/analysis/group-chemistry";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import RedirectHome from "@/components/common/RedirectHome";
import { assignCharacters } from "@/core/analysis/character";
import { assignRoles } from "@/core/analysis/roles";
import { computeStatistics } from "@/core/analysis/statistics";
import { filterChat } from "@/core/parser/filter";
import { emptyMaskStats, maskPII } from "@/core/privacy/masking";
import { prepareAiContext, requestPreview } from "@/lib/ai-client";
import {
  getAnalysisSelection,
  getUploadedChat,
  setAnalysisResult,
  type AiPreviewState,
  type LocalAnalysisResult,
} from "@/lib/chat-store";

type StepStatus = "waiting" | "running" | "done" | "blocked";

const STEPS = [
  { key: "read", label: "대화 내용을 읽고 있어요." },
  { key: "personal", label: "사람별 대화 습관을 분석하고 있어요." },
  { key: "relation", label: "우리 사이의 특징을 찾고 있어요." },
  { key: "result", label: "재미있는 결과를 만들고 있어요." },
] as const;

/**
 * 각 단계는 실제 처리가 끝난 뒤에만 '완료'로 바뀐다.
 * 처리 자체는 아주 빨라서, 단계가 눈에 보이도록 완료 표시 사이에 짧은 간격만 둔다.
 */
const STEP_PACING_MS = 500;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));


/** 다른 파일을 올리면 key가 바뀌어 이전 파일의 상태를 버리고 새로 만든다 */
export default function AnalyzingView() {
  const version = useInputVersion();
  return <AnalyzingViewInner key={version} />;
}

function AnalyzingViewInner() {
  const [uploaded] = useState(() => getUploadedChat());
  const [selection] = useState(() => getAnalysisSelection());
  const [status, setStatus] = useState<StepStatus[]>(["waiting", "waiting", "waiting", "waiting"]);
  const [result, setResult] = useState<LocalAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!uploaded || !selection || started.current) return;
    started.current = true;
    const set = (i: number, s: StepStatus) =>
      setStatus((prev) => prev.map((v, j) => (j === i ? s : v)));

    (async () => {
      try {
        // 1. 대상·기간 필터 + 개인정보 마스킹 (AI 입력 준비)
        set(0, "running");
        const chat = filterChat(uploaded.chat, {
          participantIds: selection.participantIds,
          from: selection.from,
          to: selection.to,
        });
        chat.participants = chat.participants.map((p) => ({
          ...p,
          displayName: selection.displayNames[p.id] ?? p.displayName,
        }));
        const maskStats = emptyMaskStats();
        let prepared = 0;
        for (const m of chat.messages) {
          if (m.messageType !== "text") continue;
          maskPII(m.content, maskStats);
          prepared++;
        }
        await pause(STEP_PACING_MS);
        set(0, "done");

        // 2. 사람별 통계
        set(1, "running");
        const statistics = computeStatistics(chat);
        await pause(STEP_PACING_MS);
        set(1, "done");

        // 3. 관계 특징 — 통계 규칙으로 동물 캐릭터·궁합 조합 결정
        set(2, "running");
        const characters = assignCharacters(statistics.participants);
        const roles = assignRoles(statistics.participants, uploaded.relationshipType);
        const group =
          uploaded.relationshipType === "friend_group"
            ? computeGroupChemistry(chat, statistics.participants, statistics.activeDays)
            : undefined;
        await pause(STEP_PACING_MS);
        set(2, "done");

        // 4. 결과 생성 — 가린 대화 발췌를 AI로 분석 (실제 호출이 끝나야 완료)
        set(3, "running");
        const aiContext = await prepareAiContext(chat, uploaded.relationshipType, statistics, characters, roles);
        const ai: AiPreviewState = aiContext
          ? await requestPreview(aiContext)
          : { status: "failed", message: "텍스트 대화가 너무 적어 AI 분석을 건너뛰었어요." };
        const r: LocalAnalysisResult = {
          relationshipType: uploaded.relationshipType,
          statistics,
          maskStats,
          preparedMessageCount: prepared,
          characters,
          roles,
          group,
          ai,
          aiContext: aiContext ?? undefined,
          deep: { status: "none" },
        };
        setAnalysisResult(r);
        setResult(r);
        set(3, "done");
      } catch {
        setError("분석 중 문제가 생겼어요. 처음부터 다시 시도해 주세요.");
      }
    })();
  }, [uploaded, selection]);

  if (!uploaded || !selection) return <RedirectHome />;

  const finished = status.every((s) => s === "done" || s === "blocked");

  return (
    <div className="flex flex-col gap-6">
      <div className="pt-4 text-center">
        <span className={`inline-block text-6xl ${finished ? "" : "animate-bounce"}`} aria-hidden>
          {finished ? "🔍" : "💬"}
        </span>
        <h1 className="mt-4 text-2xl font-black leading-snug">
          {finished ? "분석이 끝났어요" : "우리 사이를 분석하고 있어요"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {finished
            ? "어떤 동물이 나왔는지 확인해 보세요!"
            : status[3] === "running"
              ? "AI가 대화를 읽고 있어요. 30초~1분 정도 걸려요."
              : "잠시만 기다려 주세요."}
        </p>
      </div>

      <ol className="flex flex-col gap-2" aria-live="polite">
        {STEPS.map((step, i) => {
          const s = status[i];
          return (
            <li
              key={step.key}
              className={`flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 transition ${
                s === "running" ? "border-brand" : "border-line"
              } ${s === "waiting" ? "opacity-50" : ""}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                  s === "done"
                    ? "bg-brand text-white"
                    : s === "running"
                      ? "border-2 border-brand border-t-transparent animate-spin"
                      : s === "blocked"
                        ? "bg-line text-muted"
                        : "bg-background text-muted"
                }`}
                aria-hidden
              >
                {s === "done" ? "✓" : s === "blocked" ? "–" : s === "running" ? "" : i + 1}
              </span>
              <span className="flex-1 text-sm font-medium">{step.label}</span>
              {s === "blocked" && <span className="text-[11px] font-bold text-muted">AI 연결 전</span>}
            </li>
          );
        })}
      </ol>

      {error && (
        <p role="alert" className="rounded-2xl bg-brand-soft p-4 text-sm font-bold text-brand-strong">
          {error}
        </p>
      )}

      {result?.ai.status === "sample" && (
        <p className="rounded-2xl border border-line bg-card p-3 text-center text-xs text-muted">
          개발 중 · AI 키가 설정되지 않아 리포트 일부는 예시 내용으로 보여요
        </p>
      )}
      {result?.ai.status === "failed" && (
        <p role="status" className="rounded-2xl border border-line bg-card p-3 text-center text-xs text-muted">
          {result.ai.message} 리포트 일부는 예시 내용으로 보여요.
        </p>
      )}

      {finished && result && (
        <Link
          href="/preview"
          className="animate-blink flex h-14 w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-md shadow-brand/30 transition hover:bg-brand-strong"
        >
          결과 보기 →
        </Link>
      )}

      {finished && (
        <Link
          href="/participants"
          className="flex h-12 w-full items-center justify-center rounded-2xl border border-line bg-card text-sm font-bold"
        >
          조건 바꿔서 다시 분석하기
        </Link>
      )}
    </div>
  );
}
