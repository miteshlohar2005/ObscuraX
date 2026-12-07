import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { AlertCircle, CheckCircle2, Image as ImageIcon, Unlock } from "lucide-react";
import { useRef } from "react";
import * as THREE from "three";
import { useAppContext } from "../../context/AppContext";
import { useBlobTexture } from "./useBlobTexture";

export type RevealStage = "idle" | "ready" | "extracting" | "success" | "error";

interface RevealStudio3DProps {
  stego: File | null;
  stage: RevealStage;
  bits: number;
}

function RevealLayersScene({ stego, stage }: RevealStudio3DProps) {
  const texture = useBlobTexture(stego);
  const groupRef = useRef<THREE.Group>(null);
  const baseRef = useRef<THREE.Mesh>(null);
  const maskRef = useRef<THREE.Mesh>(null);
  const lsbRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.42) * 0.22;
      groupRef.current.rotation.x = Math.cos(t * 0.35) * 0.05;
    }

    const gap = stage === "extracting" ? 0.38 : stage === "success" ? 0.46 : 0.14;
    if (baseRef.current) {
      baseRef.current.position.z = THREE.MathUtils.lerp(baseRef.current.position.z, -gap, 0.08);
    }
    if (maskRef.current) {
      maskRef.current.position.z = THREE.MathUtils.lerp(maskRef.current.position.z, 0, 0.08);
    }
    if (lsbRef.current) {
      lsbRef.current.position.z = THREE.MathUtils.lerp(lsbRef.current.position.z, gap, 0.08);
    }
  });

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[4, 5, 5]} intensity={1.4} castShadow />
      <directionalLight position={[-3, 2, 2]} intensity={0.45} color="#2563EB" />

      <group ref={groupRef} position={[0, 0.12, 0]}>
        {/* Base carrier image */}
        <mesh ref={baseRef} position={[0, 0, -0.14]} castShadow receiveShadow>
          <planeGeometry args={[2.4, 1.58]} />
          {texture ? (
            <meshStandardMaterial map={texture} roughness={0.45} />
          ) : (
            <meshStandardMaterial color="#FFFFFF" roughness={0.55} />
          )}
        </mesh>

        {/* Channel separation plate */}
        <mesh ref={maskRef} position={[0, 0, 0]} castShadow>
          <boxGeometry args={[2.42, 1.6, 0.015]} />
          <meshStandardMaterial color="#111827" transparent opacity={0.14} roughness={0.5} />
        </mesh>

        {/* Extracted LSB payload plate */}
        <mesh ref={lsbRef} position={[0, 0, 0.14]} castShadow>
          <boxGeometry args={[2.42, 1.6, 0.02]} />
          <meshStandardMaterial
            color={stage === "error" ? "#111827" : "#2563EB"}
            transparent
            opacity={stage === "success" ? 0.36 : 0.24}
            roughness={0.35}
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

const LABELS: Record<RevealStage, string> = {
  idle: "Upload a stego PNG or BMP to inspect layer separation.",
  ready: "Stego file staged — enter passphrase and extract.",
  extracting: "Separating carrier layers and verifying container CRC32 / AES-GCM…",
  success: "Extraction verified — payload separated and decrypted.",
  error: "Extraction rejected — invalid passphrase or missing container.",
};

export function RevealStudio3D(props: RevealStudio3DProps) {
  const { effective3D, tabVisible } = useAppContext();

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Layer Separation Preview
        </h2>
        <span className="num inline-flex items-center gap-1.5 rounded-md border border-[var(--border-color)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
          {props.stage === "success" ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#2563EB]" />
          ) : props.stage === "error" ? (
            <AlertCircle className="h-3.5 w-3.5 text-[var(--text-primary)]" />
          ) : (
            <Unlock className="h-3.5 w-3.5 text-[#2563EB]" />
          )}
          {props.bits}b LSB
        </span>
      </div>

      {!props.stego ? (
        <div className="flex min-h-72 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-muted)] p-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)]">
            <ImageIcon className="h-5 w-5 text-[var(--text-secondary)]" />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)]">No stego image staged</p>
          <p className="mt-1 max-w-xs text-sm text-[var(--text-secondary)]">
            Upload a stego PNG or BMP on the left to visualize layer extraction.
          </p>
        </div>
      ) : effective3D === "fallback" ? (
        <div className="flex min-h-72 flex-1 flex-col items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] p-6 text-center">
          <Unlock className="mb-3 h-7 w-7 text-[#2563EB]" />
          <p className="text-sm font-medium text-[var(--text-primary)]">{LABELS[props.stage]}</p>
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
            <RevealLayersScene {...props} />
          </Canvas>
        </div>
      )}

      <p className="text-sm text-[var(--text-secondary)]">{LABELS[props.stage]}</p>
    </div>
  );
}
