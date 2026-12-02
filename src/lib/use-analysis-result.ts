"use client";

import { useSyncExternalStore } from "react";
import { getAnalysisResult, subscribeAnalysisResult, type LocalAnalysisResult } from "@/lib/chat-store";

/**
 * 분석 결과를 읽는 훅.
 * 서버 렌더링과 첫 화면에서는 undefined(불러오는 중)를 돌려주고, 브라우저에서 저장된 값을 읽은 뒤 다시 그린다.
 * (결제창에서 돌아와 페이지가 새로 열려도 화면 불일치 오류가 나지 않게)
 */
export function useAnalysisResult(): LocalAnalysisResult | null | undefined {
  return useSyncExternalStore(
    subscribeAnalysisResult,
    () => getAnalysisResult(),
    () => undefined,
  );
}
