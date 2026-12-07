import { BookOpen, Lock, ShieldCheck } from "lucide-react";
import * as api from "../api";
import { ObscuraXIcon } from "./ObscuraXLogo";

interface FooterProps {
  health: api.Health | null;
  onOpenDocs: () => void;
}

export function Footer({ health, onOpenDocs }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-[var(--border-color)] bg-[var(--bg-page)] py-8">
      <div className="mx-auto w-[92%] max-w-[1400px] space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ObscuraXIcon className="h-7 w-7 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Obscura<span className="text-[#2563EB]">X</span>{" "}
                <span className="num ml-1.5 text-xs font-normal text-[var(--text-muted)]">
                  {health ? `v${health.version}` : "v1.0.0"}
                </span>
              </p>
              <p className="text-xs text-[var(--text-muted)]">Hide. Encrypt. Detect.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm">
            <button
              type="button"
              onClick={onOpenDocs}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] transition-colors hover:text-[#2563EB]"
            >
              <BookOpen className="h-4 w-4 text-[var(--text-secondary)]" />
              Documentation
            </button>
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              Memory-only processing
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <Lock className="h-4 w-4 text-[#2563EB]" />
              AES-256-GCM · Argon2id · Deploy behind TLS
            </span>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          Authorized use only. Uploaded files are processed in memory by the local ObscuraX FastAPI
          backend within per-request temporary directories that are deleted immediately on
          completion or error. Passphrases transit the HTTP request body — always run behind TLS in
          production.
        </p>
      </div>
    </footer>
  );
}
