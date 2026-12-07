interface IconProps {
  className?: string;
}

export function ObscuraXIcon({ className = "h-9 w-9 shrink-0" }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Outer shield */}
      <path
        d="M16 6H48L56 14V30C56 44 46 53.5 32 58C18 53.5 8 44 8 30V14L16 6Z"
        fill="#090E1A"
        stroke="#334155"
        strokeWidth="1.75"
      />
      {/* Inner architectural bevel */}
      <path
        d="M18 10H46L52 16V29.5C52 41.2 43.5 49.4 32 53.5C20.5 49.4 12 41.2 12 29.5V16L18 10Z"
        stroke="#1E293B"
        strokeWidth="1"
      />
      {/* Subtle right-half stealth veil */}
      <path
        d="M32 10.5H45.8L51.5 16.2V29.5C51.5 40.9 43.2 48.9 32 53V10.5Z"
        fill="#1E293B"
        fillOpacity="0.32"
      />
      {/* Subtle carrier pixels */}
      <rect x="24" y="16" width="4" height="4" rx="0.9" fill="#1E293B" />
      <rect x="36" y="16" width="4" height="4" rx="0.9" fill="#334155" />
      <rect x="18" y="28" width="4" height="4" rx="0.9" fill="#1E293B" />
      <rect x="42" y="28" width="4" height="4" rx="0.9" fill="#334155" />
      <rect x="30" y="40" width="4" height="4" rx="0.9" fill="#1E293B" />

      {/* Primary X diagonal (electric cyan) */}
      <rect x="18" y="16" width="4" height="4" rx="0.9" fill="#22D3EE" />
      <rect x="24" y="22" width="4" height="4" rx="0.9" fill="#22D3EE" />
      <rect x="30" y="28" width="4" height="4" rx="0.9" fill="#E0F2FE" />
      <rect x="36" y="34" width="4" height="4" rx="0.9" fill="#22D3EE" />
      <rect x="42" y="40" width="4" height="4" rx="0.9" fill="#22D3EE" />

      {/* Counter diagonal: encrypted violet bits */}
      <rect x="42" y="16" width="4" height="4" rx="0.9" fill="#8B5CF6" />
      <rect x="36" y="22" width="4" height="4" rx="0.9" fill="#A78BFA" />

      {/* Counter diagonal: concealed hollow bits */}
      <rect
        x="24.5"
        y="34.5"
        width="3"
        height="3"
        rx="0.7"
        stroke="#22D3EE"
        strokeWidth="1.3"
      />
      <rect
        x="18.5"
        y="40.5"
        width="3"
        height="3"
        rx="0.7"
        stroke="#22D3EE"
        strokeOpacity="0.65"
        strokeWidth="1.3"
      />
    </svg>
  );
}

export function ObscuraXLogo() {
  return (
    <div className="flex items-center gap-3">
      <ObscuraXIcon className="h-10 w-10 shrink-0" />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink-100 leading-none">
          Obscura<span className="font-bold text-accent-400">X</span>
        </h1>
        <p className="num mt-1 text-[11px] uppercase tracking-[0.16em] text-ink-500">
          Hide. Encrypt. Detect.
        </p>
      </div>
    </div>
  );
}
