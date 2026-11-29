import { jsPDF } from "jspdf";
import { BUSINESS, paymentNoteForDueDate } from "@/lib/business";
import {
  formatDisplayDate,
  formatMoney,
  lineAmount,
  lineDetailsDisplay,
  serviceSummary,
  subtotal,
} from "@/lib/calc";
import type { Invoice } from "@/lib/types";

const PAGE_W = 210;
const PAGE_H = 297;
const LEFT = 18;
const RIGHT = PAGE_W - 18;
const TOP = 15;
const BOTTOM = 16;
const WIDTH = RIGHT - LEFT;

const INK: RGB = [28, 28, 28];
const MUTED: RGB = [90, 90, 90];
const RULE: RGB = [186, 186, 186];
const LOGO_RATIO = 1024 / 968;

type RGB = [number, number, number];
type Style = "normal" | "bold" | "italic" | "bolditalic";

type Cmd =
  | {
      kind: "text";
      x: number;
      y: number;
      lines: string[];
      align: "left" | "right";
      style: Style;
      pt: number;
      color: RGB;
    }
  | { kind: "rule"; y: number; weight: number }
  | { kind: "image"; data: string; x: number; y: number; w: number; h: number };

function scaleFactor(pdf: jsPDF): number {
  return (pdf.internal as { scaleFactor: number }).scaleFactor;
}

function pdfSafe(value: string): string {
  return value
    .replace(/\u00a0/g, " ")
    .replace(/\u202f/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2212/g, "-");
}

function pdfMoney(amount: number): string {
  return pdfSafe(formatMoney(amount));
}

export function invoicePdfFilename(invoiceNumber: string): string {
  const slug = BUSINESS.name.replace(/\s+/g, "-");
  const num = invoiceNumber.trim().replace(/[^\w.-]+/g, "") || "draft";
  return `${slug}-Invoice-${num}.pdf`;
}

function layout(pdf: jsPDF, invoice: Invoice, logo: string | null, scale: number) {
  const cmds: Cmd[] = [];
  let y = TOP;

  const pt = (value: number) => value * scale;
  const mm = (value: number) => value * scale;

  function step(size: number): number {
    pdf.setFont("times", "normal");
    pdf.setFontSize(pt(size));
    return pdf.getLineHeight() / scaleFactor(pdf);
  }

  function wrap(text: string, width: number, size: number, style: Style = "normal"): string[] {
    pdf.setFont("times", style);
    pdf.setFontSize(pt(size));
    const parts = pdfSafe(text).split(/\n/);
    const lines = parts.flatMap((part) => {
      const wrapped = pdf.splitTextToSize(part.length ? part : " ", width) as string[];
      return wrapped.length ? wrapped : [" "];
    });
    return lines.length ? lines : [" "];
  }

  function text(
    value: string,
    x: number,
    size: number,
    options?: { style?: Style; color?: RGB; align?: "left" | "right"; width?: number },
  ): number {
    const style = options?.style ?? "normal";
    const width = options?.width ?? WIDTH;
    const lines = wrap(value, width, size, style);
    cmds.push({
      kind: "text",
      x,
      y,
      lines,
      align: options?.align ?? "left",
      style,
      pt: size,
      color: options?.color ?? INK,
    });
    y += lines.length * step(size);
    return lines.length;
  }

  function rule(weight = 0.25) {
    cmds.push({ kind: "rule", y, weight });
    y += mm(3.2);
  }

  function gap(amount: number) {
    y += mm(amount);
  }

  function section(title: string) {
    gap(3.2);
    text(title.toUpperCase(), LEFT, 9, { style: "bold" });
    y += mm(0.6);
    rule(0.3);
  }

  const meta = [
    `Invoice No: ${invoice.invoiceNumber.trim() || "-"}`,
    `Job Date: ${formatDisplayDate(invoice.jobDate) || "-"}`,
    `Invoice Date: ${formatDisplayDate(invoice.invoiceDate) || "-"}`,
    `Status: ${invoice.status}`,
  ];
  if (invoice.status === "Due by" && invoice.dueDate) {
    meta.push(`Due Date: ${formatDisplayDate(invoice.dueDate)}`);
  }

  const metaWidth = 78;
  const headerTop = y;

  function drawMeta() {
    text("Invoice", RIGHT, 20, { style: "bold", align: "right", width: metaWidth });
    gap(1);
    for (const line of meta) {
      text(line, RIGHT, 10, { align: "right", width: metaWidth });
    }
  }

  if (logo) {
    const logoW = mm(32);
    const logoH = logoW * LOGO_RATIO;
    cmds.push({ kind: "image", data: logo, x: LEFT, y: headerTop, w: logoW, h: logoH });
    y = headerTop + mm(1);
    drawMeta();
    y = Math.max(y, headerTop + logoH + mm(1.5));
    text(BUSINESS.owner, LEFT, 11, { style: "italic" });
    text(`ABN ${BUSINESS.abn}`, LEFT, 10, { color: MUTED });
    text(BUSINESS.email, LEFT, 10, { color: MUTED });
    text(BUSINESS.mobile, LEFT, 10, { color: MUTED });
  } else {
    const leftWidth = WIDTH - metaWidth - 6;
    text(BUSINESS.name, LEFT, 12, { style: "bold", width: leftWidth });
    text(BUSINESS.owner, LEFT, 11, { style: "italic", width: leftWidth });
    text(`ABN ${BUSINESS.abn}`, LEFT, 10, { color: MUTED, width: leftWidth });
    text(BUSINESS.email, LEFT, 10, { color: MUTED, width: leftWidth });
    text(BUSINESS.mobile, LEFT, 10, { color: MUTED, width: leftWidth });
    const leftBottom = y;
    y = headerTop;
    drawMeta();
    y = Math.max(y, leftBottom);
  }

  gap(1.5);
  rule(0.4);

  section("Billed to");
  const clientName = invoice.client.name.trim() || "Client name";
  text(clientName, LEFT, 11, { style: "bold" });
  if (invoice.client.addressLine1.trim()) text(invoice.client.addressLine1, LEFT, 11);
  if (invoice.client.addressLine2.trim()) text(invoice.client.addressLine2, LEFT, 11);

  section("Service details");
  text(`Service: ${invoice.serviceDetails.serviceName.trim() || "-"}`, LEFT, 11);
  const summary = serviceSummary(invoice.serviceDetails);
  if (summary) text(pdfSafe(summary), LEFT, 10, { color: MUTED });

  const areas = invoice.areas.filter((area) => area.included && area.label.trim());
  if (areas.length > 0) {
    section("Areas serviced");
    for (const area of areas) {
      const note = area.notes.trim();
      text(note ? `${area.label.trim()} - ${note}` : area.label.trim(), LEFT, 11);
    }
  }

  section("Pricing");
  const descW = WIDTH - 96;
  const detailsX = LEFT + descW + 4;
  const detailsW = 60;
  const headY = y;
  const headers: { label: string; x: number; align: "left" | "right"; width: number }[] = [
    { label: "DESCRIPTION", x: LEFT, align: "left", width: descW },
    { label: "DETAILS", x: detailsX, align: "left", width: detailsW },
    { label: "AMOUNT", x: RIGHT, align: "right", width: 28 },
  ];
  for (const header of headers) {
    const lines = wrap(header.label, header.width, 8, "bold");
    cmds.push({
      kind: "text",
      x: header.x,
      y: headY,
      lines,
      align: header.align,
      style: "bold",
      pt: 8,
      color: MUTED,
    });
  }
  y = headY + step(8) + mm(0.4);
  rule(0.2);

  const lines = invoice.lineItems.filter((line) => line.service.trim() || lineAmount(line) > 0);
  if (lines.length === 0) {
    text("Add pricing lines in the form", LEFT, 10, { style: "italic", color: MUTED });
  } else {
    for (const line of lines) {
      const desc = wrap(line.service.trim() || "-", descW, 11);
      const detail = wrap(lineDetailsDisplay(line) || "-", detailsW, 11);
      const count = Math.max(desc.length, detail.length, 1);
      const rowY = y;
      cmds.push({
        kind: "text",
        x: LEFT,
        y: rowY,
        lines: desc,
        align: "left",
        style: "normal",
        pt: 11,
        color: INK,
      });
      cmds.push({
        kind: "text",
        x: detailsX,
        y: rowY,
        lines: detail,
        align: "left",
        style: "normal",
        pt: 11,
        color: INK,
      });
      cmds.push({
        kind: "text",
        x: RIGHT,
        y: rowY,
        lines: [pdfMoney(lineAmount(line))],
        align: "right",
        style: "normal",
        pt: 11,
        color: INK,
      });
      y += count * step(11) + mm(1.1);
    }
  }

  gap(1);
  rule(0.2);
  const subtotalY = y;
  cmds.push({
    kind: "text",
    x: LEFT,
    y: subtotalY,
    lines: ["Subtotal"],
    align: "left",
    style: "bold",
    pt: 11,
    color: INK,
  });
  cmds.push({
    kind: "text",
    x: RIGHT,
    y: subtotalY,
    lines: [pdfMoney(subtotal(invoice.lineItems))],
    align: "right",
    style: "bold",
    pt: 11,
    color: INK,
  });
  y += step(11) + mm(1.2);
  rule(0.45);
  const totalY = y;
  cmds.push({
    kind: "text",
    x: LEFT,
    y: totalY,
    lines: ["TOTAL DUE"],
    align: "left",
    style: "bold",
    pt: 12,
    color: INK,
  });
  cmds.push({
    kind: "text",
    x: RIGHT,
    y: totalY,
    lines: [pdfMoney(subtotal(invoice.lineItems))],
    align: "right",
    style: "bold",
    pt: 12,
    color: INK,
  });
  y += step(12);

  section("Payment details");
  const payLeft = WIDTH * 0.48;
  const payRightX = LEFT + payLeft + 6;
  const payRightW = RIGHT - payRightX;
  const payRows: [string, string][] = [
    [`BSB: ${BUSINESS.bank.bsb}`, `Account name: ${BUSINESS.bank.accountName}`],
    [
      `Account: ${BUSINESS.bank.accountNumber}`,
      `Reference: ${invoice.invoiceNumber.trim() || "Invoice number"}`,
    ],
  ];
  for (const [leftLine, rightLine] of payRows) {
    const leftLines = wrap(leftLine, payLeft, 11);
    const rightLines = wrap(rightLine, payRightW, 11);
    const rowY = y;
    cmds.push({
      kind: "text",
      x: LEFT,
      y: rowY,
      lines: leftLines,
      align: "left",
      style: "normal",
      pt: 11,
      color: INK,
    });
    cmds.push({
      kind: "text",
      x: payRightX,
      y: rowY,
      lines: rightLines,
      align: "left",
      style: "normal",
      pt: 11,
      color: INK,
    });
    y += Math.max(leftLines.length, rightLines.length) * step(11);
  }

  const recs = invoice.recommendations.filter((rec) => rec.included && rec.text.trim());
  if (recs.length > 0) {
    section("Recommendations");
    for (const rec of recs) {
      text(rec.text.trim(), LEFT, 11);
    }
  }

  gap(4);
  rule(0.25);
  text("Thank you for your business.", LEFT, 11, { style: "italic" });
  gap(0.8);
  text(paymentNoteForDueDate(invoice.status, invoice.dueDate), LEFT, 9, {
    style: "italic",
    color: MUTED,
  });

  return { cmds, endY: y + mm(2) };
}

function paint(pdf: jsPDF, cmds: Cmd[], scale: number) {
  for (const cmd of cmds) {
    if (cmd.kind === "rule") {
      pdf.setDrawColor(RULE[0], RULE[1], RULE[2]);
      pdf.setLineWidth(cmd.weight);
      pdf.line(LEFT, cmd.y, RIGHT, cmd.y);
      continue;
    }
    if (cmd.kind === "image") {
      pdf.addImage(cmd.data, "PNG", cmd.x, cmd.y, cmd.w, cmd.h);
      continue;
    }
    pdf.setFont("times", cmd.style);
    pdf.setFontSize(cmd.pt * scale);
    pdf.setTextColor(cmd.color[0], cmd.color[1], cmd.color[2]);
    pdf.text(cmd.lines, cmd.x, cmd.y, { align: cmd.align });
  }
}

/** Draw one black-and-white A4 page. Shrinks the type until the invoice fits. */
export function renderInvoicePdf(
  pdf: jsPDF,
  invoice: Invoice,
  logoDataUrl: string | null,
): void {
  pdf.setProperties({
    title: `Invoice ${invoice.invoiceNumber.trim() || "draft"}`,
    author: BUSINESS.name,
    subject: invoice.client.name.trim() || "Invoice",
  });

  const showLogo = invoice.showLogo !== false && Boolean(logoDataUrl);
  let scale = 1;
  let laid = layout(pdf, invoice, showLogo ? logoDataUrl : null, scale);
  while (laid.endY > PAGE_H - BOTTOM && scale > 0.52) {
    scale = Math.round((scale - 0.04) * 1000) / 1000;
    laid = layout(pdf, invoice, showLogo ? logoDataUrl : null, scale);
  }
  paint(pdf, laid.cmds, scale);

  pdf.setFont("times", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.text("1 / 1", RIGHT, PAGE_H - 10, { align: "right" });
}
