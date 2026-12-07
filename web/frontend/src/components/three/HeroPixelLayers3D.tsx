import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useAppContext } from "../../context/AppContext";
import type { Effective3DMode, ThemeMode } from "../../context/AppContext";

/* -------------------------------------------------------------------------- */
/*  Deterministic multi-octave FBM noise for monochrome landscape photography */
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
    val += amp * noise2(x * freq, i * 23.7);
    freq *= 2.04;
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
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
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

function createBeveledGeometry(
  w: number,
  h: number,
  r: number,
  depth: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(createRoundedRectShape(w, h, r), {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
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

interface LandscapeBundle {
  photoTexture: THREE.CanvasTexture;
  docTexture: THREE.CanvasTexture;
  cellRgb: Float32Array; // 3 * cols * rows normalized RGB sampled from photo
}

/**
 * Generates a realistic monochrome mountain-and-lake photographic texture
 * and samples exact per-cell colors for the 3D pixel matrix.
 */
function createLandscapeBundle(cols: number, rows: number): LandscapeBundle {
  const W = 768;
  const H = 576; // exact 4:3 matching 32:24

  const photoCanvas = document.createElement("canvas");
  photoCanvas.width = W;
  photoCanvas.height = H;
  const pCtx = photoCanvas.getContext("2d")!;
  const img = pCtx.createImageData(W, H);
  const px = img.data;

  const ridgeFar = new Float32Array(W);
  const ridgeMid = new Float32Array(W);
  const ridgeNear = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const nx = x / W;
    ridgeFar[x] = 0.27 + fbm1(nx * 3.4 + 0.9, 5) * 0.23;
    ridgeMid[x] = 0.41 + fbm1(nx * 4.8 + 5.7, 5) * 0.19;
    ridgeNear[x] = 0.55 + fbm1(nx * 6.2 + 11.4, 4) * 0.12;
  }

  const horizonY = Math.floor(H * 0.65);

  for (let y = 0; y < H; y++) {
    const ny = y / H;
    for (let x = 0; x < W; x++) {
      const nx = x / W;
      let lum = 0;

      if (y < horizonY) {
        const cloud = fbm2(nx * 4.2 + 0.5, ny * 6.0 + 1.8, 4);
        lum = 238 - ny * 42 + (cloud - 0.5) * 32;

        // Atmospheric directional sun light (upper-right)
        const dx = nx - 0.76;
        const dy = ny - 0.18;
        lum += Math.exp(-(dx * dx * 7 + dy * dy * 13)) * 24;

        // Far snow-dusted ridge
        if (ny > (ridgeFar[x] ?? 0.4)) {
          const slope =
            ((ridgeFar[Math.min(W - 1, x + 2)] ?? 0) -
              (ridgeFar[Math.max(0, x - 2)] ?? 0)) *
            42;
          const crag = fbm2(nx * 20, ny * 20, 4);
          lum = 154 + slope * 50 + (crag - 0.5) * 32;
        }

        // Mid alpine massif
        if (ny > (ridgeMid[x] ?? 0.55)) {
          const slope =
            ((ridgeMid[Math.min(W - 1, x + 2)] ?? 0) -
              (ridgeMid[Math.max(0, x - 2)] ?? 0)) *
            52;
          const crag = fbm2(nx * 28 + 3.2, ny * 28, 4);
          lum = 92 + slope * 62 + (crag - 0.5) * 36;
        }

        // Near shoreline ridge
        if (ny > (ridgeNear[x] ?? 0.65)) {
          const detail = fbm2(nx * 44, ny * 36, 3);
          lum = 34 + (detail - 0.5) * 22;
        }
      } else {
        // Still alpine lake water reflection with subtle horizontal ripples
        const dist = (y - horizonY) / (H - horizonY);
        const ripple =
          Math.sin(dist * 105 + fbm2(nx * 15, dist * 9, 2) * 4.5) * (1.0 + dist * 3.8);
        const mirrorY = Math.max(
          0,
          Math.min(horizonY - 1, Math.floor(horizonY - (y - horizonY) * 0.85 + ripple)),
        );
        const mIdx = (mirrorY * W + x) * 4;
        const mirrored = px[mIdx + 1] ?? 120;
        const sheen = Math.cos(dist * 135 + nx * 16) * 5;
        lum = mirrored * (0.85 - dist * 0.16) + sheen;
      }

      const vx = nx - 0.5;
      const vy = ny - 0.5;
      const vig = 1 - (vx * vx + vy * vy) * 0.28;
      const grain = (hash2(x * 0.85, y * 0.85) - 0.5) * 4;
      const val = Math.max(17, Math.min(250, Math.round(lum * vig + grain)));

      // Pure charcoal-to-white monochrome
      const i = (y * W + x) * 4;
      px[i] = val;
      px[i + 1] = val;
      px[i + 2] = val;
      px[i + 3] = 255;
    }
  }
  pCtx.putImageData(img, 0, 0);

  // Sample exact average color for each 3D pixel cell in the (cols x rows) matrix
  const cellRgb = new Float32Array(cols * rows * 3);
  const cellW = W / cols;
  const cellH = H / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const startX = Math.floor(c * cellW);
      const startY = Math.floor((rows - 1 - r) * cellH);
      const endX = Math.min(W, Math.ceil((c + 1) * cellW));
      const endY = Math.min(H, Math.ceil((rows - r) * cellH));
      let sum = 0;
      let count = 0;
      for (let sy = startY; sy < endY; sy += 2) {
        for (let sx = startX; sx < endX; sx += 2) {
          sum += px[(sy * W + sx) * 4] ?? 128;
          count++;
        }
      }
      const avg = count > 0 ? sum / (count * 255) : 0.5;
      const outIdx = (r * cols + c) * 3;
      cellRgb[outIdx] = avg;
      cellRgb[outIdx + 1] = avg;
      cellRgb[outIdx + 2] = avg;
    }
  }

  const photoTexture = new THREE.CanvasTexture(photoCanvas);
  photoTexture.colorSpace = THREE.SRGBColorSpace;
  photoTexture.anisotropy = 4;

  // Floating illustrative binary document texture
  const docCanvas = document.createElement("canvas");
  docCanvas.width = 280;
  docCanvas.height = 360;
  const dCtx = docCanvas.getContext("2d")!;
  dCtx.fillStyle = "#FFFFFF";
  dCtx.fillRect(0, 0, 280, 360);
  dCtx.strokeStyle = "#111827";
  dCtx.lineWidth = 4;
  dCtx.strokeRect(8, 8, 264, 344);
  dCtx.fillStyle = "#111827";
  dCtx.fillRect(22, 24, 236, 12);
  dCtx.fillStyle = "#2563EB";
  dCtx.fillRect(22, 44, 96, 5);

  dCtx.font = "bold 14px monospace";
  const binaryLines = [
    "01001111 01100010",
    "01110011 01100011",
    "01110101 01110010",
    "01100001 01011000",
    "10110100 01001101",
    "01101100 01110011",
    "01100010 00101101",
    "10010110 01100101",
    "01101101 01100010",
  ];
  binaryLines.forEach((line, idx) => {
    dCtx.fillStyle = idx % 2 === 0 ? "#111827" : "#2563EB";
    dCtx.fillText(line, 24, 78 + idx * 28);
  });

  const docTexture = new THREE.CanvasTexture(docCanvas);
  docTexture.colorSpace = THREE.SRGBColorSpace;
  docTexture.anisotropy = 4;

  return { photoTexture, docTexture, cellRgb };
}

interface BinaryParticleSeed {
  startOffset: THREE.Vector3;
  targetCellIdx: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  arc: number;
  delay: number;
  isTall: boolean;
}

interface PixelMeta {
  x: number;
  y: number;
  lum: number;
  depthOffset: number;
  spreadX: number;
  spreadY: number;
  targetOrder: number; // -1 if not an illustrative LSB embed target
}

function buildSelectedIndices(cols: number, rows: number, count: number): number[] {
  const chosen: number[] = [];
  const total = cols * rows;
  const stride = Math.floor(total / count);
  for (let i = 0; i < count; i++) {
    const idx = (i * stride + ((i * 7) % 11)) % total;
    if (!chosen.includes(idx)) chosen.push(idx);
  }
  return chosen;
}

function LSBSteganographyScene({
  theme,
  quality,
  reducedMotion,
}: {
  theme: ThemeMode;
  quality: Exclude<Effective3DMode, "fallback">;
  reducedMotion: boolean;
}) {
  const cols = quality === "high" ? 32 : 24;
  const rows = quality === "high" ? 24 : 18;
  const totalPixels = cols * rows;
  const particleCount = quality === "high" ? 44 : 24;

  const assemblyRef = useRef<THREE.Group>(null);
  const photoCoverRef = useRef<THREE.Mesh>(null);
  const backingFrameRef = useRef<THREE.Mesh>(null);
  const pixelInstancedRef = useRef<THREE.InstancedMesh>(null);
  const docGroupRef = useRef<THREE.Group>(null);
  const particlesInstancedRef = useRef<THREE.InstancedMesh>(null);
  const scanLineRef = useRef<THREE.Mesh>(null);

  const pointer = useRef({ x: 0, y: 0 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const royalBlue = useMemo(() => new THREE.Color("#2563EB"), []);

  // GSAP 14-second continuous timeline parameters
  const tlState = useRef({
    coverFaceOpacity: 1, // 1 = seamless photo surface, 0 = revealed 3D pixel blocks
    deconstruct: 0, // 0 = flush aligned image, 1 = expanded 3D pixel matrix
    docPresence: 0, // 0 = hidden/receded, 1 = floating beside image
    particleProgress: 0, // 0 = at document, 1 = arrived at selected pixel blocks
    particleAlpha: 0, // 0 = hidden, 1 = visible binary particles
    lsbHighlight: 0, // 0..1 brief highlight on target pixels as bits embed
    scanActive: 0, // 0 = inactive, 1 = scanning bar visible
    scanX: -1.55, // sweeps -1.55 -> +1.55 across reconstructed photo
  });

  const width = 2.88;
  const height = 2.16;

  const {
    bundle,
    pixelGeo,
    photoPlaneGeo,
    backingSlabGeo,
    docSlabGeo,
    docPlaneGeo,
    binaryBitGeo,
    scanLineGeo,
    pixelMeta,
    particleSeeds,
  } = useMemo(() => {
    const b = createLandscapeBundle(cols, rows);
    const cellW = width / cols;
    const cellH = height / rows;

    // Individual 3D pixel block geometry with beveled edges & realistic depth
    const pGeo = createBeveledGeometry(cellW * 0.96, cellH * 0.96, cellW * 0.14, 0.095, 0.007);
    const faceGeo = createTexturedRoundedPlane(width, height, 0.08);
    const backGeo = createBeveledGeometry(width + 0.14, height + 0.14, 0.11, 0.06, 0.014);

    const dSlab = createBeveledGeometry(0.86, 1.12, 0.06, 0.036, 0.01);
    const dPlane = createTexturedRoundedPlane(0.83, 1.09, 0.05);
    const bitGeo = createBeveledGeometry(0.058, 0.058, 0.01, 0.058, 0.006);
    const sLine = new THREE.BoxGeometry(0.026, height + 0.12, 0.055);

    const selected = buildSelectedIndices(cols, rows, particleCount);
    const selectedOrderMap = new Map<number, number>();
    selected.forEach((idx, order) => selectedOrderMap.set(idx, order));

    const meta: PixelMeta[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const x = (c - (cols - 1) / 2) * cellW;
        const y = (r - (rows - 1) / 2) * cellH;
        const lum = b.cellRgb[idx * 3] ?? 0.5;
        // Organic 3D relief depth proportional to luminance + subtle wave
        const depthOffset =
          (1 - lum) * 0.34 + Math.sin(c * 0.38 + r * 0.28) * 0.14 + (hash2(c, r) - 0.5) * 0.12;
        meta.push({
          x,
          y,
          lum,
          depthOffset,
          spreadX: x * 0.16,
          spreadY: y * 0.16,
          targetOrder: selectedOrderMap.get(idx) ?? -1,
        });
      }
    }

    const seeds: BinaryParticleSeed[] = selected.map((cellIdx, i) => {
      const m = meta[cellIdx]!;
      return {
        startOffset: new THREE.Vector3(
          ((i % 3) - 1) * 0.12,
          ((Math.floor(i / 3) % 4) - 1.5) * 0.16,
          0.08,
        ),
        targetCellIdx: cellIdx,
        targetX: m.x + m.spreadX,
        targetY: m.y + m.spreadY,
        targetZ: m.depthOffset + 0.06,
        arc: 0.22 + (i % 5) * 0.06,
        delay: (i / selected.length) * 0.36,
        isTall: i % 2 === 0,
      };
    });

    return {
      bundle: b,
      pixelGeo: pGeo,
      photoPlaneGeo: faceGeo,
      backingSlabGeo: backGeo,
      docSlabGeo: dSlab,
      docPlaneGeo: dPlane,
      binaryBitGeo: bitGeo,
      scanLineGeo: sLine,
      pixelMeta: meta,
      particleSeeds: seeds,
    };
  }, [cols, rows, particleCount]);

  useEffect(() => {
    if (!pixelInstancedRef.current) return;
    for (let i = 0; i < totalPixels; i++) {
      const lum = pixelMeta[i]?.lum ?? 0.5;
      tmpColor.setRGB(lum, lum, lum);
      pixelInstancedRef.current.setColorAt(i, tmpColor);
    }
    if (pixelInstancedRef.current.instanceColor) {
      pixelInstancedRef.current.instanceColor.needsUpdate = true;
    }
  }, [totalPixels, pixelMeta, tmpColor]);

  useEffect(() => {
    return () => {
      bundle.photoTexture.dispose();
      bundle.docTexture.dispose();
      pixelGeo.dispose();
      photoPlaneGeo.dispose();
      backingSlabGeo.dispose();
      docSlabGeo.dispose();
      docPlaneGeo.dispose();
      binaryBitGeo.dispose();
      scanLineGeo.dispose();
    };
  }, [
    bundle,
    pixelGeo,
    photoPlaneGeo,
    backingSlabGeo,
    docSlabGeo,
    docPlaneGeo,
    binaryBitGeo,
    scanLineGeo,
  ]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Seamless 14-second GSAP animation loop covering Phases 1–5
  useEffect(() => {
    const st = tlState.current;
    if (reducedMotion) {
      st.coverFaceOpacity = 0;
      st.deconstruct = 0.72;
      st.docPresence = 1;
      st.particleProgress = 0.65;
      st.particleAlpha = 1;
      st.lsbHighlight = 0.85;
      st.scanActive = 0;
      return;
    }

    st.coverFaceOpacity = 1;
    st.deconstruct = 0;
    st.docPresence = 0;
    st.particleProgress = 0;
    st.particleAlpha = 0;
    st.lsbHighlight = 0;
    st.scanActive = 0;
    st.scanX = -1.52;

    const tl = gsap.timeline({ repeat: -1 });

    // Phase 1 (0–2s): Cover Image — realistic floating photograph
    tl.to(st, { duration: 1.8, coverFaceOpacity: 1, deconstruct: 0 }, 0)
      // Phase 2 (2–5s): Pixel Deconstruction — image separates into 32x24 3D pixel blocks
      .to(
        st,
        {
          coverFaceOpacity: 0,
          duration: 0.75,
          ease: "power2.out",
        },
        2.0,
      )
      .to(
        st,
        {
          deconstruct: 1,
          duration: 2.8,
          ease: "power2.inOut",
        },
        2.0,
      )
      // Phase 3 (5–8s): Secret Data Embedding — document appears & binary bits travel to pixels
      .to(
        st,
        {
          docPresence: 1,
          duration: 0.9,
          ease: "power2.out",
        },
        4.7,
      )
      .to(
        st,
        {
          particleAlpha: 1,
          duration: 0.35,
          ease: "power2.out",
        },
        5.2,
      )
      .to(
        st,
        {
          particleProgress: 1,
          duration: 2.35,
          ease: "power2.inOut",
        },
        5.3,
      )
      .to(
        st,
        {
          lsbHighlight: 1,
          duration: 0.65,
          ease: "power2.out",
        },
        6.6,
      )
      .to(
        st,
        {
          particleAlpha: 0,
          duration: 0.45,
          ease: "power2.in",
        },
        7.55,
      )
      // Phase 4 (8–11s): Image Reconstruction — pixels return seamlessly to original positions
      .to(
        st,
        {
          lsbHighlight: 0,
          duration: 0.7,
          ease: "power2.inOut",
        },
        8.0,
      )
      .to(
        st,
        {
          docPresence: 0,
          duration: 1.0,
          ease: "power2.inOut",
        },
        8.2,
      )
      .to(
        st,
        {
          deconstruct: 0,
          duration: 2.6,
          ease: "power2.inOut",
        },
        8.2,
      )
      .to(
        st,
        {
          coverFaceOpacity: 1,
          duration: 0.75,
          ease: "power2.inOut",
        },
        10.25,
      )
      // Phase 5 (11–14s): Forensic Inspection — thin royal-blue scan line passes across image
      .set(st, { scanX: -1.52, particleProgress: 0 }, 11.0)
      .to(
        st,
        {
          scanActive: 1,
          duration: 0.25,
          ease: "power1.out",
        },
        11.05,
      )
      .to(
        st,
        {
          scanX: 1.52,
          duration: 2.35,
          ease: "power1.inOut",
        },
        11.2,
      )
      .to(
        st,
        {
          scanActive: 0,
          duration: 0.3,
          ease: "power1.in",
        },
        13.55,
      )
      .to(st, { duration: 0.15 }, 13.85);

    return () => {
      tl.kill();
    };
  }, [reducedMotion]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const st = tlState.current;

    // Continuous smooth float, subtle rotation, and mouse-responsive parallax
    if (assemblyRef.current) {
      const floatY = reducedMotion ? 0 : Math.sin(t * 0.85) * 0.055;
      const idleRotY = reducedMotion ? 0 : Math.sin(t * 0.34) * 0.06;
      const idleRotX = reducedMotion ? 0 : Math.cos(t * 0.28) * 0.03;

      assemblyRef.current.position.y = THREE.MathUtils.lerp(
        assemblyRef.current.position.y,
        0.12 + floatY,
        0.07,
      );
      assemblyRef.current.rotation.y = THREE.MathUtils.lerp(
        assemblyRef.current.rotation.y,
        idleRotY + pointer.current.x * 0.18,
        0.055,
      );
      assemblyRef.current.rotation.x = THREE.MathUtils.lerp(
        assemblyRef.current.rotation.x,
        idleRotX - pointer.current.y * 0.11,
        0.055,
      );
    }

    // Smoothly transition crisp photo cover face vs 3D pixel matrix
    if (photoCoverRef.current) {
      const mat = photoCoverRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = st.coverFaceOpacity;
      photoCoverRef.current.visible = st.coverFaceOpacity > 0.01;
    }

    if (backingFrameRef.current) {
      const mat = backingFrameRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 1 - st.deconstruct * 0.88;
      backingFrameRef.current.visible = st.deconstruct < 0.95;
    }

    // Position & color all 32x24 3D pixel blocks
    if (pixelInstancedRef.current) {
      const dec = st.deconstruct;
      for (let i = 0; i < totalPixels; i++) {
        const m = pixelMeta[i]!;

        // Subtle scan-line micro-ripple during Phase 5
        const distToScan = Math.abs(m.x - st.scanX);
        const underScan =
          st.scanActive > 0.01 && distToScan < 0.16
            ? (1 - distToScan / 0.16) * st.scanActive
            : 0;

        // Target pixel pop during Phase 3 LSB embedding
        const isTarget = m.targetOrder >= 0;
        const targetPop = isTarget ? st.lsbHighlight * 0.15 : 0;

        const px = m.x + m.spreadX * dec;
        const py = m.y + m.spreadY * dec;
        const pz = m.depthOffset * dec + targetPop + underScan * 0.045;

        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, 0);
        // Scale down slightly when deconstructed so crisp gaps appear between blocks
        const scaleXY = 1 - dec * 0.12;
        dummy.scale.set(scaleXY, scaleXY, 1 + dec * 0.25);
        dummy.updateMatrix();
        pixelInstancedRef.current.setMatrixAt(i, dummy.matrix);

        // Exact monochrome tone sampled from photo, briefly highlighted Royal Blue on target/scan
        tmpColor.setRGB(m.lum, m.lum, m.lum);
        const blueMix = Math.max(
          isTarget ? st.lsbHighlight * 0.85 : 0,
          underScan * (isTarget ? 0.9 : 0.35),
        );
        if (blueMix > 0.01) {
          tmpColor.lerp(royalBlue, blueMix);
        }
        pixelInstancedRef.current.setColorAt(i, tmpColor);
      }
      pixelInstancedRef.current.instanceMatrix.needsUpdate = true;
      if (pixelInstancedRef.current.instanceColor) {
        pixelInstancedRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Floating Binary Document
    const docPos = new THREE.Vector3(
      THREE.MathUtils.lerp(-2.55, -2.02, st.docPresence),
      THREE.MathUtils.lerp(0.35, 0.06, st.docPresence) +
        (reducedMotion ? 0 : Math.sin(t * 1.15) * 0.035),
      THREE.MathUtils.lerp(0.2, 0.72, st.docPresence),
    );
    if (docGroupRef.current) {
      docGroupRef.current.position.copy(docPos);
      docGroupRef.current.rotation.y = 0.38;
      docGroupRef.current.rotation.x = -0.05;
      docGroupRef.current.scale.setScalar(Math.max(0.001, st.docPresence));
      docGroupRef.current.visible = st.docPresence > 0.02;
    }

    // Royal-Blue Binary Particles travelling from document -> selected pixel blocks
    if (particlesInstancedRef.current) {
      for (let i = 0; i < particleSeeds.length; i++) {
        const seed = particleSeeds[i]!;
        const localT = THREE.MathUtils.clamp(
          (st.particleProgress - seed.delay) / (1 - seed.delay),
          0,
          1,
        );
        const eased = localT * localT * (3 - 2 * localT);
        const start = docPos.clone().add(seed.startOffset);
        const end = new THREE.Vector3(seed.targetX, seed.targetY, seed.targetZ);

        const pos = start.lerp(end, eased);
        pos.y += Math.sin(eased * Math.PI) * seed.arc;
        pos.z += Math.sin(eased * Math.PI) * 0.22;

        dummy.position.copy(pos);
        dummy.rotation.set(eased * Math.PI, eased * Math.PI * 1.4, 0);
        const s = st.particleAlpha * (1 - Math.max(0, (localT - 0.85) / 0.15) * 0.7);
        dummy.scale.set(seed.isTall ? s * 0.52 : s, s, s);
        dummy.updateMatrix();
        particlesInstancedRef.current.setMatrixAt(i, dummy.matrix);
      }
      particlesInstancedRef.current.instanceMatrix.needsUpdate = true;
      particlesInstancedRef.current.visible = st.particleAlpha > 0.01;
    }

    // Phase 5 Forensic Inspection Royal-Blue Scanning Line
    if (scanLineRef.current) {
      scanLineRef.current.position.x = st.scanX;
      scanLineRef.current.position.z = 0.07;
      scanLineRef.current.visible = st.scanActive > 0.02;
      const mat = scanLineRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = st.scanActive * 0.9;
    }
  });

  const charcoal = theme === "light" ? "#111827" : "#FFFFFF";

  return (
    <>
      <ambientLight intensity={theme === "light" ? 0.92 : 0.75} />
      <directionalLight
        position={[4.8, 6.5, 5.5]}
        intensity={1.55}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-4.5, 2.5, 2.5]} intensity={0.45} color="#FFFFFF" />

      <group ref={assemblyRef} position={[-0.1, 0.12, 0]}>
        {/* Matte Charcoal backing frame visible when image is unified */}
        <mesh ref={backingFrameRef} geometry={backingSlabGeo} position={[0, 0, -0.04]} castShadow receiveShadow>
          <meshStandardMaterial
            color={charcoal}
            roughness={0.46}
            metalness={0.14}
            transparent
            opacity={1}
          />
        </mesh>

        {/* High-res Monochrome Photographic Cover Surface (cross-fades seamlessly into 32x24 3D pixels) */}
        <mesh ref={photoCoverRef} geometry={photoPlaneGeo} position={[0, 0, 0.052]} receiveShadow>
          <meshStandardMaterial
            map={bundle.photoTexture}
            roughness={0.38}
            metalness={0.05}
            transparent
            opacity={1}
          />
        </mesh>

        {/* 32 x 24 Individual Beveled 3D Pixel Matrix (single InstancedMesh draw call) */}
        <instancedMesh
          ref={pixelInstancedRef}
          args={[pixelGeo, undefined, totalPixels]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial roughness={0.4} metalness={0.08} />
        </instancedMesh>

        {/* Floating Illustrative Binary Document (Phase 3) */}
        <group ref={docGroupRef} visible={false}>
          <mesh geometry={docSlabGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#FFFFFF" roughness={0.38} metalness={0.05} />
          </mesh>
          <mesh geometry={docPlaneGeo} position={[0, 0, 0.025]}>
            <meshStandardMaterial map={bundle.docTexture} roughness={0.44} />
          </mesh>
        </group>

        {/* Royal-Blue Binary Particles */}
        <instancedMesh
          ref={particlesInstancedRef}
          args={[binaryBitGeo, undefined, particleCount]}
          visible={false}
        >
          <meshStandardMaterial color="#2563EB" roughness={0.3} metalness={0.18} />
        </instancedMesh>

        {/* Phase 5 Thin Royal-Blue Forensic Scanning Line */}
        <mesh ref={scanLineRef} geometry={scanLineGeo} visible={false}>
          <meshStandardMaterial color="#2563EB" roughness={0.25} transparent opacity={0} />
        </mesh>
      </group>

      <ContactShadows
        position={[-0.1, -1.42, 0]}
        opacity={theme === "light" ? 0.22 : 0.42}
        scale={7.2}
        blur={2.4}
        far={3.5}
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
          viewBox="0 0 280 210"
          className="h-52 w-auto"
          role="img"
          aria-label="3D LSB pixel steganography illustration"
        >
          <rect
            x="24"
            y="24"
            width="232"
            height="162"
            rx="10"
            fill="#FFFFFF"
            stroke="#111827"
            strokeOpacity="0.25"
          />
          {Array.from({ length: 48 }).map((_, i) => {
            const c = i % 8;
            const r = Math.floor(i / 8);
            const highlight = i === 11 || i === 19 || i === 29 || i === 36;
            return (
              <rect
                key={i}
                x={38 + c * 26}
                y={36 + r * 24}
                width="20"
                height="18"
                rx="3"
                fill={highlight ? "#2563EB" : "#111827"}
                fillOpacity={highlight ? 0.9 : 0.12 + ((c + r) % 4) * 0.12}
              />
            );
          })}
        </svg>
      </div>
    );
  }

  return (
    <div className="relative h-[360px] w-full sm:h-[440px] lg:h-[540px] xl:h-[580px]">
      <Canvas
        shadows
        dpr={[1, effective3D === "high" ? 1.5 : 1]}
        camera={{ position: [3.95, 1.42, 5.15], fov: 35 }}
        onCreated={({ camera }) => {
          camera.lookAt(-0.22, 0.05, 0.05);
        }}
        frameloop={tabVisible ? "always" : "never"}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <LSBSteganographyScene theme={theme} quality={effective3D} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
