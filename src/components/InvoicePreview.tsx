import { BUSINESS, paymentNoteForDueDate } from "@/lib/business";
import { Logo } from "@/components/Logo";
import {
  formatDisplayDate,
  formatMoney,
  lineAmount,
  lineDetailsDisplay,
  serviceSummary,
  subtotal,
} from "@/lib/calc";
import type { Invoice } from "@/lib/types";

type Props = {
  invoice: Invoice;
};

export function InvoicePreview({ invoice }: Props) {
  const includedAreas = invoice.areas.filter((a) => a.included && a.label.trim());
  const includedRecs = invoice.recommendations.filter(
    (r) => r.included && r.text.trim(),
  );
  const pricedLines = invoice.lineItems.filter(
    (l) => l.service.trim() || lineAmount(l) > 0,
  );
  const total = subtotal(invoice.lineItems);
  const summary = serviceSummary(invoice.serviceDetails);
  const meta = [
    ["Invoice No", invoice.invoiceNumber || "—"],
    ["Job Date", formatDisplayDate(invoice.jobDate) || "—"],
    ["Invoice Date", formatDisplayDate(invoice.invoiceDate) || "—"],
    ["Status", invoice.status],
  ];
  if (invoice.status === "Due by" && invoice.dueDate) {
    meta.push(["Due Date", formatDisplayDate(invoice.dueDate)]);
  }

  return (
    <article
      id="invoice-preview"
      className="mx-auto w-full max-w-[210mm] border border-stone-200 bg-white px-5 py-8 text-[#1c1c1c] sm:px-12 sm:py-10"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {invoice.showLogo ? (
            <Logo className="mb-3 h-auto w-[7.5rem] object-contain" />
          ) : (
            <p className="text-sm font-semibold">{BUSINESS.name}</p>
          )}
          <p className="text-sm italic">{BUSINESS.owner}</p>
          <p className="mt-1 text-sm text-stone-500">ABN {BUSINESS.abn}</p>
          <p className="text-sm text-stone-500">{BUSINESS.email}</p>
          <p className="text-sm text-stone-500">{BUSINESS.mobile}</p>
        </div>
        <div className="shrink-0 text-sm sm:text-right">
          <p className="font-[family-name:var(--font-display)] text-3xl leading-none font-semibold">
            Invoice
          </p>
          <dl>
            {meta.map(([label, value]) => (
              <div key={label} className="mt-1">
                <dt className="inline text-stone-500">{label}: </dt>
                <dd className="inline">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <div className="mt-4 border-t border-stone-300" />

      <section className="mt-5">
        <SectionTitle>Billed to</SectionTitle>
        <p className="font-semibold whitespace-pre-line">
          {invoice.client.name || "Client name"}
        </p>
        {invoice.client.addressLine1 ? <p>{invoice.client.addressLine1}</p> : null}
        {invoice.client.addressLine2 ? <p>{invoice.client.addressLine2}</p> : null}
      </section>

      <section className="mt-5">
        <SectionTitle>Service details</SectionTitle>
        <p>
          <span className="text-stone-500">Service: </span>
          <span className="font-medium">{invoice.serviceDetails.serviceName || "—"}</span>
        </p>
        {summary ? <p className="text-stone-600">{summary}</p> : null}
      </section>

      {includedAreas.length > 0 ? (
        <section className="mt-5">
          <SectionTitle>Areas serviced</SectionTitle>
          <ul className="space-y-1">
            {includedAreas.map((area) => (
              <li key={area.id}>
                <span className="font-medium">{area.label}</span>
                {area.notes ? <span className="text-stone-600"> — {area.notes}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-5">
        <SectionTitle>Pricing</SectionTitle>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-stone-300 text-left text-[11px] tracking-wider text-stone-500 uppercase">
              <th className="py-1.5 font-semibold">Description</th>
              <th className="py-1.5 font-semibold">Details</th>
              <th className="py-1.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {pricedLines.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-2 text-stone-400 italic">
                  Add pricing lines in the form
                </td>
              </tr>
            ) : (
              pricedLines.map((item) => (
                <tr key={item.id} className="border-b border-stone-200">
                  <td className="py-1.5 pr-3 align-top">{item.service || "—"}</td>
                  <td className="py-1.5 pr-3 align-top text-stone-700">
                    {lineDetailsDisplay(item) || "—"}
                  </td>
                  <td className="py-1.5 text-right align-top tabular-nums">
                    {formatMoney(lineAmount(item))}
                  </td>
                </tr>
              ))
            )}
            <tr>
              <td className="py-1.5 font-semibold" colSpan={2}>
                Subtotal
              </td>
              <td className="py-1.5 text-right font-semibold tabular-nums">
                {formatMoney(total)}
              </td>
            </tr>
            <tr className="border-t border-stone-800">
              <td className="py-2 font-semibold tracking-wide uppercase" colSpan={2}>
                Total due
              </td>
              <td className="py-2 text-right font-semibold tabular-nums">
                {formatMoney(total)}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="mt-5">
        <SectionTitle>Payment details</SectionTitle>
        <dl className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
          <div className="flex gap-2">
            <dt className="text-stone-500">BSB:</dt>
            <dd className="tabular-nums">{BUSINESS.bank.bsb}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-stone-500">Account name:</dt>
            <dd>{BUSINESS.bank.accountName}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-stone-500">Account:</dt>
            <dd className="tabular-nums">{BUSINESS.bank.accountNumber}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-stone-500">Reference:</dt>
            <dd className="font-semibold">{invoice.invoiceNumber.trim() || "Invoice number"}</dd>
          </div>
        </dl>
      </section>

      {includedRecs.length > 0 ? (
        <section className="mt-5">
          <SectionTitle>Recommendations</SectionTitle>
          <ul className="space-y-1">
            {includedRecs.map((rec) => (
              <li key={rec.id}>{rec.text}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="mt-6 border-t border-stone-300 pt-3 text-sm">
        <p className="italic">Thank you for your business.</p>
        <p className="mt-1 text-stone-500 italic">
          {paymentNoteForDueDate(invoice.status, invoice.dueDate)}
        </p>
      </footer>
    </article>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="mb-1.5 border-b border-stone-300 pb-1 text-[11px] font-semibold tracking-[0.16em] uppercase">
      {children}
    </h3>
  );
}
