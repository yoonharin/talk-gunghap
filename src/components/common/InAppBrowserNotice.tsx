"use client";

import { useSyncExternalStore } from "react";
import { currentPlatform, detectInAppBrowser, openInExternalBrowser, type InAppBrowser } from "@/lib/device";

const noop = () => () => {};

const NAMES: Record<NonNullable<InAppBrowser>, string> = {
  kakaotalk: "카카오톡",
  instagram: "인스타그램",
  facebook: "페이스북",
  line: "라인",
  naver: "네이버 앱",
};

/**
 * 카카오톡 등 앱 안 브라우저에서 열었을 때, 파일 선택·PDF 저장이 잘 되도록 기본 브라우저로 열라고 안내한다.
 */
export default function InAppBrowserNotice() {
  const inApp = useSyncExternalStore(
    noop,
    () => detectInAppBrowser(navigator.userAgent),
    () => null,
  );
  if (!inApp) return null;

  const browser = currentPlatform() === "ios" ? "Safari" : "크롬";
  const isKakao = inApp === "kakaotalk";

  return (
    <div role="note" className="rounded-2xl border-2 border-kakao bg-card p-4 text-sm print:hidden">
      <p className="font-black">
        <span aria-hidden>💡</span> {NAMES[inApp]} 안에서 열었어요
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        앱 안 화면에서는 파일 선택이나 PDF 저장이 잘 안 될 수 있어요. {browser}로 열면 더 편하게 쓸 수 있어요.
      </p>
      {isKakao ? (
        <button
          type="button"
          onClick={() => openInExternalBrowser(window.location.href)}
          className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-kakao text-sm font-bold"
        >
          {browser}로 열기
        </button>
      ) : null}
      <p className="mt-2 text-[11px] leading-relaxed text-muted">
        {isKakao ? "버튼이 안 되면 " : ""}화면 오른쪽 아래(또는 위) ⋯ 메뉴에서 &lsquo;다른 브라우저로 열기&rsquo;를 눌러 주세요.
      </p>
    </div>
  );
}
