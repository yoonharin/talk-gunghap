/**
 * 리포트 공유 링크.
 *
 * 결과를 서버에 저장하지 않고, 압축해서 링크 주소의 # 뒷부분에 담는다.
 * (# 뒷부분은 브라우저가 서버로 보내지 않는다 → 서버에는 아무것도 남지 않는다)
 *
 * 담는 것: 캐릭터·점수·통계·AI 리포트 글.
 * 빼는 것: 실제 대화 원문(예시 대화), AI에 보낸 발췌(aiContext), 결제 정보.
 */

import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { CHARACTERS, type CharacterId } from "@/core/analysis/character";
import type { LocalAnalysisResult } from "@/lib/chat-store";

const VERSION = 1;
/** 링크에 담긴 글자 수 상한 (이보다 길면 잘못된 링크로 본다) */
export const MAX_SHARE_ENCODED = 60_000;
const MAX_JSON = 400_000;

/** 공유 링크로 보는 리포트에 필요한 만큼만 남긴 결과 */
export type SharedResult = Omit<LocalAnalysisResult, "aiContext" | "payment" | "maskStats" | "preparedMessageCount">;

interface Payload {
  v: number;
  r: Omit<SharedResult, "characters"> & {
    characters: (Omit<SharedResult["characters"][number], "character"> & { c: CharacterId })[];
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** 공유용으로 줄인 결과 (예시 대화·발췌·결제 정보 제거) */
export function toSharedResult(result: LocalAnalysisResult): SharedResult {
  const { aiContext: _ctx, payment: _pay, maskStats: _mask, preparedMessageCount: _n, ...rest } = result;
  void _ctx;
  void _pay;
  void _mask;
  void _n;
  const deep: SharedResult["deep"] =
    rest.deep.status === "done"
      ? {
          ...rest.deep,
          deep: {
            ...rest.deep.deep,
            thinkingStyles: rest.deep.deep.thinkingStyles.map((t) => {
              const copy = { ...t };
              delete copy.examples;
              return copy;
            }),
          },
        }
      : rest.deep;
  return { ...rest, deep };
}

/** 결과 → 링크에 넣을 문자열 */
export function encodeShare(result: LocalAnalysisResult): string {
  const shared = toSharedResult(result);
  const payload: Payload = {
    v: VERSION,
    r: {
      ...shared,
      characters: shared.characters.map(({ character, ...c }) => ({ ...c, c: character.id })),
    },
  };
  return toBase64Url(deflateSync(strToU8(JSON.stringify(payload)), { level: 9 }));
}

/** 링크 문자열 → 결과 (잘못된 링크면 null) */
export function decodeShare(encoded: string): SharedResult | null {
  try {
    if (!encoded || encoded.length > MAX_SHARE_ENCODED || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
    const bytes = inflateSync(fromBase64Url(encoded));
    if (bytes.length > MAX_JSON) return null;
    const p = JSON.parse(strFromU8(bytes)) as Payload;
    if (p?.v !== VERSION || !p.r || !Array.isArray(p.r.characters) || !Array.isArray(p.r.statistics?.participants)) {
      return null;
    }
    // 캐릭터(그림 주소 포함)는 링크에 적힌 값을 쓰지 않고 우리 목록에서 다시 찾는다
    const characters = p.r.characters.map(({ c, ...rest }) => {
      const character = Object.prototype.hasOwnProperty.call(CHARACTERS, c) ? CHARACTERS[c] : null;
      if (!character) throw new Error("unknown character");
      return { ...rest, name: String(rest.name), character };
    });
    if (characters.length < 2 || characters.length > 6) return null;
    return { ...p.r, characters };
  } catch {
    return null;
  }
}

/** 공유 링크 전체 주소 */
export function buildShareUrl(result: LocalAnalysisResult, origin: string): string {
  return `${origin}/share#${encodeShare(result)}`;
}
