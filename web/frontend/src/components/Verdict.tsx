import { AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";
import { formatProb } from "../api";
import type { Detection, Signal, Verdict } from "../api";

const VERDICT_META: Record<
  Verdict,
  { container: string; badge: string; label: string; Icon: typeof ShieldCheck }
> = {
  clean: {
    container: "border-[var(--border-color)] bg-[var(--bg-muted)]",
    badge: "bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/25",
    label: "Clean (No Evidence Found)",
    Icon: ShieldCheck,
  },
  suspicious: {
    container: "border-[#2563EB]/40 bg-[var(--bg-blue-tint)]",
    badge: "bg-[#2563EB] text-white border-[#2563EB]",
    label: "Suspicious Anomaly",
    Icon: AlertTriangle,
  },
  "likely-stego": {
    container: "border-[var(--text-primary)] bg-[var(--bg-muted)]",
    badge: "bg-[#111827] text-white border-[#111827]",
    label: "Likely Stego",
    Icon: ShieldAlert,
  },
};

function SignalRow({ s }: { s: Signal }) {
  const pct = Math.round(Math.max(0, Math.min(1, s.score)) * 100);
  return (
    <li className="border-t border-[var(--border-color)] py-4 first:border-t-0 first:pt-2 last:pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="num text-sm font-semibold text-[var(--text-primary)]">{s.name}</span>
        <div className="num flex items-center gap-2.5 text-xs">
          {s.log_lr !== null && (
            <span
              className={`rounded-md border px-2 py-0.5 ${
                s.log_lr > 0.5
                  ? "border-[#2563EB] bg-[var(--bg-blue-tint)] font-semibold text-[#2563EB]"
                  : "border-[var(--border-color)] text-[var(--text-muted)]"
              }`}
            >
              log-LR {s.log_lr >= 0 ? `+${s.log_lr.toFixed(2)}` : s.log_lr.toFixed(2)}
            </span>
          )}
          <span className="font-semibold text-[var(--text-primary)]">{s.score.toFixed(3)}</span>
        </div>
      </div>

      <div className="my-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--border-color)]">
        <div
          className="h-full rounded-full bg-[#2563EB] transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{s.detail}</p>
    </li>
  );
}

export function VerdictPanel({ d }: { d: Detection }) {
  const meta = VERDICT_META[d.verdict];
  const Icon = meta.Icon;

  return (
    <div className="space-y-6">
      <div className={`rounded-xl border p-5 ${meta.container}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold ${meta.badge}`}>
              <Icon className="h-4 w-4" />
              {meta.label}
            </span>
          </div>
          <span className="num text-sm font-semibold text-[var(--text-primary)]">
            P(stego) = {formatProb(d.probability)}
          </span>
        </div>

        <p className="num mt-3 text-xs text-[var(--text-secondary)]">
          prior {formatProb(d.prior)} · flag threshold {formatProb(d.flag_threshold)} · MITRE ATT&amp;CK T1027.003
        </p>

        {!d.calibrated && (
          <p className="mt-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] p-3 text-sm text-[var(--text-primary)]">
            Not fully calibrated — at least one signal fell back to a conservative heuristic
            weight; treat probability as indicative rather than empirically measured.
          </p>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
          Detector Signals ({d.signals.length})
        </h3>
        <ul className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-5 py-2">
          {d.signals.map((s) => (
            <SignalRow key={s.name} s={s} />
          ))}
        </ul>
      </div>
    </div>
  );
}

export function BitPlane({ b64 }: { b64: string }) {
  return (
    <figure className="space-y-2.5">
      <figcaption className="text-sm font-medium text-[var(--text-primary)]">
        LSB Bit-Plane{" "}
        <span className="font-normal text-[var(--text-secondary)]">
          — clean photos resemble uniform static; structure or banding indicates embedded data
        </span>
      </figcaption>
      <div className="overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-2">
        <img
          src={`data:image/png;base64,${b64}`}
          alt="Least-significant bit plane of the analyzed image"
          className="w-full rounded [image-rendering:pixelated]"
        />
      </div>
    </figure>
  );
}
