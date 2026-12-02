import Link from "next/link";
import AnalyzingView from "@/components/analyzing/AnalyzingView";

export default function AnalyzingPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12">
      <header className="flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>
      <AnalyzingView />
    </div>
  );
}
