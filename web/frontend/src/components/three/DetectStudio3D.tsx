import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Radar, ShieldAlert, ShieldCheck } from "lucide-react";
import { useRef } from "react";
import * as THREE from "three";
import type { Verdict } from "../../api";
import { useAppContext } from "../../context/AppContext";
import { useBlobTexture } from "./useBlobTexture";

export type DetectStage = "idle" | "ready" | "scanning" | "complete" | "error";

interface DetectStudio3DProps {
  suspect: File | null;
  stage: DetectStage;
  verdict: Verdict | null;
}

function DetectInspectionScene({ suspect, stage, verdict }: DetectStudio3DProps) {
  const texture = useBlobTexture(suspect);
  const groupRef = useRef<THREE.Group>(null);
  const scanBarRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.35) * 0.18;
      groupRef.current.rotation.x = Math.cos(t * 0.3) * 0.04;
    }
    if (scanBarRef.current) {
      if (stage === "scanning") {
        scanBarRef.current.position.y = Math.sin(t * 3.0) * 0.72;
        scanBarRef.current.visible = true;
      } else {
        scanBarRef.current.visible = false;
      }
    }
  });

  const frameColor = verdict === "likely-stego" ? "#111827" : "#2563EB";

  return (
    <>
      <ambientLight intensity={0.95} />
      <directionalLight position={[4, 5, 5]} intensity={1.4} castShadow />
      <directionalLight position={[-3, 2, 2]} intensity={0.45} color="#2563EB" />

      <group ref={groupRef} position={[0, 0.1, 0]}>
        <mesh position={[0, 0, -0.04]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 1.72, 0.04]} />
          <meshStandardMaterial color={frameColor} roughness={0.45} metalness={0.12} />
        </mesh>

        <mesh position={[0, 0, -0.01]} castShadow receiveShadow>
          <planeGeometry args={[2.5, 1.62]} />
          {texture ? (
            <meshStandardMaterial map={texture} roughness={0.45} />
          ) : (
            <meshStandardMaterial color="#FFFFFF" roughness={0.55} />
          )}
        </mesh>

        {/* Minimal optical scan beam active only during backend analysis */}
        <mesh ref={scanBarRef} position={[0, 0, 0.06]} visible={false}>
          <boxGeometry args={[2.58, 0.035, 0.06]} />
          <meshStandardMaterial color="#2563EB" roughness={0.25} />
        </mesh>
      </group>

      <ContactShadows
        position={[0, -1.12, 0]}
        opacity={0.22}
        scale={5.5}
        blur={2.4}
        far={3}
        color="#111827"
      />
    </>
  );
}

export function DetectStudio3D({ suspect, stage, verdict }: DetectStudio3DProps) {
  const { effective3D, tabVisible } = useAppContext();

  const statusLabel =
    stage === "scanning"
      ? "Running RS analysis, sample-pairs, chi-square, carving, entropy, and PNG text checks…"
      : verdict === "likely-stego"
        ? "Flagged: statistical or structural steganographic evidence detected."
        : verdict === "suspicious"
          ? "Suspicious anomaly score — review individual detector evidence below."
          : verdict === "clean"
            ? "Clean: no statistical or structural evidence detected (subject to detection floor)."
            : "Suspect image staged — click Run Forensic Scan to analyze.";

  if (!suspect) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          3D Specimen Inspection
        </h2>
        <span className="num inline-flex items-center gap-1.5 rounded-md border border-[var(--border-color)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
          {verdict === "clean" ? (
            <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
          ) : verdict ? (
            <ShieldAlert className="h-3.5 w-3.5 text-[var(--text-primary)]" />
          ) : (
            <Radar className="h-3.5 w-3.5 text-[#2563EB]" />
          )}
          {verdict ? verdict : stage}
        </span>
      </div>

      {effective3D === "fallback" ? (
        <div className="flex h-56 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] p-5 text-center">
          <p className="text-sm text-[var(--text-secondary)]">{statusLabel}</p>
        </div>
      ) : (
        <div className="relative h-64 w-full overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)]">
          <Canvas
            shadows
            dpr={[1, effective3D === "high" ? 1.5 : 1]}
            camera={{ position: [0, 0.12, 3.9], fov: 40 }}
            frameloop={tabVisible ? "always" : "never"}
            gl={{ antialias: true, alpha: true }}
          >
            <DetectInspectionScene suspect={suspect} stage={stage} verdict={verdict} />
          </Canvas>
        </div>
      )}

      <p className="text-sm text-[var(--text-secondary)]">{statusLabel}</p>
    </div>
  );
}
