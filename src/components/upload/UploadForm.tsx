"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { EncodingError } from "@/core/parser/encoding";
import { ChatFileError, extractChatText } from "@/core/parser/file-reader";
import { parseKakaoChat } from "@/core/parser/kakao-parser";
import { validateParsedChat, validateUploadFile } from "@/core/parser/validator";
import InAppBrowserNotice from "@/components/common/InAppBrowserNotice";
import ExportGuide from "@/components/upload/ExportGuide";
import { setUploadedChat } from "@/lib/chat-store";
import { RELATIONSHIP_LABEL, toRelationshipType } from "@/lib/relationship";
import type { ParsedChat } from "@/types/chat";

type State =
  | { kind: "idle" }
  | { kind: "reading"; fileName: string }
  | { kind: "error"; fileName?: string; messages: string[] }
  | { kind: "done"; fileName: string; chat: ParsedChat };

function formatDate(ts: string | null) {
  if (!ts) return "알 수 없음";
  const [y, m, d] = ts.slice(0, 10).split("-");
  return `${y}.${Number(m)}.${Number(d)}`;
}

export default function UploadForm() {
  const router = useRouter();
  const params = useSearchParams();
  const type = toRelationshipType(params.get("type"));
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [dragging, setDragging] = useState(false);

  async function handleFile(file: File) {
    const check = validateUploadFile({ name: file.name, size: file.size, type: file.type }, "paid");
    if (!check.ok) {
      setState({ kind: "error", fileName: file.name, messages: check.errors.map((e) => e.message) });
      return;
    }
    setState({ kind: "reading", fileName: file.name });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      // ZIP 이면 브라우저 안에서 풀어 대화 파일만 꺼낸다 (서버로 보내지 않음)
      const chat = parseKakaoChat(extractChatText(bytes, file.name).text);
      const result = validateParsedChat(chat);
      if (!result.ok) {
        setState({ kind: "error", fileName: file.name, messages: result.errors.map((e) => e.message) });
        return;
      }
      setState({ kind: "done", fileName: file.name, chat });
      // 요약과 다음 버튼이 스크롤 없이 보이도록 맨 위로
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      const msg =
        e instanceof EncodingError || e instanceof ChatFileError
          ? e.message
          : "파일을 읽는 중 문제가 생겼어요. 다시 시도해 주세요.";
      setState({ kind: "error", fileName: file.name, messages: [msg] });
    }
  }

  /** 대화 파일이 없는 사람(결제 심사 담당자 포함)도 끝까지 체험할 수 있게, 예시 대화 파일로 진행한다 */
  async function trySample() {
    const name = type === "friend_group" ? "sample-group-chat.txt" : "sample-chat.txt";
    try {
      const res = await fetch(`/samples/${name}`);
      if (!res.ok) throw new Error();
      await handleFile(new File([await res.blob()], type === "friend_group" ? "예시-단체-대화.txt" : "예시-대화.txt", { type: "text/plain" }));
    } catch {
      setState({ kind: "error", messages: ["예시 대화를 불러오지 못했어요. 잠시 후 다시 시도해 주세요."] });
    }
  }

  function goNext() {
    if (state.kind !== "done" || !type) return;
    setUploadedChat({
      fileName: state.fileName,
      relationshipType: type,
      chat: state.chat,
    });
    router.push("/participants");
  }

  if (!type) {
    return (
      <div className="rounded-2xl border border-line bg-card p-6 text-center">
        <p className="text-sm text-muted">분석할 관계를 먼저 골라 주세요.</p>
        <Link href="/" className="mt-4 inline-block font-bold text-brand">
          처음으로 돌아가기
        </Link>
      </div>
    );
  }

  const label = RELATIONSHIP_LABEL[type];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
        <span className="text-sm">
          <span aria-hidden>{label.emoji}</span> <b>{label.title}</b> 분석
        </span>
        <Link href="/" className="text-xs text-muted underline">
          바꾸기
        </Link>
      </div>

      {state.kind === "done" ? (
        <h1 className="text-2xl font-black leading-snug">이 대화로 분석할게요</h1>
      ) : (
        <div>
          <h1 className="text-2xl font-black leading-snug">
            카톡 대화 파일을
            <br />
            올려 주세요
          </h1>
          <p className="mt-2 text-sm text-muted">
            카카오톡 &lsquo;대화 내보내기&rsquo;로 저장한 파일을 올려 주세요. 아래에 기기별 방법이 있어요.
          </p>
        </div>
      )}

      {state.kind !== "done" && <InAppBrowserNotice />}

      {state.kind === "done" && (
        <div className="rounded-2xl border border-line bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-bold">
              <span aria-hidden>📄</span> {state.fileName}
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="shrink-0 text-xs text-muted underline"
            >
              다른 파일 올리기
            </button>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-background p-3">
              <dt className="text-[11px] text-muted">메시지</dt>
              <dd className="font-black">{state.chat.totalMessages.toLocaleString()}개</dd>
            </div>
            <div className="rounded-xl bg-background p-3">
              <dt className="text-[11px] text-muted">참여자</dt>
              <dd className="font-black">{state.chat.participants.length}명</dd>
            </div>
            <div className="rounded-xl bg-background p-3">
              <dt className="text-[11px] text-muted">기간</dt>
              <dd className="text-xs font-bold leading-5">
                {formatDate(state.chat.startDate)}
                <br />~ {formatDate(state.chat.endDate)}
              </dd>
            </div>
          </dl>
          {!!state.chat.ignoredSenderCount && (
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              대화 중에 붙여 넣은 다른 대화 속 이름 {state.chat.ignoredSenderCount}개는 참여자에서 뺐어요.
            </p>
          )}
          <button
            type="button"
            onClick={goNext}
            className="animate-blink mt-5 flex h-14 w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-md shadow-brand/30 transition hover:bg-brand-strong"
          >
            {type === "friend_group" ? "분석할 친구 고르기" : "분석할 두 사람 확인하기"} →
          </button>
        </div>
      )}

      {state.kind !== "done" && (
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) handleFile(f);
        }}
        className={`flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed px-6 py-10 transition ${
          dragging ? "border-brand bg-brand-soft" : "border-brand/40 bg-card hover:bg-brand-soft/50"
        }`}
      >
        <span className="text-4xl" aria-hidden>
          📄
        </span>
        <span className="font-bold">
          {state.kind === "reading" ? "대화를 읽고 있어요..." : "대화 파일 선택하기"}
        </span>
        <span className="text-xs text-muted">TXT · ZIP · CSV · 또는 여기로 끌어다 놓기 · 최대 50MB</span>
      </button>
      )}
      {state.kind !== "done" && state.kind !== "reading" && (
        <button
          type="button"
          onClick={trySample}
          className="-mt-3 self-center rounded-full border border-line bg-card px-4 py-2 text-sm font-bold text-foreground transition hover:bg-brand-soft/50"
        >
          <span aria-hidden>💬</span> 파일이 없나요? 예시 대화로 체험해 보기
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.zip,.csv,text/plain,text/csv,application/zip,application/x-zip-compressed"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />

      {state.kind === "error" && (
        <div role="alert" className="rounded-2xl border border-brand/40 bg-brand-soft p-4">
          <p className="text-sm font-bold text-brand-strong">
            <span aria-hidden>⚠️</span> 이 파일은 분석할 수 없어요
          </p>
          {state.fileName && <p className="mt-1 truncate text-xs text-muted">{state.fileName}</p>}
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {state.messages.map((m) => (
              <li key={m}>• {m}</li>
            ))}
          </ul>
        </div>
      )}

      {state.kind !== "done" && <ExportGuide />}

      <p className="text-center text-[11px] leading-relaxed text-muted">
        <span aria-hidden>🔒</span> 파일은 이 화면에서 바로 읽어요. AI 분석용 전송은 다음 단계에서 동의를 받은 뒤에만
        이루어져요.
      </p>

    </div>
  );
}
