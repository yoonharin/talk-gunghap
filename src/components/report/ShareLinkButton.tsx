"use client";

import { useState } from "react";
import { buildShareUrl, encodeShare } from "@/lib/share-link";
import type { LocalAnalysisResult } from "@/lib/chat-store";

/**
 * 리포트를 링크로 공유한다. 예시 대화(실제 대화)·AI 발췌·결제 정보는 빠진다.
 * 서버에 1일 동안 맡기고 짧은 주소(/s/xxxxxxxx)를 만든다.
 * 저장소가 없거나 실패하면 결과를 주소(# 뒤)에 담은 긴 링크로 대신한다.
 */
async function makeShortUrl(result: LocalAnalysisResult): Promise<string | null> {
  try {
    const res = await fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: encodeShare(result) }),
    });
    if (!res.ok) return null;
    const { id } = (await res.json()) as { id?: string };
    return id ? `${window.location.origin}/s/${id}` : null;
  } catch {
    return null;
  }
}

export default function ShareLinkButton({ result, title }: { result: LocalAnalysisResult; title: string }) {
  const [tip, setTip] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** 같은 리포트로 여러 번 누르면 만든 링크를 다시 쓴다 */
  const [made, setMade] = useState<string | null>(null);

  async function share() {
    let url = made;
    // 링크를 새로 만드느라 기다렸으면, 휴대폰이 공유 창·복사를 막을 수 있다 (버튼을 누른 직후에만 허용)
    const waited = !url;
    if (!url) {
      setBusy(true);
      url = await makeShortUrl(result);
      setBusy(false);
      if (!url) {
        try {
          url = buildShareUrl(result, window.location.origin);
        } catch {
          setTip("링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
          return;
        }
      }
      setMade(url);
    }

    // 휴대폰: 카톡·메시지 등 공유 창을 띄운다
    if (typeof navigator.share === "function" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      try {
        await navigator.share({ title, text: "톡궁합 리포트를 공유했어요", url });
        setTip(null);
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // 사용자가 공유 창을 닫음
        if (waited) {
          setTip("링크를 만들었어요. 버튼을 한 번 더 누르면 공유할 수 있어요.");
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setTip("링크를 복사했어요. 카톡이나 메시지에 붙여 넣어 공유해 주세요.");
    } catch {
      if (waited) setTip("링크를 만들었어요. 버튼을 한 번 더 누르면 복사돼요.");
      else window.prompt("아래 링크를 복사해 주세요.", url);
    }
  }

  return (
    <div className="print-hide print:hidden">
      <button
        type="button"
        onClick={share}
        disabled={busy}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-base font-bold text-white transition hover:bg-brand-strong disabled:opacity-60"
      >
        {busy ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
            링크 만드는 중...
          </>
        ) : (
          <>
            <span aria-hidden>🔗</span> 링크로 공유하기
          </>
        )}
      </button>
      <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
        {tip ?? "링크는 1일 동안 열려요. 받은 사람은 누구나 볼 수 있고, 실제 대화(예시 대화)는 담기지 않아요."}
      </p>
    </div>
  );
}
