/**
 * 업로드된 바이트를 문자열로 디코딩한다.
 * - UTF-8 BOM / UTF-8 우선
 * - UTF-8로 해석이 안 되면 CP949(EUC-KR 상위 호환)로 재시도
 * - UTF-16 LE/BE BOM도 처리
 */

export type DetectedEncoding = "utf-8" | "utf-16le" | "utf-16be" | "cp949";

export interface DecodeResult {
  text: string;
  encoding: DetectedEncoding;
}

export class EncodingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EncodingError";
  }
}

export function decodeChatFile(input: Uint8Array): DecodeResult {
  const bytes = input;

  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { text: new TextDecoder("utf-8").decode(bytes.subarray(3)), encoding: "utf-8" };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: new TextDecoder("utf-16le").decode(bytes.subarray(2)), encoding: "utf-16le" };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { text: new TextDecoder("utf-16be").decode(bytes.subarray(2)), encoding: "utf-16be" };
  }

  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), encoding: "utf-8" };
  } catch {
    // UTF-8이 아니면 CP949로 시도
  }

  try {
    // WHATWG 인코딩 표준에서 "euc-kr"은 windows-949(CP949)로 매핑된다.
    const text = new TextDecoder("euc-kr", { fatal: true }).decode(bytes);
    return { text, encoding: "cp949" };
  } catch {
    throw new EncodingError("파일 인코딩을 인식할 수 없어요. 카카오톡에서 내보낸 TXT 파일인지 확인해 주세요.");
  }
}
