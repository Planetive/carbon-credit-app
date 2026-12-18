import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-[10px] border border-dashed border-rc-line bg-white px-6 py-10 text-center">
      <p className="text-sm font-semibold text-rc-ink">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-rc-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
