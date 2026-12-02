"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

export default function BetaLogin() {
  const params = useSearchParams();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return setError("초대 코드를 입력해 주세요.");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/beta/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    if (!res?.ok) {
      const json = await res?.json().catch(() => null);
      setError(json?.error?.message ?? "확인하지 못했어요. 다시 시도해 주세요.");
      setBusy(false);
      return;
    }
    // 같은 사이트 안의 경로로만 이동 (외부 주소로 보내지 않게)
    const next = params.get("next") ?? "/";
    window.location.href = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  }

  return (
    <form onSubmit={submit} className="mt-8 flex flex-col gap-3">
      <label htmlFor="beta-code" className="text-sm font-bold">
        초대 코드
      </label>
      <input
        id="beta-code"
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
          setError(null);
        }}
        autoComplete="off"
        autoCapitalize="off"
        placeholder="받은 초대 코드를 입력해 주세요"
        className="h-12 rounded-2xl border border-line bg-card px-4 text-base outline-none focus:border-brand"
      />
      {error && (
        <p role="alert" className="text-sm font-bold text-brand-strong">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="h-14 rounded-2xl bg-brand text-lg font-bold text-white shadow-md shadow-brand/30 transition hover:bg-brand-strong disabled:bg-brand/50"
      >
        {busy ? "확인 중..." : "입장하기"}
      </button>
    </form>
  );
}
