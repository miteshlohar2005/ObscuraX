import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Image as ImageIcon, Lock, ShieldCheck } from "lucide-react";
import { useRef } from "react";
import * as THREE from "three";
import { useAppContext } from "../../context/AppContext";
import { useBlobTexture } from "./useBlobTexture";

export type HideStage = "idle" | "ready" | "embedding" | "done" | "error";

interface HideStudio3DProps {
  cover: File | null;
  stage: HideStage;
  encrypt: boolean;
  bits: number;
}

function HideLayersScene({ cover, stage, bits }: HideStudio3DProps) {
  const texture = useBlobTexture(cover);
  const groupRef = useRef<THREE.Group>(null);
  const lsbLayerRef = useRef<THREE.Mesh>(null);
  const sealFrameRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.4) * 0.18;
      groupRef.current.rotation.x = Math.cos(t * 0.35) * 0.05;
    }

    if (lsbLayerRef.current) {
      // During embedding, the LSB payload plate slides flush onto the cover image
      const targetZ = stage === "embedding" ? 0.14 : stage === "done" ? 0.045 : 0.34;
      lsbLayerRef.current.position.z = THREE.MathUtils.lerp(
        lsbLayerRef.current.position.z,
        targetZ,
        0.08,
      );
      const targetY = stage === "embedding" ? Math.sin(t * 4) * 0.025 : 0;
      lsbLayerRef.current.position.y = THREE.MathUtils.lerp(
        lsbLayerRef.current.position.y,
        targetY,
        0.1,
      );
    }

    if (sealFrameRef.current) {
      const targetScale = stage === "done" ? 1.0 : 0.96;
      sealFrameRef.current.scale.setScalar(
        THREE.MathUtils.lerp(sealFrameRef.current.scale.x, targetScale, 0.08),
      );
    }
  });

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[4, 5, 5]} intensity={1.4} castShadow />
      <directionalLight position={[-3, 2, 2]} intensity={0.45} color="#2563EB" />

      <group ref={groupRef} position={[0, 0.12, 0]}>
        {/* Matte charcoal backing plate */}
        <mesh position={[0, 0, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[2.56, 1.72, 0.04]} />
          <meshStandardMaterial color="#111827" roughness={0.5} metalness={0.12} />
        </mesh>

        {/* Uploaded cover image plane */}
        <mesh position={[0, 0, -0.015]} castShadow receiveShadow>
          <planeGeometry args={[2.46, 1.62]} />
          {texture ? (
            <meshStandardMaterial map={texture} roughness={0.45} metalness={0.05} />
          ) : (
            <meshStandardMaterial color="#FFFFFF" roughness={0.55} />
          )}
        </mesh>

        {/* Purposeful LSB encoding layer representation */}
        <mesh ref={lsbLayerRef} position={[0, 0, 0.34]} castShadow>
          <boxGeometry args={[2.46, 1.62, 0.018]} />
          <meshStandardMaterial
            color="#2563EB"
            roughness={0.35}
            metalness={0.15}
            transparent
            opacity={stage === "done" ? 0.16 : 0.28 + bits * 0.05}
          />
        </mesh>

        {/* Subtle matte frame bar indicating container seal */}
        <mesh ref={sealFrameRef} position={[0, -0.94, 0.02]}>
          <boxGeometry args={[1.6, 0.045, 0.04]} />
          <meshStandardMaterial
            color={stage === "done" ? "#2563EB" : "#111827"}
            roughness={0.4}
          />
        </mesh>
      </group>

      <ContactShadows
        position={[0, -1.15, 0]}
        opacity={0.22}
        scale={5.5}
        blur={2.4}
        far={3}
        color="#111827"
      />
    </>
  );
}

const STAGE_LABELS: Record<HideStage, string> = {
  idle: "Upload a lossless cover image to inspect embedding layers.",
  ready: "Cover staged — LSB encoding plane aligned and ready.",
  embedding: "Encrypting payload and merging bits into LSB plane…",
  done: "Sealed — LSB layer merged into stego PNG output.",
  error: "Embedding halted — check capacity or passphrase.",
};

export function HideStudio3D(props: HideStudio3DProps) {
  const { effective3D, tabVisible } = useAppContext();

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Layer Architecture Preview
        </h2>
        <span className="num inline-flex items-center gap-1.5 rounded-md border border-[var(--border-color)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
          {props.stage === "done" ? (
            <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
          ) : (
            <Lock className="h-3.5 w-3.5 text-[#2563EB]" />
          )}
          {props.encrypt ? "AES-256-GCM" : "Plain"} · {props.bits}b
        </span>
      </div>

      {!props.cover ? (
        <div className="flex min-h-72 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-muted)] p-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)]">
            <ImageIcon className="h-5 w-5 text-[var(--text-secondary)]" />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)]">No cover image staged</p>
          <p className="mt-1 max-w-xs text-sm text-[var(--text-secondary)]">
            Upload a PNG or BMP cover on the left to inspect its carrier and LSB layer geometry.
          </p>
        </div>
      ) : effective3D === "fallback" ? (
        <div className="flex min-h-72 flex-1 flex-col items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] p-6 text-center">
          <Lock className="mb-3 h-7 w-7 text-[#2563EB]" />
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {STAGE_LABELS[props.stage]}
          </p>
        </div>
      ) : (
        <div className="relative h-80 w-full overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)]">
          <Canvas
            shadows
            dpr={[1, effective3D === "high" ? 1.5 : 1]}
            camera={{ position: [0, 0.15, 4.15], fov: 40 }}
            frameloop={tabVisible ? "always" : "never"}
            gl={{ antialias: true, alpha: true }}
          >
            <HideLayersScene {...props} />
          </Canvas>
        </div>
      )}

      <p className="text-sm text-[var(--text-secondary)]">{STAGE_LABELS[props.stage]}</p>
    </div>
  );
}
