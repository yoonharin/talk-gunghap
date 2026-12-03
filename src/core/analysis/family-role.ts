/**
 * 가족 1:1 분석용 "가족 역할" (집안 총무, 프로 걱정러 등 요즘 유행하는 표현).
 * 장녀·장남·막내·효녀처럼 출생 순서나 성별, 부모/자식을 뜻하는 이름은 쓰지 않는다
 * (대화 습관만으로는 누가 엄마고 누가 딸인지 알 수 없어서 엄마에게 "K-장녀"가 붙는 일이 생긴다).
 * 동물 캐릭터와 같은 지표·같은 규칙(assignFromCatalog)으로 정한다.
 * 재미용 별명이며 실제 출생 순서나 성별을 뜻하지 않는다.
 */

import { assignFromCatalog, type CharacterReason, type Profile } from "./character";
import type { ParticipantStats } from "./statistics";

export type FamilyRoleId =
  | "k_eldest_daughter"
  | "k_eldest_son"
  | "maknae_on_top"
  | "pro_worrier"
  | "extreme_f"
  | "extreme_t"
  | "read_ignore"
  | "morning_call"
  | "night_owl"
  | "family_photographer"
  | "emoticon_master"
  | "nagging_bomber"
  | "hype_child"
  | "tsundere"
  | "middle_bridge";

export interface FamilyRole {
  id: FamilyRoleId;
  emoji: string;
  /** 예: "집안 총무" */
  name: string;
  /** 한 줄 소개 */
  tagline: string;
  profile: Profile;
}

const r = (id: FamilyRoleId, emoji: string, name: string, tagline: string, profile: Profile): FamilyRole => ({
  id,
  emoji,
  name,
  tagline,
  profile,
});

export const FAMILY_ROLES: Record<FamilyRoleId, FamilyRole> = {
  k_eldest_daughter: r("k_eldest_daughter", "🫡", "집안 총무", "말 안 해도 먼저 챙기는 집안의 실세", [
    ["starts", 1, 1],
    ["question", 1, 0.6],
    ["length", 1, 0.4],
  ]),
  k_eldest_son: r("k_eldest_son", "🗿", "과묵한 든든이", "할 말만 짧게, 그래도 할 건 다 하는", [
    ["short", 1, 1],
    ["length", -1, 0.6],
  ]),
  maknae_on_top: r("maknae_on_top", "🌟", "분위기 메이커", "웃음과 애교로 집안 분위기 담당", [
    ["laugh", 1, 1],
    ["emoticon", 1, 0.5],
  ]),
  pro_worrier: r("pro_worrier", "🥺", "프로 걱정러", "밥은 먹었는지 열 번 묻는", [
    ["question", 1, 1],
    ["cry", 1, 0.5],
  ]),
  extreme_f: r("extreme_f", "🫶", "극F 공감러", "ㅠㅠ와 하트로 마음부터 안아 주는", [
    ["cry", 1, 1],
    ["heart", 1, 0.7],
  ]),
  extreme_t: r("extreme_t", "🧐", "극T 해결사", "공감보다 해결책이 먼저 나가는", [
    ["length", 1, 0.8],
    ["laugh", -1, 0.6],
    ["cry", -1, 0.5],
  ]),
  read_ignore: r("read_ignore", "📵", "읽씹 장인", "읽었지만 답은 내 타이밍에", [
    ["starts", -1, 1],
    ["short", 1, 0.5],
  ]),
  morning_call: r("morning_call", "⏰", "갓생 모닝콜", "아침부터 \"일어났니?\" 보내는", [
    ["morning", 1, 1],
    ["starts", 1, 0.5],
  ]),
  night_owl: r("night_owl", "🌙", "새벽 감성러", "새벽마다 속 깊은 얘기를 꺼내는", [
    ["lateNight", 1, 1],
    ["length", 1, 0.5],
  ]),
  family_photographer: r("family_photographer", "📸", "가족 사진작가", "사진 폭탄으로 근황을 보고하는", [["media", 1, 1]]),
  emoticon_master: r("emoticon_master", "🎨", "이모티콘 장인", "말보다 이모티콘이 먼저 나가는", [["emoticon", 1, 1]]),
  nagging_bomber: r("nagging_bomber", "📢", "잔소리 폭격기", "한 번 시작하면 메시지가 우수수", [
    ["burst", 1, 1],
    ["exclaim", 1, 0.5],
  ]),
  hype_child: r("hype_child", "🎉", "리액션 요정", "느낌표와 ㅋㅋ로 분위기를 띄우는", [
    ["exclaim", 1, 1],
    ["laugh", 1, 0.6],
  ]),
  tsundere: r("tsundere", "😤", "츤데레 식구", "무심한 척, 하트는 몰래 보내는", [
    ["short", 1, 0.8],
    ["heart", 1, 0.6],
  ]),
  middle_bridge: r("middle_bridge", "🤝", "균형 잡힌 중간다리", "어느 쪽으로도 치우치지 않는 가족의 연결고리", []),
};

export interface FamilyRoleAssignment {
  participantId: string;
  name: string;
  role: FamilyRole;
  reasons: CharacterReason[];
}

export function assignFamilyRoles(people: ParticipantStats[]): FamilyRoleAssignment[] {
  return assignFromCatalog(people, Object.values(FAMILY_ROLES), FAMILY_ROLES.middle_bridge).map((a) => ({
    participantId: a.participantId,
    name: a.name,
    role: a.item,
    reasons: a.reasons,
  }));
}
