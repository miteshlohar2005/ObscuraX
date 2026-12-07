import { MoveHorizontal } from "lucide-react";
import { useState } from "react";

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = "Original",
  afterLabel = "Stego PNG",
}: BeforeAfterSliderProps) {
  const [pos, setPos] = useState(50);

  return (
    <div className="space-y-3">
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] select-none">
        <img
          src={afterUrl}
          alt={afterLabel}
          className="absolute inset-0 h-full w-full object-contain"
        />

        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={beforeLabel}
            className="h-full w-full object-contain"
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#2563EB]"
          style={{ left: `${pos}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#2563EB] bg-white text-[#2563EB] shadow-sm">
            <MoveHorizontal className="h-3.5 w-3.5" />
          </div>
        </div>

        <span className="num pointer-events-none absolute top-2.5 left-2.5 rounded-md bg-[#111827]/80 px-2 py-0.5 text-xs font-medium text-white">
          {beforeLabel}
        </span>
        <span className="num pointer-events-none absolute top-2.5 right-2.5 rounded-md bg-[#2563EB] px-2 py-0.5 text-xs font-medium text-white">
          {afterLabel}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-xs font-medium text-[var(--text-muted)]">Compare</span>
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Original versus stego image comparison slider"
          className="h-1.5 w-full cursor-pointer accent-[#2563EB]"
        />
        <span className="num w-10 text-right text-xs text-[var(--text-secondary)]">{pos}%</span>
      </div>
    </div>
  );
}
