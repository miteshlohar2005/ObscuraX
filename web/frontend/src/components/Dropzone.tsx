import { FileUp, Image as ImageIcon, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatBytes } from "../api";

interface Props {
  label: string;
  hint?: string;
  accept?: string;
  file: File | null;
  onFile: (f: File | null) => void;
  preview?: boolean;
}

export function Dropzone({ label, hint, accept, file, onFile, preview }: Props) {
  const [over, setOver] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file || !preview) {
      setUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(file);
    setUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [file, preview]);

  const take = useCallback(
    (f: File | null) => {
      onFile(f);
    },
    [onFile],
  );

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-[var(--text-primary)]">{label}</span>
        {hint && <span className="text-xs text-[var(--text-muted)]">{hint}</span>}
      </div>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files[0] ?? null);
        }}
        className={`w-full rounded-lg border border-dashed p-4 text-left transition-colors duration-200 ${
          over
            ? "border-[#2563EB] bg-[var(--bg-blue-tint)]"
            : file
              ? "border-[var(--border-strong)] bg-[var(--bg-muted)]"
              : "border-[var(--border-strong)] bg-[var(--bg-page)] hover:border-[#2563EB] hover:bg-[var(--bg-muted)]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => take(e.target.files?.[0] ?? null)}
        />
        {file ? (
          <div className="flex items-center gap-3">
            {url ? (
              <img
                src={url}
                alt=""
                className="h-12 w-12 shrink-0 rounded-lg border border-[var(--border-color)] object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] text-[#2563EB]">
                <ImageIcon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="num truncate text-sm font-medium text-[var(--text-primary)]">
                {file.name}
              </div>
              <div className="num mt-0.5 text-xs text-[var(--text-muted)]">
                {formatBytes(file.size)}
                {file.type ? ` · ${file.type}` : ""}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] text-[var(--text-secondary)]">
              <FileUp className="h-4 w-4" />
            </div>
            <div className="text-sm text-[var(--text-secondary)]">
              Drop a file here, or <span className="font-medium text-[#2563EB]">browse</span>
            </div>
          </div>
        )}
      </button>

      {file && (
        <button
          type="button"
          onClick={() => {
            if (inputRef.current) inputRef.current.value = "";
            take(null);
          }}
          className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear file
        </button>
      )}
    </div>
  );
}
