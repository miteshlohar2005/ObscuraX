import { KeyRound, Lock, ScanSearch, ShieldAlert, Terminal } from "lucide-react";
import { Modal } from "./ui/Modal";

interface DocsModalProps {
  open: boolean;
  onClose: () => void;
}

export function DocsModal({ open, onClose }: DocsModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="ObscuraX Architecture & Specifications"
      subtitle="Hide. Encrypt. Detect. — Verified cryptographic, codec, and steganalysis details."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6 text-sm leading-relaxed">
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4 text-[#2563EB]" />
            Encryption &amp; Container Pipeline
          </h3>
          <p>
            Payloads pass through optional <code className="num">zlib</code> compression,
            authenticated encryption via <code className="num">AES-256-GCM</code> (12-byte random
            nonce + 16-byte tag), and key derivation via <code className="num">Argon2id</code> (64
            MiB, 3 passes, 4 lanes; <code className="num">scrypt</code> also supported on decode).
            HKDF-Expand splits the key material so the pseudo-random LSB permutation seed cannot
            leak the AES key. Containers are framed with a <code className="num">CRC32</code>{" "}
            integrity check, basename-sanitized filenames, and bounded decompression (32 MB web API
            ceiling).
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <Lock className="h-4 w-4 text-[#2563EB]" />
            Web Console Scope vs. CLI Codecs
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">Web Console (HTTP API)</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-[var(--text-secondary)]">
                <li>Lossless <strong>PNG</strong> &amp; <strong>BMP</strong> (magic-byte checked)</li>
                <li>Keyed &amp; sequential LSB (1–4 bits, RGB/R/G/B/RGBA)</li>
                <li>16 MB max upload · 30 req / 60s per IP rate limit</li>
                <li>Single &amp; reference-assisted steganalysis</li>
              </ul>
            </div>
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-4">
              <p className="font-semibold text-[var(--text-primary)]">
                CLI-Only Codecs (<code className="num">obscurax</code>)
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-[var(--text-secondary)]">
                <li><strong>Audio:</strong> WAV 16-bit PCM LSB &amp; spread-spectrum</li>
                <li><strong>JPEG DCT:</strong> JSteg AC-coefficient embedding</li>
                <li><strong>Metadata/Docs:</strong> Appended, EXIF, zero-width, PDF, DOCX</li>
                <li><strong>Bulk &amp; Net:</strong> Directory triage &amp; lab-only IP/TCP covert channel</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <ScanSearch className="h-4 w-4 text-[#2563EB]" />
            Steganalysis Engine (MITRE ATT&amp;CK T1027.003)
          </h3>
          <p>
            The <code className="num">/api/detect</code> pipeline fuses statistical LSB estimators (
            <strong>Chi-square</strong>, <strong>Fridrich RS analysis</strong>,{" "}
            <strong>Dumitrescu–Wu–Wang sample pairs</strong>), optional{" "}
            <strong>reference-diff</strong> bit-0 confinement, and deterministic structural signals (
            <strong>EOF file carving</strong>, <strong>sliding-window Shannon entropy</strong>,{" "}
            <strong>PNG tEXt/zTXt/iTXt chunk inspection</strong>) in log-likelihood-ratio space
            under a 1-in-1000 default prior.
          </p>
        </section>

        <section className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-muted)] p-4">
          <h3 className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <ShieldAlert className="h-4 w-4 text-[#2563EB]" />
            Detection Floor &amp; Privacy Disclosure
          </h3>
          <p className="mt-1">
            Very small payloads (~0.5% fill or below) sit below statistical noise floors; a{" "}
            <strong>Clean</strong> verdict means no statistical or structural evidence was found,
            not proof of absence. Uploads are processed in memory via ephemeral temp directories and
            deleted immediately after each request.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-4 text-xs text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5">
            <Terminal className="h-4 w-4" />
            CLI: <code className="num">obscurax --help</code>
          </span>
          <span>OpenAPI docs: <code className="num">/docs</code></span>
        </div>
      </div>
    </Modal>
  );
}
