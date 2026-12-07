import { Download, Eye, EyeOff, FileCheck2, Unlock } from "lucide-react";
import { Suspense, lazy, useEffect, useState } from "react";
import * as api from "../api";
import { Dropzone } from "../components/Dropzone";
import type { RevealStage } from "../components/three/RevealStudio3D";
import { GlassCard } from "../components/ui/GlassCard";
import { SelectMenu } from "../components/ui/SelectMenu";
import { useToast } from "../components/ui/ToastProvider";

const RevealStudio3D = lazy(() =>
  import("../components/three/RevealStudio3D").then((m) => ({ default: m.RevealStudio3D })),
);

function textOrNull(bytes: Uint8Array): string | null {
  const slice = bytes.subarray(0, 4096);
  let printable = 0;
  for (const b of slice) {
    if (b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127)) printable++;
  }
  if (slice.length === 0 || printable / slice.length < 0.9) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, 8192));
  } catch {
    return null;
  }
}

export function RevealView({ isActive }: { isActive: boolean }) {
  const { pushToast } = useToast();

  const [stego, setStego] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [bits, setBits] = useState(1);
  const [channels, setChannels] = useState("RGB");
  const [mode, setMode] = useState<"keyed" | "sequential">("keyed");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [out, setOut] = useState<{
    meta: api.Extracted;
    url: string;
    text: string | null;
    durationMs: number;
  } | null>(null);

  useEffect(() => () => { if (out) URL.revokeObjectURL(out.url); }, [out]);

  const stage: RevealStage = busy
    ? "extracting"
    : error
      ? "error"
      : out
        ? "success"
        : stego
          ? "ready"
          : "idle";

  async function submit() {
    if (!stego) return;
    setBusy(true);
    setError(null);
    setOut((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return null;
    });
    const t0 = performance.now();
    try {
      const meta = await api.extract(stego, passphrase, bits, channels, mode);
      const durationMs = Math.round(performance.now() - t0);
      const blob = api.b64ToBlob(meta.payload_b64);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      setOut({ meta, url: URL.createObjectURL(blob), text: textOrNull(bytes), durationMs });
      pushToast(
        "success",
        "Payload recovered",
        `Verified ${api.formatBytes(meta.size_bytes)} in ${durationMs} ms`,
      );
    } catch (e) {
      const msg = e instanceof api.ApiError ? e.message : "extract failed";
      setError(msg);
      pushToast("error", "Extraction rejected", msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Left Panel: Extraction Configuration */}
      <GlassCard className="space-y-5 p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Extraction Configuration
          </h2>
          <Unlock className="h-4 w-4 text-[#2563EB]" />
        </div>

        <Dropzone
          label="Stego image"
          hint="PNG or BMP"
          accept="image/png,image/bmp"
          file={stego}
          onFile={setStego}
          preview
        />

        <div>
          <label htmlFor="rpass" className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
            Passphrase
          </label>
          <div className="relative">
            <input
              id="rpass"
              type={showPass ? "text" : "password"}
              className="field pr-10"
              autoComplete="off"
              placeholder="Passphrase used during embed"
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
            options={[1, 2, 3, 4].map((b) => ({ value: b, label: `${b}` }))}
          />
          <SelectMenu
            label="Channels"
            value={channels}
            onChange={setChannels}
            options={["RGB", "R", "G", "B", "RGBA"].map((c) => ({ value: c, label: c }))}
          />
        </div>

        <SelectMenu
          label="Extraction mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "keyed", label: "Keyed" },
            { value: "sequential", label: "Sequential" },
          ]}
        />

        <p className="text-sm text-[var(--text-secondary)]">
          Parameters must match embedding. Any mismatch or incorrect passphrase fails container
          verification cleanly.
        </p>

        <button
          type="button"
          className="btn btn-primary w-full"
          disabled={!stego || busy}
          onClick={submit}
        >
          {busy ? "Decrypting & Extracting…" : "Extract Payload"}
        </button>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--text-primary)] bg-[var(--bg-muted)] p-3 text-sm font-medium text-[var(--text-primary)]"
          >
            {error}
          </p>
        )}
      </GlassCard>

      {/* Center Panel: 3D Layer Separation */}
      <GlassCard className="p-6">
        {isActive ? (
          <Suspense
            fallback={
              <div className="flex h-80 items-center justify-center">
                <span className="text-sm text-[var(--text-muted)]">Loading 3D preview…</span>
              </div>
            }
          >
            <RevealStudio3D stego={stego} stage={stage} bits={bits} />
          </Suspense>
        ) : (
          <div className="h-80" />
        )}
      </GlassCard>

      {/* Right Panel: Recovered Payload */}
      <GlassCard className="flex flex-col justify-between space-y-5 p-6">
        <div className="space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Recovered Payload</h2>
            {out && (
              <span className="num inline-flex items-center gap-1 rounded-md bg-[var(--bg-blue-tint)] px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                <FileCheck2 className="h-3.5 w-3.5" />
                Verified · {out.durationMs} ms
              </span>
            )}
          </div>

          {out ? (
            <div className="space-y-4">
              <dl className="num grid grid-cols-2 gap-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4 text-xs">
                <dt className="text-[var(--text-muted)]">filename</dt>
                <dd className="truncate text-right font-semibold text-[var(--text-primary)]">
                  {out.meta.filename ?? "—"}
                </dd>
                <dt className="text-[var(--text-muted)]">size</dt>
                <dd className="text-right font-semibold text-[var(--text-primary)]">
                  {api.formatBytes(out.meta.size_bytes)}
                </dd>
                <dt className="text-[var(--text-muted)]">encrypted</dt>
                <dd className="text-right font-semibold text-[#2563EB]">
                  {out.meta.was_encrypted ? "yes (AES-256-GCM)" : "no"}
                </dd>
              </dl>

              {out.text !== null ? (
                <pre className="num max-h-64 overflow-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4 text-sm whitespace-pre-wrap text-[var(--text-primary)]">
                  {out.text}
                </pre>
              ) : (
                <p className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4 text-sm text-[var(--text-secondary)]">
                  Binary payload — no safe UTF-8 text preview. Use the download button below.
                </p>
              )}

              <a
                className="btn btn-primary w-full"
                href={out.url}
                download={out.meta.filename ?? "payload.bin"}
              >
                <Download className="h-4 w-4" />
                Download {out.meta.filename ?? "payload.bin"}
              </a>
            </div>
          ) : (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-muted)] p-6 text-center">
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Recovered file metadata, safe UTF-8 preview, and download actions appear here once
                authenticated container verification succeeds.
              </p>
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
