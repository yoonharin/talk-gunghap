import Link from "next/link";
import ReportView from "@/components/report/ReportView";

export default function ReportPage() {
  return (
    <div className="print-wide mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-12 print:pb-0">
      <header className="print-hide flex h-14 items-center">
        <Link href="/" className="text-lg font-black tracking-tight">
          <span aria-hidden>💬</span> 톡궁합
        </Link>
      </header>
      <ReportView />
    </div>
  );
}
