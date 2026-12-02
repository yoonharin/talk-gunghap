import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ChatFileError, extractChatText } from "@/core/parser/file-reader";
import { parseCsvRows, parseKakaoChat } from "@/core/parser/kakao-parser";
import { validateUploadFile } from "@/core/parser/validator";
import { detectInAppBrowser, detectPlatform } from "@/lib/device";

const fixture = (name: string) => new Uint8Array(readFileSync(join(__dirname, "..", "fixtures", name)));

describe("ZIP 파일", () => {
  it("압축 안의 대화 TXT 를 꺼내고 사진은 무시한다", () => {
    const zip = zipSync({
      "photo_001.jpg": new Uint8Array(5000),
      "KakaoTalk_Chat_민준.txt": fixture("couple-pc.txt"),
    });
    const r = extractChatText(zip, "KakaoTalk.zip");
    expect(r.sourceName).toBe("KakaoTalk_Chat_민준.txt");
    expect(parseKakaoChat(r.text).totalMessages).toBe(44);
  });

  it("macOS 숨김 파일은 건너뛴다", () => {
    const zip = zipSync({
      "__MACOSX/._chat.txt": strToU8("garbage garbage garbage garbage garbage"),
      "chat.txt": fixture("couple-pc.txt"),
    });
    expect(extractChatText(zip, "a.zip").sourceName).toBe("chat.txt");
  });

  it("대화 파일이 없으면 안내 오류", () => {
    const zip = zipSync({ "photo.jpg": new Uint8Array(10) });
    expect(() => extractChatText(zip, "a.zip")).toThrow(ChatFileError);
  });

  it("깨진 압축 파일은 안내 오류", () => {
    const broken = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
    expect(() => extractChatText(broken, "a.zip")).toThrow(ChatFileError);
  });

  it("ZIP 이 아니면 그대로 읽는다 (CP949 포함)", () => {
    expect(extractChatText(fixture("cp949-pc.txt"), "a.txt").encoding).toBe("cp949");
  });
});

describe("CSV (Mac 카카오톡)", () => {
  const csv = [
    "Date,User,Message",
    '2026-11-01 15:15:00,"민준","안녕, 오늘 뭐 해?"',
    '2026-11-01 15:16:00,"서연","ㅋㅋ 그냥 있어"',
    '2026-11-01 15:17:00,"민준","여러 줄',
    'Message ""인용"" 포함"',
    '2026-11-01 15:18:00,"서연","사진"',
    '2026-11-01 15:19:00,"","서연님이 나갔습니다."',
  ].join("\n");

  it("따옴표·쉼표·줄바꿈이 들어간 칸을 처리한다", () => {
    const rows = parseCsvRows(csv);
    expect(rows[1][2]).toBe("안녕, 오늘 뭐 해?");
    expect(rows[3][2]).toBe('여러 줄\nMessage "인용" 포함');
  });

  it("CSV 대화를 파싱한다", () => {
    const chat = parseKakaoChat(csv);
    expect(chat.format).toBe("csv");
    expect(chat.participants.map((p) => p.originalName).sort()).toEqual(["민준", "서연"]);
    expect(chat.totalMessages).toBe(4);
    expect(chat.messages[0].timestamp).toBe("2026-11-01T15:15:00");
    expect(chat.messages.find((m) => m.content === "사진")?.messageType).toBe("image");
    expect(chat.messages.filter((m) => m.messageType === "system")).toHaveLength(1);
  });
});

describe("업로드 파일 종류", () => {
  it("txt·csv·zip 허용, 그 밖은 거절", () => {
    expect(validateUploadFile({ name: "a.zip", size: 10, type: "application/zip" }).ok).toBe(true);
    expect(validateUploadFile({ name: "a.csv", size: 10, type: "text/csv" }).ok).toBe(true);
    expect(validateUploadFile({ name: "a.txt", size: 10, type: "application/octet-stream" }).ok).toBe(true);
    expect(validateUploadFile({ name: "a.pdf", size: 10 }).errors[0].code).toBe("FILE_NOT_TXT");
    expect(validateUploadFile({ name: "a.zip", size: 10, type: "image/png" }).ok).toBe(false);
  });
});

describe("기기·앱 안 브라우저 감지", () => {
  const iosKakao =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 11.0.0";
  const android = "Mozilla/5.0 (Linux; Android 15; SM-S921N) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
  it("기기", () => {
    expect(detectPlatform(iosKakao)).toBe("ios");
    expect(detectPlatform(android)).toBe("android");
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0")).toBe("desktop");
  });
  it("앱 안 브라우저", () => {
    expect(detectInAppBrowser(iosKakao)).toBe("kakaotalk");
    expect(detectInAppBrowser(android)).toBeNull();
  });
});
