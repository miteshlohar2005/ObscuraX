<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="web/frontend/public/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="web/frontend/public/logo-light.svg" />
    <img alt="ObscuraX — Hide. Encrypt. Detect." src="web/frontend/public/logo-dark.svg" width="320" />
  </picture>

  <p><strong>Hide. Encrypt. Detect.</strong></p>
  <p>
    A dual-use steganography, authenticated encryption, and calibrated steganalysis suite
    for hiding, extracting, and detecting concealed payloads across digital media.
  </p>
  <p>
    <img src="https://img.shields.io/badge/Python-3.11%2B-22D3EE?style=flat-square&logo=python&logoColor=white" alt="Python 3.11+" />
    <img src="https://img.shields.io/badge/FastAPI-Backend-0891B2?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/React_19-TypeScript-8B5CF6?style=flat-square&logo=react&logoColor=white" alt="React 19 + TypeScript" />
    <img src="https://img.shields.io/badge/License-MIT-slate?style=flat-square" alt="MIT License" />
  </p>
</div>

> **Authorized use only.** ObscuraX is designed for security research, privacy engineering, red/blue-team exercises, and forensic detection. Use it only on files and lab networks you own or have explicit authorization to test.

---

## Project Overview

**ObscuraX** unifies payload concealment and statistical/structural steganalysis in a single architecture:

- **Core Library (`src/stagy/`):** Separates cryptographic framing (`container.py`, `crypto.py`) from carrier codecs (`codecs/`). Every carrier embeds the exact same authenticated container format.
- **CLI (`obscurax`):** Full-featured Typer + Rich command-line interface supporting image LSB, WAV LSB, spread-spectrum audio, JPEG DCT (JSteg), metadata/document carriers, lab-only network covert channels, bulk directory steganalysis, and calibration benchmarking.
- **Web Console (`web/`):** A FastAPI backend and React + TypeScript + Tailwind CSS v4 security console featuring **Hide**, **Reveal**, and **Detect** workflows with live capacity metering, bit-plane visualization, and client-side luminance/value-pair histograms.

---

## Key Features

- **Authenticated Encryption Before Embedding:** Payloads are optionally compressed (`zlib`), encrypted with **AES-256-GCM** using keys derived via **Argon2id** (or **scrypt**), and framed with a CRC32 integrity check.
- **Keyed Pseudo-Random Scattering:** Passphrases seed a cryptographic PRNG permutation (`permutation.py`) to scatter LSB modifications across pixel/sample indices rather than writing sequentially.
- **Multi-Carrier Support:** Lossless images (PNG/BMP), 16-bit PCM WAV audio (LSB & spread-spectrum), JPEG DCT coefficients (JSteg), appended data / polyglots, EXIF tags, zero-width Unicode text, PDF metadata, DOCX OOXML parts, and lab-only IP/TCP header fields.
- **Calibrated Steganalysis Suite:** Fuses **Chi-square**, **RS analysis**, **Sample-pair analysis**, **Reference-diff**, **File-carving**, **Sliding-window Shannon entropy**, and **PNG text-chunk inspection** in log-likelihood-ratio (LLR) space to output a calibrated posterior `P(hidden data)` mapped to MITRE ATT&CK [T1027.003](https://attack.mitre.org/techniques/T1027/003/).
- **Bulk Directory Triage:** Recursively scan directory trees with multi-process parallelism (`--jobs`), ranked most-suspicious first, with JSON output and CI exit codes (`--fail-on-flag`).
- **Memory-Only Web API:** Uploads are never persisted to durable storage, validated by magic numbers (not extensions), size-capped (16 MB upload / 32 MB decompression guard), and rate-limited per IP.

---

## How Steganography Works in ObscuraX

ObscuraX strictly separates **what is hidden** from **where it is hidden**:

```text
plaintext ─▶ [zlib compress] ─▶ AES-256-GCM encrypt ─▶ ObscuraX container ─▶ carrier codec
```

1. **Codecs are pure bit carriers:** Each codec in `src/stagy/codecs/` only reads/writes raw container bytes; it has zero knowledge of passphrases or encryption.
2. **Keyed vs. Sequential Embedding:** In `keyed` mode (the default), the passphrase derives a permutation seed via `HKDF-Expand` so bits are scattered uniformly across the carrier's usable slots. In `sequential` mode, bits fill slots left-to-right (useful for detector testing and training, as chi-square detects sequential LSB immediately).
3. **Lossless Carrier Enforcement:** The spatial image codec (`image_lsb.py`) explicitly refuses lossy output formats (`.jpg`, `.jpeg`, `.webp`, `.gif`) because lossy recompression destroys LSB planes.

---

## Encryption and Security Workflow

### Key Derivation & Domain Separation (`src/stagy/crypto.py`)
- **Primary KDF:** `Argon2id` (`time_cost=3`, `memory_cost=64 MiB`, `parallelism=4`, 32-byte output) with a fresh 16-byte random salt per container (`scrypt` with `N=2^15, r=8, p=1` is also supported on decode).
- **HKDF-Expand Key Splitting:** The master KDF output is expanded via SHA-256 HKDF into an independent 32-byte AES key and PRNG seed using distinct info labels so the permutation seed never leaks the encryption key.
- **AEAD Cipher:** `AES-256-GCM` with a fresh 12-byte random `os.urandom(12)` nonce per message and a 16-byte authentication tag.

### Container Wire Format (`src/stagy/container.py`)
Big-endian binary frame:
- `MAGIC` (4B, `b"STGY"`) + `VERSION` (1B, `0x01`) + `FLAGS` (1B: encrypted, compressed, has_filename) + `ALGO_ID` (1B) + `KDF_ID` (1B)
- Optional `SALT` (16B) + `NONCE` (12B) when encrypted
- Optional `FILENAME_LEN` (2B) + UTF-8 `FILENAME` (sanitized on decode via `safe_filename()` to strip directory traversal on both POSIX and Windows paths)
- `PAYLOAD_LEN` (4B) + `PAYLOAD` + optional `GCM_TAG` (16B) + `CRC32` (4B)

### Defensive Hardening
- **Decompression Bomb Protection:** `_bounded_decompress()` enforces a hard output ceiling (`256 MB` default in library/CLI, `32 MB` in the web API) during `zlib` inflation.
- **Path Traversal Prevention:** `safe_filename()` reduces embedded filenames to bare basenames, rejecting `.`, `..`, null bytes, and path separators.
- **Web API Controls (`web/backend/limits.py`):** 16 MB per-file upload limit, 50-file batch cap, magic-number cover validation (`PNG`/`BMP` only), sliding-window per-IP rate limiting (30 requests / 60s), and per-request `TemporaryDirectory` cleanup.

---

## Supported File Formats and Techniques

| Technique | CLI Group | Carrier Format | Capacity | Robustness | Extra Required |
|---|---|---|---|---|---|
| **Image LSB (keyed/seq)** | `obscurax image` | PNG, BMP (RGB/RGBA/R/G/B, 1–4 bpc) | High | Destroyed by lossy re-encode | Core |
| **JPEG DCT (JSteg)** | `obscurax jpeg` | JPEG (quantized AC coefficients) | Medium | Survives byte-copy; wiped on re-encode | `[jpeg]` (`jpeglib`) |
| **Audio LSB** | `obscurax audio` | 16-bit PCM WAV (1–4 bits/sample) | High | Destroyed by requantization | Core |
| **Audio Spread-Spectrum** | `obscurax audio --method spread` | 16-bit PCM WAV | Low | Survives additive noise & mild filtering | Core |
| **Appended / Polyglot** | `obscurax meta --technique appended` | PNG, JPEG, or arbitrary binary | Disk-bound | Survives copy; stripped by re-parse | Core |
| **EXIF Metadata** | `obscurax meta --technique exif` | JPEG (`UserComment` / APP1) | ~48 KB | Wiped by metadata stripping | `[docs-fmt]` (`piexif`) |
| **Zero-Width Unicode** | `obscurax meta --technique zerowidth` | UTF-8 text (`\u200b` / `\u200c`) | Unbounded | Wiped by sanitization/re-encoding | Core |
| **PDF Document Info** | `obscurax meta --technique pdf` | PDF custom info dictionary | Unbounded | Wiped by PDF re-distill/strip | `[docs-fmt]` (`pypdf`) |
| **DOCX OOXML Part** | `obscurax meta --technique docx` | `.docx` ZIP container | Unbounded | Wiped by document resave | Core |
| **Network Covert Channel** | `obscurax net` **(Lab Only)** | IPv4 `IP.id` (16b) or TCP `seq` (32b) | Tiny | Rewritten by NAT/firewalls | `[network]` (`scapy`) + root |

> **Web App Scope:** The web console supports **PNG** and **BMP** images via the spatial LSB codec (`image`) and full steganalysis on uploaded covers. Raw packet crafting (`net`) is intentionally excluded from the HTTP API.

---

## Detection Methods

ObscuraX's blue-team pipeline (`src/stagy/analysis/`) combines statistical estimators, deterministic structural analyzers, and Bayesian LLR fusion (`report.py`, `evaluate.py`):

1. **Chi-Square (`chi_square.py`):** Westfeld–Pfitzmann pair-of-values histogram test (`exp(-min(chi/df))` across fixed regions). Quickly detects sequential LSB embedding.
2. **RS Analysis (`rs_analysis.py`):** Fridrich regular/singular pixel-group spatial correlation estimator. Detects both sequential and keyed LSB scattering.
3. **Sample-Pair Analysis (`sample_pairs.py`):** Dumitrescu–Wu–Wang sample-pair state-transition estimator. Independent spatial correlation signal.
4. **Reference Diff (`report.py`):** Compares suspect vs. known-clean original by measuring whether bit changes are confined to bit plane 0.
5. **File Carving (`filecarve.py`):** Scans past format EOF markers (`IEND` for PNG, `FFD9` for JPEG) for embedded ZIP, PNG, JPEG, GIF, PDF, GZIP, RAR, 7z, BZIP2, TAR, and OGG signatures.
6. **Shannon Entropy (`entropy.py`):** Sliding-window entropy scanner flagging high-entropy (`>= 7.0` bits/byte) encrypted/compressed blobs appended after EOF.
7. **PNG Text-Chunk Analyzer (`png_text.py`):** Inspects `tEXt`, `zTXt`, and `iTXt` chunks for raw/base64 file signatures (including ObscuraX `STGY` headers) or opaque high-entropy payloads while whitelisting standard XMP packets.

Verdicts are issued as **`clean`**, **`suspicious`**, or **`likely-stego`** based on calibrated false-positive operating budgets (`10%` and `1%` FPR on held-out benchmark splits) under an explicit base-rate prior (default `0.001`). See [docs/detection-benchmark.md](docs/detection-benchmark.md) and [docs/advanced-techniques.md](docs/advanced-techniques.md) for deep technical details.

---

## Technology Stack

- **Core & CLI:** Python `>=3.11`, Pillow, NumPy, `cryptography`, `argon2-cffi`, Typer, Rich
- **Optional Codecs:** `jpeglib` (JPEG DCT), `piexif` (EXIF), `pypdf` (PDF), `scapy` (Network covert channel)
- **Backend API:** FastAPI, Uvicorn, Pydantic, `python-multipart`
- **Frontend Console:** React 19, TypeScript 5.6, Vite 6, Tailwind CSS v4 (OKLCH design tokens)
- **Quality & Testing:** pytest, Hypothesis, httpx, Ruff, Mypy (`strict = true`)
- **Containerization:** Docker, Docker Compose, Nginx

---

## Project Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        CLI["CLI (obscurax / Typer + Rich)"]
        UI["Web Console (React 19 + Vite + Tailwind v4)"]
    end

    subgraph Edge["Web & Security Boundary"]
        NGINX["Nginx Reverse Proxy (Same-Origin /api)"]
        API["FastAPI API (web/backend/app.py)"]
        LIMITS["Upload Guards (Magic Bytes, 16 MB Cap, Rate Limit, Temp Cleanup)"]
    end

    subgraph Core["Core Library (src/stagy)"]
        ENTRY["Public API (hide / reveal)"]
        CRYPTO["Crypto & Keying (Argon2id / scrypt, HKDF-Expand, AES-256-GCM)"]
        FRAME["Container Frame (STGY Magic, CRC32, Safe Filename, Bomb Guard)"]
    end

    subgraph Codecs["Carrier Codecs (src/stagy/codecs)"]
        LSB["Spatial LSB (PNG, BMP, WAV PCM16)"]
        DCT["Transform & Spread (JPEG DCT, Audio Spread-Spectrum)"]
        META["Metadata & Docs (Appended, EXIF, Zero-Width, PDF, DOCX)"]
        NET["Lab Network Channel (IP.id / TCP seq — CLI Only)"]
    end

    subgraph Analysis["Steganalysis Engine (src/stagy/analysis)"]
        STAT["Statistical Estimators (Chi-Square, RS Analysis, Sample-Pairs)"]
        STRUCT["Structural Analyzers (File Carving, Shannon Entropy, PNG Text, Ref Diff)"]
        FUSE["Bayesian LLR Fusion & Calibration (MITRE ATT&CK T1027.003)"]
    end

    UI -->|"HTTP /api/*"| NGINX
    NGINX --> API
    API --> LIMITS
    LIMITS --> ENTRY
    LIMITS --> FUSE
    CLI --> ENTRY
    CLI --> NET
    CLI --> FUSE

    ENTRY --> CRYPTO
    CRYPTO --> FRAME
    FRAME --> LSB
    FRAME --> DCT
    FRAME --> META
    FRAME --> NET

    STAT --> FUSE
    STRUCT --> FUSE
```

---

## Folder Structure

```text
ObscuraX/
├── .claude/
│   └── launch.json                 # Local dev launcher configs
├── .github/workflows/
│   ├── ci.yml                      # Ruff, mypy, and pytest CI workflow
│   └── release.yml                 # Build, CycloneDX SBOM, and checksums
├── docs/
│   ├── advanced-techniques.md      # JPEG DCT, spread-spectrum, and network notes
│   └── detection-benchmark.md      # Calibration methodology and metrics
├── src/stagy/
│   ├── __init__.py                 # Public hide() / reveal() API
│   ├── bitstream.py                # MSB/LSB bit packing helpers
│   ├── container.py                # Binary container framing, CRC32, safe_filename
│   ├── crypto.py                   # Argon2id/scrypt, HKDF-Expand, AES-256-GCM
│   ├── errors.py                   # Exception hierarchy (StagyError, etc.)
│   ├── permutation.py              # Keyed Fisher-Yates/PRNG index permutation
│   ├── version.py                  # Package version (1.0.0)
│   ├── analysis/                   # Steganalysis & calibration benchmark suite
│   │   ├── benchmark.py
│   │   ├── bitplane.py
│   │   ├── calibration.json
│   │   ├── chi_square.py
│   │   ├── corpus.py
│   │   ├── entropy.py
│   │   ├── evaluate.py
│   │   ├── filecarve.py
│   │   ├── png_text.py
│   │   ├── report.py
│   │   ├── rs_analysis.py
│   │   └── sample_pairs.py
│   ├── cli/
│   │   └── main.py                 # Typer CLI entry point (`obscurax`)
│   └── codecs/                     # Bit-carrier codecs
│       ├── __init__.py
│       ├── audio_spread.py
│       ├── audio_wav.py
│       ├── base.py
│       ├── documents.py
│       ├── image_jpeg.py
│       ├── image_lsb.py
│       ├── metadata.py
│       └── network.py
├── tests/
│   ├── roundtrip/                  # Codec embed/extract roundtrip tests
│   ├── unit/                       # Crypto, container, CLI, and detector tests
│   └── web/                        # FastAPI API & security control tests
├── web/
│   ├── backend/
│   │   ├── app.py                  # FastAPI server
│   │   ├── limits.py               # Upload caps, magic whitelist, rate limiter
│   │   └── Dockerfile
│   └── frontend/
│       ├── public/                 # ObscuraX SVG logos & favicon
│       ├── src/
│       │   ├── components/         # ObscuraXLogo, Dropzone, CapacityMeter, Histogram, Verdict
│       │   ├── views/              # HideView, RevealView, DetectView
│       │   ├── api.ts              # Typed API client
│       │   ├── App.tsx
│       │   └── index.css           # Tailwind v4 OKLCH theme tokens
│       ├── DESIGN.md
│       ├── Dockerfile
│       ├── index.html
│       ├── nginx.conf
│       ├── package.json
│       └── vite.config.ts
├── .env.example                    # Example environment configuration
├── CHANGELOG.md
├── docker-compose.yml
├── LICENSE
├── pyproject.toml
├── README.md
└── ROADMAP.md
```

---

## Prerequisites

- **Python:** `3.11` or newer
- **Node.js & npm:** `Node >= 20` (tested with Node 24 / npm 11) for the web frontend
- **Docker & Docker Compose:** Optional, for containerized self-hosting

---

## Installation Instructions

### 1. Clone and Create a Virtual Environment

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**Linux / macOS:**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 2. Install Python Package & Dependencies

Install the full development environment (includes core library, CLI, FastAPI web backend, all optional codecs, tests, Ruff, and Mypy):
```bash
pip install -e ".[dev]"
```

Or install only specific extras:
```bash
pip install -e .                  # Core library + CLI only
pip install -e ".[web]"           # Core + FastAPI/Uvicorn backend
pip install -e ".[jpeg,docs-fmt]" # Core + JPEG DCT, EXIF, and PDF codecs
pip install -e ".[network]"       # Core + Scapy network channel
```

### 3. Install Frontend Dependencies

```bash
npm --prefix web/frontend ci
```

---

## Environment Variable Setup

Copy `.env.example` to `.env` if customizing environment defaults:

```bash
cp .env.example .env
```

Available environment variables (verified in source):

| Variable | Component | Default | Description |
|---|---|---|---|
| `OBSCURAX_CORS_ORIGINS` | Backend (`web/backend/app.py`) | `http://localhost:5173` | Comma-separated allowed CORS origins. (`STAGY_CORS_ORIGINS` is also accepted as a fallback.) |
| `OBSCURAX_KEY` | CLI (`src/stagy/cli/main.py`) | *unset* | Optional passphrase used when `--key` is omitted. (`STAGY_KEY` is also accepted as a fallback.) |

---

## How to Run the Backend

With your virtual environment activated:

```bash
uvicorn web.backend.app:app --reload --host 127.0.0.1 --port 8000
```

- Health check: `http://127.0.0.1:8000/api/health`
- Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

---

## How to Run the Frontend

Start the Vite development server (automatically proxies `/api` requests to `http://127.0.0.1:8000`):

```bash
npm --prefix web/frontend run dev
```

- Web Console URL: `http://localhost:5173`
- Production typecheck & bundle build:
  ```bash
  npm --prefix web/frontend run build
  ```

---

## Docker Setup

ObscuraX ships a production-ready two-container setup in `docker-compose.yml`:
- `api`: Runs FastAPI + Uvicorn (`web/backend/Dockerfile`) on an internal-only Docker network (`api:8000`), not published to the host.
- `web`: Builds the Vite frontend and serves it via Nginx (`web/frontend/Dockerfile`, `web/frontend/nginx.conf`), proxying `/api/` to `api:8000` on the same origin.

```bash
docker compose up --build
```

Access the application at `http://localhost:8080`.

---

## CLI Usage Examples

After installing (`pip install -e ".[dev]"`), invoke the CLI with `obscurax` (or `python -m stagy.cli.main`):

### Image LSB (PNG / BMP)
```bash
obscurax image capacity -c cover.png --bits 1 --channels RGB
obscurax image embed   -c cover.png -p secret.txt -o stego.png --key "passphrase" --compress
obscurax image extract -i stego.png -o recovered.txt --key "passphrase"
```

### Audio WAV (LSB & Spread-Spectrum)
```bash
obscurax audio capacity -c cover.wav --bits 1
obscurax audio embed   -c cover.wav -p secret.txt -o stego.wav --key "passphrase"
obscurax audio extract -i stego.wav -o recovered.txt --key "passphrase"

# Noise-resilient spread-spectrum audio
obscurax audio embed   -c cover.wav -p secret.txt -o stego.wav --method spread --key "passphrase"
obscurax audio extract -i stego.wav -o recovered.txt --method spread --key "passphrase"
```

### JPEG DCT (JSteg)
```bash
obscurax jpeg capacity -c cover.jpg
obscurax jpeg embed   -c cover.jpg -p secret.txt -o stego.jpg --key "passphrase"
obscurax jpeg extract -i stego.jpg -o recovered.txt --key "passphrase"
```

### Metadata & Document Carriers
```bash
# Techniques: appended | exif | zerowidth | pdf | docx
obscurax meta embed   --technique exif -c cover.jpg -p secret.txt -o stego.jpg --key "passphrase"
obscurax meta extract --technique exif -i stego.jpg -o recovered.txt --key "passphrase"
obscurax meta scan    -i suspect.jpg
```

### Steganalysis & Benchmarking
```bash
obscurax detect -i suspect.png
obscurax detect -i suspect.png --reference original.png
obscurax detect -i ./shared_folder --jobs 0 --report json -o report.json
obscurax detect -i ./shared_folder --fail-on-flag

# Run detection benchmark and recalibrate
obscurax bench --covers ./photos --fit
```

### Network Covert Channel (Lab Use Only)
```bash
obscurax net send -p secret.txt --dst 10.0.0.2 --field ip_id --key "passphrase"
obscurax net recv --count 86 --field ip_id -o recovered.txt --key "passphrase"
```

### Python Library API
```python
import stagy

stagy.hide("cover.png", b"secret bytes", "stego.png", passphrase="pw", compress=True)
result = stagy.reveal("stego.png", passphrase="pw")
print(result.payload, result.filename, result.was_encrypted)
```

---

## Screenshots

> **Note:** Pre-captured UI screenshots are not included in this repository. Start the backend and frontend locally to preview all three workflows live at `http://localhost:5173`.

- **Hide Workflow (`HideView`):** Cover & payload dropzones, live framing-aware capacity meter, encryption/compression toggles, bit-depth and channel selectors, and downloadable stego PNG output.
- **Reveal Workflow (`RevealView`):** Stego dropzone, passphrase & extraction parameter controls, safe UTF-8 text preview, and binary download.
- **Detect Workflow (`DetectView`):** Suspect + optional reference dropzones, calibrated verdict banner (`Clean` / `Suspicious` / `Likely stego`), per-detector signal scores, rendered LSB bit-plane image, and client-side luminance/value-pair imbalance histograms.

---

## Troubleshooting

- **"Cannot reach the ObscuraX API" in the web UI:** Ensure the FastAPI backend is running on `127.0.0.1:8000` (`uvicorn web.backend.app:app --reload`). If running the frontend on a custom origin/port, set `OBSCURAX_CORS_ORIGINS` accordingly.
- **HTTP 415 Unsupported Media Type on `/api/embed` or `/api/capacity`:** The web API only accepts lossless `PNG` and `BMP` files (verified by magic bytes, not file extension). JPEG/WebP images are intentionally rejected because lossy compression destroys LSB payloads.
- **Optional codec error (`jpeglib`, `piexif`, `pypdf`, `scapy`):** Install the required optional extra (`pip install -e ".[dev]"` installs all of them).
- **"no fitted calibration found" warning in CLI:** Ensure `src/stagy/analysis/calibration.json` is intact or regenerate it with `obscurax bench --covers /path/to/clean/photos --fit`.
- **Network covert channel fails or requires elevated privileges:** Raw packet crafting via Scapy requires root/`CAP_NET_RAW` (or Npcap on Windows) and a flat lab network where NAT/firewalls do not rewrite IP IDs or TCP sequence numbers.

---

## Security Considerations and Limitations

- **Detection Floor:** Very small payloads in large covers (~0.5% capacity fill) fall below statistical noise floors and can still score `clean`. A `clean` verdict indicates no evidence found, not proof of absence.
- **Base-Rate Prior:** At the default `0.001` (1-in-1000) prior, strong statistical evidence often produces a low single-digit posterior percentage (e.g., `2%`). Adjust `--prior` in targeted hunts.
- **Calibration Provenance:** The bundled `calibration.json` was fitted on synthetic covers as a regression guard. For production detection on real camera photos, re-fit with `obscurax bench --covers <real_photos_dir> --fit`.
- **TLS & Transport Privacy:** Web form passphrases and uploaded covers transit the HTTP multipart request body and are processed server-side in ephemeral per-request temp directories; always terminate TLS at a reverse proxy (e.g., Traefik/Nginx) in production.
- **Single-Worker Rate Limiter:** The built-in IP rate limiter (`30 req / 60s`) uses an in-process sliding window (`web/backend/limits.py`). Multi-worker production deployments should place rate limiting in an external reverse proxy or shared store.
- **Carrier Fragility:** LSB and metadata techniques do not survive lossy recompression, image resizing, or metadata stripping.
- **Lab-Only Network Channel:** `obscurax net` crafts raw packets via Scapy, requires root/`CAP_NET_RAW` (or Npcap), and will not traverse NAT or stateful firewalls that rewrite header fields.

---

## Contribution Guidelines

1. Fork the repository and create a feature branch.
2. Install dev dependencies (`pip install -e ".[dev]"` and `npm --prefix web/frontend ci`).
3. Ensure all checks pass before opening a pull request:
   ```bash
   ruff check src tests web
   mypy src/stagy web
   pytest -q
   npm --prefix web/frontend run typecheck
   npm --prefix web/frontend run build
   ```
4. Keep core crypto/container framing decoupled from carrier codecs and add regression tests for any new codecs or analyzers.

---

## License

MIT — see [LICENSE](LICENSE).
