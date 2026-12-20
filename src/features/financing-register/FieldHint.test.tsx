import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FieldHint } from "./FieldHint";
import { FIELD_HELP } from "./fieldHelp";

describe("field hint accessibility", () => {
  it("exposes a labelled information button for keyboard and assistive technology", () => {
    const markup = renderToStaticMarkup(
      <TooltipProvider>
        <FieldHint label="Counterparty" text={FIELD_HELP.counterparty} />
      </TooltipProvider>,
    );
    expect(markup).toContain('aria-label="Counterparty information"');
    expect(markup).toContain('type="button"');
  });
});
