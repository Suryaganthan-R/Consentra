"use client";

import { Command } from "cmdk";
import {
  Bell,
  Building2,
  ClipboardCheck,
  ListTodo,
  ChevronsUpDown,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Moon,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Dialog } from "radix-ui";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Hint, Menu, MenuItem, menuItemClass, Panel } from "@/components/ui/overlay";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";

type Org = { name: string; slug: string };

const NAV = [
  { key: "d", label: "Dashboard", path: "", icon: LayoutDashboard },
  { key: "a", label: "Assessment", path: "/assessment", icon: ClipboardCheck },
  { key: "k", label: "Tasks", path: "/tasks", icon: ListTodo },
  { key: "s", label: "Organization", path: "/settings", icon: Building2 },
  { key: "t", label: "Team", path: "/settings/team", icon: Users },
];

function useSignOut() {
  const router = useRouter();
  return async () => {
    await authClient.signOut();
    router.replace("/sign-in");
    router.refresh();
  };
}

/** "G then D" style navigation and Ctrl/Cmd+K. Single keys are ignored while typing. */
function useShortcuts(base: string, openPalette: () => void) {
  const router = useRouter();
  useEffect(() => {
    let armed = 0;
    function onKey(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === "k") {
        event.preventDefault();
        openPalette();
        return;
      }
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (document.querySelector("[role=dialog]")) return;
      if (key === "g") {
        armed = Date.now();
        return;
      }
      const item = NAV.find((n) => n.key === key);
      if (item && Date.now() - armed < 1000) router.push(base + item.path);
      armed = 0;
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [base, openPalette, router]);
}

function NavLinks(props: { base: string; layoutId: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {NAV.map(({ key, label, path, icon: Icon }) => {
        const href = props.base + path;
        // Detail pages keep their section highlighted.
        const nested = path === "/tasks" || path === "/assessment";
        const active = pathname === href || (nested && pathname.startsWith(`${href}/`));
        return (
          <li key={key}>
            <Hint label={label} shortcut={`G ${key.toUpperCase()}`}>
              <Link
                href={props.base + path}
                onClick={props.onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-control px-3 py-2 text-sm",
                  active ? "text-fg" : "text-muted hover:text-fg",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId={props.layoutId}
                    className="absolute inset-0 rounded-control bg-raised"
                  />
                ) : null}
                <Icon
                  aria-hidden
                  className="relative size-4 transition-transform group-hover:-rotate-6"
                />
                <span className="relative">{label}</span>
              </Link>
            </Hint>
          </li>
        );
      })}
    </ul>
  );
}

const paletteItem =
  "flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-fg data-[selected=true]:bg-raised";
const paletteGroup =
  "text-xs text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5";

function CommandPalette(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  base: string;
  organizations: Org[];
  toggleTheme: () => void;
}) {
  const router = useRouter();
  const signOut = useSignOut();
  const run = (action: () => void) => {
    props.onOpenChange(false);
    action();
  };

  return (
    <Dialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm data-[state=open]:animate-[fade_150ms_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[15vh] left-1/2 z-50 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-card border border-line bg-surface data-[state=open]:animate-[fade_180ms_ease-out]"
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <Command label="Command palette">
            <Command.Input
              placeholder="Type a command or search…"
              className="w-full border-b border-line bg-transparent px-4 py-3 text-sm"
            />
            <Command.List className="max-h-80 overflow-y-auto p-2">
              <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
                Nothing found
              </Command.Empty>
              <Command.Group heading="Go to" className={paletteGroup}>
                {NAV.map((n) => (
                  <Command.Item
                    key={n.key}
                    className={paletteItem}
                    onSelect={() => run(() => router.push(props.base + n.path))}
                  >
                    <n.icon aria-hidden className="size-4" />
                    {n.label}
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Actions" className={paletteGroup}>
                <Command.Item className={paletteItem} onSelect={() => run(props.toggleTheme)}>
                  <Moon aria-hidden className="size-4" />
                  Toggle theme
                </Command.Item>
                <Command.Item className={paletteItem} onSelect={() => run(() => void signOut())}>
                  <LogOut aria-hidden className="size-4" />
                  Sign out
                </Command.Item>
              </Command.Group>
              <Command.Group heading="Organizations" className={paletteGroup}>
                {props.organizations.map((o) => (
                  <Command.Item
                    key={o.slug}
                    value={`switch ${o.name} ${o.slug}`}
                    className={paletteItem}
                    onSelect={() => run(() => router.push(`/o/${o.slug}`))}
                  >
                    <Building2 aria-hidden className="size-4" />
                    {o.name}
                  </Command.Item>
                ))}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AppShell({
  children,
  user,
  current,
  organizations,
}: {
  children: ReactNode;
  user: { name: string; email: string };
  current: Org;
  organizations: Org[];
}) {
  const router = useRouter();
  const signOut = useSignOut();
  const base = `/o/${current.slug}`;
  const [palette, setPalette] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const toggleTheme = () => setTheme(resolvedTheme === "dark" ? "light" : "dark");
  const openPalette = useCallback(() => setPalette(true), []);
  useShortcuts(base, openPalette);

  const switcher = (
    <Menu
      trigger={
        <Button variant="ghost" className="w-full justify-between">
          <span className="truncate">{current.name}</span>
          <ChevronsUpDown aria-hidden />
        </Button>
      }
    >
      {organizations.map((o) => (
        <MenuItem
          key={o.slug}
          className={menuItemClass}
          onSelect={() => router.push(`/o/${o.slug}`)}
        >
          <Building2 aria-hidden className="size-4" />
          {o.name}
        </MenuItem>
      ))}
      <MenuItem className={menuItemClass} onSelect={() => router.push("/onboarding")}>
        <Plus aria-hidden className="size-4" />
        New organization
      </MenuItem>
    </Menu>
  );

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:p-2"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-4 border-r border-line p-3 md:flex">
        {switcher}
        <nav aria-label="Main">
          <NavLinks base={base} layoutId="nav-desktop" />
        </nav>
        <p className="mt-auto px-3 text-xs text-muted">
          Consentra helps you comply. It is not legal advice.
        </p>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg px-4">
          <Dialog.Root open={drawer} onOpenChange={setDrawer}>
            <Dialog.Trigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Open navigation"
              >
                <MenuIcon aria-hidden />
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
              <Dialog.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col gap-4 bg-surface p-3 data-[state=open]:animate-[fade_150ms_ease-out]"
              >
                <Dialog.Title className="sr-only">Navigation</Dialog.Title>
                <Dialog.Close asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="self-end"
                    aria-label="Close navigation"
                  >
                    <X aria-hidden />
                  </Button>
                </Dialog.Close>
                {switcher}
                <nav aria-label="Main">
                  <NavLinks base={base} layoutId="nav-mobile" onNavigate={() => setDrawer(false)} />
                </nav>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <Button variant="secondary" size="sm" onClick={openPalette}>
            <Search aria-hidden />
            <span className="sr-only sm:not-sr-only">Search</span>{" "}
            <kbd className="hidden font-mono text-xs text-muted sm:inline">Ctrl K</kbd>
          </Button>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              <Moon aria-hidden />
            </Button>
            <Panel
              trigger={
                <Button variant="ghost" size="icon" aria-label="Notifications">
                  <Bell aria-hidden />
                </Button>
              }
            >
              <p className="font-medium">No notifications</p>
              <p className="mt-1 text-muted">Updates that need your attention will appear here.</p>
            </Panel>
            <Menu
              trigger={
                <Button variant="ghost" size="icon" aria-label="Account menu">
                  <span
                    aria-hidden
                    className="grid size-7 place-items-center rounded-full bg-accent text-xs text-accent-fg"
                  >
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                </Button>
              }
            >
              <div className="px-2.5 py-2">
                <p className="font-medium">{user.name}</p>
                <p className="text-xs text-muted">{user.email}</p>
              </div>
              <MenuItem className={menuItemClass} onSelect={() => void signOut()}>
                <LogOut aria-hidden className="size-4" />
                Sign out
              </MenuItem>
            </Menu>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
          {children}
        </main>
      </div>
      <CommandPalette
        open={palette}
        onOpenChange={setPalette}
        base={base}
        organizations={organizations}
        toggleTheme={toggleTheme}
      />
    </div>
  );
}
