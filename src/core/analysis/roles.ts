/**
 * 관계 유형별 "역할 유형" (요즘 유행하는 표현으로 붙이는 재미용 별명).
 *  - 연인/썸: 직진 연애러, 밀당 고수, 애교 만렙 …
 *  - 친구(1:1·단체방): 인싸 분위기 메이커, 칼답 요정, 읽씹 장인 …
 *  - 가족: 집안 총무, 프로 걱정러 … (family-role.ts)
 * 동물 캐릭터와 같은 지표·같은 규칙(assignFromCatalog)으로 정한다.
 */

import { assignFromCatalog, type CharacterReason, type Profile } from "./character";
import { FAMILY_ROLES } from "./family-role";
import type { ParticipantStats } from "./statistics";
import type { RelationshipType } from "@/types/chat";

export interface RoleItem {
  id: string;
  emoji: string;
  /** 예: "직진 연애러" */
  name: string;
  /** 한 줄 소개 */
  tagline: string;
  profile: Profile;
}

const r = (id: string, emoji: string, name: string, tagline: string, profile: Profile): RoleItem => ({
  id,
  emoji,
  name,
  tagline,
  profile,
});

export const COUPLE_ROLES: RoleItem[] = [
  r("c_go_straight", "💘", "직진 연애러", "좋으면 먼저 연락하는 직진파", [["starts", 1, 1], ["heart", 1, 0.5]]),
  r("c_push_pull", "🎣", "밀당 고수", "답장은 천천히, 여운은 길게", [["starts", -1, 1], ["short", 1, 0.5]]),
  r("c_aegyo", "🥰", "애교 만렙", "하트와 이모티콘으로 녹이는", [["heart", 1, 1], ["emoticon", 1, 0.6]]),
  r("c_tsundere", "😤", "츤데레 연인", "무심한 척, 챙길 건 다 챙기는", [["short", 1, 0.8], ["question", 1, 0.4]]),
  r("c_question", "❓", "질문 폭격기", "오늘 뭐 했는지 다 궁금한", [["question", 1, 1], ["burst", 1, 0.4]]),
  r("c_reaction", "👏", "리액션 장인", "ㅋㅋㅋ와 느낌표로 받아 주는", [["laugh", 1, 1], ["exclaim", 1, 0.5]]),
  r("c_extreme_f", "🫶", "극F 감성러", "ㅠㅠ와 하트로 마음부터 안아 주는", [["cry", 1, 1], ["heart", 1, 0.6]]),
  r("c_extreme_t", "🧐", "극T 현실러", "공감보다 해결책이 먼저 나가는", [["length", 1, 0.8], ["laugh", -1, 0.6], ["cry", -1, 0.5]]),
  r("c_night", "🌙", "새벽 감성 연인", "새벽마다 속마음을 꺼내는", [["lateNight", 1, 1], ["length", 1, 0.5]]),
  r("c_morning", "☀️", "모닝콜 연인", "눈 뜨자마자 굿모닝 보내는", [["morning", 1, 1], ["starts", 1, 0.5]]),
  r("c_photo", "📸", "추억 기록러", "사진으로 우리 순간을 남기는", [["media", 1, 1]]),
  r("c_tmi", "📢", "TMI 방출러", "하루를 실시간 중계하는", [["burst", 1, 1], ["length", 1, 0.4]]),
  r("c_fast_reply", "⚡", "칼답 요정", "짧고 빠르게 바로 답하는", [["short", 1, 1], ["length", -1, 0.6]]),
  r("c_joker", "🤡", "드립 장인", "진지한 순간에도 드립 한 스푼", [["laugh", 1, 0.8], ["emoticon", 1, 0.7]]),
  r("c_steady", "🤝", "안정형 연인", "어느 쪽으로도 치우치지 않는 편안함", []),
];

export const FRIEND_ROLES: RoleItem[] = [
  r("f_insider", "🎉", "인싸 분위기 메이커", "느낌표와 ㅋㅋ로 판을 키우는", [["exclaim", 1, 1], ["laugh", 1, 0.6]]),
  r("f_joker", "🤡", "드립 장인", "모든 대화를 개그로 받아치는", [["laugh", 1, 1], ["emoticon", 1, 0.5]]),
  r("f_planner", "📅", "약속 추진러", "만나자는 말은 늘 먼저 꺼내는", [["starts", 1, 1], ["question", 1, 0.5]]),
  r("f_fast_reply", "⚡", "칼답 요정", "짧고 빠르게 바로 답하는", [["short", 1, 1], ["length", -1, 0.6]]),
  r("f_read_ignore", "📵", "읽씹 장인", "읽었지만 답은 내 타이밍에", [["starts", -1, 1], ["short", 1, 0.5]]),
  r("f_counselor", "🛋️", "고민 상담소", "길고 진지하게 들어 주는", [["length", 1, 1], ["cry", 1, 0.4]]),
  r("f_night_talk", "🌙", "새벽 수다러", "새벽만 되면 말이 많아지는", [["lateNight", 1, 1], ["burst", 1, 0.5]]),
  r("f_meme", "🖼️", "짤 공장장", "말보다 짤이 먼저 나가는", [["media", 1, 0.8], ["emoticon", 1, 0.8]]),
  r("f_reaction_bot", "🤖", "리액션 봇", "ㅇㅈ, ㄹㅇ, ㅋㅋ로 다 받아치는", [["short", 1, 0.8], ["laugh", 1, 0.6]]),
  r("f_fact", "🧊", "팩폭러", "공감보다 팩트가 먼저 나가는", [["length", 1, 0.7], ["laugh", -1, 0.6], ["cry", -1, 0.5]]),
  r("f_empathy", "🫶", "공감 요정", "ㅠㅠ와 하트로 같이 울어 주는", [["cry", 1, 1], ["heart", 1, 0.6]]),
  r("f_morning", "⏰", "갓생 모닝콜", "아침부터 깨어 있는 부지런러", [["morning", 1, 1]]),
  r("f_tmi", "📢", "TMI 방출러", "하루를 실시간 중계하는", [["burst", 1, 1], ["length", 1, 0.4]]),
  r("f_question", "❓", "근황 요정", "근황 체크는 내 담당", [["question", 1, 1]]),
  r("f_bestie", "🤝", "든든한 베프", "어느 쪽으로도 치우치지 않는 편안함", []),
];

export function rolesFor(type: RelationshipType): RoleItem[] {
  if (type === "family_1on1") return Object.values(FAMILY_ROLES);
  if (type === "couple") return COUPLE_ROLES;
  return FRIEND_ROLES;
}

export interface RoleAssignment {
  participantId: string;
  name: string;
  role: RoleItem;
  reasons: CharacterReason[];
}

export function assignRoles(people: ParticipantStats[], type: RelationshipType): RoleAssignment[] {
  const catalog = rolesFor(type);
  const fallback = catalog.find((x) => x.profile.length === 0) ?? catalog[0];
  return assignFromCatalog(people, catalog, fallback).map((a) => ({
    participantId: a.participantId,
    name: a.name,
    role: a.item,
    reasons: a.reasons,
  }));
}
