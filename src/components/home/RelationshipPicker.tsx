"use client";

import Link from "next/link";
import { useState } from "react";
import type { RelationshipType } from "@/types/chat";

const OPTIONS: { type: RelationshipType; emoji: string; title: string; desc: string }[] = [
  { type: "couple", emoji: "💕", title: "연인 / 썸", desc: "누가 더 표현할까?" },
  { type: "friend_1on1", emoji: "🤝", title: "친구 1:1", desc: "우리 우정 궁합은?" },
  { type: "family_1on1", emoji: "🏠", title: "가족 1:1", desc: "나는 집안 총무? 프로 걱정러?" },
  { type: "friend_group", emoji: "🎉", title: "친구 단체방", desc: "단톡방 속 내 역할은?" },
];

export default function RelationshipPicker() {
  const [selected, setSelected] = useState<RelationshipType | null>(null);

  return (
    <section aria-labelledby="pick-title" className="w-full">
      <h2 id="pick-title" className="mb-3 text-sm font-bold text-muted">
        어떤 사이를 분석할까요?
      </h2>
      <div className="grid grid-cols-2 gap-2" role="radiogroup">
        {OPTIONS.map((o) => {
          const active = selected === o.type;
          return (
            <button
              key={o.type}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelected(o.type)}
              className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-4 text-center transition ${
                active
                  ? "border-brand bg-brand-soft shadow-sm"
                  : "border-line bg-card hover:border-brand/40"
              }`}
            >
              <span className="text-3xl" aria-hidden>
                {o.emoji}
              </span>
              <span className="text-sm font-bold">{o.title}</span>
              <span className="text-[11px] leading-tight text-muted">{o.desc}</span>
            </button>
          );
        })}
      </div>

      {selected ? (
        <Link
          href={`/upload?type=${selected}`}
          className="mt-4 flex h-14 w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-md shadow-brand/30 transition hover:bg-brand-strong"
        >
          우리 관계 분석하기
        </Link>
      ) : (
        <button
          type="button"
          disabled
          className="mt-4 flex h-14 w-full cursor-not-allowed items-center justify-center rounded-2xl bg-brand/40 text-lg font-bold text-white"
        >
          관계를 먼저 골라 주세요
        </button>
      )}
    </section>
  );
}
