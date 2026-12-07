import { Moon, ShieldCheck, Sun } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import type { QualitySetting } from "../context/AppContext";
import { Modal } from "./ui/Modal";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const QUALITY_OPTIONS: { id: QualitySetting; label: string; desc: string }[] = [
  { id: "auto", label: "Auto (Adaptive)", desc: "Standard on desktop, scaled on compact screens" },
  { id: "high", label: "High Quality", desc: "Full 1.5x pixel ratio and shadows" },
  { id: "low", label: "Low Power", desc: "Reduced 1.0x pixel ratio for battery devices" },
  { id: "fallback", label: "2D Fallback", desc: "Disable WebGL canvases, use static 2D previews" },
];

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const {
    theme,
    setTheme,
    qualitySetting,
    setQualitySetting,
    webglAvailable,
    reducedMotion,
    effective3D,
  } = useAppContext();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Workspace Settings"
      subtitle="Configure theme appearance, 3D rendering quality, and inspect runtime state."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-6 text-sm">
        <div>
          <p className="mb-2 font-semibold text-[var(--text-primary)]">Theme</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`flex items-center justify-center gap-2 rounded-lg border p-3 font-medium transition-colors ${
                theme === "light"
                  ? "border-[#2563EB] bg-[var(--bg-blue-tint)] text-[#2563EB]"
                  : "border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Sun className="h-4 w-4" />
              Light (Default)
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`flex items-center justify-center gap-2 rounded-lg border p-3 font-medium transition-colors ${
                theme === "dark"
                  ? "border-[#2563EB] bg-[var(--bg-blue-tint)] text-[#2563EB]"
                  : "border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Moon className="h-4 w-4" />
              Dark Charcoal
            </button>
          </div>
        </div>

        <div>
          <p className="mb-2 font-semibold text-[var(--text-primary)]">3D Rendering Quality</p>
          <div className="space-y-2">
            {QUALITY_OPTIONS.map((opt) => {
              const selected = qualitySetting === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQualitySetting(opt.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors ${
                    selected
                      ? "border-[#2563EB] bg-[var(--bg-blue-tint)]"
                      : "border-[var(--border-color)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{opt.label}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{opt.desc}</p>
                  </div>
                  <span
                    className={`num rounded px-2 py-0.5 text-xs font-medium ${
                      selected
                        ? "bg-[#2563EB] text-white"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {selected ? "Active" : "Select"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4">
          <p className="mb-2 font-semibold text-[var(--text-primary)]">Runtime Diagnostics</p>
          <dl className="num grid grid-cols-2 gap-y-1.5 text-xs">
            <dt className="text-[var(--text-muted)]">WebGL support</dt>
            <dd className="text-right text-[var(--text-primary)]">
              {webglAvailable ? "available" : "unavailable (2D fallback)"}
            </dd>
            <dt className="text-[var(--text-muted)]">Active 3D mode</dt>
            <dd className="text-right text-[var(--text-primary)]">{effective3D}</dd>
            <dt className="text-[var(--text-muted)]">Reduced motion</dt>
            <dd className="text-right text-[var(--text-primary)]">
              {reducedMotion ? "enabled" : "off"}
            </dd>
          </dl>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-3.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">Zero third-party telemetry:</strong>{" "}
            Uploaded covers, payloads, and passphrases never touch external analytics or animation
            services.
          </p>
        </div>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="btn btn-primary">
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
