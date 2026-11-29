import { jsPDF } from "jspdf";
import { BUSINESS } from "@/lib/business";
import { invoicePdfFilename, renderInvoicePdf } from "@/lib/invoice-pdf";
import { savePdfFile } from "@/lib/savePdf";
import type { Invoice } from "@/lib/types";

let cachedLogo: string | null = null;
let logoPending: Promise<string | null> | null = null;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Start fetching the logo so a phone tap can build the PDF without waiting. */
export function warmInvoiceLogo(): void {
  if (typeof window === "undefined") return;
  if (cachedLogo || logoPending) return;
  logoPending = fetch(BUSINESS.logoSrc)
    .then((res) => {
      if (!res.ok) throw new Error("Logo could not be loaded");
      return res.blob();
    })
    .then(blobToDataUrl)
    .then((url) => {
      cachedLogo = url;
      return url;
    })
    .catch(() => {
      cachedLogo = null;
      return null;
    });
}

if (typeof window !== "undefined") warmInvoiceLogo();

/**
 * Build a one-page text PDF. On a phone this opens the share sheet
 * (Mail or Files) instead of photographing the page.
 */
export async function downloadInvoicePdf(invoice: Invoice): Promise<void> {
  let logo: string | null = null;
  if (invoice.showLogo !== false) {
    if (!cachedLogo && !logoPending) warmInvoiceLogo();
    if (!cachedLogo && logoPending) await logoPending;
    logo = cachedLogo;
  }

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  renderInvoicePdf(pdf, invoice, logo);
  await savePdfFile(pdf.output("blob"), invoicePdfFilename(invoice.invoiceNumber));
}
