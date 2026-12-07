import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppContext } from "../context/AppContext";
import { computeImageForensics } from "../utils/imageMetrics";
import type { ForensicsChartsData } from "../utils/imageMetrics";

interface Props {
  file: File;
}

type ChannelTab = "rgb" | "red" | "green" | "blue";

export function Histogram({ file }: Props) {
  const { theme } = useAppContext();
  const [data, setData] = useState<ForensicsChartsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [channelTab, setChannelTab] = useState<ChannelTab>("rgb");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [file]);

  useEffect(() => {
    let alive = true;
    setData(null);
    setFailed(false);
    computeImageForensics(file).then((res) => {
      if (!alive) return;
      if (res) setData(res);
      else setFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [file]);

  if (failed) {
    return (
      <p className="text-sm text-[var(--text-secondary)]">
        Pixel forensics charts unavailable for this file.
      </p>
    );
  }
  if (!data) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-36 w-full rounded-lg" />
        <div className="skeleton h-32 w-full rounded-lg" />
      </div>
    );
  }

  const inkStroke = theme === "light" ? "#111827" : "#FFFFFF";
  const gridStroke = theme === "light" ? "rgba(17,24,39,0.08)" : "rgba(255,255,255,0.10)";
  const tickFill = theme === "light" ? "rgba(17,24,39,0.55)" : "rgba(255,255,255,0.55)";

  const tooltipStyle = {
    backgroundColor: theme === "light" ? "#FFFFFF" : "#111827",
    border: `1px solid ${theme === "light" ? "rgba(17,24,39,0.14)" : "rgba(255,255,255,0.18)"}`,
    borderRadius: "8px",
    fontSize: "12px",
    color: inkStroke,
  };

  const activeChannelImg =
    channelTab === "red"
      ? data.channels.redUrl
      : channelTab === "green"
        ? data.channels.greenUrl
        : channelTab === "blue"
          ? data.channels.blueUrl
          : previewUrl;

  return (
    <div className="space-y-6">
      {/* Channel Decomposition Preview */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Channel Decomposition{" "}
            <span className="num text-xs font-normal text-[var(--text-muted)]">
              ({data.width}×{data.height}px)
            </span>
          </span>
          <div className="flex gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-1">
            {(
              [
                { id: "rgb", label: "Composite" },
                { id: "red", label: "R" },
                { id: "green", label: "G" },
                { id: "blue", label: "B" },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChannelTab(c.id)}
                className={`num rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  channelTab === c.id
                    ? "bg-[#2563EB] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        {activeChannelImg && (
          <div className="overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-muted)] p-2">
            <img
              src={activeChannelImg}
              alt={`${channelTab.toUpperCase()} channel view`}
              className="max-h-60 w-full rounded object-contain"
            />
          </div>
        )}
      </div>

      {/* Luminance Distribution */}
      <div>
        <p className="mb-2 text-sm font-medium text-[var(--text-primary)]">
          Luminance Distribution (Rec. 601)
        </p>
        <div className="h-40 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.luminanceBins}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="bin" tick={{ fontSize: 11, fill: tickFill }} />
              <YAxis hide />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="count"
                name="Pixels"
                stroke="#2563EB"
                fill="#2563EB"
                fillOpacity={0.14}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Value-Pair Imbalance */}
      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Value-Pair Imbalance (|Even − Odd| per Pair)
          </p>
          <span
            className={`num text-xs font-semibold ${
              data.meanPairImbalance < 0.15 ? "text-[var(--text-primary)]" : "text-[#2563EB]"
            }`}
          >
            mean {data.meanPairImbalance.toFixed(3)}{" "}
            {data.meanPairImbalance < 0.15 ? "(flattened — PoV signature)" : "(natural variance)"}
          </span>
        </div>
        <div className="h-36 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.pairImbalanceBins}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="pair" tick={{ fontSize: 11, fill: tickFill }} />
              <YAxis domain={[0, 1]} hide />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar
                dataKey="delta"
                name="Imbalance"
                fill={data.meanPairImbalance < 0.15 ? inkStroke : "#2563EB"}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* RGB Channel Distribution */}
      <div>
        <p className="mb-2 text-sm font-medium text-[var(--text-primary)]">
          Channel Intensity Profile (R / G / B)
        </p>
        <div className="h-40 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.rgbHistogram}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: tickFill }} />
              <YAxis hide />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="r"
                name="Red Channel"
                stroke="#2563EB"
                fill="#2563EB"
                fillOpacity={0.12}
                strokeWidth={1.75}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="g"
                name="Green Channel"
                stroke={inkStroke}
                fill={inkStroke}
                fillOpacity={0.08}
                strokeWidth={1.5}
                strokeDasharray="4 2"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="b"
                name="Blue Channel"
                stroke="#2563EB"
                strokeOpacity={0.45}
                fill="none"
                strokeWidth={1.5}
                strokeDasharray="2 2"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
