const TONES = {
  ready: { dot: "bg-rc-emerald", text: "text-rc-primary", surface: "bg-[#E7F6F0]" },
  partial: { dot: "bg-amber-500", text: "text-amber-900", surface: "bg-amber-50" },
  attention: { dot: "bg-red-500", text: "text-red-800", surface: "bg-red-50" },
  neutral: { dot: "bg-slate-400", text: "text-rc-muted", surface: "bg-slate-50" },
} as const;

type StatusIndicatorProps = {
  tone: keyof typeof TONES;
  label: string;
};

export function StatusIndicator({ tone, label }: StatusIndicatorProps) {
  const palette = TONES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${palette.surface} ${palette.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${palette.dot}`} aria-hidden />
      {label}
    </span>
  );
}
