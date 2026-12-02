import Image from "next/image";
import type { Character } from "@/core/analysis/character";

const SIZES = { sm: 48, md: 80, lg: 112 } as const;

export default function CharacterAvatar({ character, size = "md" }: { character: Character; size?: keyof typeof SIZES }) {
  const px = SIZES[size];
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-brand-soft"
      style={{ width: px, height: px }}
    >
      <Image src={character.image} alt={character.name} width={Math.round(px * 0.72)} height={Math.round(px * 0.72)} />
    </span>
  );
}
