"use client";

import { useState } from "react";
import { buildShareUrl } from "@/lib/share-link";
import type { LocalAnalysisResult } from "@/lib/chat-store";

/**
 * 리포트를 링크로 공유한다.
 * 결과를 압축해 링크 주소(# 뒤)에 담으므로 서버에는 아무것도 저장하지 않는다. 예시 대화(실제 대화)는 빠진다.
 */
export default function ShareLinkButton({ result, title }: { result: LocalAnalysisResult; title: string }) {
  const [tip, setTip] = useState<string | null>(null);

  async function share() {
    let url: string;
    try {
      url = buildShareUrl(result, window.location.origin);
    } catch {
      setTip("링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }

    // 휴대폰: 카톡·메시지 등 공유 창을 띄운다
    if (typeof navigator.share === "function" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      try {
        await navigator.share({ title, text: "톡궁합 리포트를 공유했어요", url });
        setTip(null);
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // 사용자가 공유 창을 닫음
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setTip("링크를 복사했어요. 카톡이나 메시지에 붙여 넣어 공유해 주세요.");
    } catch {
      window.prompt("아래 링크를 복사해 주세요.", url);
    }
  }

  return (
    <div className="print-hide print:hidden">
      <button
        type="button"
        onClick={share}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-base font-bold text-white transition hover:bg-brand-strong"
      >
        <span aria-hidden>🔗</span> 링크로 공유하기
      </button>
      <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
        {tip ?? "링크를 받은 사람은 누구나 이 리포트를 볼 수 있어요. 실제 대화(예시 대화)는 링크에 담기지 않아요."}
      </p>
    </div>
  );
}
