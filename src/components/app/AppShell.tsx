"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Role } from "@/lib/types/domain";
import { StarSeal } from "@/components/home/StarSeal";
import { LogoutButton } from "@/components/auth/LogoutButton";

// Moldura das telas internas (estilo "accent ladder", plano aberto):
// barra lateral no mesmo fundo da página, grupos com rótulo cinza,
// item ativo em tom claro do verde da marca. No celular a barra vira
// um topo de 56px com menu em tela cheia.

type NavItem = { href: string; label: string; roles: Role[] };
type NavGroup = { label: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  {
    label: "Início",
    items: [
      { href: "/admin", label: "Visão geral", roles: ["admin"] },
      { href: "/meus-pedidos", label: "Meus pedidos", roles: ["requerente"] },
    ],
  },
  {
    label: "Atendimento",
    items: [
      { href: "/curadoria", label: "Curadoria", roles: ["curador", "admin"] },
      { href: "/servico-social", label: "Serviço Social", roles: ["assistente_social", "admin"] },
      { href: "/voluntarios", label: "Voluntários", roles: ["curador", "assistente_social", "admin"] },
      { href: "/financeiro", label: "Financeiro", roles: ["financeiro", "admin"] },
    ],
  },
  {
    label: "Site",
    items: [
      { href: "/admin/conteudo", label: "Conteúdo do site", roles: ["editor_conteudo", "admin"] },
      { href: "/admin/noticias", label: "Notícias", roles: ["editor_conteudo", "admin"] },
      { href: "/admin/moderacao", label: "Projetos e igrejas", roles: ["editor_conteudo", "admin"] },
      { href: "/admin/campanhas", label: "Publicar campanhas", roles: ["admin"] },
    ],
  },
  {
    label: "Administração",
    items: [
      { href: "/admin/usuarios", label: "Usuários", roles: ["admin"] },
      { href: "/admin/atendimentos", label: "Assistente", roles: ["admin"] },
    ],
  },
];

const ROLE_LABEL: Record<Role, string> = {
  curador: "Curadoria",
  assistente_social: "Serviço social",
  financeiro: "Financeiro",
  editor_conteudo: "Editor de conteúdo",
  admin: "Administração",
  requerente: "Requerente",
};

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

type ShellUser = { nome: string | null; email: string | null; role: Role | null };

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function Brand() {
  return (
    <Link
      href="/pt"
      className="flex items-center gap-3 rounded-lg px-2 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249]"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#173A2C] text-[#E3B65A]">
        <StarSeal className="h-6 w-6" />
      </span>
      <span className="leading-tight">
        <span className="block font-serif text-[17px] font-semibold text-[#173A2C]">Daime Solidariedade</span>
        <span className="block text-[13px] text-[#55695D]">Painel da equipe</span>
      </span>
    </Link>
  );
}

function Nav({ groups, pathname, onNavigate }: { groups: NavGroup[]; pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Painel" className="grid gap-6">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-3 text-[13px] text-[#6A7D71]">{group.label}</p>
          <ul className="mt-1.5 grid gap-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-9 items-center gap-2.5 rounded-lg px-3 text-[14px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249] ${
                      active
                        ? "bg-[#DCEADF] font-medium text-[#173A2C]"
                        : "text-[#334A3E] hover:bg-[#E7EEE8] hover:text-[#173A2C]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full transition-colors ${active ? "bg-[#2A6249]" : "bg-transparent"}`}
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserRow({ user }: { user: ShellUser }) {
  const name = user.nome ?? user.email ?? "Equipe";
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3 px-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCEADF] text-[13px] font-semibold text-[#173A2C]">
          {initials(name)}
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[14px] font-medium text-[#173A2C]">{name}</span>
          <span className="block truncate text-[13px] text-[#55695D]">
            {user.role ? ROLE_LABEL[user.role] : "Sem papel"}
          </span>
        </span>
      </div>
      <div className="flex gap-2 px-2">
        <Link
          href="/conta"
          className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-[#E7EEE8] text-[13px] font-medium text-[#173A2C] transition-colors hover:bg-[#DCEADF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249]"
        >
          Minha conta
        </Link>
        <LogoutButton className="inline-flex h-9 flex-1 items-center justify-center rounded-lg text-[13px] font-medium text-[#334A3E] transition-colors hover:bg-[#E7EEE8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249]" />
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => user.role && item.roles.includes(user.role)),
  })).filter((group) => group.items.length > 0);
  const current = groups.flatMap((g) => g.items).find((item) => isActive(pathname, item.href));

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-[#F2F5F0] text-[#173A2C] lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Barra lateral (desktop) */}
      <aside className="sticky top-0 hidden h-screen flex-col justify-between overflow-y-auto px-3 py-6 lg:flex">
        <div className="grid gap-8">
          <Brand />
          <Nav groups={groups} pathname={pathname} />
        </div>
        <UserRow user={user} />
      </aside>

      {/* Topo (celular e tablet) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-[#F2F5F0] px-4 lg:hidden">
        <Link href="/pt" className="flex items-center gap-2.5" aria-label="Daime Solidariedade — site">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#173A2C] text-[#E3B65A]">
            <StarSeal className="h-5 w-5" />
          </span>
          <span className="font-serif text-[16px] font-semibold">{current?.label ?? "Painel"}</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="painel-menu"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#E7EEE8] px-3 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249]"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          Menu
        </button>
      </header>

      {open && (
        <div
          id="painel-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu do painel"
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#F2F5F0] px-4 pb-6 pt-3 lg:hidden"
        >
          <div className="grid gap-6">
            <div className="flex h-11 items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 items-center rounded-lg bg-[#E7EEE8] px-3 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6249]"
              >
                Fechar
              </button>
            </div>
            <Nav groups={groups} pathname={pathname} onNavigate={() => setOpen(false)} />
          </div>
          <div className="mt-8">
            <UserRow user={user} />
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 pb-16 pt-4 sm:px-8 lg:px-10 lg:pt-8">
        <div className="mx-auto max-w-[1200px]">
          {children}
        </div>
      </main>
    </div>
  );
}
