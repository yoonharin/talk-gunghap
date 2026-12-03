import Link from "next/link";

/** 공유 링크로 들어온 사람에게: 위쪽 안내 */
export function SharedBanner() {
  return (
    <div className="rounded-2xl border border-line bg-card px-4 py-3 text-center text-xs leading-relaxed text-muted">
      <b className="text-foreground">친구가 공유한 톡궁합 리포트예요</b>
      <br />
      실제 대화 내용은 담겨 있지 않아요.
    </div>
  );
}

/** 공유 링크로 들어온 사람에게: 나도 해 보기 */
export function StartOwnCta() {
  return (
    <div className="rounded-3xl bg-card p-5 text-center shadow-lg shadow-brand/10">
      <p className="text-lg font-black">우리 사이도 궁금하다면?</p>
      <p className="mt-1 text-sm text-muted">카톡 대화 파일만 올리면 바로 분석해 드려요.</p>
      <Link
        href="/"
        className="mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-brand text-base font-bold text-white transition hover:bg-brand-strong"
      >
        💬 새로운 톡궁합 시작하기
      </Link>
    </div>
  );
}
