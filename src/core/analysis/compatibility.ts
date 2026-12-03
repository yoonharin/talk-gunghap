/**
 * 동물 조합 궁합 (미리보기용, 재미용).
 *
 * 28종 동물마다 "기질"을 미리 정해 두고, 두 동물의 기질 조합으로 점수와 이야기를 만든다.
 * 같은 조합이면 언제나 같은 점수·같은 이야기가 나온다 (순서가 바뀌어도 동일).
 * 사주풀이처럼 읽히도록 쓴 엔터테인먼트 문구이며, 실제 관계를 판단하지 않는다.
 */

import { CHARACTERS, type Character, type CharacterId } from "./character";

type Role = "leader" | "listener" | "joker" | "carer";
type Energy = "high" | "calm";
type Tempo = "fast" | "slow";
type Expression = "open" | "shy";
type Clock = "day" | "night" | "any";

interface Temperament {
  role: Role;
  energy: Energy;
  tempo: Tempo;
  expression: Expression;
  clock: Clock;
}

const T = (role: Role, energy: Energy, tempo: Tempo, expression: Expression, clock: Clock): Temperament => ({
  role,
  energy,
  tempo,
  expression,
  clock,
});

/** 동물별 기질 (미리 정해 둔 값) */
export const TEMPERAMENTS: Record<CharacterId, Temperament> = {
  bear: T("carer", "calm", "slow", "open", "any"),
  cat: T("listener", "calm", "fast", "shy", "night"),
  rabbit: T("joker", "high", "fast", "open", "day"),
  fox: T("joker", "high", "fast", "shy", "night"),
  polar_bear: T("listener", "calm", "slow", "shy", "any"),
  puppy: T("leader", "high", "fast", "open", "day"),
  otter: T("joker", "high", "fast", "open", "any"),
  hamster: T("leader", "high", "fast", "open", "day"),
  owl: T("carer", "calm", "slow", "shy", "night"),
  rooster: T("leader", "high", "fast", "open", "day"),
  chipmunk: T("carer", "high", "fast", "shy", "day"),
  parrot: T("joker", "high", "fast", "open", "day"),
  panda: T("listener", "calm", "slow", "open", "any"),
  koala: T("carer", "calm", "slow", "open", "night"),
  seal: T("joker", "high", "fast", "open", "day"),
  penguin: T("carer", "calm", "slow", "shy", "day"),
  sloth: T("listener", "calm", "slow", "shy", "night"),
  turtle: T("listener", "calm", "slow", "shy", "any"),
  lion: T("leader", "high", "fast", "shy", "day"),
  tiger: T("leader", "high", "fast", "open", "any"),
  frog: T("joker", "high", "slow", "open", "night"),
  mouse: T("listener", "calm", "fast", "shy", "any"),
  dolphin: T("carer", "high", "fast", "open", "any"),
  hedgehog: T("listener", "calm", "fast", "shy", "night"),
  sheep: T("listener", "calm", "slow", "open", "day"),
  bee: T("leader", "high", "fast", "shy", "day"),
  flamingo: T("carer", "calm", "slow", "open", "night"),
  octopus: T("joker", "high", "fast", "shy", "any"),
};

export interface CompatibilityStory {
  title: string;
  detail: string;
}

export interface PairCompatibility {
  score: number;
  /** 예: "천생연분", "환상의 짝꿍" */
  grade: string;
  /** 한 줄 궁합풀이 */
  headline: string;
  good: CompatibilityStory[];
  bad: CompatibilityStory[];
  /** 990원 리포트에서 풀어 줄 질문들 (잠금 표시용) */
  teasers: string[];
}

interface Rule {
  when: (a: Temperament, b: Temperament) => boolean;
  delta: number;
  story: (x: Character, y: Character) => CompatibilityStory;
}

const pair = <V>(a: V, b: V, x: V, y: V) => (a === x && b === y) || (a === y && b === x);

const RULES: Rule[] = [
  // ── 역할(관계 속 자리) ──
  {
    when: (a, b) => pair(a.role, b.role, "leader", "listener"),
    delta: 14,
    story: () => ({
      title: "끌어주고 따라가는 상생의 기운",
      detail: "한쪽이 길을 내면 다른 한쪽이 묵묵히 걸어 주는 조합이에요. 앞서는 기운과 받쳐 주는 기운이 만나 서로를 살려요.",
    }),
  },
  {
    when: (a, b) => pair(a.role, b.role, "joker", "listener"),
    delta: 12,
    story: () => ({
      title: "웃기는 자와 웃어 주는 자",
      detail: "던지는 농담마다 받아 주는 사람이 있어 대화에 흥이 돌아요. 한쪽이 무대를 만들면 다른 한쪽은 최고의 관객이 되는 궁합이에요.",
    }),
  },
  {
    when: (a, b) => pair(a.role, b.role, "carer", "joker"),
    delta: 10,
    story: () => ({
      title: "들뜬 불꽃을 감싸는 따뜻한 흙",
      detail: "장난기 넘치는 기운을 다정한 기운이 품어 주는 조합이에요. 신나게 놀다가도 결국 서로에게 돌아와 쉬어 가요.",
    }),
  },
  {
    when: (a, b) => pair(a.role, b.role, "carer", "leader"),
    delta: 8,
    story: () => ({
      title: "앞서는 바람 뒤의 든든한 언덕",
      detail: "앞으로 나아가는 사람 뒤에 챙겨 주는 사람이 있어요. 달리다 지칠 때 돌아볼 곳이 있다는 게 이 조합의 복이에요.",
    }),
  },
  {
    when: (a, b) => a.role === "leader" && b.role === "leader",
    delta: -10,
    story: () => ({
      title: "한 하늘 아래 두 개의 해",
      detail: "둘 다 대화의 운전대를 잡고 싶어 해요. 메뉴 하나 정할 때도 의견이 부딪히기 쉬운 기운이에요.",
    }),
  },
  {
    when: (a, b) => a.role === "listener" && b.role === "listener",
    delta: -7,
    story: () => ({
      title: "고요한 호수 두 개",
      detail: "둘 다 상대가 먼저 말해 주길 기다리는 기운이에요. 편안하지만, 누가 먼저 연락할지 눈치 게임이 길어질 수 있어요.",
    }),
  },
  {
    when: (a, b) => a.role === "joker" && b.role === "joker",
    delta: 3,
    story: () => ({
      title: "웃음이 끊이지 않는 축제의 기운",
      detail: "만나면 드립이 드립을 부르는 조합이에요. 다만 진지한 이야기를 꺼낼 타이밍을 서로 놓치기 쉬워요.",
    }),
  },
  // ── 에너지 ──
  {
    when: (a, b) => a.energy === b.energy,
    delta: 7,
    story: (x) => ({
      title: TEMPERAMENTS[x.id].energy === "high" ? "같은 온도로 타오르는 불" : "같은 결로 흐르는 물",
      detail: "대화의 온도가 비슷해서 한쪽만 들뜨거나 한쪽만 가라앉는 일이 적어요. 리듬이 맞아 오래 이야기해도 지치지 않아요.",
    }),
  },
  {
    when: (a, b) => a.energy !== b.energy,
    delta: -3,
    story: () => ({
      title: "불과 물이 만나는 자리",
      detail: "한쪽은 신나서 달려가는데 다른 한쪽은 천천히 걷고 싶어 해요. 에너지가 다른 날엔 서운함이 생기기 쉬워요.",
    }),
  },
  // ── 말의 속도 ──
  {
    when: (a, b) => a.tempo !== b.tempo,
    delta: -6,
    story: () => ({
      title: "엇갈리는 답장의 시계",
      detail: "한 명은 바로바로, 한 명은 천천히 답하는 기운이에요. 기다리는 쪽은 애가 타고, 재촉받는 쪽은 부담을 느낄 수 있어요.",
    }),
  },
  {
    when: (a, b) => a.tempo === b.tempo,
    delta: 5,
    story: () => ({
      title: "박자가 맞는 핑퐁",
      detail: "말을 주고받는 속도가 비슷해서 대화가 탁구처럼 경쾌하게 이어져요.",
    }),
  },
  // ── 표현 방식 ──
  {
    when: (a, b) => a.expression !== b.expression,
    delta: 6,
    story: () => ({
      title: "밀고 당기는 은근한 끌림",
      detail: "솔직한 기운과 숨기는 기운이 만나 묘한 긴장감이 생겨요. 서로의 속마음을 궁금해하게 만드는 조합이에요.",
    }),
  },
  {
    when: (a, b) => a.expression === "shy" && b.expression === "shy",
    delta: -4,
    story: () => ({
      title: "말하지 않아도 알 거라는 착각",
      detail: "둘 다 마음을 돌려 말하는 편이라, 진짜 하고 싶은 말이 끝내 전해지지 않을 때가 있어요.",
    }),
  },
  {
    when: (a, b) => a.expression === "open" && b.expression === "open",
    delta: 4,
    story: () => ({
      title: "속 시원한 직진 궁합",
      detail: "좋으면 좋다, 서운하면 서운하다고 말하는 기운끼리 만났어요. 오해가 생겨도 오래가지 않아요.",
    }),
  },
  // ── 활동 시간 ──
  {
    when: (a, b) => pair(a.clock, b.clock, "day", "night"),
    delta: -8,
    story: () => ({
      title: "해와 달의 엇갈린 시간",
      detail: "한 명이 잠들 때 다른 한 명이 깨어나는 기운이에요. 하고 싶은 말이 생기는 시간이 달라서 대화 타이밍이 자주 어긋나요.",
    }),
  },
  {
    when: (a, b) => a.clock === b.clock && a.clock !== "any",
    delta: 6,
    story: (x) => ({
      title: TEMPERAMENTS[x.id].clock === "night" ? "같은 밤하늘을 보는 사이" : "같은 아침을 여는 사이",
      detail: "말이 많아지는 시간대가 같아서, 이야기하고 싶을 때 상대도 깨어 있어요.",
    }),
  },
];

/** 조합마다 고정된 작은 변화값 (-4 ~ +4). 같은 조합이면 항상 같다. */
function pairJitter(a: CharacterId, b: CharacterId): number {
  const key = [a, b].sort().join("|");
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 9) - 4;
}

export type CompatibilityTone = "default" | "family";

function gradeOf(score: number, tone: CompatibilityTone): string {
  if (tone === "family") {
    if (score >= 92) return "찐 가족 케미";
    if (score >= 84) return "든든한 한 팀";
    if (score >= 76) return "알고 보면 닮은꼴";
    if (score >= 68) return "티격태격 식구";
    return "츤데레 가족";
  }
  if (score >= 92) return "천생연분";
  if (score >= 84) return "환상의 짝꿍";
  if (score >= 76) return "알콩달콩 케미";
  if (score >= 68) return "티격태격 단짝";
  return "밀당의 고수들";
}

/** 받침 유무로 "와/과" 선택 */
function withWa(word: string): string {
  const last = word.charCodeAt(word.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return `${word}와`;
  return `${word}${(last - 0xac00) % 28 ? "과" : "와"}`;
}

function headlineOf(xName: string, yName: string, score: number, tone: CompatibilityTone): string {
  const pairName = `${withWa(xName)} ${yName}`;
  if (tone === "family") {
    if (score >= 84) return `${pairName}, 말 안 해도 서로 챙기는 찐 식구 조합이에요.`;
    if (score >= 76) return `${pairName}, 표현 방식은 달라도 마음은 같은 방향인 조합이에요.`;
    if (score >= 68) return `${pairName}, 투닥거려도 결국 서로 편이 되어 주는 조합이에요.`;
    return `${pairName}, 무심한 듯 보여도 알고 보면 서로가 제일 궁금한 조합이에요.`;
  }
  if (score >= 84) return `${pairName}, 서로의 빈 곳을 채워 주는 보기 드문 조합이에요.`;
  if (score >= 76) return `${pairName}, 함께 있으면 대화에 온기가 도는 조합이에요.`;
  if (score >= 68) return `${pairName}, 투닥거려도 결국 같은 편이 되는 조합이에요.`;
  return `${pairName}, 다르기 때문에 더 궁금해지는 조합이에요.`;
}

const FALLBACK_GOOD: CompatibilityStory = {
  title: "다름이 만드는 새로운 바람",
  detail: "닮은 점이 적은 만큼, 서로에게서 처음 보는 세상을 발견하는 조합이에요.",
};

const FALLBACK_BAD: CompatibilityStory = {
  title: "너무 잘 맞아서 생기는 함정",
  detail: "말하지 않아도 통한다고 믿다가, 정작 중요한 말을 건너뛰기 쉬운 조합이에요.",
};

const TEASERS = [
  "둘이 다투면 누가 먼저 미안하다고 할까?",
  "이 조합이 오래가는 비결 한 가지",
  "상대가 서운할 때 보내는 숨은 신호",
  "두 사람에게 딱 맞는 대화 타이밍",
];

/**
 * @param opts.tone   가족이면 등급·한 줄 풀이를 가족용 표현으로 바꾼다 (점수는 같다)
 * @param opts.names  한 줄 풀이에 쓸 이름 (기본: 동물 이름). 가족이면 "집안 총무" 같은 역할 이름
 */
export function computePairCompatibility(
  x: Character,
  y: Character,
  opts: { tone?: CompatibilityTone; names?: [string, string] } = {},
): PairCompatibility {
  const tone = opts.tone ?? "default";
  const [xName, yName] = opts.names ?? [x.name, y.name];
  // 순서와 관계없이 같은 결과가 나오도록 정렬
  const [a, b] = [x, y].sort((p, q) => p.id.localeCompare(q.id));
  const ta = TEMPERAMENTS[a.id];
  const tb = TEMPERAMENTS[b.id];

  let score = 66 + pairJitter(a.id, b.id);
  const good: { delta: number; story: CompatibilityStory }[] = [];
  const bad: { delta: number; story: CompatibilityStory }[] = [];
  for (const rule of RULES) {
    if (!rule.when(ta, tb)) continue;
    score += rule.delta;
    (rule.delta > 0 ? good : bad).push({ delta: rule.delta, story: rule.story(a, b) });
  }
  score = Math.max(55, Math.min(98, score));

  // 영향이 큰 순서로: 잘 맞는 이유 최대 3개, 안 맞는 이유 최대 2개
  good.sort((p, q) => q.delta - p.delta);
  bad.sort((p, q) => p.delta - q.delta);
  return {
    score,
    grade: gradeOf(score, tone),
    headline: headlineOf(xName, yName, score, tone),
    good: good.length ? good.slice(0, 3).map((g) => g.story) : [FALLBACK_GOOD],
    bad: bad.length ? bad.slice(0, 2).map((g) => g.story) : [FALLBACK_BAD],
    teasers: TEASERS,
  };
}

export function allCharacterPairs(): [Character, Character][] {
  const list = Object.values(CHARACTERS);
  const out: [Character, Character][] = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) out.push([list[i], list[j]]);
  return out;
}
