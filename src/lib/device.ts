/**
 * 접속 기기와 앱 안 브라우저(카카오톡 등)를 알아낸다. 안내 문구를 고르는 데만 쓴다.
 */

export type Platform = "ios" | "android" | "desktop";
export type InAppBrowser = "kakaotalk" | "instagram" | "facebook" | "line" | "naver" | null;

export function detectPlatform(ua: string): Platform {
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  // iPadOS 13+ 는 데스크톱 사파리처럼 보이지만 터치를 지원한다 (UA 만으로는 구분 불가 → 호출하는 쪽에서 보완)
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export function detectInAppBrowser(ua: string): InAppBrowser {
  if (/KAKAOTALK/i.test(ua)) return "kakaotalk";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV/i.test(ua)) return "facebook";
  if (/\bLine\//i.test(ua)) return "line";
  if (/NAVER\(inapp/i.test(ua)) return "naver";
  return null;
}

/** 브라우저에서 현재 기기 판단 (iPadOS 데스크톱 모드 보완 포함) */
export function currentPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const p = detectPlatform(navigator.userAgent);
  if (p === "desktop" && /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) return "ios";
  return p;
}

/**
 * 카카오톡 앱 안 브라우저에서 같은 주소를 기본 브라우저(사파리·크롬)로 연다.
 * 카카오톡이 지원하는 외부 브라우저 열기 주소를 쓴다. 지원하지 않는 버전이면 아무 일도 일어나지 않을 수 있다.
 */
export function openInExternalBrowser(url: string) {
  window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
}
