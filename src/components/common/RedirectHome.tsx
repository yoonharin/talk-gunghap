"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 볼 결과가 없을 때(주소로 바로 들어온 경우 등) 안내 없이 처음 화면으로 보낸다 */
export default function RedirectHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return <p className="mt-10 text-center text-sm text-muted">처음 화면으로 이동하고 있어요...</p>;
}
