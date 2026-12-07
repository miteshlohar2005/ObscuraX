import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useAppContext } from "../../context/AppContext";
import type { Effective3DMode, ThemeMode } from "../../context/AppContext";

/* -------------------------------------------------------------------------- */
/*  Deterministic 2D FBM noise for a realistic photographic monochrome texture */
/* -------------------------------------------------------------------------- */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm1(x: number, octaves = 5): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, i * 19.3);
    freq *= 2.05;
    amp *= 0.5;
  }
  return val;
}

function fbm2(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

interface LandscapeAssets {
  photoTexture: THREE.CanvasTexture;
  toneGridTexture: THREE.CanvasTexture;
  glassGridTexture: THREE.CanvasTexture;
  docTexture: THREE.CanvasTexture;
  pixelLuminance: Float32Array;
}

/**
 * Generates realistic monochrome/blue-tinted photographic landscape + layer textures
 * locally in browser canvas memory (no external network requests).
 */
function createSceneAssets(): LandscapeAssets {
  const W = 768;
  const H = 512;

  // 1. Realistic Alpine Lake Landscape (monochrome with subtle cool slate tone)
  const photoCanvas = document.createElement("canvas");
  photoCanvas.width = W;
  photoCanvas.height = H;
  const pCtx = photoCanvas.getContext("2d")!;
  const imgData = pCtx.createImageData(W, H);
  const px = imgData.data;

  const ridgeFar = new Float32Array(W);
  const ridgeMid = new Float32Array(W);
  const ridgeNear = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const nx = x / W;
    ridgeFar[x] = 0.30 + fbm1(nx * 3.8 + 1.2, 5) * 0.22;
    ridgeMid[x] = 0.42 + fbm1(nx * 5.1 + 7.4, 5) * 0.19;
    ridgeNear[x] = 0.54 + fbm1(nx * 6.5 + 13.1, 4) * 0.13;
  }

  const horizonY = Math.floor(H * 0.64);

  for (let y = 0; y < H; y++) {
    const ny = y / H;
    for (let x = 0; x < W; x++) {
      const nx = x / W;
      let lum = 0;

      if (y < horizonY) {
        // Sky with subtle cloud strata
        const cloud = fbm2(nx * 4.5 + 0.8, ny * 6.5 + 2.1, 4);
        lum = 236 - ny * 45 + (cloud - 0.5) * 34;

        // Sun-side directional atmospheric glow (top-right)
        const dx = nx - 0.78;
        const dy = ny - 0.18;
        const sunGlow = Math.exp(-(dx * dx * 8 + dy * dy * 14)) * 28;
        lum += sunGlow;

        // Far ridge with aerial perspective haze
        if (ny > (ridgeFar[x] ?? 0.5)) {
          const slope = ((ridgeFar[Math.min(W - 1, x + 2)] ?? 0) - (ridgeFar[Math.max(0, x - 2)] ?? 0)) * 35;
          const detail = fbm2(nx * 18, ny * 18, 3);
          lum = 148 + slope * 45 + (detail - 0.5) * 26;
        }
        // Mid ridge
        if (ny > (ridgeMid[x] ?? 0.6)) {
          const slope = ((ridgeMid[Math.min(W - 1, x + 2)] ?? 0) - (ridgeMid[Math.max(0, x - 2)] ?? 0)) * 45;
          const detail = fbm2(nx * 24 + 4, ny * 24, 4);
          lum = 92 + slope * 58 + (detail - 0.5) * 34;
        }
        // Near shoreline ridge / pine silhouette
        if (ny > (ridgeNear[x] ?? 0.65)) {
          const tex = fbm2(nx * 46, ny * 34, 3);
          lum = 36 + (tex - 0.5) * 24;
        }
      } else {
        // Reflective lake water mirroring the sky & mountains with horizontal ripples
        const dist = (y - horizonY) / (H - horizonY);
        const ripple = Math.sin(dist * 110 + fbm2(nx * 16, dist * 10, 2) * 5) * (1.2 + dist * 4);
        const mirrorY = Math.max(0, Math.min(horizonY - 1, Math.floor(horizonY - (y - horizonY) * 0.85 + ripple)));
        const mIdx = (mirrorY * W + x) * 4;
        const mirroredLum = px[mIdx] ?? 120;
        const waterShade = 0.84 - dist * 0.18;
        const rippleSheen = Math.cos(dist * 140 + nx * 18) * 6;
        lum = mirroredLum * waterShade + rippleSheen;
      }

      // Subtle photographic vignette + fine film grain
      const vx = nx - 0.5;
      const vy = ny - 0.5;
      const vig = 1 - (vx * vx + vy * vy) * 0.34;
      const grain = (hash2(x * 0.9, y * 0.9) - 0.5) * 5;
      const finalLum = Math.max(12, Math.min(248, lum * vig + grain));

      // Cool slate-monochrome palette (#111827 -> #FFFFFF tint, zero purple/green)
      const i = (y * W + x) * 4;
      px[i] = Math.round(finalLum * 0.96);
      px[i + 1] = Math.round(finalLum * 0.98);
      px[i + 2] = Math.min(255, Math.round(finalLum * 1.03));
      px[i + 3] = 255;
    }
  }
  pCtx.putImageData(imgData, 0, 0);

  // Sample 12 x 8 cell luminance for the 3D Pixel Matrix layer
  const cols = 12;
  const rows = 8;
  const pixelLuminance = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = Math.floor(((c + 0.5) / cols) * W);
      const sy = Math.floor(((rows - 1 - r + 0.5) / rows) * H);
      const idx = (sy * W + sx) * 4;
      pixelLuminance[r * cols + c] = (px[idx + 1] ?? 128) / 255;
    }
  }

  const photoTexture = new THREE.CanvasTexture(photoCanvas);
  photoTexture.colorSpace = THREE.SRGBColorSpace;
  photoTexture.anisotropy = 4;

  // 2. Tone / Luminance Filter Grid Texture (Layer 2)
  const toneCanvas = document.createElement("canvas");
  toneCanvas.width = 512;
  toneCanvas.height = 340;
  const tCtx = toneCanvas.getContext("2d")!;
  tCtx.fillStyle = "rgba(255, 255, 255, 0.85)";
  tCtx.fillRect(0, 0, 512, 340);
  tCtx.strokeStyle = "rgba(17, 24, 39, 0.22)";
  tCtx.lineWidth = 1.25;
  for (let i = 1; i < 12; i++) {
    const x = (i / 12) * 512;
    tCtx.beginPath();
    tCtx.moveTo(x, 0);
    tCtx.lineTo(x, 340);
    tCtx.stroke();
  }
  for (let j = 1; j < 8; j++) {
    const y = (j / 8) * 340;
    tCtx.beginPath();
    tCtx.moveTo(0, y);
    tCtx.lineTo(512, y);
    tCtx.stroke();
  }
  const toneGridTexture = new THREE.CanvasTexture(toneCanvas);
  toneGridTexture.colorSpace = THREE.SRGBColorSpace;

  // 3. Protective Glass Surface Texture (Layer 4)
  const glassCanvas = document.createElement("canvas");
  glassCanvas.width = 512;
  glassCanvas.height = 340;
  const gCtx = glassCanvas.getContext("2d")!;
  const sheen = gCtx.createLinearGradient(0, 0, 512, 340);
  sheen.addColorStop(0, "rgba(255,255,255,0.45)");
  sheen.addColorStop(0.45, "rgba(255,255,255,0.12)");
  sheen.addColorStop(1, "rgba(37,99,235,0.08)");
  gCtx.fillStyle = sheen;
  gCtx.fillRect(0, 0, 512, 340);
  gCtx.strokeStyle = "rgba(37, 99, 235, 0.35)";
  gCtx.lineWidth = 3;
  gCtx.strokeRect(10, 10, 492, 320);
  const glassGridTexture = new THREE.CanvasTexture(glassCanvas);
  glassGridTexture.colorSpace = THREE.SRGBColorSpace;

  // 4. Floating Binary Payload Document Texture
  const docCanvas = document.createElement("canvas");
  docCanvas.width = 320;
  docCanvas.height = 420;
  const dCtx = docCanvas.getContext("2d")!;
  dCtx.fillStyle = "#FFFFFF";
  dCtx.fillRect(0, 0, 320, 420);
  dCtx.strokeStyle = "#111827";
  dCtx.lineWidth = 4;
  dCtx.strokeRect(8, 8, 304, 404);
  // Header bar on document
  dCtx.fillStyle = "#111827";
  dCtx.fillRect(24, 24, 272, 16);
  dCtx.fillStyle = "#2563EB";
  dCtx.fillRect(24, 48, 120, 6);

  // Crisp binary lines printed onto the document surface
  dCtx.font = "bold 15px monospace";
  const rowsText = [
    "01001111 01100010",
    "01110011 01100011",
    "01110101 01110010",
    "01100001 01011000",
    "10101100 00110101",
    "11010010 01101110",
    "00111001 10100111",
    "01011010 11001001",
    "10010110 01110100",
    "01100101 01100111",
  ];
  rowsText.forEach((line, idx) => {
    const y = 84 + idx * 30;
    dCtx.fillStyle = idx % 3 === 1 ? "#2563EB" : "#111827";
    dCtx.fillText(line, 26, y);
  });
  const docTexture = new THREE.CanvasTexture(docCanvas);
  docTexture.colorSpace = THREE.SRGBColorSpace;
  docTexture.anisotropy = 4;

  return {
    photoTexture,
    toneGridTexture,
    glassGridTexture,
    docTexture,
    pixelLuminance,
  };
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createBeveledPlateGeometry(
  w: number,
  h: number,
  r: number,
  depth: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(createRoundedRectShape(w, h, r), {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.center();
  return geo;
}

function createTexturedRoundedPlane(w: number, h: number, r: number): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(createRoundedRectShape(w, h, r), 12);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

interface DataCubeSeed {
  startOffset: THREE.Vector3;
  targetIdx: number;
  targetPos: THREE.Vector3;
  arcHeight: number;
  delay: number;
}

const COLS = 12;
const ROWS = 8;
const LAYER_SPACING = [-1.05, -0.52, 0.0, 0.56, 1.08];
// Illustrative subset of pixels that highlight in Royal Blue during 7-9s
const HIGHLIGHT_CELLS = new Set<number>([
  14, 17, 21, 27, 30, 34, 40, 44, 51, 55, 62, 66, 74, 78, 86, 90,
]);

function ExplodedPixelScene({
  theme,
  quality,
  reducedMotion,
}: {
  theme: ThemeMode;
  quality: Exclude<Effective3DMode, "fallback">;
  reducedMotion: boolean;
}) {
  const assemblyRef = useRef<THREE.Group>(null);
  const layerGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const docGroupRef = useRef<THREE.Group>(null);
  const pixelMatrixRef = useRef<THREE.InstancedMesh>(null);
  const dataCubesRef = useRef<THREE.InstancedMesh>(null);
  const streamRefs = useRef<(THREE.Mesh | null)[]>([]);

  const pointer = useRef({ x: 0, y: 0 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const blueColor = useMemo(() => new THREE.Color("#2563EB"), []);

  // GSAP-driven timeline values (12s seamless loop)
  const tlState = useRef({
    separation: 0, // 0 = unified slab, 1 = 5 separated 3D layers
    docApproach: 0, // 0 = parked back, 1 = active beside pixel matrix
    cubeTravel: 0, // 0 = inside document, 1 = seated into pixel matrix
    cubeScale: 0, // 0 = hidden, 1 = visible data cubes
    streamOpacity: 0, // 0..0.42 curved data stream visibility
    pixelHighlight: 0, // 0..1 selected matrix cells highlight in Royal Blue
  });

  const cubeCount = quality === "high" ? 36 : 20;

  const {
    assets,
    backingPlateGeo,
    photoSlabGeo,
    photoFaceGeo,
    midSlabGeo,
    midFaceGeo,
    docSlabGeo,
    docFaceGeo,
    pixelCellGeo,
    dataCubeGeo,
    streamGeos,
    cubeSeeds,
  } = useMemo(() => {
    const a = createSceneAssets();

    const w = 2.7;
    const h = 1.8;
    const r = 0.12;

    const backSlab = createBeveledPlateGeometry(w + 0.12, h + 0.12, r + 0.02, 0.075, 0.016);
    const pSlab = createBeveledPlateGeometry(w, h, r, 0.045, 0.012);
    const pFace = createTexturedRoundedPlane(w - 0.02, h - 0.02, r - 0.01);
    const mSlab = createBeveledPlateGeometry(w, h, r, 0.036, 0.01);
    const mFace = createTexturedRoundedPlane(w - 0.02, h - 0.02, r - 0.01);

    const dSlab = createBeveledPlateGeometry(0.95, 1.25, 0.07, 0.04, 0.012);
    const dFace = createTexturedRoundedPlane(0.92, 1.22, 0.06);

    // Individual 3D pixel cell block in Layer 3 (12x8 grid)
    const pCell = createBeveledPlateGeometry(0.185, 0.185, 0.022, 0.042, 0.006);
    // Clearly visible Royal Blue data cube
    const dCube = createBeveledPlateGeometry(0.088, 0.088, 0.014, 0.088, 0.008);

    // 3 Smooth Bezier data stream paths from floating document toward Layer 3 pixel matrix
    const paths = [
      new THREE.CubicBezierCurve3(
        new THREE.Vector3(-1.75, 0.42, 0.88),
        new THREE.Vector3(-1.18, 0.68, 0.78),
        new THREE.Vector3(-0.55, 0.44, 0.56),
        new THREE.Vector3(-0.22, 0.25, 0.12),
      ),
      new THREE.CubicBezierCurve3(
        new THREE.Vector3(-1.75, 0.15, 0.88),
        new THREE.Vector3(-1.18, 0.34, 0.72),
        new THREE.Vector3(-0.55, 0.12, 0.48),
        new THREE.Vector3(0.08, -0.05, 0.12),
      ),
      new THREE.CubicBezierCurve3(
        new THREE.Vector3(-1.75, -0.14, 0.88),
        new THREE.Vector3(-1.18, -0.02, 0.74),
        new THREE.Vector3(-0.5, -0.25, 0.52),
        new THREE.Vector3(0.32, -0.32, 0.12),
      ),
    ];
    const sGeos = paths.map((curve) => new THREE.TubeGeometry(curve, 28, 0.012, 8, false));

    const highlightArr = Array.from(HIGHLIGHT_CELLS);
    const seeds: DataCubeSeed[] = [];
    for (let i = 0; i < cubeCount; i++) {
      const cellIdx = highlightArr[i % highlightArr.length]!;
      const col = cellIdx % COLS;
      const row = Math.floor(cellIdx / COLS);
      const tx = ((col - (COLS - 1) / 2) / COLS) * 2.42;
      const ty = ((row - (ROWS - 1) / 2) / ROWS) * 1.56;
      seeds.push({
        startOffset: new THREE.Vector3(
          ((i % 3) - 1) * 0.14,
          ((Math.floor(i / 3) % 4) - 1.5) * 0.18,
          0.08,
        ),
        targetIdx: cellIdx,
        targetPos: new THREE.Vector3(tx, ty, 0),
        arcHeight: 0.25 + (i % 4) * 0.08,
        delay: (i / cubeCount) * 0.34,
      });
    }

    return {
      assets: a,
      backingPlateGeo: backSlab,
      photoSlabGeo: pSlab,
      photoFaceGeo: pFace,
      midSlabGeo: mSlab,
      midFaceGeo: mFace,
      docSlabGeo: dSlab,
      docFaceGeo: dFace,
      pixelCellGeo: pCell,
      dataCubeGeo: dCube,
      streamGeos: sGeos,
      cubeSeeds: seeds,
    };
  }, [cubeCount]);

  useEffect(() => {
    return () => {
      assets.photoTexture.dispose();
      assets.toneGridTexture.dispose();
      assets.glassGridTexture.dispose();
      assets.docTexture.dispose();
      backingPlateGeo.dispose();
      photoSlabGeo.dispose();
      photoFaceGeo.dispose();
      midSlabGeo.dispose();
      midFaceGeo.dispose();
      docSlabGeo.dispose();
      docFaceGeo.dispose();
      pixelCellGeo.dispose();
      dataCubeGeo.dispose();
      streamGeos.forEach((g) => g.dispose());
    };
  }, [
    assets,
    backingPlateGeo,
    photoSlabGeo,
    photoFaceGeo,
    midSlabGeo,
    midFaceGeo,
    docSlabGeo,
    docFaceGeo,
    pixelCellGeo,
    dataCubeGeo,
    streamGeos,
  ]);

  // Smooth mouse parallax tracking
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // 12-second continuous GSAP timeline
  useEffect(() => {
    const st = tlState.current;
    if (reducedMotion) {
      st.separation = 0.85;
      st.docApproach = 1;
      st.cubeTravel = 0.65;
      st.cubeScale = 1;
      st.streamOpacity = 0.35;
      st.pixelHighlight = 0.85;
      return;
    }

    st.separation = 0;
    st.docApproach = 0;
    st.cubeTravel = 0;
    st.cubeScale = 0;
    st.streamOpacity = 0;
    st.pixelHighlight = 0;

    const tl = gsap.timeline({ repeat: -1 });

    // 0-2s: Cover image floats gently while binary document approaches
    tl.to(st, { docApproach: 1, duration: 1.9, ease: "power2.out" }, 0.1)
      // 2-4s: Image separates into five distinct 3D layers
      .to(st, { separation: 1, duration: 2.0, ease: "power2.inOut" }, 2.0)
      // 4-7s: Royal-blue data cubes & streams flow from document to pixel matrix
      .to(st, { cubeScale: 1, streamOpacity: 0.45, duration: 0.45, ease: "power2.out" }, 3.9)
      .to(st, { cubeTravel: 1, duration: 2.7, ease: "power2.inOut" }, 4.0)
      .to(st, { streamOpacity: 0, cubeScale: 0, duration: 0.55, ease: "power2.in" }, 6.6)
      // 7-9s: Pixel matrix highlights selected illustrative pixels
      .to(st, { pixelHighlight: 1, duration: 0.75, ease: "power2.out" }, 6.9)
      .to(st, { pixelHighlight: 0, duration: 0.85, ease: "power2.inOut" }, 8.15)
      // 9-11s: Separated layers smoothly merge into original-looking image
      .to(st, { separation: 0, duration: 2.0, ease: "power2.inOut" }, 9.0)
      .to(st, { docApproach: 0, duration: 1.6, ease: "power2.inOut" }, 9.2)
      // 11-12s: Reset travel cleanly while cubes are hidden for seamless next cycle
      .set(st, { cubeTravel: 0 }, 11.1)
      .to(st, { duration: 0.9 }, 11.1);

    return () => {
      tl.kill();
    };
  }, [reducedMotion]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const st = tlState.current;

    // Gentle continuous float + cursor-responsive parallax (never interrupts loop)
    if (assemblyRef.current) {
      const floatY = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.06;
      const idleRotY = reducedMotion ? 0 : Math.sin(t * 0.32) * 0.05;
      const idleRotX = reducedMotion ? 0 : Math.cos(t * 0.28) * 0.025;

      assemblyRef.current.position.y = THREE.MathUtils.lerp(
        assemblyRef.current.position.y,
        0.15 + floatY,
        0.08,
      );
      assemblyRef.current.rotation.y = THREE.MathUtils.lerp(
        assemblyRef.current.rotation.y,
        idleRotY + pointer.current.x * 0.16,
        0.06,
      );
      assemblyRef.current.rotation.x = THREE.MathUtils.lerp(
        assemblyRef.current.rotation.x,
        idleRotX - pointer.current.y * 0.1,
        0.06,
      );
    }

    // Position the 5 exploded layers along Z
    for (let i = 0; i < 5; i++) {
      const grp = layerGroupRefs.current[i];
      if (!grp) continue;
      // When merged (separation=0), tight physical sandwich; when exploded, wide clear spacing
      const mergedZ = (i - 2) * 0.014;
      const explodedZ = LAYER_SPACING[i] ?? 0;
      grp.position.z = THREE.MathUtils.lerp(mergedZ, explodedZ, st.separation);
    }

    // Position the floating Binary Document (approaches front-left during 0-2s)
    const docPos = new THREE.Vector3(
      THREE.MathUtils.lerp(-2.35, -1.75, st.docApproach),
      THREE.MathUtils.lerp(0.55, 0.12, st.docApproach) +
        (reducedMotion ? 0 : Math.sin(t * 1.2 + 1) * 0.045),
      THREE.MathUtils.lerp(0.42, 0.88, st.docApproach),
    );
    if (docGroupRef.current) {
      docGroupRef.current.position.copy(docPos);
      docGroupRef.current.rotation.y = THREE.MathUtils.lerp(0.45, 0.32, st.docApproach);
      docGroupRef.current.rotation.x = -0.06;
      docGroupRef.current.scale.setScalar(THREE.MathUtils.lerp(0.76, 1.0, st.docApproach));
    }

    // Update 3D Pixel Matrix (Layer 3) — 96 individual beveled tiles
    if (pixelMatrixRef.current) {
      const layer3Z = (LAYER_SPACING[3] ?? 0.56) * st.separation;
      const matVisible = st.separation;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const idx = r * COLS + c;
          const x = ((c - (COLS - 1) / 2) / COLS) * 2.42;
          const y = ((r - (ROWS - 1) / 2) / ROWS) * 1.56;
          const isHighlighted = HIGHLIGHT_CELLS.has(idx);
          const popZ = isHighlighted ? st.pixelHighlight * 0.14 : 0;

          dummy.position.set(x, y, popZ);
          dummy.rotation.set(0, 0, 0);
          // Scale smoothly down when layers merge completely into the flat photo
          const cellScale = THREE.MathUtils.lerp(0.001, 1.0, Math.min(1, matVisible * 1.6));
          dummy.scale.set(cellScale, cellScale, cellScale);
          dummy.updateMatrix();
          pixelMatrixRef.current.setMatrixAt(idx, dummy.matrix);

          const lum = assets.pixelLuminance[idx] ?? 0.5;
          tmpColor.setRGB(lum * 0.94, lum * 0.96, Math.min(1, lum * 1.02));
          if (isHighlighted && st.pixelHighlight > 0.01) {
            tmpColor.lerp(blueColor, st.pixelHighlight * 0.92);
          }
          pixelMatrixRef.current.setColorAt(idx, tmpColor);
        }
      }
      pixelMatrixRef.current.position.z = 0.025;
      pixelMatrixRef.current.instanceMatrix.needsUpdate = true;
      if (pixelMatrixRef.current.instanceColor) {
        pixelMatrixRef.current.instanceColor.needsUpdate = true;
      }
      void layer3Z;
    }

    // Update animated Royal Blue Data Streams
    for (let i = 0; i < streamRefs.current.length; i++) {
      const m = streamRefs.current[i];
      if (!m) continue;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = st.streamOpacity;
      m.visible = st.streamOpacity > 0.01;
    }

    // Update Instanced Royal Blue 3D Data Cubes moving from document to pixel matrix
    if (dataCubesRef.current) {
      const layer3Z = (LAYER_SPACING[3] ?? 0.56) * st.separation;
      for (let i = 0; i < cubeSeeds.length; i++) {
        const seed = cubeSeeds[i]!;
        const localT = THREE.MathUtils.clamp(
          (st.cubeTravel - seed.delay) / (1 - seed.delay),
          0,
          1,
        );
        const eased = localT * localT * (3 - 2 * localT);
        const start = docPos.clone().add(seed.startOffset);
        const end = new THREE.Vector3(seed.targetPos.x, seed.targetPos.y, layer3Z + 0.06);

        const pos = start.lerp(end, eased);
        pos.y += Math.sin(eased * Math.PI) * seed.arcHeight;
        pos.z += Math.sin(eased * Math.PI) * 0.18;

        dummy.position.copy(pos);
        dummy.rotation.set(eased * Math.PI, eased * Math.PI * 1.2, 0);
        dummy.scale.setScalar(st.cubeScale);
        dummy.updateMatrix();
        dataCubesRef.current.setMatrixAt(i, dummy.matrix);
      }
      dataCubesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const charcoal = theme === "light" ? "#111827" : "#FFFFFF";

  return (
    <>
      <ambientLight intensity={theme === "light" ? 0.92 : 0.75} />
      <directionalLight
        position={[5, 7, 6]}
        intensity={1.55}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-5, 3, -2]} intensity={0.55} color="#2563EB" />
      <directionalLight position={[0, -3, 4]} intensity={0.3} />

      <group ref={assemblyRef} position={[-0.15, 0.15, 0]}>
        {/* LAYER 0: Matte Charcoal Structural Backing Slab */}
        <group
          ref={(el) => {
            layerGroupRefs.current[0] = el;
          }}
        >
          <mesh geometry={backingPlateGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color={charcoal}
              roughness={0.45}
              metalness={0.18}
              clearcoat={0.25}
              clearcoatRoughness={0.4}
            />
          </mesh>
        </group>

        {/* LAYER 1: Realistic Monochrome Landscape Cover Plate */}
        <group
          ref={(el) => {
            layerGroupRefs.current[1] = el;
          }}
        >
          <mesh geometry={photoSlabGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#FFFFFF"
              roughness={0.35}
              metalness={0.05}
              clearcoat={0.4}
            />
          </mesh>
          <mesh geometry={photoFaceGeo} position={[0, 0, 0.036]} receiveShadow>
            <meshPhysicalMaterial
              map={assets.photoTexture}
              roughness={0.32}
              metalness={0.04}
              clearcoat={0.35}
            />
          </mesh>
        </group>

        {/* LAYER 2: Tone / Luminance Decomposition Plane */}
        <group
          ref={(el) => {
            layerGroupRefs.current[2] = el;
          }}
        >
          <mesh geometry={midSlabGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#FFFFFF"
              transparent
              opacity={0.56}
              roughness={0.16}
              metalness={0.05}
              clearcoat={0.85}
            />
          </mesh>
          <mesh geometry={midFaceGeo} position={[0, 0, 0.029]}>
            <meshStandardMaterial
              map={assets.toneGridTexture}
              transparent
              opacity={0.72}
              roughness={0.25}
            />
          </mesh>
        </group>

        {/* LAYER 3: 3D Pixel Matrix Grid Layer */}
        <group
          ref={(el) => {
            layerGroupRefs.current[3] = el;
          }}
        >
          <mesh geometry={midSlabGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#FFFFFF"
              transparent
              opacity={0.46}
              roughness={0.15}
              clearcoat={0.9}
            />
          </mesh>
          <instancedMesh
            ref={pixelMatrixRef}
            args={[pixelCellGeo, undefined, COLS * ROWS]}
            castShadow
            receiveShadow
          >
            <meshPhysicalMaterial roughness={0.28} metalness={0.08} clearcoat={0.4} />
          </instancedMesh>
        </group>

        {/* LAYER 4: Frosted Protective Front Surface */}
        <group
          ref={(el) => {
            layerGroupRefs.current[4] = el;
          }}
        >
          <mesh geometry={midSlabGeo} castShadow>
            <meshPhysicalMaterial
              color="#FFFFFF"
              transparent
              opacity={0.36}
              roughness={0.12}
              metalness={0.04}
              clearcoat={1.0}
              clearcoatRoughness={0.1}
            />
          </mesh>
          <mesh geometry={midFaceGeo} position={[0, 0, 0.029]}>
            <meshStandardMaterial
              map={assets.glassGridTexture}
              transparent
              opacity={0.55}
              roughness={0.15}
            />
          </mesh>
        </group>

        {/* Floating Binary Document */}
        <group ref={docGroupRef}>
          <mesh geometry={docSlabGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#FFFFFF"
              roughness={0.35}
              metalness={0.06}
              clearcoat={0.35}
            />
          </mesh>
          <mesh geometry={docFaceGeo} position={[0, 0, 0.033]}>
            <meshStandardMaterial map={assets.docTexture} roughness={0.42} />
          </mesh>
        </group>

        {/* Smooth Curved Royal-Blue Data Streams */}
        {streamGeos.map((geo, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              streamRefs.current[idx] = el;
            }}
            geometry={geo}
            visible={false}
          >
            <meshBasicMaterial color="#2563EB" transparent opacity={0} />
          </mesh>
        ))}

        {/* Instanced Royal Blue 3D Data Cubes */}
        <instancedMesh
          ref={dataCubesRef}
          args={[dataCubeGeo, undefined, cubeCount]}
          castShadow
        >
          <meshPhysicalMaterial
            color="#2563EB"
            roughness={0.24}
            metalness={0.22}
            clearcoat={0.6}
          />
        </instancedMesh>
      </group>

      {/* Soft Contact Shadows beneath the assembly */}
      <ContactShadows
        position={[-0.2, -1.55, 0]}
        opacity={theme === "light" ? 0.24 : 0.45}
        scale={7.6}
        blur={2.4}
        far={3.8}
        color="#111827"
      />
    </>
  );
}

export default function HeroPixelLayers3D() {
  const { theme, effective3D, reducedMotion, tabVisible } = useAppContext();

  if (effective3D === "fallback") {
    return (
      <div className="flex h-[360px] w-full items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-muted)] p-6 sm:h-[440px] lg:h-[540px]">
        <svg
          viewBox="0 0 320 220"
          className="h-56 w-auto"
          role="img"
          aria-label="Exploded 3D pixel layers steganography diagram"
        >
          <rect x="42" y="34" width="160" height="110" rx="10" fill="#111827" />
          <rect x="64" y="48" width="160" height="110" rx="10" fill="#FFFFFF" stroke="#111827" />
          <rect
            x="86"
            y="62"
            width="160"
            height="110"
            rx="10"
            fill="#FFFFFF"
            fillOpacity="0.88"
            stroke="#2563EB"
          />
          <rect x="116" y="88" width="14" height="14" rx="2" fill="#2563EB" />
          <rect x="142" y="108" width="14" height="14" rx="2" fill="#2563EB" />
          <rect x="172" y="96" width="14" height="14" rx="2" fill="#2563EB" />
          <rect
            x="108"
            y="76"
            width="160"
            height="110"
            rx="10"
            fill="#FFFFFF"
            fillOpacity="0.45"
            stroke="#111827"
            strokeOpacity="0.35"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="relative h-[360px] w-full sm:h-[440px] lg:h-[540px] xl:h-[580px]">
      {/* Isometric perspective: ~38° horizontal azimuth, ~13° vertical elevation */}
      <Canvas
        shadows
        dpr={[1, effective3D === "high" ? 1.5 : 1]}
        camera={{ position: [4.2, 1.55, 5.4], fov: 38 }}
        onCreated={({ camera }) => {
          camera.lookAt(-0.32, 0.06, 0.08);
        }}
        frameloop={tabVisible ? "always" : "never"}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ExplodedPixelScene theme={theme} quality={effective3D} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
