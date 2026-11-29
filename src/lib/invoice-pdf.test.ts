import { describe, expect, it } from "vitest";
import { jsPDF } from "jspdf";
import { createDefaultInvoice } from "@/lib/defaults";
import { BUSINESS } from "@/lib/business";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import type { Invoice } from "@/lib/types";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function render(invoice: Invoice, logo: string | null = null) {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: false,
  });
  renderInvoicePdf(pdf, invoice, logo);
  return pdf;
}

function raw(pdf: jsPDF): string {
  return Buffer.from(pdf.output("arraybuffer")).toString("latin1");
}

function filledInvoice(): Invoice {
  const invoice = createDefaultInvoice();
  invoice.invoiceNumber = "RR015";
  invoice.jobDate = "2026-11-26";
  invoice.invoiceDate = "2026-11-26";
  invoice.dueDate = "2026-12-06";
  invoice.status = "Due by";
  invoice.client = {
    name: "Lucky & Lucky Pty Ltd\nT/A: Lucky Lawns Mowing",
    addressLine1: "380 Devonshire Rd",
    addressLine2: "Kemps Creek NSW",
  };
  invoice.serviceDetails.serviceName =
    "Sub contractor - Office Admin - 21/11/26 to 28/11/26";
  invoice.lineItems = [
    {
      id: "line-1",
      service: "Office Administration",
      details: "",
      hours: 11.3,
      rate: 27,
      amount: "",
    },
  ];
  return invoice;
}

describe("renderInvoicePdf", () => {
  it("fits the office invoice on one black-and-white page", () => {
    const pdf = render(filledInvoice());
    expect(pdf.getNumberOfPages()).toBe(1);
    const text = raw(pdf);
    expect(text).toContain("Invoice");
    expect(text).toContain("RR015");
    expect(text).toContain(BUSINESS.name);
    expect(text).toContain(BUSINESS.owner);
    expect(text).toContain("ABN 89 766 007 046");
    expect(text).toContain("Lucky & Lucky Pty Ltd");
    expect(text).toContain("Office Administration");
    expect(text).toContain("TOTAL DUE");
    expect(text).toContain("032-076");
    expect(text).toContain("1 / 1");
    expect(text).not.toContain("Ask the accountant");
  });

  it("stays on one page with the logo, and without it", () => {
    const withLogo = filledInvoice();
    withLogo.showLogo = true;
    const withoutLogo = filledInvoice();
    withoutLogo.showLogo = false;

    const logoPdf = render(withLogo, TINY_PNG);
    const plainPdf = render(withoutLogo, TINY_PNG);
    expect(logoPdf.getNumberOfPages()).toBe(1);
    expect(plainPdf.getNumberOfPages()).toBe(1);
    expect(raw(logoPdf)).toContain("/Subtype /Image");
    expect(raw(plainPdf)).not.toContain("/Subtype /Image");
  });

  it("shrinks a long invoice onto a single page", () => {
    const invoice = createDefaultInvoice();
    invoice.invoiceNumber = "LONG";
    invoice.lineItems = Array.from({ length: 18 }, (_, index) => ({
      id: `line-${index}`,
      service: `Room reset and linen change for wing ${index + 1}`,
      details: "Includes high-touch surfaces, floors, and a note for the next visit",
      hours: "",
      rate: "",
      amount: 40 + index,
    }));
    invoice.recommendations = Array.from({ length: 8 }, (_, index) => ({
      id: `rec-${index}`,
      text: `Follow up ${index + 1}: book the next clean before the month ends so the home stays at the same standard.`,
      included: true,
    }));

    const pdf = render(invoice, TINY_PNG);
    expect(pdf.getNumberOfPages()).toBe(1);
    expect(raw(pdf)).toContain("TOTAL DUE");
    expect(raw(pdf)).toContain("Follow up 8");
  });
});
