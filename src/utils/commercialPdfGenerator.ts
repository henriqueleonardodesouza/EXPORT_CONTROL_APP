import { jsPDF } from 'jspdf';
import { ExportProcess, ProcessOrderItem } from '../types/exportProcess';
import { formatOperationalDateBR, getOperationalTodayIso } from './dateUtils';
import { resolveProcessFinancials } from '../domain/usecases/exportUseCases';

function formatCurr(val: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);
  } catch {
    return `${currency || 'USD'} ${(val || 0).toFixed(2)}`;
  }
}

function getEffectiveOrderItems(proc: ExportProcess): ProcessOrderItem[] {
  if (Array.isArray(proc.itensPedido) && proc.itensPedido.length > 0) {
    return proc.itensPedido;
  }
  return [
    {
      id: 'item-fallback',
      codigo: proc.id,
      descricao: proc.produto || proc.cargas || 'Export Cargo / Mercadoria',
      ncm: '-',
      quantidade: proc.quantidade || 1,
      precoUnitario: proc.valorFOB / Math.max(1, proc.quantidade || 1),
      pesoUnitarioKg: (proc.peso || 0) / Math.max(1, proc.quantidade || 1),
    },
  ];
}

export function generateCommercialInvoicePdf(proc: ExportProcess): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  // Header
  doc.setFillColor(24, 24, 27);
  doc.rect(margin, y, contentWidth, 22, 'F');
  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('COMMERCIAL INVOICE', margin + 6, y + 10);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(`Ref.: ${proc.id}`, margin + 6, y + 17);
  doc.text(
    `Date: ${formatOperationalDateBR(proc.dataNf || proc.abertura || getOperationalTodayIso())}`,
    pageWidth - margin - 6,
    y + 10,
    { align: 'right' }
  );
  doc.text(`Incoterm: ${proc.incoterm} (${proc.moeda})`, pageWidth - margin - 6, y + 17, {
    align: 'right',
  });
  y += 28;

  // Exporter & Importer Blocks
  const colW = (contentWidth - 6) / 2;
  doc.setDrawColor(212, 212, 216);
  doc.rect(margin, y, colW, 30);
  doc.rect(margin + colW + 6, y, colW, 30);

  doc.setTextColor(113, 113, 122);
  doc.setFontSize(7.5);
  doc.text('EXPORTER / SHIPPER', margin + 3, y + 5);
  doc.text('CONSIGNEE / IMPORTER', margin + colW + 9, y + 5);

  doc.setTextColor(24, 24, 27);
  doc.setFontSize(9.5);
  doc.text(proc.empresa || 'Marlon Bonilha Ltda', margin + 3, y + 11, { maxWidth: colW - 6 });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Origin: ${proc.portoOrigem || 'Brazil'}`, margin + 3, y + 20, { maxWidth: colW - 6 });
  doc.text(`NF-e: ${proc.nfeNumero || '-'} | DU-E: ${proc.dueNumero || '-'}`, margin + 3, y + 25, {
    maxWidth: colW - 6,
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `${proc.codigoCliente ? `[${proc.codigoCliente}] ` : ''}${proc.cliente}`,
    margin + colW + 9,
    y + 11,
    { maxWidth: colW - 6 }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Country: ${proc.paisDestino || proc.pais || '-'}`, margin + colW + 9, y + 18);
  doc.text(`Destination: ${proc.portoDestino || '-'}`, margin + colW + 9, y + 23);
  doc.text(
    `Attn: ${proc.nomeContato || '-'} ${proc.emailContato ? `(${proc.emailContato})` : ''}`,
    margin + colW + 9,
    y + 28,
    { maxWidth: colW - 6 }
  );
  y += 36;

  // Shipment Details Strip
  doc.setFillColor(244, 244, 245);
  doc.rect(margin, y, contentWidth, 14, 'F');
  doc.setFontSize(7.5);
  doc.setTextColor(63, 63, 70);
  doc.text(`Modal: ${proc.modal}`, margin + 3, y + 5.5);
  doc.text(`Vessel/Flight: ${proc.navioViagemVoo || '-'}`, margin + 45, y + 5.5);
  doc.text(`Booking / BL: ${proc.booking || '-'} / ${proc.blNumero || '-'}`, margin + 108, y + 5.5);
  doc.text(
    `Payment Terms: ${proc.recebimento?.paymentTermsLabel || proc.recebimento?.condicaoPagamento || 'As agreed'}`,
    margin + 3,
    y + 11
  );
  y += 20;

  // Items Table Header
  doc.setFillColor(24, 24, 27);
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('CODE / NCM', margin + 2, y + 5.5);
  doc.text('DESCRIPTION OF GOODS', margin + 36, y + 5.5);
  doc.text('QTY', margin + 116, y + 5.5, { align: 'right' });
  doc.text('UNIT PRICE', margin + 148, y + 5.5, { align: 'right' });
  doc.text('AMOUNT', margin + contentWidth - 2, y + 5.5, { align: 'right' });
  y += 9;

  const items = getEffectiveOrderItems(proc);
  let subtotal = 0;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(24, 24, 27);
  doc.setFontSize(8);

  items.forEach((item) => {
    if (y > 250) {
      doc.addPage();
      y = 18;
    }
    const lineTotal = (Number(item.quantidade) || 0) * (Number(item.precoUnitario) || 0);
    subtotal += lineTotal;
    const descLines = doc.splitTextToSize(item.descricao || '-', 72);
    const rowH = Math.max(7, descLines.length * 4 + 2);

    doc.text(`${item.codigo || '-'}${item.ncm ? ` / ${item.ncm}` : ''}`, margin + 2, y + 4.5, {
      maxWidth: 32,
    });
    doc.text(descLines, margin + 36, y + 4.5);
    doc.text(String(item.quantidade || 0), margin + 116, y + 4.5, { align: 'right' });
    doc.text(formatCurr(item.precoUnitario || 0, proc.moeda), margin + 148, y + 4.5, {
      align: 'right',
    });
    doc.text(formatCurr(lineTotal, proc.moeda), margin + contentWidth - 2, y + 4.5, {
      align: 'right',
    });

    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y + rowH, margin + contentWidth, y + rowH);
    y += rowH;
  });

  y += 6;
  const fin = resolveProcessFinancials(proc);
  const fobDisplay = Array.isArray(proc.itensPedido) && proc.itensPedido.length > 0 ? subtotal : fin.valorFOB;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`TOTAL FOB (${proc.moeda}):`, margin + 120, y, { align: 'right' });
  doc.text(formatCurr(fobDisplay, proc.moeda), margin + contentWidth - 2, y, { align: 'right' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.text(`INTERNATIONAL FREIGHT:`, margin + 120, y, { align: 'right' });
  doc.text(formatCurr(fin.freteVigente, proc.moeda), margin + contentWidth - 2, y, {
    align: 'right',
  });
  y += 5;
  doc.text(`INSURANCE:`, margin + 120, y, { align: 'right' });
  doc.text(formatCurr(fin.seguroVigente, proc.moeda), margin + contentWidth - 2, y, {
    align: 'right',
  });
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`TOTAL ${proc.incoterm} (${proc.moeda}):`, margin + 120, y, { align: 'right' });
  doc.text(
    formatCurr(fobDisplay + fin.freteVigente + fin.seguroVigente, proc.moeda),
    margin + contentWidth - 2,
    y,
    { align: 'right' }
  );

  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(113, 113, 122);
  doc.text(`Total Gross Weight: ${(proc.peso || 0).toLocaleString('pt-BR')} kg | Volume: ${proc.totalPrevistoM3 || '-'}`, margin, y);
  if (Array.isArray(proc.containers) && proc.containers.length > 0) {
    y += 4.5;
    doc.text(
      `Containers: ${proc.containers.map((c) => `${c.numero}${c.lacre ? ` (Seal ${c.lacre})` : ''}`).join(', ')}`,
      margin,
      y,
      { maxWidth: contentWidth }
    );
  }

  doc.save(`Commercial_Invoice_${proc.id}.pdf`);
}

export function generatePackingListPdf(proc: ExportProcess): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  doc.setFillColor(24, 24, 27);
  doc.rect(margin, y, contentWidth, 22, 'F');
  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('PACKING LIST', margin + 6, y + 10);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(`Ref.: ${proc.id}`, margin + 6, y + 17);
  doc.text(
    `Date: ${formatOperationalDateBR(proc.dataNf || proc.abertura || getOperationalTodayIso())}`,
    pageWidth - margin - 6,
    y + 10,
    { align: 'right' }
  );
  doc.text(`Vessel/Flight: ${proc.navioViagemVoo || '-'}`, pageWidth - margin - 6, y + 17, {
    align: 'right',
  });
  y += 28;

  doc.setTextColor(24, 24, 27);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`Exporter: ${proc.empresa || 'Marlon Bonilha Ltda'}`, margin, y);
  doc.text(`Consignee: ${proc.cliente} (${proc.paisDestino || proc.pais || ''})`, margin, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Origin: ${proc.portoOrigem || '-'} -> Destination: ${proc.portoDestino || '-'} | BL/AWB: ${proc.blNumero || '-'}`,
    margin,
    y + 10
  );
  y += 17;

  // Table
  doc.setFillColor(24, 24, 27);
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('CODE / NCM', margin + 2, y + 5.5);
  doc.text('DESCRIPTION OF PACKAGES / GOODS', margin + 38, y + 5.5);
  doc.text('QTY', margin + 125, y + 5.5, { align: 'right' });
  doc.text('UNIT WT (KG)', margin + 154, y + 5.5, { align: 'right' });
  doc.text('TOTAL WT (KG)', margin + contentWidth - 2, y + 5.5, { align: 'right' });
  y += 9;

  const items = getEffectiveOrderItems(proc);
  let totalQty = 0;
  let totalWeight = 0;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(24, 24, 27);
  doc.setFontSize(8);

  items.forEach((item) => {
    const qty = Number(item.quantidade) || 0;
    const unitW = Number(item.pesoUnitarioKg) || 0;
    const rowW = qty * unitW;
    totalQty += qty;
    totalWeight += rowW;

    const descLines = doc.splitTextToSize(item.descricao || '-', 80);
    const rowH = Math.max(7, descLines.length * 4 + 2);

    doc.text(`${item.codigo || '-'}${item.ncm ? ` / ${item.ncm}` : ''}`, margin + 2, y + 4.5, {
      maxWidth: 34,
    });
    doc.text(descLines, margin + 38, y + 4.5);
    doc.text(String(qty), margin + 125, y + 4.5, { align: 'right' });
    doc.text(unitW.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), margin + 154, y + 4.5, {
      align: 'right',
    });
    doc.text(rowW.toLocaleString('pt-BR', { minimumFractionDigits: 2 }), margin + contentWidth - 2, y + 4.5, {
      align: 'right',
    });
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y + rowH, margin + contentWidth, y + rowH);
    y += rowH;
  });

  y += 8;
  doc.setFillColor(244, 244, 245);
  doc.rect(margin, y, contentWidth, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`Total Units / Packages: ${totalQty.toLocaleString('pt-BR')}`, margin + 4, y + 7);
  doc.text(
    `Net Weight (Calculated): ${(totalWeight > 0 ? totalWeight : proc.peso || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} kg`,
    margin + 4,
    y + 13
  );
  doc.text(
    `Gross Weight (Total): ${(proc.peso || totalWeight || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} kg | Volume: ${proc.totalPrevistoM3 || '-'}`,
    margin + 4,
    y + 19
  );
  y += 30;

  if (Array.isArray(proc.containers) && proc.containers.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('CONTAINERS & SEALS:', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    proc.containers.forEach((c) => {
      doc.text(`• Container: ${c.numero || '-'}   |   Seal / Lacre: ${c.lacre || '-'}`, margin + 3, y);
      y += 4.5;
    });
  }

  doc.save(`Packing_List_${proc.id}.pdf`);
}
