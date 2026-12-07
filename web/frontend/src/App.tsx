import { MotionConfig, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "./api";
import { DocsModal } from "./components/DocsModal";
import { Footer } from "./components/Footer";
import { HeroSection } from "./components/HeroSection";
import { Navbar } from "./components/Navbar";
import type { WorkspaceTab } from "./components/Navbar";
import { SettingsModal } from "./components/SettingsModal";
import { ToastProvider } from "./components/ui/ToastProvider";
import { AppProvider } from "./context/AppContext";
import { DetectView } from "./views/DetectView";
import { HideView } from "./views/HideView";
import { RevealView } from "./views/RevealView";

const TAB_META: Record<WorkspaceTab, { title: string; blurb: string }> = {
  hide: {
    title: "Hide Workspace",
    blurb: "Encrypt and embed an arbitrary payload into a lossless PNG or BMP cover image.",
  },
  reveal: {
    title: "Reveal Workspace",
    blurb: "Separate carrier layers, verify container integrity, and recover your hidden payload.",
  },
  detect: {
    title: "Detect Workspace",
    blurb: "Run calibrated statistical and structural steganalysis with bit-plane and channel forensics.",
  },
};

function ObscuraXShell() {
  const [tab, setTab] = useState<WorkspaceTab>("detect");
  const [health, setHealth] = useState<api.Health | null>(null);
  const [offline, setOffline] = useState(false);

  const [docsOpen, setDocsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detectPrefill, setDetectPrefill] = useState<File | null>(null);

  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    api
      .health()
      .then((h) => alive && setHealth(h))
      .catch(() => alive && setOffline(true));
    return () => {
      alive = false;
    };
  }, []);

  const scrollToWorkspace = useCallback(() => {
    workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleTabChange = useCallback((nextTab: WorkspaceTab) => {
    setTab(nextTab);
    const el = workspaceRef.current;
    if (el && window.scrollY < el.offsetTop - 160) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleAnalyzeInDetect = useCallback((stegoFile: File) => {
    setDetectPrefill(stegoFile);
    setTab("detect");
    workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const consumeDetectPrefill = useCallback(() => {
    setDetectPrefill(null);
  }, []);

  const activeMeta = TAB_META[tab];

  return (
    <div id="top" className="min-h-dvh bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Navbar
        tab={tab}
        onTabChange={handleTabChange}
        health={health}
        offline={offline}
        onOpenDocs={() => setDocsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <HeroSection
        onLaunchWorkspace={scrollToWorkspace}
        onExploreTech={() => setDocsOpen(true)}
      />

      <div
        ref={workspaceRef}
        id="workspace"
        className="mx-auto w-[92%] max-w-[1400px] scroll-mt-[65px] pt-12 pb-8"
      >
        {offline && (
          <p
            role="alert"
            className="surface-card mb-6 border-[var(--text-primary)] bg-[var(--bg-muted)] p-4 text-sm font-medium text-[var(--text-primary)]"
          >
            Cannot reach the ObscuraX API. Start the backend with{" "}
            <code className="num font-semibold text-[#2563EB]">
              uvicorn web.backend.app:app --reload
            </code>
            .
          </p>
        )}

        <section aria-label="ObscuraX active workspace">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                {activeMeta.title}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{activeMeta.blurb}</p>
            </div>
            <span className="num text-xs text-[var(--text-muted)]">
              {health
                ? `max ${api.formatBytes(health.max_upload_bytes)} · lossless PNG / BMP`
                : "lossless PNG / BMP"}
            </span>
          </div>

          <main>
            <motion.div
              key={`panel-hide-${tab === "hide"}`}
              initial={tab === "hide" ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              role="tabpanel"
              id="panel-hide"
              aria-labelledby="tab-hide"
              className={tab === "hide" ? "block" : "hidden"}
            >
              <HideView isActive={tab === "hide"} onAnalyzeInDetect={handleAnalyzeInDetect} />
            </motion.div>

            <motion.div
              key={`panel-reveal-${tab === "reveal"}`}
              initial={tab === "reveal" ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              role="tabpanel"
              id="panel-reveal"
              aria-labelledby="tab-reveal"
              className={tab === "reveal" ? "block" : "hidden"}
            >
              <RevealView isActive={tab === "reveal"} />
            </motion.div>

            <motion.div
              key={`panel-detect-${tab === "detect"}`}
              initial={tab === "detect" ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              role="tabpanel"
              id="panel-detect"
              aria-labelledby="tab-detect"
              className={tab === "detect" ? "block" : "hidden"}
            >
              <DetectView
                isActive={tab === "detect"}
                incomingFile={detectPrefill}
                onConsumeIncoming={consumeDetectPrefill}
              />
            </motion.div>
          </main>
        </section>
      </div>

      <Footer health={health} onOpenDocs={() => setDocsOpen(true)} />

      <DocsModal open={docsOpen} onClose={() => setDocsOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <ObscuraXShell />
        </ToastProvider>
      </MotionConfig>
    </AppProvider>
  );
}
