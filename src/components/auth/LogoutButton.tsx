"use client";

import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase/client";

const DEFAULT_CLASS =
  "rounded-lg border border-white/20 px-3 py-1.5 text-[12.5px] font-medium text-white/90 transition hover:bg-white/10";

export function LogoutButton({ className = DEFAULT_CLASS }: { className?: string }) {
  const router = useRouter();

  async function handleLogout() {
    await signOut(auth);
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={className}
    >
      Sair
    </button>
  );
}
