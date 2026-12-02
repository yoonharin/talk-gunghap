import type { RelationshipType } from "@/types/chat";

export const RELATIONSHIP_LABEL: Record<RelationshipType, { emoji: string; title: string }> = {
  couple: { emoji: "💕", title: "연인 / 썸" },
  friend_1on1: { emoji: "🤝", title: "친구 1:1" },
  family_1on1: { emoji: "🏠", title: "가족 1:1" },
  friend_group: { emoji: "🎉", title: "친구 단체방" },
};

export function toRelationshipType(value: string | null | undefined): RelationshipType | null {
  return value === "couple" || value === "friend_1on1" || value === "family_1on1" || value === "friend_group" ? value : null;
}
