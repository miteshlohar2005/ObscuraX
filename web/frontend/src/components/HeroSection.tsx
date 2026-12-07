import { motion } from "framer-motion";
import { ArrowRight, BookOpen, ChevronDown } from "lucide-react";
import { Suspense, lazy } from "react";
import { useAppContext } from "../context/AppContext";

const HeroPixelLayers3D = lazy(() => import("./three/HeroPixelLayers3D"));

interface HeroSectionProps {
  onLaunchWorkspace: () => void;
  onExploreTech: () => void;
}

export function HeroSection({ onLaunchWorkspace, onExploreTech }: HeroSectionProps) {
  const { reducedMotion } = useAppContext();

  return (
    <section
      aria-label="ObscuraX overview"
      style={{ minHeight: "calc(100dvh - var(--navbar-height))" }}
      className="flex flex-col justify-between border-b border-[var(--border-color)] bg-[var(--bg-page)] pt-6 pb-5 lg:pt-8 lg:pb-6"
    >
      {/* Vertically centered hero grid (~52% copy / ~48% 3D scene) */}
      <div className="mx-auto flex w-[92%] max-w-[1400px] flex-1 items-center">
        <div className="grid w-full items-center gap-8 lg:grid-cols-[1.08fr_1fr] lg:gap-10">
          {/* Left: Editorial Copy & Actions */}
          <div className="space-y-6">
            <p className="num text-xs font-semibold uppercase tracking-[0.14em] text-[#2563EB]">
              ObscuraX · Hide. Encrypt. Detect.
            </p>

            <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[3rem] lg:leading-[1.1]">
              Invisible Data.{" "}
              <span className="text-[#2563EB]">Intelligent Protection.</span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
              A unified steganography and digital image forensics platform. Seal arbitrary payloads
              inside lossless PNG or BMP covers with Argon2id key derivation and AES-256-GCM, or
              run calibrated statistical and structural steganalysis in memory.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button type="button" onClick={onLaunchWorkspace} className="btn btn-primary">
                Launch Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={onExploreTech} className="btn btn-secondary">
                <BookOpen className="h-4 w-4" />
                Explore Technology
              </button>
            </div>
          </div>

          {/* Right: 48% width, 540–580px desktop height, zero internal padding */}
          <div className="w-full">
            <Suspense
              fallback={
                <div className="flex h-[360px] w-full items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] sm:h-[440px] lg:h-[540px] xl:h-[580px]">
                  <span className="text-sm text-[var(--text-muted)]">Loading 3D scene…</span>
                </div>
              }
            >
              <HeroPixelLayers3D />
            </Suspense>
          </div>
        </div>
      </div>

      {/* Minimal animated downward scroll indicator */}
      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={onLaunchWorkspace}
          aria-label="Scroll to workspace"
          className="inline-flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors duration-200 hover:text-[#2563EB]"
        >
          <span>Scroll to workspace</span>
          <motion.span
            animate={reducedMotion ? undefined : { y: [0, 4, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            aria-hidden="true"
            className="inline-flex"
          >
            <ChevronDown className="h-4 w-4" />
          </motion.span>
        </button>
      </div>
    </section>
  );
}
