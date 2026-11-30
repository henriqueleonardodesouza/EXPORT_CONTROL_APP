import ExcelJS from 'exceljs';
import {
  Currency,
  ExportProcess,
  FxRatesSnapshot,
  STATUS_CONFIGS,
} from '../types/exportProcess';
import {
  FinanceiroLedgerRow,
  buildFinanceiroLedgerRows,
} from '../domain/usecases/financeiroUseCases';
import {
  calculateDemurrageStatus,
  calculateProcessMargin,
} from '../domain/usecases/operationalRulesUseCases';
import { convertCurrency, DEFAULT_FX_RATES } from '../domain/usecases/ptaxUseCases';
import { formatOperationalDateBR, getOperationalTodayIso } from './dateUtils';

function triggerWorkbookDownload(buffer: ArrayBuffer, filename: string): void {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function styleHeaderRow(row: ExcelJS.Row, bgHex: string = '18181B', fontHex: string = 'FACC15'): void {
  row.height = 28;
  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: `FF${bgHex}` },
    };
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: `FF${fontHex}` },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD4D4D8' } },
      bottom: { style: 'medium', color: { argb: 'FF27272A' } },
      left: { style: 'thin', color: { argb: 'FF3F3F46' } },
      right: { style: 'thin', color: { argb: 'FF3F3F46' } },
    };
  });
}

function safeDateDisplay(iso?: string): string {
  return iso ? formatOperationalDateBR(iso) : '';
}

export async function exportFilteredProcessesExcel(
  processes: ExportProcess[],
  displayCurrency: Currency = 'USD',
  fxRates: FxRatesSnapshot = DEFAULT_FX_RATES
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EXPORT_FLOW COMEX';
  const ws = wb.addWorksheet('Processos de Exportação', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const headers = [
    'PROCESSO',
    'CÓD. CLIENTE',
    'CLIENTE',
    'PAÍS DESTINO',
    'ETAPA',
    'MODAL',
    'INCOTERM',
    'MOEDA ORIG.',
    'FOB ORIG.',
    `FOB (${displayCurrency})`,
    `CIF (${displayCurrency})`,
    'CUSTO REAL TOTAL',
    'MARGEM %',
    'NF-E / CHAVE',
    'DATA NF',
    'DU-E',
    'CANAL DU-E',
    'BOOKING',
    'BL / AWB',
    'NAVIO / VOO',
    'CONTAINERS / LACRES',
    'DEADLINE DRAFT',
    'DEADLINE CARGA',
    'ETD',
    'ETA',
    'EMBARQUE EFETIVO',
    'DEMURRAGE',
    'RESPONSÁVEL',
  ];

  ws.addRow(headers);
  styleHeaderRow(ws.getRow(1));

  processes.forEach((p) => {
    const convFob = convertCurrency(p.valorFOB || 0, p.moeda || 'USD', displayCurrency, fxRates);
    const convCif = convertCurrency(p.valorCIF || 0, p.moeda || 'USD', displayCurrency, fxRates);
    const margin = calculateProcessMargin(p, displayCurrency, fxRates);
    const demurrage = calculateDemurrageStatus(p);
    const containersStr = (p.containers || [])
      .map((c) => (c.lacre ? `${c.numero} (Lacre ${c.lacre})` : c.numero))
      .join('; ');

    ws.addRow([
      p.id,
      p.codigoCliente || '',
      p.cliente,
      p.paisDestino || p.pais || '',
      STATUS_CONFIGS[p.status]?.label || p.status,
      p.modal,
      p.incoterm,
      p.moeda,
      p.valorFOB || 0,
      convFob,
      convCif,
      margin.hasCosts ? margin.custoTotalReais : null,
      margin.netMarginPct !== null ? margin.netMarginPct / 100 : null,
      p.nfeNumero || p.nfeChave || '',
      safeDateDisplay(p.dataNf),
      p.dueNumero || '',
      p.dueCanal || '',
      p.booking || '',
      p.blNumero || '',
      p.navioViagemVoo || '',
      containersStr,
      safeDateDisplay(p.embarque || p.deadlineDraft),
      safeDateDisplay(p.previsao || p.deadlineCarga),
      safeDateDisplay(p.etd || p.previsaoEmbarque),
      safeDateDisplay(p.eta),
      safeDateDisplay(p.dataEmbarqueEfetiva),
      demurrage.hasConfig
        ? demurrage.isExpired
          ? `Vencido há ${demurrage.expiredDays}d`
          : `${demurrage.remainingDays}d restantes`
        : '',
      p.responsavel,
    ]);
  });

  ws.columns.forEach((col, i) => {
    col.width = Math.max(13, (headers[i]?.length || 12) + 4);
    if ([8, 9, 10, 11].includes(i)) {
      col.numFmt = '#,##0.00';
    } else if (i === 12) {
      col.numFmt = '0.0%';
    }
  });

  const buffer = await wb.xlsx.writeBuffer();
  triggerWorkbookDownload(
    buffer as ArrayBuffer,
    `export_flow_processos_${getOperationalTodayIso()}.xlsx`
  );
}

export async function exportFinanceiroLedgerExcel(
  rows: FinanceiroLedgerRow[] | ExportProcess[],
  fxRates: FxRatesSnapshot = DEFAULT_FX_RATES
): Promise<void> {
  const ledgerRows: FinanceiroLedgerRow[] =
    rows.length > 0 && 'rowKey' in rows[0]
      ? (rows as FinanceiroLedgerRow[])
      : buildFinanceiroLedgerRows(rows as ExportProcess[], fxRates);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'EXPORT_FLOW Financeiro & Câmbio';
  const ws = wb.addWorksheet('Financeiro & Câmbio', {
    views: [{ state: 'frozen', xSplit: 3, ySplit: 1 }],
  });

  // Exatamente as 26 colunas do controle Financeiro & Câmbio
  const headers = [
    'PROCESSO',
    'CÓDIGO CLIENTE',
    'NOME CLIENTE',
    'PAÍS',
    'DATA NF',
    'DATA EMBARQUE',
    'INCOTERMS',
    'MOEDA FAT',
    'TOTAL DANFES R$',
    'TOTAL INVOICE R$',
    'TAXA COTAÇÃO USD',
    'TOTAL INVOICE USD',
    'PAYMENT TERMS',
    'DATA VENCIMENTO PARCELA',
    'VALOR R$ PARCELA EM TÍTULO',
    'VALOR USD PARCELA EM TÍTULO',
    'TIPO ORDEM (SML/CONTRATO)',
    'DATA ORDEM',
    'NR. ORDEM PAGAMENTO',
    'DATA CONTRATO',
    'NR. CONTRATO BANCO',
    'NR. CONTRATO',
    'TAXA CONTRATO',
    'VALOR CONTRATO USD',
    'VALOR CONTRATO R$',
    'DIFERENÇA CAMBIAL',
  ];

  ws.addRow(headers);
  styleHeaderRow(ws.getRow(1), 'F4F4F5', '18181B');
  ws.getRow(1).height = 36;

  ledgerRows.forEach((r, idx) => {
    const excelRowNum = idx + 2;
    const row = ws.addRow([
      r.processo,
      r.codigoCliente,
      r.nomeCliente,
      r.pais,
      safeDateDisplay(r.dataNf),
      safeDateDisplay(r.dataEmbarque),
      r.incoterms,
      r.moedaFat,
      r.totalDanfesBRL,
      r.totalInvoiceBRL,
      r.taxaCotacaoUSD,
      r.totalInvoiceUSD,
      r.paymentTerms,
      safeDateDisplay(r.dataVencimentoParcela),
      r.valorBRLParcelaTitulo,
      r.valorUSDParcelaTitulo,
      r.tipoOrdem,
      safeDateDisplay(r.dataOrdem),
      r.nrOrdemPagamento,
      safeDateDisplay(r.dataContrato),
      r.nrContratoBanco,
      r.nrContrato,
      r.taxaContrato,
      r.valorContratoUSD,
      r.valorContratoBRL,
      r.valorContratoBRL !== null
        ? { formula: `Y${excelRowNum}-O${excelRowNum}`, result: r.diferencaCambial ?? 0 }
        : null,
    ]);

    if (r.isOverdue) {
      row.getCell(14).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFEE2E2' },
      };
      row.getCell(14).font = { bold: true, color: { argb: 'FFB91C1C' } };
    }
    if (r.diferencaCambial !== null) {
      row.getCell(26).font = {
        bold: true,
        color: { argb: r.diferencaCambial >= 0 ? 'FF047857' : 'FFBE123C' },
      };
    }
  });

  ws.columns.forEach((col, i) => {
    const widths = [
      15, 14, 30, 16, 12, 14, 11, 10, 17, 17, 14, 17, 22, 16, 19, 19, 18, 13, 18, 13, 17, 16, 13,
      17, 17, 17,
    ];
    col.width = widths[i] || 15;
    if ([8, 9, 14, 24, 25].includes(i)) {
      col.numFmt = 'R$ #,##0.00;[Red]-R$ #,##0.00';
    } else if ([11, 15, 23].includes(i)) {
      col.numFmt = '$ #,##0.00';
    } else if ([10, 22].includes(i)) {
      col.numFmt = '0.0000';
    }
  });

  const buffer = await wb.xlsx.writeBuffer();
  triggerWorkbookDownload(
    buffer as ArrayBuffer,
    `financeiro_cambio_${getOperationalTodayIso()}.xlsx`
  );
}

export async function exportClientShipmentsSummaryExcel(
  processes: ExportProcess[],
  displayCurrency: Currency = 'USD',
  fxRates: FxRatesSnapshot = DEFAULT_FX_RATES
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Resumo por Cliente', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const headers = [
    'CÓDIGO CLIENTE',
    'CLIENTE',
    'PAÍS PRINCIPAL',
    'QTD. PROCESSOS',
    `FOB TOTAL (${displayCurrency})`,
    `CIF TOTAL (${displayCurrency})`,
    `CUSTO REAL (${displayCurrency})`,
    `MARGEM LÍQUIDA (${displayCurrency})`,
    'MARGEM %',
  ];
  ws.addRow(headers);
  styleHeaderRow(ws.getRow(1));

  const grouped = new Map<
    string,
    {
      codigoCliente: string;
      cliente: string;
      pais: string;
      count: number;
      fob: number;
      cif: number;
      cost: number;
      marginBaseFob: number;
      marginValue: number;
    }
  >();

  processes.forEach((p) => {
    if (p.status === 'CANCELADO') return;
    const key = p.cliente.trim();
    const cur = grouped.get(key) || {
      codigoCliente: p.codigoCliente || '',
      cliente: key,
      pais: p.paisDestino || p.pais || '',
      count: 0,
      fob: 0,
      cif: 0,
      cost: 0,
      marginBaseFob: 0,
      marginValue: 0,
    };
    const fobConv = convertCurrency(p.valorFOB || 0, p.moeda || 'USD', displayCurrency, fxRates);
    const cifConv = convertCurrency(p.valorCIF || 0, p.moeda || 'USD', displayCurrency, fxRates);
    const m = calculateProcessMargin(p, displayCurrency, fxRates);
    cur.count += 1;
    cur.fob += fobConv;
    cur.cif += cifConv;
    if (m.hasCosts) {
      cur.cost += m.custoTotalReais;
      cur.marginBaseFob += m.receitaFOB;
      cur.marginValue += m.netMarginValue;
    }
    if (!cur.codigoCliente && p.codigoCliente) cur.codigoCliente = p.codigoCliente;
    grouped.set(key, cur);
  });

  Array.from(grouped.values())
    .sort((a, b) => b.fob - a.fob)
    .forEach((g) => {
      const pct = g.marginBaseFob > 0 ? g.marginValue / g.marginBaseFob : null;
      ws.addRow([
        g.codigoCliente,
        g.cliente,
        g.pais,
        g.count,
        g.fob,
        g.cif,
        g.cost > 0 ? g.cost : null,
        g.cost > 0 ? g.marginValue : null,
        pct,
      ]);
    });

  ws.columns.forEach((col, i) => {
    col.width = Math.max(15, (headers[i]?.length || 12) + 4);
    if ([4, 5, 6, 7].includes(i)) col.numFmt = '#,##0.00';
    if (i === 8) col.numFmt = '0.0%';
  });

  const buffer = await wb.xlsx.writeBuffer();
  triggerWorkbookDownload(
    buffer as ArrayBuffer,
    `resumo_embarques_clientes_${getOperationalTodayIso()}.xlsx`
  );
}
