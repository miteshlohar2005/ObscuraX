import type { HTMLAttributes, ReactNode } from "react";

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tilt?: boolean;
  gradientBorder?: boolean;
}

/** Clean enterprise surface panel (preserves GlassCard export name for compatibility). */
export function GlassCard({
  children,
  className = "",
  tilt: _tilt,
  gradientBorder: _gradientBorder,
  ...rest
}: GlassCardProps) {
  return (
    <div className={`surface-card ${className}`} {...rest}>
      {children}
    </div>
  );
}
