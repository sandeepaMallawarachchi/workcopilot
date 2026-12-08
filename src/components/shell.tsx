"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  Activity,
  Blocks,
  CalendarClock,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand";
import { Credit } from "@/components/credit";
import { BusinessNumber } from "@/components/layout/business-number";
import { SubmitButton } from "@/components/forms/action-form";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge, WhatsAppIcon } from "@/components/ui";
import { disableAI, enableAI, logout } from "@/app/actions";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/conversations", label: "Conversations", icon: MessagesSquare },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/schedules", label: "Schedules", icon: CalendarClock },
  { href: "/integrations", label: "Integrations", icon: Blocks },
  { href: "/activity", label: "Activity log", icon: Activity },
  { href: "/settings", label: "Settings", icon: SlidersHorizontal },
] as const;

/** Names of sub-pages, for the breadcrumb (section › page). */
const SUB_PAGES: Record<string, (segment: string) => string> = {
  "/contacts": () => "Manage access",
  "/schedules": () => "Edit schedule",
  "/integrations": (s) =>
    ({ email: "Email", github: "GitHub", gitlab: "GitLab" })[s] ?? "Integration",
};

type Section = (typeof navigation)[number];

function NavLinks({
  active,
  onNavigate,
}: {
  active: Section | undefined;
  onNavigate?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {navigation.map(({ href, label, icon: Icon }) => {
        const selected = active?.href === href;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={selected ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none",
                selected
                  ? "bg-accent-soft font-semibold text-accent"
                  : "text-muted hover:bg-canvas hover:text-ink",
              )}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
              {selected && (
                <span
                  aria-hidden="true"
                  className="ml-auto size-1.5 rounded-full bg-accent"
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Account({ email }: { email: string }) {
  return (
    <div className="flex items-center gap-2.5 border-t border-border pt-5">
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent"
      >
        {email[0]?.toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">Personal account</p>
        <p className="mt-1 truncate text-xs text-muted" title={email}>
          {email}
        </p>
      </div>
      <form action={logout}>
        <SubmitButton
          variant="ghost"
          size="icon"
          pendingLabel=""
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={16} aria-hidden="true" />
        </SubmitButton>
      </form>
    </div>
  );
}

export default function Shell({
  children,
  email,
  enabled,
  number,
}: {
  children: React.ReactNode;
  email: string;
  enabled: boolean;
  /** WhatsApp business number to show (null = unavailable). */
  number: { display: string; test: boolean } | null;
}) {
  const path = usePathname();
  const active = navigation.find(
    (item) => path === item.href || path.startsWith(item.href + "/"),
  );
  const subSegment =
    active && path.startsWith(active.href + "/")
      ? path.slice(active.href.length + 1).split("/")[0]
      : null;
  const subLabel =
    active && subSegment ? (SUB_PAGES[active.href]?.(subSegment) ?? null) : null;
  const drawer = useRef<HTMLDialogElement>(null);
  const closeDrawer = () => drawer.current?.close();
  // Close the mobile menu when the route changes (e.g. browser back).
  useEffect(() => {
    drawer.current?.close();
  }, [path]);

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#main-content"
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-on-accent focus:translate-y-0"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface px-5 pt-8 pb-5 lg:flex">
        <Link
          href="/dashboard"
          aria-label="WorkCopilot overview"
          className="block w-full rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <BrandLogo />
        </Link>
        <p className="mt-8 mb-3 px-3 text-xs font-semibold tracking-[0.16em] text-muted">
          PERSONAL WORKSPACE
        </p>
        <nav aria-label="Main navigation">
          <NavLinks active={active} />
        </nav>
        <div className="mt-auto">
          <div className="mb-5 flex gap-3 rounded-xl border border-accent/10 bg-accent-soft/60 p-3.5 text-accent">
            <ShieldCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold">Read-only by design</p>
              <p className="mt-1 text-xs leading-5 text-ink/80">
                Your tools stay in your control.
              </p>
            </div>
          </div>
          <Account email={email} />
        </div>
      </aside>

      {/* Mobile / tablet: compact bar + menu drawer */}
      <div className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 pt-[env(safe-area-inset-top)] lg:hidden">
        <Link
          href="/dashboard"
          aria-label="WorkCopilot overview"
          className="block w-36 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <BrandLogo />
        </Link>
        <button
          type="button"
          onClick={() => drawer.current?.showModal()}
          aria-haspopup="dialog"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-ink hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Menu size={18} aria-hidden="true" />
          Menu
        </button>
      </div>
      <dialog
        ref={drawer}
        aria-label="Menu"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeDrawer();
        }}
        className="m-0 h-dvh max-h-dvh w-[min(20rem,calc(100vw-3rem))] border-r border-border bg-surface p-0 text-ink shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm open:flex open:flex-col lg:hidden"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <span className="text-xs font-semibold tracking-[0.16em] text-muted">
            PERSONAL WORKSPACE
          </span>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close menu"
            className="grid size-11 place-items-center rounded-xl text-muted hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-4 py-4">
          <NavLinks active={active} onNavigate={closeDrawer} />
        </nav>
        <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Account email={email} />
        </div>
      </dialog>

      <div className="lg:ml-64">
        <header className="z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-surface/80 sm:px-7 lg:sticky lg:top-0 xl:px-10">
          <nav aria-label="Breadcrumb" className="min-w-0">
            <ol className="flex items-center gap-1.5 text-sm">
              {subLabel && active ? (
                <>
                  <li>
                    <Link
                      href={active.href}
                      className="rounded font-medium text-muted hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {active.label}
                    </Link>
                  </li>
                  <li aria-hidden="true" className="text-muted">
                    <ChevronRight size={14} />
                  </li>
                  <li aria-current="page" className="truncate font-semibold text-ink">
                    {subLabel}
                  </li>
                </>
              ) : (
                <li aria-current="page" className="font-semibold text-ink">
                  {active?.label ?? "Overview"}
                </li>
              )}
            </ol>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            {number ? (
              <BusinessNumber display={number.display} test={number.test} />
            ) : (
              <span className="mr-2 hidden items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs font-semibold tracking-wide text-muted xl:inline-flex">
                <WhatsAppIcon size={11} />
                Meta test number
              </span>
            )}
            <ThemeToggle />
            <Badge good={enabled}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {enabled ? "Agent enabled" : "Agent paused"}
            </Badge>
            {enabled ? (
              <form action={disableAI}>
                <SubmitButton
                  variant="ghost"
                  size="small"
                  pendingLabel="Pausing…"
                  aria-label="Pause AI for all contacts"
                  className="text-danger"
                >
                  <Pause size={14} aria-hidden="true" />
                  <span className="hidden sm:inline">Pause AI</span>
                </SubmitButton>
              </form>
            ) : (
              <form action={enableAI}>
                <SubmitButton
                  variant="secondary"
                  size="small"
                  pendingLabel="Resuming…"
                  aria-label="Resume AI for all contacts"
                >
                  <Play size={14} aria-hidden="true" />
                  <span className="hidden sm:inline">Resume</span>
                </SubmitButton>
              </form>
            )}
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto min-h-[calc(100dvh-9rem)] max-w-380 space-y-6 px-4 py-7 outline-none sm:px-7 sm:py-9 xl:px-10"
        >
          {children}
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-4 py-4 text-xs text-muted sm:px-7 xl:px-10">
          <span>© {new Date().getFullYear()} WorkCopilot</span>
          <Credit />
        </footer>
      </div>
    </div>
  );
}
