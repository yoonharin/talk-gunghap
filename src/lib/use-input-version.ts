"use client";

import { useSyncExternalStore } from "react";
import { getInputVersion, getUploadVersion, subscribeInputVersion } from "@/lib/chat-store";

/** 새 파일을 올릴 때마다 달라지는 번호 (화면 key 용) */
export function useUploadVersion(): number {
  return useSyncExternalStore(subscribeInputVersion, getUploadVersion, () => 0);
}

/** 업로드 파일·분석 선택이 바뀔 때마다 달라지는 번호 (화면 key 용) */
export function useInputVersion(): number {
  return useSyncExternalStore(subscribeInputVersion, getInputVersion, () => 0);
}
