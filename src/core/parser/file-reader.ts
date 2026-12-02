/**
 * 업로드한 파일에서 대화 텍스트를 꺼낸다 (브라우저에서 실행, 서버로 보내지 않음).
 *  - .txt / .csv : 인코딩을 판별해 그대로 읽는다
 *  - .zip        : 압축을 풀어 안의 .txt / .csv 중 가장 큰 파일을 대화로 쓴다 (사진 등은 무시)
 */

import { unzipSync } from "fflate";
import { decodeChatFile, EncodingError, type DecodeResult } from "./encoding";

/** 압축 해제 후 허용하는 최대 크기 (압축 폭탄 방지) */
export const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;

export class ChatFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatFileError";
  }
}

export interface ExtractedChat extends DecodeResult {
  /** 실제로 읽은 파일 이름 (zip 이면 안의 파일 이름) */
  sourceName: string;
}

const isZip = (b: Uint8Array) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
const isChatEntry = (name: string) => /\.(txt|csv)$/i.test(name) && !name.startsWith("__MACOSX/") && !/(^|\/)\./.test(name);

export function extractChatText(bytes: Uint8Array, fileName: string): ExtractedChat {
  if (!isZip(bytes)) {
    return { ...decodeChatFile(bytes), sourceName: fileName };
  }

  let total = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        if (!isChatEntry(f.name)) return false; // 사진·동영상은 풀지 않는다
        total += f.originalSize;
        if (total > MAX_UNZIPPED_BYTES) throw new ChatFileError("압축을 푼 대화 파일이 너무 커요. (최대 60MB)");
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ChatFileError) throw e;
    throw new ChatFileError("압축 파일을 풀지 못했어요. 카카오톡에서 내보낸 원본 파일인지 확인해 주세요.");
  }

  const entries = Object.entries(files).sort((a, b) => b[1].length - a[1].length);
  if (entries.length === 0) {
    throw new ChatFileError("압축 파일 안에 대화(TXT·CSV) 파일이 없어요. '텍스트만 보내기'로 다시 내보내 주세요.");
  }
  const [name, data] = entries[0];
  try {
    return { ...decodeChatFile(data), sourceName: name.split("/").pop() ?? name };
  } catch (e) {
    if (e instanceof EncodingError) throw e;
    throw new ChatFileError("압축 파일 안의 대화를 읽지 못했어요.");
  }
}
