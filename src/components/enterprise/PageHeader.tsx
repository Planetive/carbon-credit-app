import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
};

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-rc-line pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rc-primary">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-[1.65rem] font-semibold tracking-[-0.03em] text-rc-ink">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm leading-relaxed text-rc-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
