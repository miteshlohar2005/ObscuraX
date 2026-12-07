import {
  ArrowRight,
  Download,
  Eye,
  EyeOff,
  Lock,
  ScanSearch,
} from "lucide-react";
import { Suspense, lazy, useEffect, useState } from "react";
import * as api from "../api";
import { CapacityMeter } from "../components/CapacityMeter";
import { Dropzone } from "../components/Dropzone";
import type { HideStage } from "../components/three/HideStudio3D";
import { BeforeAfterSlider } from "../components/ui/BeforeAfterSlider";
import { GlassCard } from "../components/ui/GlassCard";
import { SelectMenu } from "../components/ui/SelectMenu";
import { useToast } from "../components/ui/ToastProvider";
import { ToggleSwitch } from "../components/ui/ToggleSwitch";
import { Tooltip } from "../components/ui/Tooltip";
import { computeCoverStegoMetrics } from "../utils/imageMetrics";
import type { ImageQualityMetrics } from "../utils/imageMetrics";

const HideStudio3D = lazy(() =>
  import("../components/three/HideStudio3D").then((m) => ({ default: m.HideStudio3D })),
);

interface HideViewProps {
  isActive: boolean;
  onAnalyzeInDetect: (stegoFile: File) => void;
}

export function HideView({ isActive, onAnalyzeInDetect }: HideViewProps) {
  const { pushToast } = useToast();

  const [cover, setCover] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [payload, setPayload] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [encrypt, setEncrypt] = useState(true);
  const [compress, setCompress] = useState(false);
  const [bits, setBits] = useState(1);
  const [channels, setChannels] = useState("RGB");
  const [mode, setMode] = useState<"keyed" | "sequential">("keyed");

  const [cap, setCap] = useState<number | null>(null);
  const [capLoading, setCapLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    url: string;
    blob: Blob;
    size: number;
    durationMs: number;
    metrics: ImageQualityMetrics | null;
  } | null>(null);

  useEffect(() => {
    if (!cover) {
      setCoverUrl(null);
      return;
    }
    const u = URL.createObjectURL(cover);
    setCoverUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [cover]);

  useEffect(() => {
    if (!cover) {
      setCap(null);
      return;
    }
    let alive = true;
    setCapLoading(true);
    setError(null);
    api
      .capacity(cover, bits, channels)
      .then((c) => alive && setCap(c.capacity_bytes))
      .catch((e: unknown) => {
        if (!alive) return;
        setCap(null);
        setError(e instanceof api.ApiError ? e.message : "capacity check failed");
      })
      .finally(() => alive && setCapLoading(false));
    return () => {
      alive = false;
    };
  }, [cover, bits, channels]);

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const canSubmit =
    !!cover && !!payload && !busy && (!encrypt || passphrase.length > 0);

  const stage: HideStage = busy
    ? "embedding"
    : error
      ? "error"
      : result
        ? "done"
        : cover && payload
          ? "ready"
          : "idle";

  async function submit() {
    if (!cover || !payload) return;
    setBusy(true);
    setError(null);
    setResult((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return null;
    });
    const t0 = performance.now();
    try {
      const blob = await api.embed(cover, payload, {
        passphrase,
        encrypt,
        compress,
        bits,
        channels,
        mode,
      });
      const durationMs = Math.round(performance.now() - t0);
      const metrics = await computeCoverStegoMetrics(cover, blob);
      setResult({
        url: URL.createObjectURL(blob),
        blob,
        size: blob.size,
        durationMs,
        metrics,
      });
      pushToast(
        "success",
        "Stego PNG sealed",
        `Embedded ${api.formatBytes(payload.size)} in ${durationMs} ms`,
      );
    } catch (e) {
      const msg = e instanceof api.ApiError ? e.message : "embed failed";
      setError(msg);
      pushToast("error", "Embedding failed", msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Left Panel: Input Configuration */}
      <GlassCard className="space-y-5 p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Input Configuration</h2>
          <Lock className="h-4 w-4 text-[#2563EB]" />
        </div>

        <Dropzone
          label="Cover image"
          hint="PNG or BMP"
          accept="image/png,image/bmp"
          file={cover}
          onFile={setCover}
          preview
        />

        <Dropzone
          label="Payload file"
          hint="any file"
          file={payload}
          onFile={setPayload}
        />

        <CapacityMeter
          capacityBytes={cap}
          payloadBytes={payload?.size ?? 0}
          loading={capLoading}
        />

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="pass" className="text-sm font-medium text-[var(--text-primary)]">
              Passphrase
            </label>
            <Tooltip content="Derives the AES-256-GCM key via Argon2id and seeds the keyed LSB scatter permutation.">
              <span className="cursor-help text-xs font-medium text-[#2563EB]">
                Key + scatter seed
              </span>
            </Tooltip>
          </div>
          <div className="relative">
            <input
              id="pass"
              type={showPass ? "text" : "password"}
              className="field pr-10"
              autoComplete="new-password"
              placeholder={encrypt ? "Required for AES-256-GCM" : "Optional (seeds scatter)"}
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? "Hide passphrase" : "Show passphrase"}
              className="absolute inset-y-0 right-2.5 flex items-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <SelectMenu
            label="Bits / channel"
            value={bits}
            onChange={(v) => setBits(Number(v))}
            options={[1, 2, 3, 4].map((b) => ({
              value: b,
              label: `${b} ${b === 1 ? "bit" : "bits"}`,
            }))}
          />
          <SelectMenu
            label="Channels"
            value={channels}
            onChange={setChannels}
            options={["RGB", "R", "G", "B", "RGBA"].map((c) => ({
              value: c,
              label: c,
            }))}
          />
        </div>

        <SelectMenu
          label="Embedding mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "keyed", label: "Keyed (scattered)", hint: "recommended" },
            { value: "sequential", label: "Sequential", hint: "test only" },
          ]}
        />

        <div className="space-y-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4">
          <ToggleSwitch
            id="hide-encrypt-toggle"
            checked={encrypt}
            onChange={setEncrypt}
            label="Encrypt payload (AES-256-GCM)"
            description="Authenticated encryption with Argon2id key derivation"
          />
          <div className="border-t border-[var(--border-color)] pt-3">
            <ToggleSwitch
              id="hide-compress-toggle"
              checked={compress}
              onChange={setCompress}
              label="Compress before encrypt (zlib)"
              description="Reduces payload footprint prior to framing"
            />
          </div>
        </div>

        {mode === "sequential" && (
          <p className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-muted)] p-3 text-sm text-[var(--text-primary)]">
            Sequential mode writes LSBs left-to-right, which chi-square detects immediately. Use
            keyed mode unless generating a test sample.
          </p>
        )}

        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={!canSubmit}
          onClick={submit}
        >
          {busy ? "Encrypting & Embedding…" : "Encrypt & Embed"}
        </button>

        {!canSubmit && cover && payload && encrypt && !passphrase && (
          <p className="text-xs text-[var(--text-muted)]">
            Enter a passphrase or disable encryption to enable embedding.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--text-primary)] bg-[var(--bg-muted)] p-3 text-sm font-medium text-[var(--text-primary)]"
          >
            {error}
          </p>
        )}
      </GlassCard>

      {/* Center Panel: Purposeful 3D Layer Preview */}
      <GlassCard className="p-6">
        {isActive ? (
          <Suspense
            fallback={
              <div className="flex h-80 items-center justify-center">
                <span className="text-sm text-[var(--text-muted)]">Loading 3D preview…</span>
              </div>
            }
          >
            <HideStudio3D cover={cover} stage={stage} encrypt={encrypt} bits={bits} />
          </Suspense>
        ) : (
          <div className="h-80" />
        )}
      </GlassCard>

      {/* Right Panel: Stego Output */}
      <GlassCard className="flex flex-col justify-between space-y-5 p-6">
        <div className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Stego Output</h2>
            {result && (
              <span className="num rounded-md bg-[var(--bg-blue-tint)] px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                Sealed · {result.durationMs} ms
              </span>
            )}
          </div>

          {result ? (
            <div className="space-y-5">
              {coverUrl ? (
                <BeforeAfterSlider beforeUrl={coverUrl} afterUrl={result.url} />
              ) : (
                <img
                  src={result.url}
                  alt="Stego image result"
                  className="w-full rounded-lg border border-[var(--border-color)]"
                />
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-3">
                  <span className="block text-xs text-[var(--text-muted)]">Output Size</span>
                  <span className="num mt-0.5 block text-sm font-semibold text-[var(--text-primary)]">
                    {api.formatBytes(result.size)}
                  </span>
                </div>
                <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-3">
                  <span className="block text-xs text-[var(--text-muted)]">Duration</span>
                  <span className="num mt-0.5 block text-sm font-semibold text-[var(--text-primary)]">
                    {result.durationMs} ms
                  </span>
                </div>
                {result.metrics && (
                  <>
                    <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-3">
                      <span className="block text-xs text-[var(--text-muted)]">PSNR / MSE</span>
                      <span className="num mt-0.5 block text-sm font-semibold text-[var(--text-primary)]">
                        {result.metrics.psnrDb !== null
                          ? `${result.metrics.psnrDb.toFixed(2)} dB`
                          : "∞ dB"}{" "}
                        <span className="text-xs font-normal text-[var(--text-muted)]">
                          ({result.metrics.mse.toFixed(4)})
                        </span>
                      </span>
                    </div>
                    <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-3">
                      <span className="block text-xs text-[var(--text-muted)]">Modified LSBs</span>
                      <span className="num mt-0.5 block text-sm font-semibold text-[var(--text-primary)]">
                        {result.metrics.modifiedLsbPct.toFixed(3)}%
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-2.5">
                <a
                  className="btn btn-primary w-full"
                  href={result.url}
                  download="stego.png"
                >
                  <Download className="h-4 w-4" />
                  Download stego.png
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const stegoFile = new File([result.blob], "stego.png", {
                      type: "image/png",
                    });
                    onAnalyzeInDetect(stegoFile);
                  }}
                  className="btn btn-secondary w-full"
                >
                  <ScanSearch className="h-4 w-4 text-[#2563EB]" />
                  Analyze in Detect
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-muted)] p-6 text-center">
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Your generated stego image appears here with an original-vs-stego comparison
                slider, distortion metrics (PSNR / MSE), and one-click transfer to{" "}
                <strong className="text-[var(--text-primary)]">Detect</strong>.
              </p>
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
