import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { Expense, Invoice, Language, Order, UserProfile } from '../types/index.ts';
import {
  formatDateDDMMYYYY,
  formatIDR,
  formatInvoiceLongDate,
  formatNumber,
  roundIDR,
  todayJakartaISO,
} from './format.ts';
import { getTranslations } from './i18n.ts';

function drawBlossom(
  doc: jsPDF,
  cx: number,
  cy: number,
  petalRadius: number,
  petalColor: [number, number, number],
  centerColor: [number, number, number]
) {
  doc.setFillColor(...petalColor);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const px = cx + Math.cos(angle) * petalRadius * 0.95;
    const py = cy + Math.sin(angle) * petalRadius * 0.95;
    doc.circle(px, py, petalRadius * 0.72, 'F');
  }
  doc.setFillColor(...centerColor);
  doc.circle(cx, cy, petalRadius * 0.45, 'F');
}

export function exportInvoicePDF(invoice: Invoice, profile: UserProfile | null, lang: Language): void {
  const t = getTranslations(lang);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  const businessName = profile?.businessName || 'anythingbymich';
  const businessPhone = profile?.phone || '';
  const businessAddress = profile?.address || '';

  // Clean crisp white invoice canvas
  doc.setFillColor(255, 255, 255); // #FFFFFF
  doc.rect(0, 0, 595, 842, 'F');

  // Subtle Soft Dusty Rose floral corner accents matching Michelle Bakes layout
  drawBlossom(doc, 38, 34, 34, [248, 238, 240], [255, 255, 255]); // #F8EEF0
  drawBlossom(doc, 578, 610, 42, [248, 238, 240], [255, 255, 255]);
  drawBlossom(doc, 548, 704, 15, [217, 165, 173], [255, 255, 255]); // #D9A5AD
  drawBlossom(doc, 30, 812, 34, [248, 238, 240], [255, 255, 255]);

  // Top-left Billed To card (#B76E79 Muted Rose)
  doc.setFillColor(183, 110, 121); // #B76E79
  doc.roundedRect(38, 56, 286, 114, 14, 14, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(t.invoices.billedToTitle, 56, 80);

  doc.setFontSize(12);
  doc.text(invoice.customerName.toUpperCase(), 56, 102, { maxWidth: 250 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const billMeta = [invoice.customerAddress, invoice.customerPhone].filter(Boolean).join('\n');
  if (billMeta) {
    const lines = doc.splitTextToSize(billMeta, 250);
    doc.text(lines.slice(0, 3), 56, 120);
  }

  // Top-right Brand Crest & INVOICE title
  doc.setDrawColor(217, 165, 173); // #D9A5AD
  doc.setLineWidth(1.2);
  doc.roundedRect(390, 44, 165, 48, 16, 16, 'S');

  doc.setTextColor(183, 110, 121); // #B76E79
  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(14);
  doc.text(businessName, 472.5, 67, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(130, 118, 122); // #82767A
  const contactStr = businessPhone || businessAddress || t.appTagline;
  doc.text(contactStr.slice(0, 34), 472.5, 81, { align: 'center' });

  doc.setTextColor(183, 110, 121); // #B76E79
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(lang === 'id' ? 'FAKTUR' : 'INVOICE', 472.5, 124, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(48, 40, 43); // #30282B
  doc.text(`${invoice.invoiceNumber}  ·  ${t.invoices.statuses[invoice.status]}`, 472.5, 142, {
    align: 'center',
  });

  // Date row above table
  const longDate = formatInvoiceLongDate(invoice.issueDate, lang);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(48, 40, 43); // #30282B
  doc.text(longDate, 58, 212);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(130, 118, 122); // #82767A
  doc.text(
    `${t.invoices.issueDate}: ${formatDateDDMMYYYY(invoice.issueDate)}   |   ${t.invoices.dueDate}: ${formatDateDDMMYYYY(invoice.dueDate)}`,
    537,
    212,
    { align: 'right' }
  );

  // Soft Rose rounded table header bar
  doc.setFillColor(248, 238, 240); // #F8EEF0
  doc.roundedRect(50, 226, 495, 26, 12, 12, 'F');

  const rows = invoice.items.map((item) => [
    item.name + (item.unit ? ` (${item.unit})` : ''),
    item.unitPrice === 0 ? '0' : formatIDR(item.unitPrice),
    formatNumber(item.quantity, 2),
    item.lineTotal === 0 ? '0' : formatIDR(item.lineTotal),
  ]);

  autoTable(doc, {
    startY: 226,
    head: [[
      t.invoices.itemDesc.toUpperCase(),
      t.invoices.unitPrice.toUpperCase(),
      t.common.quantity.toUpperCase(),
      t.common.total.toUpperCase(),
    ]],
    body: rows,
    theme: 'plain',
    headStyles: {
      fillColor: false,
      textColor: [183, 110, 121], // #B76E79
      fontSize: 9,
      fontStyle: 'bold',
      cellPadding: { top: 7, bottom: 7, left: 10, right: 10 },
    },
    bodyStyles: {
      fontSize: 9.5,
      textColor: [48, 40, 43], // #30282B
      cellPadding: { top: 8, bottom: 8, left: 10, right: 10 },
    },
    columnStyles: {
      0: { cellWidth: 230, fontStyle: 'bold' },
      1: { cellWidth: 95, halign: 'right' },
      2: { cellWidth: 65, halign: 'center' },
      3: { cellWidth: 105, halign: 'right' },
    },
    margin: { left: 50, right: 50 },
  });

  const tableEndY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 360) + 12;

  // Delicate subtle border rule
  doc.setDrawColor(238, 231, 232); // #EEE7E8
  doc.setLineWidth(1);
  doc.line(54, tableEndY, 541, tableEndY);

  // Right-aligned totals
  const subtotal = roundIDR(invoice.subtotal ?? invoice.items.reduce((s, i) => s + i.lineTotal, 0));
  const discount = roundIDR(invoice.discount ?? 0);
  const tax = roundIDR(invoice.taxAmount ?? 0);
  const total = roundIDR(invoice.totalAmount);
  const paid = roundIDR(invoice.paidAmount);
  const outstanding = Math.max(0, total - paid);

  let sy = tableEndY + 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(48, 40, 43); // #30282B
  doc.text(t.common.subtotal, 315, sy);
  doc.text(formatIDR(subtotal), 535, sy, { align: 'right' });
  sy += 18;

  if (discount > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(130, 118, 122); // #82767A
    doc.text(t.common.discount, 315, sy);
    doc.text(`-${formatIDR(discount)}`, 535, sy, { align: 'right' });
    sy += 18;
  }
  if (tax > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(130, 118, 122); // #82767A
    doc.text(t.common.tax, 315, sy);
    doc.text(formatIDR(tax), 535, sy, { align: 'right' });
    sy += 18;
  }

  // Highlighted Soft Rose TOTAL bar
  doc.setFillColor(248, 238, 240); // #F8EEF0
  doc.roundedRect(298, sy - 14, 247, 24, 10, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(183, 110, 121); // #B76E79
  doc.text(t.common.total.toUpperCase(), 315, sy + 2);
  doc.text(formatIDR(total), 535, sy + 2, { align: 'right' });
  sy += 24;

  if (paid > 0 && paid < total) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 139, 112); // #648B70 Success Sage
    doc.text(t.invoices.paidAmount, 315, sy);
    doc.text(formatIDR(paid), 535, sy, { align: 'right' });
    sy += 16;

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(196, 147, 85); // #C49355 Warning Gold
    doc.text(t.invoices.outstandingPayment, 315, sy);
    doc.text(formatIDR(outstanding), 535, sy, { align: 'right' });
  }

  // Bottom-left PAYMENT TO soft card
  const payBoxY = Math.max(sy + 30, 520);
  doc.setFillColor(250, 248, 247); // #FAF8F7 Warm Off-White
  doc.setDrawColor(238, 231, 232); // #EEE7E8
  doc.roundedRect(46, payBoxY, 242, 134, 8, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(48, 40, 43); // #30282B
  doc.text(t.invoices.paymentToTitle, 62, payBoxY + 24);

  let py = payBoxY + 44;
  doc.setFontSize(9.5);
  doc.setTextColor(48, 40, 43);
  if (profile?.bankName) {
    doc.text(profile.bankName.toUpperCase(), 62, py);
    py += 16;
  }
  if (profile?.bankAccountNumber) {
    doc.text(profile.bankAccountNumber, 62, py);
    py += 16;
  }
  if (profile?.bankAccountName) {
    doc.text(profile.bankAccountName.toUpperCase(), 62, py);
    py += 18;
  }

  const paymentNote = invoice.notes || profile?.invoiceNotes || t.invoices.defaultPaymentNote;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(130, 118, 122); // #82767A
  doc.text(doc.splitTextToSize(paymentNote, 210), 62, Math.max(py, payBoxY + 98));

  // Bottom-left subtle floral Thank You badge
  drawBlossom(doc, 118, payBoxY + 186, 22, [248, 238, 240], [255, 255, 255]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(130, 118, 122); // #82767A
  doc.text(t.invoices.thankYouStamp, 118, payBoxY + 218, { align: 'center' });

  // Bottom-right closing signature block
  const sigY = payBoxY + 124;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(48, 40, 43); // #30282B
  doc.text(t.invoices.closingNote, 430, sigY, { align: 'center' });

  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(17);
  doc.setTextColor(183, 110, 121); // #B76E79
  doc.text(businessName, 430, sigY + 34, { align: 'center' });

  doc.save(`${invoice.invoiceNumber}_${lang.toUpperCase()}.pdf`);
}

export interface SalesReportMetrics {
  fromDate: string;
  toDate: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  operatingExpenses: number;
  netProfit: number;
  outstandingPayment: number;
  orders: Order[];
  expenses: Expense[];
  topProducts: Array<{ name: string; qty: number; revenue: number }>;
}

export function exportSalesReportPDF(
  metrics: SalesReportMetrics,
  profile: UserProfile | null,
  lang: Language
): void {
  const t = getTranslations(lang);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const businessName = profile?.businessName || 'anythingbymich';

  // Clean Executive Header with Muted Rose Accent Line
  doc.setFillColor(250, 248, 247); // #FAF8F7
  doc.rect(0, 0, 595, 82, 'F');
  doc.setFillColor(183, 110, 121); // #B76E79
  doc.rect(0, 0, 595, 6, 'F');

  doc.setTextColor(48, 40, 43); // #30282B
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(`${businessName} — ${t.reports.title}`, 40, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(130, 118, 122); // #82767A
  doc.text(
    `${t.reports.periodLabel}: ${formatDateDDMMYYYY(metrics.fromDate)} - ${formatDateDDMMYYYY(metrics.toDate)}   |   ${t.reports.generatedOn}: ${formatDateDDMMYYYY(todayJakartaISO())}`,
    40,
    60
  );

  doc.setDrawColor(238, 231, 232); // #EEE7E8
  doc.line(0, 82, 595, 82);

  autoTable(doc, {
    startY: 104,
    head: [[lang === 'id' ? 'Indikator Keuangan' : 'Financial Metric', lang === 'id' ? 'Nilai (IDR)' : 'Amount (IDR)']],
    body: [
      [t.reports.revenue, formatIDR(metrics.revenue)],
      [t.reports.cogs, formatIDR(metrics.cogs)],
      [t.reports.grossProfit, formatIDR(metrics.grossProfit)],
      [t.reports.operatingExpenses, formatIDR(metrics.operatingExpenses)],
      [t.reports.netProfit, formatIDR(metrics.netProfit)],
      [t.reports.outstandingPayment, formatIDR(metrics.outstandingPayment)],
    ],
    theme: 'striped',
    headStyles: { fillColor: [48, 40, 43], textColor: [255, 255, 255], fontSize: 10 }, // #30282B, #FFFFFF
    alternateRowStyles: { fillColor: [250, 248, 247] }, // #FAF8F7
    bodyStyles: { fontSize: 10, textColor: [48, 40, 43] }, // #30282B
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 40, right: 40 },
  });

  const afterKpiY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 280) + 22;

  doc.setTextColor(48, 40, 43); // #30282B
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(t.reports.ordersSummary, 40, afterKpiY);

  autoTable(doc, {
    startY: afterKpiY + 10,
    head: [[
      t.orders.orderNumber,
      t.common.date,
      t.orders.customer,
      t.common.status,
      t.common.total,
      t.orders.outstandingPayment,
    ]],
    body: metrics.orders.map((o) => [
      o.orderNumber,
      formatDateDDMMYYYY(o.orderDate),
      o.customerName,
      t.orders.statuses[o.status] || o.status,
      formatIDR(o.totalAmount),
      formatIDR(Math.max(0, o.totalAmount - o.paidAmount)),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [183, 110, 121], textColor: [255, 255, 255], fontSize: 8.5 }, // #B76E79
    bodyStyles: { fontSize: 8.5, textColor: [48, 40, 43], lineColor: [238, 231, 232] }, // #30282B, #EEE7E8
    columnStyles: {
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
    margin: { left: 40, right: 40 },
  });

  doc.save(`SalesReport_${metrics.fromDate}_${metrics.toDate}_${lang.toUpperCase()}.pdf`);
}

export function exportSalesReportExcel(
  metrics: SalesReportMetrics,
  profile: UserProfile | null,
  lang: Language
): void {
  const t = getTranslations(lang);
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    [profile?.businessName || 'anythingbymich', ''],
    [t.reports.title, `${formatDateDDMMYYYY(metrics.fromDate)} - ${formatDateDDMMYYYY(metrics.toDate)}`],
    [t.reports.generatedOn, formatDateDDMMYYYY(todayJakartaISO())],
    ['', ''],
    [lang === 'id' ? 'Metrik' : 'Metric', lang === 'id' ? 'Nilai (IDR)' : 'Amount (IDR)'],
    [t.reports.revenue, roundIDR(metrics.revenue)],
    [t.reports.cogs, roundIDR(metrics.cogs)],
    [t.reports.grossProfit, roundIDR(metrics.grossProfit)],
    [t.reports.operatingExpenses, roundIDR(metrics.operatingExpenses)],
    [t.reports.netProfit, roundIDR(metrics.netProfit)],
    [t.reports.outstandingPayment, roundIDR(metrics.outstandingPayment)],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, lang === 'id' ? 'Ringkasan' : 'Summary');

  const orderHeader = [
    t.orders.orderNumber,
    t.orders.orderDate,
    t.orders.customer,
    t.common.status,
    t.common.total,
    t.orders.paidAmount,
    t.orders.outstandingPayment,
  ];
  const orderData = metrics.orders.map((o) => [
    o.orderNumber,
    formatDateDDMMYYYY(o.orderDate),
    o.customerName,
    t.orders.statuses[o.status] || o.status,
    roundIDR(o.totalAmount),
    roundIDR(o.paidAmount),
    roundIDR(Math.max(0, o.totalAmount - o.paidAmount)),
  ]);
  const wsOrders = XLSX.utils.aoa_to_sheet([orderHeader, ...orderData]);
  XLSX.utils.book_append_sheet(wb, wsOrders, t.nav.orders);

  const expHeader = [t.common.date, t.expenses.category, t.expenses.description, t.expenses.paymentMethod, t.expenses.amount];
  const expData = metrics.expenses.map((e) => [
    formatDateDDMMYYYY(e.date),
    e.category,
    e.description,
    e.paymentMethod || '-',
    roundIDR(e.amount),
  ]);
  const wsExpenses = XLSX.utils.aoa_to_sheet([expHeader, ...expData]);
  XLSX.utils.book_append_sheet(wb, wsExpenses, t.nav.expenses);

  const prodHeader = [t.products.name, t.reports.unitsSold, t.reports.revenue];
  const prodData = metrics.topProducts.map((p) => [p.name, p.qty, roundIDR(p.revenue)]);
  const wsProducts = XLSX.utils.aoa_to_sheet([prodHeader, ...prodData]);
  XLSX.utils.book_append_sheet(wb, wsProducts, t.reports.topProducts);

  XLSX.writeFile(wb, `anythingbymich_${t.nav.sales_reports.replace(/\s+/g, '_')}_${metrics.fromDate}_${lang.toUpperCase()}.xlsx`);
}
