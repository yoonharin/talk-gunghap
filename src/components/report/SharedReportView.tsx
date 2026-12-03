"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import GroupReportContent from "@/components/report/GroupReportContent";
import { ReportContent } from "@/components/report/ReportView";
import { StartOwnCta } from "@/components/report/SharedNotice";
import { buildGroupReportData, buildPairReportData } from "@/lib/report-data";
import { decodeShare, type SharedResult } from "@/lib/share-link";

/** 같은 링크면 다시 풀지 않는다 */
let cache: { hash: string; result: SharedResult | null } | null = null;

function readHash(): SharedResult | null {
  const hash = window.location.hash.slice(1);
  if (cache?.hash !== hash) cache = { hash, result: decodeShare(hash) };
  return cache.result;
}

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

type Loaded = { id: string; result: SharedResult | null; expired: boolean };

/** 짧은 링크(/s/{id}): 서버에 1일 맡겨 둔 결과를 받아 온다 */
function useStoredShare(id: string | undefined): Loaded | undefined {
  const [loaded, setLoaded] = useState<Loaded>();
  useEffect(() => {
    if (!id) return;
    let alive = true;
    fetch(`/api/share/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = res.ok ? ((await res.json()) as { data?: string }) : null;
        const result = json?.data ? decodeShare(json.data) : null;
        if (alive) setLoaded({ id, result, expired: res.status === 404 });
      })
      .catch(() => alive && setLoaded({ id, result: null, expired: false }));
    return () => {
      alive = false;
    };
  }, [id]);
  return loaded?.id === id ? loaded : undefined;
}

/**
 * 공유받은 리포트.
 * - id 가 있으면 짧은 링크: 서버에서 받아 온다 (AI는 부르지 않음)
 * - 없으면 긴 링크: 주소 # 뒤에 담긴 결과를 브라우저에서 푼다
 */
export default function SharedReportView({ id }: { id?: string }) {
  const fromHash = useSyncExternalStore(subscribe, readHash, () => undefined);
  const stored = useStoredShare(id);

  const result = id ? stored?.result : fromHash;
  const loading = id ? stored === undefined : fromHash === undefined;
  if (loading) return <p className="mt-10 text-center text-sm text-muted">불러오는 중...</p>;

  const pair = result ? buildPairReportData(result) : null;
  const group = result && !pair ? buildGroupReportData(result) : null;

  if (!pair && !group) {
    return (
      <div className="mt-4 flex flex-col gap-5">
        <div className="rounded-2xl border border-line bg-card p-6 text-center text-sm leading-relaxed text-muted">
          {stored?.expired ? (
            <>
              공유한 지 1일이 지나 링크가 만료됐어요.
              <br />
              공유한 사람에게 링크를 다시 만들어 달라고 해 주세요.
            </>
          ) : (
            <>
              링크가 잘렸거나 올바르지 않아서 리포트를 열 수 없어요.
              <br />
              공유한 사람에게 링크를 다시 받아 주세요.
            </>
          )}
        </div>
        <StartOwnCta />
      </div>
    );
  }

  return pair ? <ReportContent data={pair} /> : <GroupReportContent data={group!} />;
}
