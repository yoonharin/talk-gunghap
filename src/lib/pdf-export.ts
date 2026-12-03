/**
 * 리포트를 PDF 파일로 바로 내려받는다 (인쇄 창 없이, 브라우저 안에서만 처리 — 서버로 아무것도 보내지 않음).
 *
 *  1. 리포트([data-pdf-root])를 화면 밖에 종이 폭(680px)으로 복제하고 PDF용 모양을 입힌다
 *     (.pdf-only 보이기, .print-hide 숨기기)
 *  2. 바로 아래 자식(섹션)마다 그림으로 찍는다
 *  3. A4에 위에서부터 차곡차곡 놓는다. 남은 공간보다 큰 섹션은 다음 페이지로 넘기고,
 *     한 페이지보다 긴 섹션은 글줄 사이(실제 글자 위치를 재서)에서 나눈다
 */

const PAGE_W = 210; // mm (A4)
const PAGE_H = 297;
const MARGIN_X = 12;
const MARGIN_TOP = 14;
const MARGIN_BOTTOM = 16;
const GAP = 4; // 섹션 사이 간격 (mm)
const CONTENT_PX = 680; // 복제본 폭 (px)
const PIXEL_RATIO = 2;
const BG = "#fff7f3"; // globals.css 의 --background

type Canvas = HTMLCanvasElement;

/**
 * 섹션 안에서 자르면 안 되는 세로 구간들 (글자 한 줄, 그림) — 캔버스 px 단위.
 * 픽셀 색으로 빈 줄을 찾으면 카드 테두리·배경 때문에 거의 못 찾아서 글자 가운데가 잘렸다.
 * 그래서 복제본의 실제 글줄 위치를 재서 그 사이에서만 자른다.
 */
function blockedRanges(block: HTMLElement, scale: number): [number, number][] {
  const top = block.getBoundingClientRect().top;
  const out: [number, number][] = [];
  const add = (r: DOMRect) => {
    if (r.height <= 0 || r.width <= 0) return;
    out.push([(r.top - top) * scale, (r.bottom - top) * scale]);
  };
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent?.trim()) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) add(r);
    // 말풍선·태그처럼 글자를 감싼 작은 상자는 배경까지 통째로 피한다
    const box = n.parentElement?.closest("p, span, li, div");
    const br = box?.getBoundingClientRect();
    if (br && br.height <= 60) add(br);
  }
  block.querySelectorAll("img, svg, canvas").forEach((el) => add(el.getBoundingClientRect()));
  return out.sort((a, b) => a[0] - b[0]);
}

/** maxY 바로 위에서, 글줄·그림을 가로지르지 않는 자를 위치를 찾는다 (못 찾으면 maxY) */
function findCut(ranges: [number, number][], from: number, maxY: number): number {
  const PAD = 6; // 글자 위아래 여유 (캔버스 px)
  let y = maxY;
  for (let moved = true; moved; ) {
    moved = false;
    for (const [a, b] of ranges) {
      if (y > a - PAD && y < b + PAD) {
        y = Math.floor(a - PAD);
        moved = true;
      }
    }
  }
  // 너무 많이 올라가면(페이지 절반 이상 비게 되면) 그냥 maxY 에서 자른다
  return y > from + (maxY - from) * 0.5 ? y : maxY;
}

function slice(canvas: Canvas, y: number, h: number): string {
  const part = document.createElement("canvas");
  part.width = canvas.width;
  part.height = h;
  const ctx = part.getContext("2d")!;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, part.width, part.height);
  ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
  return part.toDataURL("image/jpeg", 0.92);
}

/** 화면 밖에 종이 폭으로 복제한다 */
function makeClone(root: HTMLElement): { host: HTMLElement; clone: HTMLElement } {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${CONTENT_PX}px;background:${BG};pointer-events:none;`;
  host.className = "pdf-capture";
  const clone = root.cloneNode(true) as HTMLElement;
  clone.style.width = `${CONTENT_PX}px`;
  clone.style.maxWidth = "none";
  clone.style.margin = "0";
  clone.style.padding = "0";
  host.appendChild(clone);
  document.body.appendChild(host);

  // 한 줄짜리 짧은 말풍선("제발")이 그림으로 바뀔 때 폭이 1px 모자라 글자가 세로로 쪼개지지 않게,
  // 지금 한 줄인 것은 줄바꿈을 막아 둔다
  const range = document.createRange();
  for (const el of clone.querySelectorAll<HTMLElement>("[data-pdf-nowrap]")) {
    range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
    if (tops.size <= 1) {
      el.style.whiteSpace = "nowrap";
      el.style.maxWidth = "none";
    }
  }
  return { host, clone };
}

/**
 * 글꼴 넣기: 한글 웹폰트는 글자 범위별로 100개 넘게 쪼개져 있어서, html-to-image 기본값대로 하면
 * 섹션마다 전부 다시 받아 그림에 넣느라 매우 느리다. 그래서 섹션에 실제로 쓰인 글자가 들어 있는
 * 조각만 골라, 한 번 받은 조각은 재사용해 넣는다.
 */
interface FontPiece {
  family: string;
  ranges: [number, number][];
  cssText: string;
  url: string | null;
}

function parseRanges(value: string): [number, number][] {
  if (!value) return [[0, 0x10ffff]];
  return value.split(",").map((part) => {
    const t = part.trim().replace(/^U\+/i, "");
    if (t.includes("?")) return [parseInt(t.replace(/\?/g, "0"), 16), parseInt(t.replace(/\?/g, "F"), 16)];
    const [lo, hi] = t.split("-");
    return [parseInt(lo, 16), parseInt(hi ?? lo, 16)];
  });
}

function collectFontPieces(): FontPiece[] {
  const pieces: FontPiece[] = [];
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // 다른 도메인 스타일시트는 읽을 수 없다
    }
    for (const rule of [...rules]) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const src = rule.style.getPropertyValue("src");
      const m = src.match(/url\(["']?([^"')]+)["']?\)/);
      pieces.push({
        family: rule.style.getPropertyValue("font-family").replace(/["']/g, "").trim(),
        ranges: parseRanges(rule.style.getPropertyValue("unicode-range")),
        cssText: rule.cssText,
        url: m ? new URL(m[1], sheet.href ?? location.href).href : null,
      });
    }
  }
  return pieces;
}

function makeFontEmbedder() {
  const pieces = collectFontPieces();
  const dataUrls = new Map<string, Promise<string | null>>();
  const toDataUrl = (url: string) => {
    if (!dataUrls.has(url)) {
      dataUrls.set(
        url,
        fetch(url)
          .then((r) => (r.ok ? r.blob() : null))
          .then(
            (b) =>
              b &&
              new Promise<string>((ok) => {
                const fr = new FileReader();
                fr.onload = () => ok(fr.result as string);
                fr.readAsDataURL(b);
              }),
          )
          .catch(() => null),
      );
    }
    return dataUrls.get(url)!;
  };

  return async (el: HTMLElement): Promise<string> => {
    const families = new Set<string>();
    for (const node of [el, ...el.querySelectorAll<HTMLElement>("*")]) {
      for (const f of getComputedStyle(node).fontFamily.split(",")) families.add(f.replace(/["']/g, "").trim());
    }
    const codes = new Set<number>();
    for (const ch of el.textContent ?? "") codes.add(ch.codePointAt(0)!);
    const used = pieces.filter(
      (p) => families.has(p.family) && [...codes].some((c) => p.ranges.some(([lo, hi]) => c >= lo && c <= hi)),
    );
    const css = await Promise.all(
      used.map(async (p) => {
        if (!p.url) return p.cssText;
        const data = await toDataUrl(p.url);
        return data ? p.cssText.replace(/url\([^)]*\)(\s*format\([^)]*\))?/, `url(${data})`) : "";
      }),
    );
    return css.join("\n");
  };
}

/** 복제본 이미지가 다 뜰 때까지 기다린다. 화면 밖이라 lazy 이미지는 영영 안 뜨므로 eager 로 바꾸고, 최대 5초만 기다린다 */
async function waitImages(el: HTMLElement) {
  const imgs = [...el.querySelectorAll("img")];
  for (const img of imgs) {
    img.loading = "eager";
    img.decoding = "sync";
  }
  const all = Promise.all(
    imgs.map((img) =>
      img.complete && img.naturalWidth > 0
        ? Promise.resolve()
        : new Promise<void>((ok) => {
            img.addEventListener("load", () => ok(), { once: true });
            img.addEventListener("error", () => ok(), { once: true });
          }),
    ),
  );
  await Promise.race([all, new Promise((ok) => setTimeout(ok, 5000))]);
}

export async function exportReportPdf(root: HTMLElement, fileName: string): Promise<void> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  if (document.fonts?.ready) await document.fonts.ready;

  const { host, clone } = makeClone(root);
  try {
    await waitImages(clone);
    const blocks = [...clone.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && getComputedStyle(el).display !== "none" && el.offsetHeight > 0,
    );

    const opts = {
      pixelRatio: PIXEL_RATIO,
      backgroundColor: BG,
      cacheBust: false,
      // /_next/image?url=... 처럼 주소 뒷부분만 다른 이미지를 같은 것으로 착각하지 않게
      includeQueryParams: true,
      // 닫힌 팝업(dialog)은 찍지 않는다
      filter: (node: Node) => !(node instanceof HTMLDialogElement),
    };
    const fontCss = makeFontEmbedder();
    const capture = async (el: HTMLElement) => toCanvas(el, { ...opts, fontEmbedCSS: await fontCss(el) });
    // 사파리는 첫 번째 그림에서 이미지·글꼴이 빠지는 일이 있어 한 번 미리 찍어 둔다
    if (blocks[0]) await capture(blocks[0]).catch(() => null);

    const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
    const contentW = PAGE_W - MARGIN_X * 2;
    const pageBottom = PAGE_H - MARGIN_BOTTOM;
    const mmPerCanvasPx = contentW / (CONTENT_PX * PIXEL_RATIO);
    let page = 1;
    let y = MARGIN_TOP;

    const paintBackground = () => {
      pdf.setFillColor(BG);
      pdf.rect(0, 0, PAGE_W, PAGE_H, "F");
    };
    const newPage = () => {
      pdf.addPage();
      page++;
      paintBackground();
      y = MARGIN_TOP;
    };
    paintBackground();

    for (const block of blocks) {
      const canvas = await capture(block);
      const fullH = canvas.height * mmPerCanvasPx;

      // 남은 공간에 다 들어가면 그대로
      if (y + fullH <= pageBottom) {
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN_X, y, contentW, fullH);
        y += fullH + GAP;
        continue;
      }
      // 한 페이지에 들어가는 섹션이면 다음 페이지로 통째로 넘긴다
      const pageRoom = pageBottom - MARGIN_TOP;
      if (fullH <= pageRoom) {
        newPage();
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN_X, y, contentW, fullH);
        y += fullH + GAP;
        continue;
      }
      // 한 페이지보다 긴 섹션: 빈 줄을 찾아 나눠서 이어 붙인다
      if (pageBottom - y < pageRoom * 0.3) newPage(); // 남은 공간이 너무 적으면 새 페이지에서 시작
      const ranges = blockedRanges(block, canvas.height / block.offsetHeight);
      let from = 0;
      while (from < canvas.height) {
        const roomPx = Math.floor((pageBottom - y) / mmPerCanvasPx);
        let to = Math.min(canvas.height, from + roomPx);
        if (to < canvas.height) to = findCut(ranges, from, to);
        const h = to - from;
        pdf.addImage(slice(canvas, from, h), "JPEG", MARGIN_X, y, contentW, h * mmPerCanvasPx);
        y += h * mmPerCanvasPx;
        from = to;
        if (from < canvas.height) newPage();
      }
      y += GAP;
    }

    // 페이지 아래 출처와 쪽 번호 (영문·숫자만: 기본 글꼴에 한글이 없음)
    const total = page;
    for (let p = 1; p <= total; p++) {
      pdf.setPage(p);
      pdf.setFontSize(8);
      pdf.setTextColor(125, 107, 113);
      pdf.text(`talkgunghap.com   ${p} / ${total}`, PAGE_W / 2, PAGE_H - 7, { align: "center" });
    }

    pdf.save(`${fileName}.pdf`);
  } finally {
    host.remove();
  }
}
