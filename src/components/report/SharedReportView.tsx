"use client";

import { useSyncExternalStore } from "react";
import GroupReportContent from "@/components/report/GroupReportContent";
import { ReportContent } from "@/components/report/ReportView";
import { StartOwnCta } from "@/components/report/SharedNotice";
import { buildGroupReportData, buildPairReportData } from "@/lib/report-data";
import { decodeShare, type SharedResult } from "@/lib/share-link";

/** 같은 링크면 다시 풀지 않는다 */
let cache: { hash: string; result: SharedResult | null } | null = null;

function readShared(): SharedResult | null {
  const hash = window.location.hash.slice(1);
  if (cache?.hash !== hash) cache = { hash, result: decodeShare(hash) };
  return cache.result;
}

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

/** 공유 링크(# 뒤에 담긴 결과)로 리포트를 보여 준다. 서버에는 아무것도 묻지 않는다 */
export default function SharedReportView() {
  const result = useSyncExternalStore(subscribe, readShared, () => undefined);

  if (result === undefined) return <p className="mt-10 text-center text-sm text-muted">불러오는 중...</p>;

  const pair = result ? buildPairReportData(result) : null;
  const group = result && !pair ? buildGroupReportData(result) : null;

  if (!pair && !group) {
    return (
      <div className="mt-4 flex flex-col gap-5">
        <div className="rounded-2xl border border-line bg-card p-6 text-center text-sm leading-relaxed text-muted">
          링크가 잘렸거나 올바르지 않아서 리포트를 열 수 없어요.
          <br />
          공유한 사람에게 링크를 다시 받아 주세요.
        </div>
        <StartOwnCta />
      </div>
    );
  }

  return pair ? <ReportContent data={pair} /> : <GroupReportContent data={group!} />;
}
