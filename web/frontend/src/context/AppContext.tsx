import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export type ThemeMode = "light" | "dark";
export type QualitySetting = "auto" | "high" | "low" | "fallback";
export type Effective3DMode = "high" | "low" | "fallback";

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  qualitySetting: QualitySetting;
  setQualitySetting: (q: QualitySetting) => void;
  webglAvailable: boolean;
  reducedMotion: boolean;
  tabVisible: boolean;
  effective3D: Effective3DMode;
}

const AppContext = createContext<AppContextValue | null>(null);

function probeWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const lose = gl.getExtension("WEBGL_lose_context");
    lose?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function readStoredTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem("obscurax-theme-v2");
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    /* ignore */
  }
  return "light";
}

function readStoredQuality(): QualitySetting {
  try {
    const raw = localStorage.getItem("obscurax-quality");
    if (raw === "auto" || raw === "high" || raw === "low" || raw === "fallback") {
      return raw;
    }
  } catch {
    /* ignore */
  }
  return "auto";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readStoredTheme);
  const [qualitySetting, setQualityState] = useState<QualitySetting>(readStoredQuality);
  const [webglAvailable] = useState<boolean>(probeWebGL);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  const [tabVisible, setTabVisible] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.visibilityState !== "hidden" : true,
  );
  const [isCompactDevice, setIsCompactDevice] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false,
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("obscurax-theme-v2", theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem("obscurax-quality", qualitySetting);
    } catch {
      /* ignore */
    }
  }, [qualitySetting]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);

    const onVis = () => setTabVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onVis);

    const onResize = () => setIsCompactDevice(window.innerWidth < 768);
    window.addEventListener("resize", onResize);

    return () => {
      mq.removeEventListener("change", onChange);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const effective3D: Effective3DMode = useMemo(() => {
    if (!webglAvailable || qualitySetting === "fallback") return "fallback";
    if (reducedMotion || qualitySetting === "low" || (qualitySetting === "auto" && isCompactDevice)) {
      return "low";
    }
    return "high";
  }, [webglAvailable, qualitySetting, reducedMotion, isCompactDevice]);

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      setTheme: setThemeState,
      toggleTheme: () => setThemeState((t) => (t === "dark" ? "light" : "dark")),
      qualitySetting,
      setQualitySetting: setQualityState,
      webglAvailable,
      reducedMotion,
      tabVisible,
      effective3D,
    }),
    [theme, qualitySetting, webglAvailable, reducedMotion, tabVisible, effective3D],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
