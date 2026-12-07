import { useEffect, useState } from "react";
import * as THREE from "three";

/**
 * Create a memory-managed THREE.CanvasTexture from a local File (PNG/BMP).
 * Never sends image bytes outside the browser; disposes previous texture cleanly.
 */
export function useBlobTexture(file: File | null): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!file) {
      setTexture((old) => {
        old?.dispose();
        return null;
      });
      return;
    }

    let cancelled = false;
    let created: THREE.CanvasTexture | null = null;

    createImageBitmap(file)
      .then((bm) => {
        if (cancelled) {
          bm.close();
          return;
        }
        const scale = Math.min(1, 512 / Math.max(bm.width, bm.height));
        const w = Math.max(1, Math.round(bm.width * scale));
        const h = Math.max(1, Math.round(bm.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(bm, 0, 0, w, h);
          created = new THREE.CanvasTexture(canvas);
          created.colorSpace = THREE.SRGBColorSpace;
          created.needsUpdate = true;
          setTexture((old) => {
            old?.dispose();
            return created;
          });
        }
        bm.close();
      })
      .catch(() => {
        if (!cancelled) setTexture(null);
      });

    return () => {
      cancelled = true;
      if (created) created.dispose();
    };
  }, [file]);

  return texture;
}
