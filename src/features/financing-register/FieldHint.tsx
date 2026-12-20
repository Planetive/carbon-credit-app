import { useState } from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function FieldHint({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#64748B] hover:text-[#0F6E56] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D9E75]"
          aria-label={`${label} information`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setOpen((value) => !value);
          }}
        >
          <Info className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-[13px] leading-5" side="top">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

export function FieldLabel({
  label,
  hint,
  htmlFor,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
}) {
  return (
    <span className="mb-2 flex items-center gap-1.5">
      <label className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#64748B]" htmlFor={htmlFor}>
        {label}
      </label>
      {hint ? <FieldHint label={label} text={hint} /> : null}
    </span>
  );
}
