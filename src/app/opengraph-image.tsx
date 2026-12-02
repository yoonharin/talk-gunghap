/**
 * 카카오톡·SNS 링크 미리보기 이미지 (1200×630). 빌드할 때 한 번 만들어 캐시한다.
 * 한글이 깨지지 않도록 Google Fonts 에서 이 이미지에 쓰는 글자만 담은 Noto Sans KR 을 받아 쓴다.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "톡궁합 - 우리 사이, AI는 어떻게 생각할까?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TITLE_1 = "우리 사이,";
const TITLE_2 = "AI는 어떻게 생각할까?";
const SUB = "카톡 대화만 올리면 우리 사이를 동물 궁합으로 알려 줘요";
const BRAND = "톡궁합";
const SCORE = "궁합 87점";

/** 필요한 글자만 담은 폰트(TTF)를 받는다. 실패하면 null (기본 글꼴로 그려진다) */
async function loadKoreanFont(text: string, weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(
        `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encodeURIComponent(text)}`,
      )
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function characterDataUrl(id: string): Promise<string> {
  const data = await readFile(join(process.cwd(), "public", "characters", `${id}.png`));
  return `data:image/png;base64,${data.toString("base64")}`;
}

export default async function Image() {
  const allText = TITLE_1 + TITLE_2 + SUB + BRAND + SCORE + "×";
  const [black, bold, puppy, cat] = await Promise.all([
    loadKoreanFont(allText, 900),
    loadKoreanFont(allText, 700),
    characterDataUrl("puppy"),
    characterDataUrl("cat"),
  ]);

  const fonts = [
    ...(black ? [{ name: "NotoSansKR", data: black, weight: 900 as const, style: "normal" as const }] : []),
    ...(bold ? [{ name: "NotoSansKR", data: bold, weight: 700 as const, style: "normal" as const }] : []),
  ];

  const avatar = (src: string) => (
    <div
      style={{
        width: 190,
        height: 190,
        borderRadius: 999,
        background: "#ffe3e8",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={140} height={140} alt="" />
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#fff7f3",
          fontFamily: "NotoSansKR",
          padding: "70px 80px",
          color: "#2b2024",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 900, color: "#ff5c7a" }}>{BRAND}</div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 36, fontSize: 70, fontWeight: 900, lineHeight: 1.2 }}>
            <span>{TITLE_1}</span>
            <span style={{ color: "#ff5c7a" }}>{TITLE_2}</span>
          </div>
          <div style={{ display: "flex", marginTop: 30, fontSize: 30, fontWeight: 700, color: "#7d6b71" }}>{SUB}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 330 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              background: "#ffffff",
              borderRadius: 40,
              padding: "36px 30px",
              boxShadow: "0 20px 50px rgba(255,92,122,0.18)",
            }}
          >
            {avatar(puppy)}
            <div style={{ display: "flex", fontSize: 44, fontWeight: 900, color: "#ff5c7a", margin: "6px 0" }}>×</div>
            {avatar(cat)}
            <div
              style={{
                display: "flex",
                marginTop: 18,
                fontSize: 30,
                fontWeight: 900,
                color: "#e8405f",
                background: "#ffe3e8",
                borderRadius: 999,
                padding: "8px 24px",
              }}
            >
              {SCORE}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
