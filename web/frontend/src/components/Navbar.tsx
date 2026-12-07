import { motion } from "framer-motion";
import {
  BookOpen,
  Lock,
  Menu,
  Moon,
  ScanSearch,
  Settings,
  Sun,
  Unlock,
  X,
} from "lucide-react";
import { useState } from "react";
import * as api from "../api";
import { useAppContext } from "../context/AppContext";
import { ObscuraXLogo } from "./ObscuraXLogo";
import { Tooltip } from "./ui/Tooltip";

export type WorkspaceTab = "hide" | "reveal" | "detect";

interface NavbarProps {
  tab: WorkspaceTab;
  onTabChange: (t: WorkspaceTab) => void;
  health: api.Health | null;
  offline: boolean;
  onOpenDocs: () => void;
  onOpenSettings: () => void;
}

const WORKSPACE_TABS: { id: WorkspaceTab; label: string; icon: typeof Lock }[] = [
  { id: "hide", label: "Hide", icon: Lock },
  { id: "reveal", label: "Reveal", icon: Unlock },
  { id: "detect", label: "Detect", icon: ScanSearch },
];

export function Navbar({
  tab,
  onTabChange,
  health,
  offline,
  onOpenDocs,
  onOpenSettings,
}: NavbarProps) {
  const { theme, toggleTheme } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--border-color)] bg-[var(--bg-page)]">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-16 w-[92%] max-w-[1400px] items-center justify-between gap-6"
      >
        {/* Left: Brand */}
        <a href="#top" className="flex items-center rounded-lg focus-visible:outline-offset-4">
          <ObscuraXLogo />
        </a>

        {/* Center: Workspaces */}
        <div
          role="tablist"
          aria-label="ObscuraX workspaces"
          className="hidden h-full items-center gap-6 md:flex"
        >
          {WORKSPACE_TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => onTabChange(t.id)}
                onKeyDown={(e) => {
                  const i = WORKSPACE_TABS.findIndex((x) => x.id === tab);
                  if (e.key === "ArrowRight") {
                    onTabChange(WORKSPACE_TABS[(i + 1) % WORKSPACE_TABS.length]!.id);
                  }
                  if (e.key === "ArrowLeft") {
                    onTabChange(
                      WORKSPACE_TABS[(i - 1 + WORKSPACE_TABS.length) % WORKSPACE_TABS.length]!.id,
                    );
                  }
                }}
                className={`relative flex h-full items-center gap-2 px-1 text-sm font-medium transition-colors duration-200 ${
                  active
                    ? "text-[#2563EB]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
                {active && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={{ duration: 0.24, ease: "easeOut" }}
                    className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#2563EB]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Version, Documentation, Settings & Theme */}
        <div className="flex items-center gap-2.5">
          <Tooltip
            content={
              offline
                ? "ObscuraX API unreachable"
                : health
                  ? `API v${health.version} · ${health.codecs.length} codecs · max ${api.formatBytes(health.max_upload_bytes)}`
                  : "Connecting to ObscuraX API"
            }
          >
            <span className="num hidden items-center gap-2 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] lg:inline-flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  offline
                    ? "bg-[var(--text-primary)]"
                    : health
                      ? "bg-[#2563EB]"
                      : "bg-[var(--text-muted)]"
                }`}
              />
              {offline
                ? "API unreachable"
                : health
                  ? `v${health.version} · ${health.codecs.length} codecs`
                  : "Connecting…"}
            </span>
          </Tooltip>

          <button
            type="button"
            onClick={onOpenDocs}
            className="hidden items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)] sm:inline-flex"
          >
            <BookOpen className="h-4 w-4 text-[var(--text-secondary)]" />
            <span>Docs</span>
          </button>

          <Tooltip content="Workspace Settings">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings"
              className="hidden rounded-lg border border-[var(--border-color)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              <Settings className="h-4 w-4" />
            </button>
          </Tooltip>

          <Tooltip content={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              className="rounded-lg border border-[var(--border-color)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </Tooltip>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle mobile menu"
            aria-expanded={mobileOpen}
            className="inline-flex rounded-lg border border-[var(--border-color)] p-2 text-[var(--text-primary)] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-4 md:hidden">
          <div className="mx-auto w-[92%] space-y-3">
            <div role="tablist" aria-label="ObscuraX mobile workspaces" className="grid grid-cols-3 gap-2">
              {WORKSPACE_TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onTabChange(t.id);
                      setMobileOpen(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium ${
                      active
                        ? "border-[#2563EB] bg-[var(--bg-blue-tint)] text-[#2563EB]"
                        : "border-[var(--border-color)] text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-color)] pt-3">
              <span className="num text-xs text-[var(--text-muted)]">
                {offline
                  ? "API unreachable"
                  : health
                    ? `v${health.version} · ${health.codecs.length} codecs`
                    : "Connecting…"}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenDocs();
                    setMobileOpen(false);
                  }}
                  className="btn btn-secondary px-3 py-1.5 text-xs"
                >
                  Docs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenSettings();
                    setMobileOpen(false);
                  }}
                  className="btn btn-secondary px-3 py-1.5 text-xs"
                >
                  Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
