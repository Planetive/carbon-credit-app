type LoadingStateProps = {
  label?: string;
  rows?: number;
};

export function LoadingState({ label = "Loading", rows = 3 }: LoadingStateProps) {
  return (
    <div className="space-y-2" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-10 animate-pulse rounded-lg bg-[#E6EBEF]"
          style={{ width: `${100 - index * 8}%` }}
        />
      ))}
    </div>
  );
}
