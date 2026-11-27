import { jsPDF } from 'jspdf';
import { ExportProcess, TransportModal, STATUS_CONFIGS } from '../types/exportProcess';
import { formatIsoToBR } from '../components/common/DatePickerInput';
import { resolveProcessFinancials } from '../domain/usecases/exportUseCases';
import { formatOperationalDateTimeBR } from './dateUtils';

const MODAL_LABELS: Record<TransportModal, string> = {
  MARITIMO: 'MARÍTIMO',
  AERO: 'AÉREO',
  RODOVIARIO: 'RODOVIÁRIO',
  FERROVIARIO: 'FERROVIÁRIO',
  MULTIMODAL: 'MULTIMODAL',
};

function formatMoney(val: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);
  } catch {
    return `${currency || 'USD'} ${(val || 0).toFixed(2)}`;
  }
}

function formatDateTime(dateStr?: string, timeStr?: string): string {
  if (!dateStr) return 'Não informado';
  const br = formatIsoToBR(dateStr);
  return timeStr ? `${br} às ${timeStr}` : br;
}

export interface GeneratePdfOptions {
  autoPrint?: boolean;
}

export function generateShipmentDetailsPdf(
  process: ExportProcess,
  options?: GeneratePdfOptions
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  if (options?.autoPrint) {
    doc.autoPrint();
  }

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 16;
      // Compact continuation bar
      doc.setFillColor(18, 18, 22);
      doc.rect(margin, y - 6, contentWidth, 8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(250, 204, 21);
      doc.text(`PRO TORK EXPORT_FLOW  |  DETALHES DO EMBARQUE: ${process.id}`, margin + 3, y - 0.8);
      y += 7;
    }
  };

  // --- HEADER BANNER ---
  doc.setFillColor(12, 12, 15);
  doc.roundedRect(margin, y, contentWidth, 28, 3, 3, 'F');

  // Yellow racing accent stripe
  doc.setFillColor(250, 204, 21);
  doc.rect(margin, y, 4, 28, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('PRO TORK', margin + 9, y + 9);

  const proWidth = doc.getTextWidth('PRO TORK ');
  doc.setTextColor(250, 204, 21);
  doc.text('COMEX', margin + 9 + proWidth, y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(212, 212, 216);
  doc.text('MODELO DE RESUMO E DETALHES DO EMBARQUE', margin + 9, y + 15.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(161, 161, 170);
  doc.text(
    `Exportadora: ${process.empresa || 'Marlon Bonilha Ltda'}   |   Emitido em: ${formatOperationalDateTimeBR()}`,
    margin + 9,
    y + 22
  );

  // Right Process ID & Status Pill inside Header
  doc.setFillColor(250, 204, 21);
  doc.roundedRect(pageWidth - margin - 52, y + 4.5, 48, 8.5, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(12, 12, 15);
  doc.text(process.id || 'SEM ID', pageWidth - margin - 28, y + 10.2, { align: 'center' });

  const statusLabel = STATUS_CONFIGS[process.status]?.label || process.status || '';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(250, 204, 21);
  doc.text(`STATUS: ${statusLabel.toUpperCase()}`, pageWidth - margin - 4, y + 21.5, {
    align: 'right',
  });

  y += 34;

  const drawSectionTitle = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(24, 24, 27);
    doc.roundedRect(margin, y, contentWidth, 7.5, 1.5, 1.5, 'F');
    doc.setFillColor(250, 204, 21);
    doc.rect(margin, y, 2.5, 7.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(250, 204, 21);
    doc.text(title.toUpperCase(), margin + 5.5, y + 5.2);
    y += 10;
  };

  const drawFieldRow = (
    items: { label: string; value: string; highlight?: boolean }[]
  ) => {
    const colCount = items.length;
    const gap = 3;
    const colWidth = (contentWidth - gap * (colCount - 1)) / colCount;

    const wrappedCols = items.map((item) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      const lines = doc.splitTextToSize(item.value || 'Não informado', colWidth - 6) as string[];
      return { ...item, lines };
    });

    const maxLines = Math.max(...wrappedCols.map((c) => c.lines.length), 1);
    const boxHeight = Math.max(12.5, 6.5 + maxLines * 4.2);

    ensureSpace(boxHeight + 2.5);

    wrappedCols.forEach((col, idx) => {
      const x = margin + idx * (colWidth + gap);
      doc.setFillColor(col.highlight ? 254 : 248, col.highlight ? 252 : 249, col.highlight ? 232 : 251);
      doc.setDrawColor(col.highlight ? 234 : 226, col.highlight ? 179 : 232, col.highlight ? 8 : 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, y, colWidth, boxHeight, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(col.label.toUpperCase(), x + 3, y + 4.3);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(col.lines, x + 3, y + 9);
    });

    y += boxHeight + 2.5;
  };

  // --- SECTION 1: IDENTIFICAÇÃO & CONTATOS ---
  drawSectionTitle('1. Identificação do Importador & Responsáveis');
  drawFieldRow([
    { label: 'Cliente Importador', value: process.cliente || 'Não informado', highlight: true },
    { label: 'País', value: process.pais || process.paisDestino || 'Não informado' },
    { label: 'Empresa Exportadora', value: process.empresa || 'Marlon Bonilha Ltda' },
  ]);
  drawFieldRow([
    { label: 'Nome do Contato', value: process.nomeContato || 'Não informado' },
    { label: 'N° de Contato', value: process.numeroContato || 'Não informado' },
    { label: 'E-mail do Contato', value: process.emailContato || 'Não informado' },
  ]);
  drawFieldRow([
    {
      label: 'PROFORMA (Orçamento PDF)',
      value: process.proforma?.name
        ? `${process.proforma.name}${process.proforma.size ? ` (${process.proforma.size})` : ''}`
        : process.produto || 'Nenhum arquivo anexado',
    },
    { label: 'Criado por (Analista)', value: process.criadoPor || process.responsavel || 'Não informado' },
    { label: 'Última Alteração por', value: process.atualizadoPor || 'Sem alterações posteriores' },
  ]);

  y += 2;

  // --- SECTION 2: LOGÍSTICA, MODAL & EQUIPAMENTOS ---
  const modalLabel = MODAL_LABELS[process.modal] || process.modal || 'Não informado';
  const equipmentStr =
    [
      process.equipamentoQtd ? `${process.equipamentoQtd}x` : '',
      process.equipamentoTamanho
        ? process.equipamentoTamanho === 'LCL'
          ? 'LCL'
          : `${process.equipamentoTamanho}'`
        : '',
      process.equipamentoTipo || '',
    ]
      .filter(Boolean)
      .join(' ') || 'Não informado';

  drawSectionTitle('2. Logística, Rota, Booking & Equipamentos');
  drawFieldRow([
    { label: 'Modal', value: modalLabel.toUpperCase(), highlight: true },
    { label: 'Booking', value: process.booking || 'Não informado', highlight: true },
    { label: 'Free Time', value: process.freeTime || 'Não informado' },
  ]);
  drawFieldRow([
    { label: 'Porto / Local de Origem', value: process.portoOrigem || 'Não informado' },
    { label: 'Porto de Embarque', value: process.portoEmbarque || 'Não informado' },
    { label: 'Porto / Local de Destino', value: process.portoDestino || 'Não informado' },
  ]);
  drawFieldRow([
    { label: 'País de Destino', value: process.paisDestino || process.pais || 'Não informado' },
    { label: 'Equipamento(s)', value: equipmentStr },
    {
      label: 'Peso Bruto / Total M3',
      value: `${(process.peso || 0).toLocaleString('pt-BR', {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      })} kg  |  ${process.totalPrevistoM3 || 'M3 n/i'}`,
    },
  ]);
  drawFieldRow([
    { label: 'Despachante Alfandegário', value: process.despachante || 'Não informado' },
    { label: 'Agente de Carga (Forwarder)', value: process.forwarder || 'Não informado' },
  ]);

  y += 2;

  // --- SECTION 3: CARGA(S) & VALORAÇÃO FOB / CIF ---
  const fin = resolveProcessFinancials(process);
  drawSectionTitle('3. Carga(s) & Valoração Comercial');
  drawFieldRow([
    {
      label: 'Descrição da(s) Carga(s)',
      value: process.cargas || process.descricao || process.produto || 'Não informado',
    },
  ]);
  drawFieldRow([
    { label: 'Incoterm', value: process.incoterm || 'FOB', highlight: true },
    { label: 'Moeda da Operação', value: process.moeda || 'USD' },
    {
      label: 'Valor FOB Total',
      value: formatMoney(fin.valorFOB, process.moeda),
      highlight: true,
    },
  ]);
  drawFieldRow([
    {
      label: `Frete (${fin.freteRealizado !== undefined ? 'Realizado' : 'Estimado'})`,
      value: formatMoney(fin.freteVigente, process.moeda),
    },
    {
      label: `Seguro (${fin.seguroRealizado !== undefined ? 'Realizado' : 'Estimado'})`,
      value: formatMoney(fin.seguroVigente, process.moeda),
    },
    {
      label: `Valor CIF (${fin.hasRealizado ? 'Realizado' : 'Previsto'})`,
      value: formatMoney(fin.valorCIFVigente, process.moeda),
      highlight: true,
    },
  ]);

  y += 2;

  // --- SECTION 4: DEADLINES & CRONOGRAMA ---
  drawSectionTitle('4. Deadlines & Cronograma do Embarque');
  drawFieldRow([
    { label: 'Data de Abertura', value: formatDateTime(process.abertura, process.horaAbertura) },
    { label: 'Data de Produção', value: formatDateTime(process.dataProducao) },
    { label: 'Data de Aprovação', value: formatDateTime(process.dataAprovacao) },
  ]);
  drawFieldRow([
    { label: 'Data da Instrução', value: formatDateTime(process.dataInstrucao) },
    {
      label: 'Deadline Draft',
      value: formatDateTime(process.embarque, process.horaEmbarque),
      highlight: true,
    },
    {
      label: 'Deadline Carga',
      value: formatDateTime(process.previsao, process.horaPrevisao),
      highlight: true,
    },
  ]);

  if (process.conclusao) {
    drawFieldRow([{ label: 'Data de Conclusão / Entrega', value: formatDateTime(process.conclusao) }]);
  }

  // --- SECTION 5: OBSERVAÇÕES ---
  if (process.observacoes && process.observacoes.trim()) {
    y += 2;
    drawSectionTitle('5. Observações Operacionais');
    drawFieldRow([{ label: 'Notas & Compliance', value: process.observacoes }]);
  }

  // --- FOOTER ON ALL PAGES ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'PRO TORK EXPORT_FLOW  |  Documento Operacional de Embarque',
      margin,
      pageHeight - 7
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  // Download via Blob URL (iframe-safe)
  const pdfBlob = doc.output('blob');
  const url = URL.createObjectURL(pdfBlob);
  const safeId = (process.id || 'PROCESSO').replace(/[^a-zA-Z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.href = url;
  link.download = `DETALHES_EMBARQUE_${safeId}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPrintableShipmentHtml(process: ExportProcess): string {
  const statusLabel = STATUS_CONFIGS[process.status]?.label || process.status || '';
  const modalLabel = MODAL_LABELS[process.modal] || process.modal || 'Não informado';
  const equipmentStr =
    [
      process.equipamentoQtd ? `${process.equipamentoQtd}x` : '',
      process.equipamentoTamanho
        ? process.equipamentoTamanho === 'LCL'
          ? 'LCL'
          : `${process.equipamentoTamanho}'`
        : '',
      process.equipamentoTipo || '',
    ]
      .filter(Boolean)
      .join(' ') || 'Não informado';

  const pesoStr = `${(process.peso || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })} kg`;
  const fin = resolveProcessFinancials(process);

  const box = (label: string, val: string, highlight = false) => `
    <div class="box ${highlight ? 'highlight' : ''}">
      <span class="label">${escapeHtml(label)}</span>
      <span class="val">${escapeHtml(val || 'Não informado')}</span>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Detalhes do Embarque - ${escapeHtml(process.id)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #ffffff; font-size: 11px; line-height: 1.4; }
    .header { background: #0c0c0f; color: #ffffff; border-radius: 10px; padding: 14px 16px; border-left: 5px solid #facc15; display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .brand { font-size: 17px; font-weight: 900; letter-spacing: 0.4px; }
    .brand span { color: #facc15; }
    .subtitle { font-size: 10px; font-weight: 700; color: #d4d4d8; margin-top: 2px; text-transform: uppercase; }
    .meta { font-size: 9px; color: #a1a1aa; margin-top: 3px; }
    .id-badge { background: #facc15; color: #0c0c0f; padding: 4px 10px; border-radius: 6px; font-weight: 900; font-size: 12px; display: inline-block; }
    .status { font-size: 9.5px; font-weight: 800; color: #facc15; margin-top: 5px; text-transform: uppercase; }
    .section-title { background: #18181b; color: #facc15; font-weight: 900; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; padding: 6px 10px; border-radius: 6px; border-left: 4px solid #facc15; margin: 12px 0 7px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 7px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; margin-bottom: 7px; }
    .grid-1 { display: grid; grid-template-columns: 1fr; gap: 7px; margin-bottom: 7px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 7px 9px; break-inside: avoid; }
    .box.highlight { background: #fefce8; border-color: #fde047; }
    .label { display: block; font-size: 8px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }
    .val { display: block; font-size: 10.5px; font-weight: 700; color: #0f172a; word-break: break-word; white-space: pre-line; }
    .footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e2e8f0; font-size: 8.5px; color: #64748b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">PRO TORK <span>COMEX</span></div>
      <div class="subtitle">Modelo de Resumo e Detalhes do Embarque</div>
      <div class="meta">Exportadora: ${escapeHtml(process.empresa || 'Marlon Bonilha Ltda')} &bull; Emitido em ${escapeHtml(formatOperationalDateTimeBR())}</div>
    </div>
    <div style="text-align: right;">
      <span class="id-badge">${escapeHtml(process.id)}</span>
      <div class="status">Status: ${escapeHtml(statusLabel)}</div>
    </div>
  </div>

  <div class="section-title">1. Identificação do Importador &amp; Responsáveis</div>
  <div class="grid-3">
    ${box('Cliente Importador', process.cliente || 'Não informado', true)}
    ${box('País', process.pais || process.paisDestino || 'Não informado')}
    ${box('Empresa Exportadora', process.empresa || 'Marlon Bonilha Ltda')}
    ${box('Nome do Contato', process.nomeContato || 'Não informado')}
    ${box('N° de Contato', process.numeroContato || 'Não informado')}
    ${box('E-mail', process.emailContato || 'Não informado')}
    ${box('PROFORMA (PDF)', process.proforma?.name || process.produto || 'Não informado')}
    ${box('Criado por', process.criadoPor || process.responsavel || 'Não informado')}
    ${box('Última Alteração', process.atualizadoPor || 'Sem alterações')}
  </div>

  <div class="section-title">2. Logística, Rota, Booking &amp; Equipamentos</div>
  <div class="grid-3">
    ${box('Modal', modalLabel, true)}
    ${box('Booking', process.booking || 'Não informado', true)}
    ${box('Free Time', process.freeTime || 'Não informado')}
    ${box('Porto de Origem', process.portoOrigem || 'Não informado')}
    ${box('Porto de Embarque', process.portoEmbarque || 'Não informado')}
    ${box('Porto de Destino', process.portoDestino || 'Não informado')}
    ${process.modal === 'MARITIMO' ? box('Equipamento(s)', equipmentStr) : box('País de Destino', process.paisDestino || process.pais || 'Não informado')}
    ${box('Peso Bruto Total', pesoStr)}
    ${box('Total Previsto de M³', process.totalPrevistoM3 || 'Não informado')}
  </div>
  <div class="grid-2">
    ${box('Despachante Alfandegário', process.despachante || 'Não informado')}
    ${box('Agente de Carga (Forwarder)', process.forwarder || 'Não informado')}
  </div>

  <div class="section-title">3. Carga(s) &amp; Valoração Comercial</div>
  <div class="grid-1">
    ${box('Carga(s)', process.cargas || process.descricao || process.produto || 'Não informado')}
  </div>
  <div class="grid-3">
    ${box('Incoterm', process.incoterm || 'FOB', true)}
    ${box('Moeda', process.moeda || 'USD')}
    ${box('Valor FOB Total', formatMoney(fin.valorFOB, process.moeda), true)}
    ${box(`Frete (${fin.freteRealizado !== undefined ? 'Realizado' : 'Estimado'})`, formatMoney(fin.freteVigente, process.moeda))}
    ${box(`Seguro (${fin.seguroRealizado !== undefined ? 'Realizado' : 'Estimado'})`, formatMoney(fin.seguroVigente, process.moeda))}
    ${box(`Valor CIF (${fin.hasRealizado ? 'Realizado' : 'Previsto'})`, formatMoney(fin.valorCIFVigente, process.moeda), true)}
  </div>

  <div class="section-title">4. Deadlines &amp; Cronograma</div>
  <div class="grid-3">
    ${box('Abertura', formatDateTime(process.abertura, process.horaAbertura))}
    ${box('Produção', formatDateTime(process.dataProducao))}
    ${box('Aprovação', formatDateTime(process.dataAprovacao))}
    ${box('Instrução', formatDateTime(process.dataInstrucao))}
    ${box('Deadline Draft', formatDateTime(process.embarque, process.horaEmbarque), true)}
    ${box('Deadline Carga', formatDateTime(process.previsao, process.horaPrevisao), true)}
  </div>

  ${
    process.observacoes && process.observacoes.trim()
      ? `<div class="section-title">5. Observações Operacionais</div><div class="grid-1">${box('Notas & Compliance', process.observacoes)}</div>`
      : ''
  }

  <div class="footer">
    <span>PRO TORK EXPORT_FLOW &bull; Documento Operacional de Embarque</span>
    <span>Processo ${escapeHtml(process.id)}</span>
  </div>
</body>
</html>`;
}

export function printShipmentDetails(
  process: ExportProcess
): Promise<'printed' | 'fallback_pdf'> {
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    iframe.setAttribute('aria-hidden', 'true');

    let settled = false;
    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    };

    const finalize = (result: 'printed' | 'fallback_pdf') => {
      if (settled) return;
      settled = true;
      if (result === 'fallback_pdf') {
        generateShipmentDetailsPdf(process, { autoPrint: true });
      }
      cleanup();
      resolve(result);
    };

    iframe.onload = () => {
      const win = iframe.contentWindow;
      if (!win) {
        finalize('fallback_pdf');
        return;
      }

      let beforePrintFired = false;
      const onBeforePrint = () => {
        beforePrintFired = true;
      };
      const onAfterPrint = () => {
        finalize('printed');
      };

      win.addEventListener('beforeprint', onBeforePrint);
      win.addEventListener('afterprint', onAfterPrint);

      const startedAt = performance.now();
      try {
        win.focus();
        win.print();
      } catch {
        finalize('fallback_pdf');
        return;
      }
      const elapsed = performance.now() - startedAt;

      if (beforePrintFired || elapsed > 120) {
        finalize('printed');
      } else {
        setTimeout(() => {
          finalize(beforePrintFired ? 'printed' : 'fallback_pdf');
        }, 120);
      }
    };

    iframe.onerror = () => finalize('fallback_pdf');
    iframe.srcdoc = buildPrintableShipmentHtml(process);
    document.body.appendChild(iframe);
  });
}
