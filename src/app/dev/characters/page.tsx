import { notFound } from "next/navigation";
import CharacterAvatar from "@/components/character/CharacterAvatar";
import { CHARACTERS, FEATURES } from "@/core/analysis/character";
import { FAMILY_ROLES } from "@/core/analysis/family-role";

/** 개발용: 동물 캐릭터 모양과 분류 기준 확인 페이지 (배포 환경에서는 404) */
export default function CharactersDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const list = Object.values(CHARACTERS);
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-8">
      <h1 className="text-xl font-black">캐릭터 {list.length}종</h1>
      <p className="mt-1 text-xs text-muted">
        개발용 확인 페이지예요. 이미지: Microsoft Fluent Emoji (MIT). ▲ 높음 / ▼ 낮음 = 이 동물이 되는 기준
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((c) => (
          <div key={c.id} className="flex flex-col items-center rounded-3xl border border-line bg-card p-4 text-center">
            <CharacterAvatar character={c} size="md" />
            <span className="mt-3 text-sm font-black">{c.name}</span>
            <span className="mt-1 text-[11px] leading-snug text-muted">{c.tagline}</span>
            <ul className="mt-2 flex flex-wrap justify-center gap-1">
              {c.profile.length === 0 ? (
                <li className="rounded-full bg-background px-2 py-0.5 text-[10px] text-muted">모든 지표가 고르게</li>
              ) : (
                c.profile.map(([key, dir]) => (
                  <li key={key} className="rounded-full bg-background px-2 py-0.5 text-[10px] text-muted">
                    {dir === 1 ? "▲" : "▼"} {dir === 1 ? FEATURES[key].high : FEATURES[key].low}
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-xl font-black">가족 역할 {Object.keys(FAMILY_ROLES).length}종 (가족 1:1)</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Object.values(FAMILY_ROLES).map((f) => (
          <div key={f.id} className="flex flex-col items-center rounded-3xl border border-line bg-card p-4 text-center">
            <span className="text-4xl" aria-hidden>
              {f.emoji}
            </span>
            <span className="mt-2 rounded-full bg-kakao px-2.5 py-0.5 text-sm font-black">{f.name}</span>
            <span className="mt-1 text-[11px] leading-snug text-muted">{f.tagline}</span>
            <ul className="mt-2 flex flex-wrap justify-center gap-1">
              {f.profile.length === 0 ? (
                <li className="rounded-full bg-background px-2 py-0.5 text-[10px] text-muted">모든 지표가 고르게</li>
              ) : (
                f.profile.map(([key, dir]) => (
                  <li key={key} className="rounded-full bg-background px-2 py-0.5 text-[10px] text-muted">
                    {dir === 1 ? "▲" : "▼"} {dir === 1 ? FEATURES[key].high : FEATURES[key].low}
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
