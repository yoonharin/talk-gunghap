/**
 * AI 전송 / 저장 전에 대화 본문에서 개인 식별 정보를 마스킹한다.
 * (기획서 17장: 전화번호·이메일 마스킹, 민감정보 처리 제외)
 *
 * 정규식 기반 1차 필터이며 완벽하지 않다. 최종 AI 입력 전에 반드시 거친다.
 */

export interface MaskStats {
  phone: number;
  email: number;
  rrn: number;
  card: number;
  account: number;
  url: number;
}

interface Rule {
  key: keyof MaskStats;
  pattern: RegExp;
  replacement: string;
  /** 매치를 실제로 마스킹할지 추가 판정 */
  accept?: (match: string) => boolean;
}

// 순서 중요: 더 구체적인 패턴(주민번호·카드번호)을 먼저 적용
const RULES: Rule[] = [
  { key: "email", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, replacement: "[이메일]" },
  { key: "url", pattern: /https?:\/\/[^\s]+/g, replacement: "[링크]" },
  { key: "rrn", pattern: /(?<!\d)\d{6}\s?-\s?[1-8]\d{6}(?!\d)/g, replacement: "[주민번호]" },
  { key: "card", pattern: /(?<!\d)\d{4}[- ]\d{4}[- ]\d{4}[- ]\d{4}(?!\d)/g, replacement: "[카드번호]" },
  {
    key: "phone",
    pattern: /(?<!\d)(?:\+82[- ]?)?0?1[016789][- .]?\d{3,4}[- .]?\d{4}(?!\d)|(?<!\d)0(?:2|[3-6][1-5])[- .]\d{3,4}[- .]\d{4}(?!\d)/g,
    replacement: "[전화번호]",
  },
  // 계좌번호: 하이픈이 포함된 10~16자리 숫자 묶음 (전화번호 처리 후 남은 것, 날짜 제외)
  {
    key: "account",
    pattern: /(?<!\d)\d{2,6}-\d{2,6}-\d{2,6}(?:-\d{1,6})?(?!\d)/g,
    replacement: "[계좌번호]",
    accept: (m) => {
      const digits = m.replace(/\D/g, "").length;
      return digits >= 10 && digits <= 16;
    },
  },
];

export function emptyMaskStats(): MaskStats {
  return { phone: 0, email: 0, rrn: 0, card: 0, account: 0, url: 0 };
}

export function maskPII(text: string, stats: MaskStats = emptyMaskStats()): { text: string; stats: MaskStats } {
  let out = text;
  for (const rule of RULES) {
    out = out.replace(rule.pattern, (match) => {
      if (rule.accept && !rule.accept(match)) return match;
      stats[rule.key]++;
      return rule.replacement;
    });
  }
  return { text: out, stats };
}
