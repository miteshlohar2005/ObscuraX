import { FileJson, FileText, ScanSearch, ShieldAlert } from "lucide-react";
import { Suspense, lazy, useEffect, useState } from "react";
import * as api from "../api";
import { Dropzone } from "../components/Dropzone";
import { Histogram } from "../components/Histogram";
import type { DetectStage } from "../components/three/DetectStudio3D";
import { GlassCard } from "../components/ui/GlassCard";
import { useToast } from "../components/ui/ToastProvider";
import { BitPlane, VerdictPanel } from "../components/Verdict";

const DetectStudio3D = lazy(() =>
  import("../components/three/DetectStudio3D").then((m) => ({ default: m.DetectStudio3D })),
);

interface DetectViewProps {
  isActive: boolean;
  incomingFile: File | null;
  onConsumeIncoming: () => void;
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DetectView({ isActive, incomingFile, onConsumeIncoming }: DetectViewProps) {
  const { pushToast } = useToast();

  const [suspect, setSuspect] = useState<File | null>(null);
  const [reference, setReference] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [det, setDet] = useState<api.Detection | null>(null);

  useEffect(() => {
    if (!incomingFile) return;
    setSuspect(incomingFile);
    setDet(null);
    setError(null);
    onConsumeIncoming();
  }, [incomingFile, onConsumeIncoming]);

  const stage: DetectStage = busy
    ? "scanning"
    : error
      ? "error"
      : det
        ? "complete"
        : suspect
          ? "ready"
          : "idle";

  async function submit() {
    if (!suspect) return;
    setBusy(true);
    setError(null);
    setDet(null);
    try {
      const res = await api.detect(suspect, reference);
      setDet(res);
      pushToast(
        res.verdict === "clean" ? "info" : "warning",
        `Scan complete: ${res.verdict}`,
        `P(stego) = ${api.formatProb(res.probability)} across ${res.signals.length} signals`,
      );
    } catch (e) {
      const msg = e instanceof api.ApiError ? e.message : "detection failed";
      setError(msg);
      pushToast("error", "Forensic scan failed", msg);
    } finally {
      setBusy(false);
    }
  }

  function exportJsonReport() {
    if (!det || !suspect) return;
    const payload = {
      tool: "ObscuraX Forensics",
      file: { name: suspect.name, size_bytes: suspect.size },
      reference_used: reference ? reference.name : null,
      verdict: det.verdict,
      probability: det.probability,
      prior: det.prior,
      calibrated: det.calibrated,
      flag_threshold: det.flag_threshold,
      signals: det.signals,
    };
    downloadText(
      `obscurax-report-${suspect.name}.json`,
      JSON.stringify(payload, null, 2),
      "application/json",
    );
  }

  function exportMarkdownReport() {
    if (!det || !suspect) return;
    const lines = [
      `# ObscuraX Forensic Detection Report`,
      ``,
      `- **Target File:** \`${suspect.name}\` (${api.formatBytes(suspect.size)})`,
      `- **Reference Cover:** ${reference ? `\`${reference.name}\`` : "None (blind mode)"}`,
      `- **Verdict:** \`${det.verdict}\``,
      `- **Posterior P(stego):** \`${api.formatProb(det.probability)}\` (prior \`${api.formatProb(det.prior)}\`, threshold \`${api.formatProb(det.flag_threshold)}\`)`,
      `- **Calibrated:** ${det.calibrated ? "Yes" : "No (heuristic fallback)"}`,
      ``,
      `## Signal Evidence`,
      `| Signal | Score | Log-LR | Detail |`,
      `|---|---:|---:|---|`,
      ...det.signals.map(
        (s) =>
          `| \`${s.name}\` | ${s.score.toFixed(4)} | ${s.log_lr !== null ? s.log_lr.toFixed(2) : "—"} | ${s.detail} |`,
      ),
      ``,
      `> **Note:** A \`clean\` verdict indicates no statistical or structural evidence was detected under the configured prior, not proof of absence (~0.5% fill detection floor).`,
    ];
    downloadText(
      `obscurax-report-${suspect.name}.md`,
      lines.join("\n"),
      "text/markdown",
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      {/* Left Forensics Controls */}
      <GlassCard className="h-fit space-y-5 p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Forensic Target</h2>
          <ScanSearch className="h-4 w-4 text-[#2563EB]" />
        </div>

        <Dropzone
          label="Suspect file"
          hint="PNG or BMP"
          accept="image/png,image/bmp"
          file={suspect}
          onFile={(f) => {
            setSuspect(f);
            setDet(null);
          }}
          preview
        />

        <Dropzone
          label="Known-clean original"
          hint="optional"
          accept="image/png,image/bmp"
          file={reference}
          onFile={setReference}
          preview
        />

        <p className="text-sm text-[var(--text-secondary)]">
          Supplying a known-clean original enables bit-confinement comparison instead of blind
          statistical inference.
        </p>

        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={!suspect || busy}
          onClick={submit}
        >
          {busy ? "Running Steganalysis…" : "Run Forensic Scan"}
        </button>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--text-primary)] bg-[var(--bg-muted)] p-3 text-sm font-medium text-[var(--text-primary)]"
          >
            {error}
          </p>
        )}

        {det && (
          <div className="space-y-2.5 border-t border-[var(--border-color)] pt-4">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Export Forensic Report
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={exportJsonReport} className="btn btn-secondary">
                <FileJson className="h-4 w-4 text-[#2563EB]" />
                JSON
              </button>
              <button type="button" onClick={exportMarkdownReport} className="btn btn-secondary">
                <FileText className="h-4 w-4 text-[#2563EB]" />
                Markdown
              </button>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <ShieldAlert className="h-4 w-4 text-[#2563EB]" />
            Detection Floor Disclosure
          </p>
          Very small payloads (~0.5% fill) in large covers fall below statistical noise floors. A{" "}
          <strong className="text-[var(--text-primary)]">clean</strong> verdict means no evidence
          was found, not proof of absence.
        </div>
      </GlassCard>

      {/* Right Forensics Lab Output */}
      <section className="space-y-6">
        {suspect && isActive && (
          <GlassCard className="p-6">
            <Suspense
              fallback={
                <div className="flex h-64 items-center justify-center">
                  <span className="text-sm text-[var(--text-muted)]">Loading 3D inspection…</span>
                </div>
              }
            >
              <DetectStudio3D
                suspect={suspect}
                stage={stage}
                verdict={det?.verdict ?? null}
              />
            </Suspense>
          </GlassCard>
        )}

        {busy ? (
          <GlassCard className="space-y-4 p-6">
            <div className="skeleton h-24 w-full rounded-lg" />
            <div className="skeleton h-44 w-full rounded-lg" />
          </GlassCard>
        ) : det ? (
          <>
            <GlassCard className="p-6">
              <VerdictPanel d={det} />
            </GlassCard>

            <GlassCard className="space-y-6 p-6">
              <h2 className="border-b border-[var(--border-color)] pb-3 text-sm font-semibold text-[var(--text-primary)]">
                Bit-Plane &amp; Pixel Forensics
              </h2>
              {det.bitplane_png_b64 && <BitPlane b64={det.bitplane_png_b64} />}
              {suspect && <Histogram file={suspect} />}
            </GlassCard>
          </>
        ) : (
          <GlassCard className="flex min-h-80 flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)]">
              <ScanSearch className="h-5 w-5 text-[#2563EB]" />
            </div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Digital Image Forensics Lab
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
              Upload a suspect PNG or BMP cover on the left to initialize specimen inspection.
              ObscuraX fuses Chi-Square, RS Analysis, Sample-Pairs, File Carving, Shannon Entropy,
              and PNG Text-Chunk checks alongside bit-plane rendering and channel histograms.
            </p>
          </GlassCard>
        )}
      </section>
    </div>
  );
}
