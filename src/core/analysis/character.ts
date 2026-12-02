/**
 * 통계 기반 동물 캐릭터 지정 (AI 연결 전 규칙 버전).
 *
 * - 메시지 수가 아니라 "메시지당 비율"을 쓴다 (많이 말했다고 캐릭터가 바뀌지 않게).
 * - 각 지표는 (같은 방 평균 대비 배수 + 일반적인 카톡 기준값 대비 배수)의 평균으로 본다.
 *   기준값(BASELINE)은 실제 대화 데이터를 모아 다시 맞춰야 하는 임시값이다.
 * - 캐릭터의 대표 특징(첫 번째 지표)이 실제로 두드러질 때만 그 캐릭터가 될 수 있다.
 * - 지정 근거(reasons)는 실제 숫자와 함께 사람이 읽을 수 있는 문장으로 돌려준다.
 */

import type { ParticipantStats } from "./statistics";

export type FeatureKey =
  | "question"
  | "laugh"
  | "starts"
  | "length"
  | "media"
  | "emoticon"
  | "lateNight"
  | "morning"
  | "burst"
  | "exclaim"
  | "heart"
  | "cry"
  | "short";

interface FeatureDef {
  /** 비교에 쓰는 값 */
  value: (s: ParticipantStats) => number;
  /** 근거 문장에 넣을 실제 수치 */
  shown: (s: ParticipantStats) => string;
  baseline: number;
  high: string;
  low: string;
}

const per = (n: number, s: ParticipantStats) => (s.messageCount ? n / s.messageCount : 0);

export const FEATURES: Record<FeatureKey, FeatureDef> = {
  question: {
    value: (s) => per(s.questionCount, s),
    shown: (s) => `물음표 메시지 ${s.questionCount}개`,
    baseline: 0.1,
    high: "궁금한 게 많아 질문을 자주 해요",
    low: "질문보다는 대답하는 쪽이에요",
  },
  laugh: {
    value: (s) => per(s.laughCount, s),
    shown: (s) => `ㅋㅋ·ㅎㅎ ${s.laughCount}번`,
    baseline: 0.2,
    high: "ㅋㅋ·ㅎㅎ로 잘 웃어 줘요",
    low: "웃음 표현은 아끼는 편이에요",
  },
  starts: {
    value: (s) => per(s.conversationStarts, s),
    shown: (s) => `먼저 말 건 횟수 ${s.conversationStarts}번`,
    baseline: 0.03,
    high: "대화가 끊기면 먼저 말을 거는 편이에요",
    low: "먼저 말을 걸기보다는 기다리는 편이에요",
  },
  length: {
    value: (s) => s.avgTextLength,
    shown: (s) => `평균 ${s.avgTextLength}자`,
    baseline: 12,
    high: "한 번 말할 때 길고 자세하게 써요",
    low: "메시지가 짧고 간결해요",
  },
  media: {
    value: (s) => per(s.mediaCount, s),
    shown: (s) => `사진·영상·파일 ${s.mediaCount}개`,
    baseline: 0.03,
    high: "사진·영상을 자주 공유해요",
    low: "사진보다는 글로 이야기해요",
  },
  emoticon: {
    value: (s) => per(s.emoticonCount, s),
    shown: (s) => `이모티콘 ${s.emoticonCount}개`,
    baseline: 0.03,
    high: "이모티콘으로 분위기를 살려요",
    low: "이모티콘은 거의 안 써요",
  },
  lateNight: {
    value: (s) => per(s.lateNightCount, s),
    shown: (s) => `새벽(0~5시) 메시지 ${s.lateNightCount}개`,
    baseline: 0.05,
    high: "새벽에도 깨어 대화해요",
    low: "새벽에는 잘 대화하지 않아요",
  },
  morning: {
    value: (s) => per(s.morningCount, s),
    shown: (s) => `아침(5~9시) 메시지 ${s.morningCount}개`,
    baseline: 0.08,
    high: "아침부터 부지런히 연락해요",
    low: "아침에는 조용한 편이에요",
  },
  burst: {
    value: (s) => s.avgBurst,
    shown: (s) => `한 번에 평균 ${s.avgBurst}개`,
    baseline: 1.8,
    high: "한 번에 여러 개씩 연달아 보내요",
    low: "한 번에 하나씩 차분히 보내요",
  },
  exclaim: {
    value: (s) => per(s.exclaimCount, s),
    shown: (s) => `느낌표 ${s.exclaimCount}번`,
    baseline: 0.08,
    high: "느낌표로 텐션을 올려요",
    low: "차분한 말투를 써요",
  },
  heart: {
    value: (s) => per(s.heartCount, s),
    shown: (s) => `하트 표현 ${s.heartCount}번`,
    baseline: 0.02,
    high: "하트 표현을 자주 써요",
    low: "하트 표현은 아끼는 편이에요",
  },
  cry: {
    value: (s) => per(s.cryCount, s),
    shown: (s) => `ㅠㅠ ${s.cryCount}번`,
    baseline: 0.05,
    high: "ㅠㅠ로 감정을 잘 표현해요",
    low: "감정 표현은 담백한 편이에요",
  },
  short: {
    value: (s) => per(s.shortReplyCount, s),
    shown: (s) => `3글자 이하 답 ${s.shortReplyCount}번`,
    baseline: 0.25,
    high: "짧게 툭 답하는 편이에요",
    low: "짧은 답보다 제대로 된 답을 해요",
  },
};

export type CharacterId =
  | "bear" | "cat" | "rabbit" | "fox" | "polar_bear" | "puppy" | "otter"
  | "hamster" | "owl" | "rooster" | "chipmunk" | "parrot" | "panda" | "koala"
  | "seal" | "penguin" | "sloth" | "turtle" | "lion" | "tiger" | "frog"
  | "mouse" | "dolphin" | "hedgehog" | "sheep" | "bee" | "flamingo" | "octopus";

/** [지표, 방향(+1 높음 / -1 낮음), 가중치] — 첫 번째가 대표 특징 */
export type Profile = [FeatureKey, 1 | -1, number][];

export interface Character {
  id: CharacterId;
  emoji: string;
  name: string;
  /** 한 줄 소개 */
  tagline: string;
  image: string;
  profile: Profile;
}

function c(id: CharacterId, emoji: string, name: string, tagline: string, profile: Profile): Character {
  return { id, emoji, name, tagline, image: `/characters/${id}.png`, profile };
}

export const CHARACTERS: Record<CharacterId, Character> = {
  bear: c("bear", "🧸", "다정한 곰돌이", "먼저 다가가 마음을 표현하는 타입", [["starts", 1, 1], ["heart", 1, 0.7]]),
  cat: c("cat", "🐱", "츤데레 고양이", "툭툭 답하지만 할 말은 다 하는 타입", [["short", 1, 1], ["heart", -1, 0.4], ["question", -1, 0.4]]),
  rabbit: c("rabbit", "🐰", "리액션 토끼", "웃음으로 대화를 받아 주는 타입", [["laugh", 1, 1], ["short", 1, 0.4]]),
  fox: c("fox", "🦊", "능글맞은 여우", "새벽에도 농담이 통하는 타입", [["lateNight", 1, 1], ["laugh", 1, 0.6]]),
  polar_bear: c("polar_bear", "🐻‍❄️", "무심한 북극곰", "짧고 담백하게 핵심만 말하는 타입", [["length", -1, 1], ["question", -1, 0.6], ["emoticon", -1, 0.3]]),
  puppy: c("puppy", "🐶", "관심 많은 강아지", "궁금한 게 많아 계속 물어보는 타입", [["question", 1, 1], ["starts", 1, 0.5]]),
  otter: c("otter", "🦦", "장난꾸러기 수달", "이모티콘과 장난으로 분위기를 띄우는 타입", [["emoticon", 1, 1], ["laugh", 1, 0.6]]),
  hamster: c("hamster", "🐹", "수다쟁이 햄스터", "할 말이 생기면 쉬지 않고 보내는 타입", [["burst", 1, 1], ["length", 1, 0.4]]),
  owl: c("owl", "🦉", "밤샘 부엉이", "밤이 깊을수록 진지해지는 타입", [["lateNight", 1, 1], ["length", 1, 0.7]]),
  rooster: c("rooster", "🐓", "모닝콜 닭", "아침을 여는 첫 메시지 담당", [["morning", 1, 1], ["starts", 1, 0.5]]),
  chipmunk: c("chipmunk", "🐿️", "추억 저장 다람쥐", "사진으로 순간을 모아 두는 타입", [["media", 1, 1]]),
  parrot: c("parrot", "🦜", "흥 많은 앵무새", "느낌표 가득 텐션 높은 타입", [["exclaim", 1, 1], ["burst", 1, 0.5]]),
  panda: c("panda", "🐼", "느긋한 판다", "서두르지 않고 천천히 대화하는 타입", [["starts", -1, 1], ["burst", -1, 0.5]]),
  koala: c("koala", "🐨", "공감 요정 코알라", "같이 울고 웃어 주는 타입", [["cry", 1, 1], ["heart", 1, 0.4]]),
  seal: c("seal", "🦭", "해맑은 물범", "웃음과 감탄이 끊이지 않는 타입", [["exclaim", 1, 0.8], ["laugh", 1, 0.8]]),
  penguin: c("penguin", "🐧", "성실한 펭귄", "한 마디 한 마디 성의 있게 답하는 타입", [["short", -1, 1], ["burst", -1, 0.5]]),
  sloth: c("sloth", "🦥", "여유로운 나무늘보", "짧게, 느긋하게, 내 속도대로", [["starts", -1, 0.8], ["short", 1, 0.7]]),
  turtle: c("turtle", "🐢", "신중한 거북이", "한 번에 정리해서 길게 보내는 타입", [["length", 1, 1], ["burst", -1, 0.7]]),
  lion: c("lion", "🦁", "대화 리더 사자", "대화를 열고 끌고 가는 타입", [["starts", 1, 1], ["burst", 1, 0.6]]),
  tiger: c("tiger", "🐯", "직진 호랑이", "궁금하면 바로 묻고 느낌표로 밀고 가는 타입", [["exclaim", 1, 1], ["question", 1, 0.7]]),
  frog: c("frog", "🐸", "엉뚱한 개구리", "사진·이모티콘으로 예상 못한 웃음을 주는 타입", [["media", 1, 0.7], ["emoticon", 1, 0.7], ["laugh", 1, 0.3]]),
  mouse: c("mouse", "🐭", "조심스러운 생쥐", "조용히 짧게, 하지만 꼭 답하는 타입", [["short", 1, 0.8], ["exclaim", -1, 0.5], ["starts", -1, 0.5]]),
  dolphin: c("dolphin", "🐬", "균형 잡힌 돌고래", "어느 한쪽으로 치우치지 않는 만능 타입", []),
  hedgehog: c("hedgehog", "🦔", "새침한 고슴도치", "웃음은 아껴도 할 말은 하는 타입", [["laugh", -1, 1], ["short", 1, 0.5]]),
  sheep: c("sheep", "🐑", "맞장구 양", "\"응응\" \"ㅇㅈ\"으로 리듬을 맞춰 주는 타입", [["short", 1, 0.8], ["laugh", 1, 0.4], ["question", -1, 0.4]]),
  bee: c("bee", "🐝", "부지런한 꿀벌", "아침부터 바쁘게 소식을 나르는 타입", [["morning", 1, 0.9], ["burst", 1, 0.6]]),
  flamingo: c("flamingo", "🦩", "감성 충만 플라밍고", "마음을 길고 따뜻하게 표현하는 타입", [["heart", 1, 1], ["length", 1, 0.5]]),
  octopus: c("octopus", "🐙", "멀티태스킹 문어", "사진·이모티콘·연속 메시지를 다 쓰는 타입", [["media", 1, 0.7], ["emoticon", 1, 0.7], ["burst", 1, 0.4]]),
};

export const FALLBACK_CHARACTER: CharacterId = "dolphin";

/** 대표 특징이 이 정도로 두드러져야 해당 캐릭터 후보가 된다 */
const QUALIFY_HIGH = 1.25;
const QUALIFY_LOW = 0.8;
/** 근거 문장에 넣는 기준 */
const REASON_HIGH = 1.15;
const REASON_LOW = 0.87;

export interface CharacterReason {
  feature: FeatureKey;
  text: string;
  /** 근거 수치 */
  evidence: string;
}

export interface CharacterAssignment {
  participantId: string;
  name: string;
  character: Character;
  reasons: CharacterReason[];
}

type Ratios = Record<FeatureKey, number>;

/** 프로필로 분류되는 항목 (동물 캐릭터, 가족 역할 등) */
export interface ProfiledItem {
  id: string;
  profile: Profile;
}

export interface ProfileAssignment<T extends ProfiledItem> {
  participantId: string;
  name: string;
  item: T;
  reasons: CharacterReason[];
}

function ratiosFor(p: ParticipantStats, people: ParticipantStats[]): Ratios {
  const out = {} as Ratios;
  for (const key of Object.keys(FEATURES) as FeatureKey[]) {
    const f = FEATURES[key];
    const v = f.value(p);
    const mean = people.reduce((sum, q) => sum + f.value(q), 0) / people.length;
    const vsBase = v / f.baseline;
    out[key] = mean > 0 && people.length > 1 ? (v / mean + vsBase) / 2 : vsBase;
  }
  return out;
}

const log2 = (x: number) => Math.max(-2, Math.min(2, Math.log2(Math.max(x, 0.05))));

function qualifies(item: ProfiledItem, r: Ratios): boolean {
  if (item.profile.length === 0) return true;
  const [key, dir] = item.profile[0];
  return dir === 1 ? r[key] >= QUALIFY_HIGH : r[key] <= QUALIFY_LOW;
}

function scoreOf(item: ProfiledItem, r: Ratios): number {
  if (item.profile.length === 0) return 0.2; // 균형형: 다른 후보가 약할 때만 이긴다
  const total = item.profile.reduce((s, [, , w]) => s + w, 0);
  return item.profile.reduce((s, [key, dir, w]) => s + w * dir * log2(r[key]), 0) / total;
}

function reasonsFor(item: ProfiledItem, r: Ratios, p: ParticipantStats): CharacterReason[] {
  const out: CharacterReason[] = [];
  for (const [key, dir] of item.profile) {
    const holds = dir === 1 ? r[key] >= REASON_HIGH : r[key] <= REASON_LOW;
    if (!holds) continue;
    const f = FEATURES[key];
    out.push({ feature: key, text: dir === 1 ? f.high : f.low, evidence: f.shown(p) });
  }
  if (out.length === 0) {
    out.push({
      feature: "starts",
      text: "질문·웃음·먼저 말걸기 모두 고르게 섞여 있어요",
      evidence: `메시지 ${p.messageCount}개`,
    });
  }
  return out;
}

/**
 * 참여자마다 목록(catalog)에서 가장 잘 맞는 항목을 고른다.
 * 특징이 강한 사람부터 고르고, 이미 쓰인 항목은 다음 후보로 넘긴다.
 */
export function assignFromCatalog<T extends ProfiledItem>(
  people: ParticipantStats[],
  catalog: T[],
  fallback: T,
): ProfileAssignment<T>[] {
  if (people.length === 0) return [];

  const ranked = people.map((p) => {
    const r = ratiosFor(p, people);
    const candidates = catalog
      .filter((item) => qualifies(item, r))
      .map((item) => ({ item, score: scoreOf(item, r) }))
      .sort((a, b) => b.score - a.score);
    return { p, r, candidates };
  });

  const used = new Set<string>();
  const picked = new Map<string, T>();
  for (const entry of [...ranked].sort((a, b) => (b.candidates[0]?.score ?? 0) - (a.candidates[0]?.score ?? 0))) {
    const choice =
      entry.candidates.find((c) => !used.has(c.item.id))?.item ?? catalog.find((item) => !used.has(item.id)) ?? fallback;
    used.add(choice.id);
    picked.set(entry.p.participantId, choice);
  }

  return ranked.map(({ p, r }) => {
    const item = picked.get(p.participantId)!;
    return { participantId: p.participantId, name: p.name, item, reasons: reasonsFor(item, r, p) };
  });
}

/** 참여자마다 동물 캐릭터를 고른다 */
export function assignCharacters(people: ParticipantStats[]): CharacterAssignment[] {
  return assignFromCatalog(people, Object.values(CHARACTERS), CHARACTERS[FALLBACK_CHARACTER]).map((a) => ({
    participantId: a.participantId,
    name: a.name,
    character: a.item,
    reasons: a.reasons,
  }));
}
