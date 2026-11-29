import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InvoicePreview } from "@/components/InvoicePreview";
import { BUSINESS } from "@/lib/business";
import { createDefaultInvoice, normalizeInvoice } from "@/lib/defaults";
import type { Invoice } from "@/lib/types";

describe("normalizeInvoice", () => {
  it("defaults missing showLogo to true", () => {
    const { showLogo, ...rest } = createDefaultInvoice();
    expect(showLogo).toBe(true);
    expect(normalizeInvoice(rest as Invoice).showLogo).toBe(true);
  });

  it("keeps an explicit false", () => {
    expect(
      normalizeInvoice({ ...createDefaultInvoice(), showLogo: false }).showLogo,
    ).toBe(false);
  });
});

describe("InvoicePreview", () => {
  it("includes the logo when the option is on", () => {
    const html = renderToStaticMarkup(
      createElement(InvoicePreview, { invoice: createDefaultInvoice() }),
    );
    expect(html).toContain(BUSINESS.logoSrc);
    expect(html).toContain(BUSINESS.owner);
    expect(html).toContain("Thank you for your business.");
    expect(html).not.toContain("#5c4a32");
    expect(html).not.toContain("#c4a574");
    expect(html).not.toContain("#8a9a7b");
  });

  it("hides the logo when the option is off", () => {
    const html = renderToStaticMarkup(
      createElement(InvoicePreview, {
        invoice: { ...createDefaultInvoice(), showLogo: false },
      }),
    );
    expect(html).not.toContain(BUSINESS.logoSrc);
    expect(html).toContain(BUSINESS.name);
    expect(html).toContain("Thank you for your business.");
  });
});
