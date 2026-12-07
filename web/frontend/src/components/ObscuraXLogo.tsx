interface IconProps {
  className?: string;
}

export function ObscuraXIcon({ className = "h-8 w-8 shrink-0" }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Solid architectural shield in Charcoal Black */}
      <path
        d="M16 6H48L56 14V30C56 44 46 53.5 32 58C18 53.5 8 44 8 30V14L16 6Z"
        fill="#111827"
      />
      {/* Precision inner white frame */}
      <path
        d="M18 10H46L52 16V29.5C52 41.2 43.5 49.4 32 53.5C20.5 49.4 12 41.2 12 29.5V16L18 10Z"
        stroke="#FFFFFF"
        strokeOpacity="0.16"
        strokeWidth="1.25"
      />
      {/* Subtle carrier pixels */}
      <rect x="24" y="16" width="4" height="4" rx="0.8" fill="#FFFFFF" fillOpacity="0.14" />
      <rect x="36" y="16" width="4" height="4" rx="0.8" fill="#FFFFFF" fillOpacity="0.14" />
      <rect x="18" y="28" width="4" height="4" rx="0.8" fill="#FFFFFF" fillOpacity="0.14" />
      <rect x="42" y="28" width="4" height="4" rx="0.8" fill="#FFFFFF" fillOpacity="0.14" />

      {/* Primary X diagonal (Royal Blue + White core) */}
      <rect x="18" y="16" width="4" height="4" rx="0.8" fill="#2563EB" />
      <rect x="24" y="22" width="4" height="4" rx="0.8" fill="#2563EB" />
      <rect x="30" y="28" width="4" height="4" rx="0.8" fill="#FFFFFF" />
      <rect x="36" y="34" width="4" height="4" rx="0.8" fill="#2563EB" />
      <rect x="42" y="40" width="4" height="4" rx="0.8" fill="#2563EB" />

      {/* Counter diagonal: concealed & solid matrix bits */}
      <rect x="42" y="16" width="4" height="4" rx="0.8" fill="#FFFFFF" fillOpacity="0.85" />
      <rect x="36" y="22" width="4" height="4" rx="0.8" fill="#FFFFFF" fillOpacity="0.65" />
      <rect
        x="24.5"
        y="34.5"
        width="3"
        height="3"
        rx="0.6"
        stroke="#2563EB"
        strokeWidth="1.4"
      />
      <rect
        x="18.5"
        y="40.5"
        width="3"
        height="3"
        rx="0.6"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function ObscuraXLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <ObscuraXIcon className="h-8 w-8 shrink-0" />
      <div className="flex items-baseline gap-2">
        <span className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
          Obscura<span className="text-[#2563EB]">X</span>
        </span>
      </div>
    </div>
  );
}
