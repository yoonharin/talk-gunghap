"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PRODUCTS } from "@/core/payment/products";
import { updateAnalysisResult, type LocalAnalysisResult } from "@/lib/chat-store";
import { startPayment } from "@/lib/payment-client";

type BetaStatus = { freePayment: boolean; verified: boolean };

/**
 * 미리보기 하단의 990원 결제 버튼. 이미 결제했으면 리포트로 바로 이동한다.
 * 베타 기간에는 초대 코드를 입력한 테스터가 결제 없이 리포트를 연다.
 */
export default function PayButton({ result }: { result: LocalAnalysisResult }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [beta, setBeta] = useState<BetaStatus>({ freePayment: false, verified: false });
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const price = PRODUCTS.basic.amount.toLocaleString();

  useEffect(() => {
    let alive = true;
    fetch("/api/beta/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: BetaStatus | null) => alive && s && setBeta(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const cta =
    "animate-blink mt-5 flex h-14 w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-md shadow-brand/30 transition hover:bg-brand-strong disabled:animate-none disabled:bg-brand/50";

  if (result.payment) {
    return (
      <Link href="/report" className={cta}>
        결제 완료 · 전체 결과 보기
      </Link>
    );
  }

  if (!result.aiContext) {
    return <p className="mt-5 text-center text-sm text-muted">이 대화는 텍스트가 너무 적어 상세 리포트를 만들 수 없어요.</p>;
  }

  async function pay() {
    if (!result.aiContext) return;
    setBusy(true);
    setError(null);
    const r = await startPayment(result.aiContext);
    if (r.kind === "paid") {
      updateAnalysisResult({ payment: r.payment, deep: { status: "none" } });
      router.push("/report");
      return;
    }
    if (r.kind === "error") setError(r.message);
    setBusy(false); // redirecting: 페이지가 곧 바뀐다
  }

  /** 초대 코드 확인 → 맞으면 바로 결제 없이 리포트로 */
  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return setCodeError("초대 코드를 입력해 주세요.");
    setBusy(true);
    setCodeError(null);
    const res = await fetch("/api/beta/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    if (!res?.ok) {
      const json = await res?.json().catch(() => null);
      setCodeError(json?.error?.message ?? "확인하지 못했어요. 다시 시도해 주세요.");
      setBusy(false);
      return;
    }
    setBeta({ freePayment: true, verified: true });
    await pay();
  }

  const betaFree = beta.freePayment && beta.verified;

  return (
    <>
      <button type="button" onClick={pay} disabled={busy} className={cta}>
        {busy
          ? betaFree
            ? "리포트를 여는 중..."
            : "결제창을 여는 중..."
          : betaFree
            ? "🧪 베타 테스터 · 무료로 전체 결과 보기"
            : `전체 결과 확인하기 · ${price}원`}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-center text-xs font-bold text-brand-strong">
          {error}
        </p>
      )}
      <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
        {betaFree
          ? "초대 코드가 확인되어 결제 없이 상세 리포트를 열 수 있어요."
          : "카드로 안전하게 결제돼요. 결제 후 AI가 상세 리포트를 만들어요."}
      </p>

      {/* 베타 테스터: 초대 코드를 넣으면 결제 없이 통과 */}
      {beta.freePayment && !beta.verified && (
        <div className="mt-3 text-center">
          {!codeOpen ? (
            <button type="button" onClick={() => setCodeOpen(true)} className="text-xs font-bold text-muted underline">
              베타 초대 코드가 있나요?
            </button>
          ) : (
            <form onSubmit={submitCode} className="mt-1 flex flex-col gap-2 rounded-2xl border border-line bg-card p-3 text-left">
              <label htmlFor="pay-beta-code" className="text-xs font-bold">
                초대 코드를 입력하면 결제 없이 전체 결과를 볼 수 있어요
              </label>
              <div className="flex gap-2">
                <input
                  id="pay-beta-code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setCodeError(null);
                  }}
                  autoComplete="off"
                  autoCapitalize="off"
                  placeholder="초대 코드"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-background px-3 text-base outline-none focus:border-brand"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 shrink-0 rounded-xl bg-foreground px-4 text-sm font-bold text-white disabled:opacity-50"
                >
                  확인
                </button>
              </div>
              {codeError && (
                <p role="alert" className="text-xs font-bold text-brand-strong">
                  {codeError}
                </p>
              )}
            </form>
          )}
        </div>
      )}

      {/* 결제 전 안내 (디지털 콘텐츠 청약철회 제한 고지) — /refund 와 내용을 맞춘다 */}
      <div className="mt-4 rounded-2xl bg-background px-4 py-3 text-left text-[11px] leading-relaxed text-muted">
        <p className="font-bold text-foreground">결제 전에 확인해 주세요</p>
        <ul className="mt-1 flex flex-col gap-0.5">
          <li>
            • 상세 리포트는 결제 즉시 제공되는 디지털 콘텐츠예요.{" "}
            <b className="text-foreground">리포트를 열람한 뒤에는 단순 변심으로 환불할 수 없어요.</b>
          </li>
          <li>• 오류로 리포트를 받지 못했거나 중복 결제된 경우에는 전액 환불해 드려요.</li>
          <li>
            • 대화와 리포트는 서버에 저장되지 않아요. <b className="text-foreground">결제한 탭을 닫으면 다시 볼 수 없어요.</b>
          </li>
        </ul>
        <a href="/refund" target="_blank" rel="noopener" className="mt-1.5 inline-block font-bold text-foreground underline">
          환불 정책 자세히 보기
        </a>
      </div>
    </>
  );
}
