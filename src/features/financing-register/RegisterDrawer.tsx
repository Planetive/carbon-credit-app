import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function RegisterDrawer({
  open,
  title,
  description,
  onOpenChange,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  description?: string;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex h-full w-full flex-col gap-0 overflow-hidden border-l border-[#E6EBE8] bg-white p-0 sm:max-w-xl md:max-w-2xl"
      >
        <SheetHeader className="border-b border-[#E6EBE8] px-5 py-4 pr-12 text-left">
          <SheetTitle className="text-[20px] font-bold tracking-[-0.02em] text-[#10221C]">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="text-[13px] leading-5 text-[#5C6B66]">{description}</SheetDescription>
          ) : null}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        <div className="sticky bottom-0 border-t border-[#E6EBE8] bg-white px-5 py-3">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
