import Link from "next/link";
import ParticipantsForm from "@/components/participants/ParticipantsForm";

export default function ParticipantsPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>
      <div className="pt-4">
        <ParticipantsForm />
      </div>
    </div>
  );
}
