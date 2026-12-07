import { formatBytes } from "../api";

interface Props {
  capacityBytes: number | null;
  payloadBytes: number;
  loading: boolean;
}

const FRAME_OVERHEAD = 96;

export function CapacityMeter({ capacityBytes, payloadBytes, loading }: Props) {
  if (loading) {
    return (
      <div className="space-y-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-3.5">
        <span className="block text-xs text-[var(--text-muted)]">Measuring cover capacity…</span>
        <div className="skeleton h-2 w-full rounded-full" />
      </div>
    );
  }
  if (capacityBytes === null) return null;

  const needed = payloadBytes > 0 ? payloadBytes + FRAME_OVERHEAD : 0;
  const pct = capacityBytes > 0 ? Math.min(100, (needed / capacityBytes) * 100) : 0;
  const over = needed > capacityBytes;

  return (
    <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-3.5">
      <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-[var(--text-secondary)]">Capacity (+96 B frame)</span>
        <span
          className={`num font-semibold ${
            over ? "text-[var(--text-primary)] underline" : "text-[var(--text-primary)]"
          }`}
        >
          {formatBytes(needed)} / {formatBytes(capacityBytes)}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-[var(--border-color)]"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="cover capacity used"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            over ? "bg-[var(--text-primary)]" : "bg-[#2563EB]"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {over && (
        <p className="mt-2 text-xs font-medium text-[var(--text-primary)]">
          Payload exceeds cover capacity by {formatBytes(needed - capacityBytes)}. Use a larger
          cover, more bits/channel, or enable compression.
        </p>
      )}
    </div>
  );
}
