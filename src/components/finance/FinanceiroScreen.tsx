import React, { useMemo, useState } from 'react';
import {
  ExportProcess,
  FinancialInstallment,
  FinancialOrderType,
  FxRatesSnapshot,
  ProcessReceivablesInfo,
  ProcessStatus,
} from '../../types/exportProcess';
import {
  buildFinanceiroLedgerRows,
  computeDiferencaCambial,
  computeValorContratoBrl,
  FinanceiroLedgerRow,
  generateInstallmentsSchedule,
} from '../../domain/usecases/financeiroUseCases';
import { DEFAULT_FX_RATES } from '../../domain/usecases/ptaxUseCases';
import { exportFinanceiroLedgerExcel } from '../../utils/excelReportExporter';
import { formatOperationalDateBR, getOperationalTodayIso } from '../../utils/dateUtils';
import { Modal } from '../common/Modal';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import {
  DollarSign,
  Download,
  Search,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  PlusCircle,
  Edit3,
  ExternalLink,
  ArrowUpDown,
  Landmark,
  SlidersHorizontal,
} from 'lucide-react';

interface FinanceiroScreenProps {
  processes: ExportProcess[];
  fxRates?: FxRatesSnapshot;
  onViewProcess: (id: string) => void;
  onUpdateRecebimento: (processId: string, recebimento: ProcessReceivablesInfo) => void;
}

type LedgerStatusFilter = 'ALL' | 'OPEN' | 'OVERDUE' | 'PAID' | 'NO_PARCELS';
type LedgerSortField = 'VENCIMENTO' | 'PROCESSO' | 'CLIENTE' | 'DIFERENCA';

function formatMoneyBr(value: number | null | undefined, curr: 'BRL' | 'USD'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: curr,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatRate(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toFixed(4).replace('.', ',');
}

export const FinanceiroScreen: React.FC<FinanceiroScreenProps> = ({
  processes,
  fxRates = DEFAULT_FX_RATES,
  onViewProcess,
  onUpdateRecebimento,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<LedgerStatusFilter>('ALL');
  const [tipoOrdemFilter, setTipoOrdemFilter] = useState<'ALL' | 'SML' | 'CONTRATO' | 'VAZIO'>('ALL');
  const [sortField, setSortField] = useState<LedgerSortField>('VENCIMENTO');
  const [sortAsc, setSortAsc] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  // Generator Modal State
  const [generatorProcId, setGeneratorProcId] = useState<string | null>(null);
  const [genCondicao, setGenCondicao] = useState('A Prazo (30/60/90)');
  const [genPaymentLabel, setGenPaymentLabel] = useState('NET 30/60/90');
  const [genNumParcelas, setGenNumParcelas] = useState(3);
  const [genDataBase, setGenDataBase] = useState(getOperationalTodayIso());
  const [genIntervalo, setGenIntervalo] = useState(30);
  const [genPadraoDias, setGenPadraoDias] = useState('30/60/90');
  const [genTaxaUsd, setGenTaxaUsd] = useState<number>(fxRates.usdBrl || DEFAULT_FX_RATES.usdBrl);
  const [genTotalDanfesBrl, setGenTotalDanfesBrl] = useState<number>(0);
  const [genTotalInvoiceBrl, setGenTotalInvoiceBrl] = useState<number>(0);

  // Contract / Settlement Editor Modal State
  const [editingRow, setEditingRow] = useState<{
    process: ExportProcess;
    parcela: FinancialInstallment;
  } | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<FinancialInstallment>>({});

  const activeProcesses = useMemo(
    () => processes.filter((p) => p.status !== ProcessStatus.CANCELADO),
    [processes]
  );

  const todayIso = getOperationalTodayIso();

  const allRows = useMemo(
    () => buildFinanceiroLedgerRows(activeProcesses, fxRates, todayIso),
    [activeProcesses, fxRates, todayIso]
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = allRows.filter((row) => {
      if (statusFilter === 'OPEN' && (row.pago || row.totalParcelas === 0)) return false;
      if (statusFilter === 'OVERDUE' && !row.isOverdue) return false;
      if (statusFilter === 'PAID' && !row.pago) return false;
      if (statusFilter === 'NO_PARCELS' && row.totalParcelas > 0) return false;

      if (tipoOrdemFilter === 'SML' && row.tipoOrdem !== 'SML') return false;
      if (tipoOrdemFilter === 'CONTRATO' && row.tipoOrdem !== 'CONTRATO') return false;
      if (tipoOrdemFilter === 'VAZIO' && row.tipoOrdem !== '') return false;

      if (q) {
        const hay = [
          row.processo,
          row.codigoCliente,
          row.nomeCliente,
          row.pais,
          row.incoterms,
          row.paymentTerms,
          row.nrOrdemPagamento,
          row.nrContrato,
          row.nrContratoBanco,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'VENCIMENTO') {
        const da = a.dataVencimentoParcela || '9999-12-31';
        const db = b.dataVencimentoParcela || '9999-12-31';
        cmp = da.localeCompare(db);
      } else if (sortField === 'PROCESSO') {
        cmp = a.processo.localeCompare(b.processo);
      } else if (sortField === 'CLIENTE') {
        cmp = a.nomeCliente.localeCompare(b.nomeCliente);
      } else if (sortField === 'DIFERENCA') {
        cmp = (a.diferencaCambial ?? -Infinity) - (b.diferencaCambial ?? -Infinity);
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [allRows, searchTerm, statusFilter, tipoOrdemFilter, sortField, sortAsc]);

  const metrics = useMemo(() => {
    let totalTituloBrl = 0;
    let totalTituloUsd = 0;
    let totalLiquidadoBrl = 0;
    let totalDiferencaCambial = 0;
    let vencidasCount = 0;
    let vencidasBrl = 0;
    let abertasCount = 0;

    allRows.forEach((r) => {
      totalTituloBrl += r.valorBRLParcelaTitulo || 0;
      totalTituloUsd += r.valorUSDParcelaTitulo || 0;
      if (r.valorContratoBRL !== null) {
        totalLiquidadoBrl += r.valorContratoBRL;
      }
      if (r.diferencaCambial !== null) {
        totalDiferencaCambial += r.diferencaCambial;
      }
      if (r.isOverdue) {
        vencidasCount++;
        vencidasBrl += r.valorBRLParcelaTitulo || 0;
      }
      if (!r.pago && r.totalParcelas > 0) {
        abertasCount++;
      }
    });

    return {
      totalTituloBrl,
      totalTituloUsd,
      totalLiquidadoBrl,
      totalDiferencaCambial,
      vencidasCount,
      vencidasBrl,
      abertasCount,
    };
  }, [allRows]);

  const generatorProcess = useMemo(
    () => activeProcesses.find((p) => p.id === generatorProcId) || null,
    [activeProcesses, generatorProcId]
  );

  const openGeneratorForProcess = (proc: ExportProcess) => {
    const rate =
      Number(proc.recebimento?.taxaCotacaoUSD) > 0
        ? Number(proc.recebimento?.taxaCotacaoUSD)
        : fxRates.usdBrl || DEFAULT_FX_RATES.usdBrl;
    const estBrl = Math.round((proc.valorFOB || 0) * (proc.moeda === 'BRL' ? 1 : rate) * 100) / 100;

    setGeneratorProcId(proc.id);
    setGenCondicao(proc.recebimento?.condicaoPagamento || 'A Prazo');
    setGenPaymentLabel(proc.recebimento?.paymentTermsLabel || '30/60/90');
    setGenNumParcelas(proc.recebimento?.numeroParcelas || Math.max(1, proc.recebimento?.parcelas?.length || 1));
    setGenDataBase(proc.dataNf || proc.dataEmbarqueEfetiva || proc.etd || proc.abertura || todayIso);
    setGenIntervalo(proc.recebimento?.intervaloDias ?? 30);
    setGenPadraoDias(proc.recebimento?.padraoDias || '');
    setGenTaxaUsd(rate);
    setGenTotalDanfesBrl(proc.recebimento?.totalDanfesBRL ?? estBrl);
    setGenTotalInvoiceBrl(proc.recebimento?.totalInvoiceBRL ?? estBrl);
  };

  const previewGeneratedParcelas = useMemo(() => {
    if (!generatorProcess) return [];
    return generateInstallmentsSchedule({
      valorTotalMoedaOriginal: generatorProcess.valorFOB || 0,
      moeda: generatorProcess.moeda || 'USD',
      dataBaseIso: genDataBase,
      numeroParcelas: genNumParcelas,
      intervaloDias: genIntervalo,
      padraoDias: genPadraoDias,
      taxaCotacaoUSD: genTaxaUsd,
      totalDanfesBRL: genTotalDanfesBrl,
      totalInvoiceBRL: genTotalInvoiceBrl,
      paymentTermsLabel: genPaymentLabel,
    });
  }, [
    generatorProcess,
    genDataBase,
    genNumParcelas,
    genIntervalo,
    genPadraoDias,
    genTaxaUsd,
    genTotalDanfesBrl,
    genTotalInvoiceBrl,
    genPaymentLabel,
  ]);

  const handleSaveGeneratedSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!generatorProcess) return;
    const nextRecebimento: ProcessReceivablesInfo = {
      condicaoPagamento: genCondicao.trim(),
      paymentTermsLabel: genPaymentLabel.trim(),
      numeroParcelas: genNumParcelas,
      intervaloDias: genIntervalo,
      padraoDias: genPadraoDias.trim() || undefined,
      taxaCotacaoUSD: genTaxaUsd,
      totalDanfesBRL: genTotalDanfesBrl,
      totalInvoiceBRL: genTotalInvoiceBrl,
      parcelas: previewGeneratedParcelas,
    };
    onUpdateRecebimento(generatorProcess.id, nextRecebimento);
    setGeneratorProcId(null);
  };

  const openSettlementEditor = (row: FinanceiroLedgerRow) => {
    const proc = activeProcesses.find((p) => p.id === row.processId);
    if (!proc) return;
    if (!row.parcelaId) {
      openGeneratorForProcess(proc);
      return;
    }
    const parcela = proc.recebimento?.parcelas?.find((p) => p.id === row.parcelaId);
    if (!parcela) return;

    setEditingRow({ process: proc, parcela });
    setEditDraft({ ...parcela });
  };

  const handleSaveSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    const { process: proc, parcela } = editingRow;
    const taxa = editDraft.taxaContrato !== undefined && editDraft.taxaContrato !== null && Number(editDraft.taxaContrato) > 0
      ? Number(editDraft.taxaContrato)
      : undefined;
    const usd = editDraft.valorContratoUSD !== undefined && editDraft.valorContratoUSD !== null && Number(editDraft.valorContratoUSD) > 0
      ? Number(editDraft.valorContratoUSD)
      : undefined;
    const computedBrl =
      editDraft.valorContratoBRL !== undefined && Number(editDraft.valorContratoBRL) > 0
        ? Number(editDraft.valorContratoBRL)
        : taxa && usd
        ? Math.round(taxa * usd * 100) / 100
        : undefined;

    const updatedParcela: FinancialInstallment = {
      ...parcela,
      ...editDraft,
      taxaContrato: taxa,
      valorContratoUSD: usd,
      valorContratoBRL: computedBrl,
      dataPagamento: editDraft.pago ? editDraft.dataPagamento || todayIso : undefined,
    };

    const existingList = proc.recebimento?.parcelas || [];
    const nextList = existingList.map((p) => (p.id === parcela.id ? updatedParcela : p));

    onUpdateRecebimento(proc.id, {
      ...(proc.recebimento || { parcelas: [] }),
      parcelas: nextList,
    });
    setEditingRow(null);
  };

  const handleQuickTogglePaid = (row: FinanceiroLedgerRow) => {
    if (!row.parcelaId) return;
    const proc = activeProcesses.find((p) => p.id === row.processId);
    if (!proc || !proc.recebimento) return;
    const nextList = proc.recebimento.parcelas.map((p) =>
      p.id === row.parcelaId
        ? {
            ...p,
            pago: !p.pago,
            dataPagamento: !p.pago ? todayIso : undefined,
          }
        : p
    );
    onUpdateRecebimento(proc.id, { ...proc.recebimento, parcelas: nextList });
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      await exportFinanceiroLedgerExcel(filteredRows, fxRates);
    } finally {
      setIsExporting(false);
    }
  };

  const toggleSort = (field: LedgerSortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const draftPreviewBrl = useMemo(() => {
    if (!editingRow) return null;
    return (
      computeValorContratoBrl({
        ...editingRow.parcela,
        ...editDraft,
      }) ?? null
    );
  }, [editingRow, editDraft]);

  const draftPreviewDiff = useMemo(() => {
    if (!editingRow) return null;
    return computeDiferencaCambial({
      ...editingRow.parcela,
      ...editDraft,
      valorContratoBRL: draftPreviewBrl ?? undefined,
    });
  }, [editingRow, editDraft, draftPreviewBrl]);

  return (
    <div className="space-y-5 animate-fadeIn text-zinc-100">
      {/* Header Banner */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-yellow-400/15 border border-yellow-400/30 text-yellow-400">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">
                Controle Financeiro &amp; Fechamento de Câmbio
              </h2>
              <p className="text-xs text-zinc-400">
                Recebíveis por parcela, SML / contratos bancários e variação cambial (PTAX BCB:{' '}
                <span className="font-mono text-yellow-400 font-bold">
                  USD R$ {formatRate(fxRates.usdBrl)} · EUR R$ {formatRate(fxRates.eurBrl)}
                </span>
                )
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs">
            <PlusCircle className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
            <select
              value=""
              onChange={(e) => {
                const proc = activeProcesses.find((p) => p.id === e.target.value);
                if (proc) openGeneratorForProcess(proc);
              }}
              className="bg-transparent font-bold text-zinc-100 focus:outline-none cursor-pointer max-w-[240px]"
            >
              <option value="" className="bg-zinc-950">
                Gerar Parcelas p/ Processo...
              </option>
              {activeProcesses.map((p) => (
                <option key={p.id} value={p.id} className="bg-zinc-950">
                  {p.id} — {p.cliente} ({p.recebimento?.parcelas?.length || 0} parc.)
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportExcel()}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? 'Exportando...' : 'Exportar Excel (26 col.)'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Carteira em Títulos (BRL / USD)
          </span>
          <p className="text-xl font-black text-white font-mono tabular-nums">
            {formatMoneyBr(metrics.totalTituloBrl, 'BRL')}
          </p>
          <p className="text-xs font-mono text-yellow-400 font-bold tabular-nums">
            {formatMoneyBr(metrics.totalTituloUsd, 'USD')} · {metrics.abertasCount} parcela(s) em aberto
          </p>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Contratos / Ordens Liquidadas
          </span>
          <p className="text-xl font-black text-emerald-400 font-mono tabular-nums">
            {formatMoneyBr(metrics.totalLiquidadoBrl, 'BRL')}
          </p>
          <p className="text-xs text-zinc-400">Soma dos contratos fechados em R$</p>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Diferença Cambial Acumulada
          </span>
          <p
            className={`text-xl font-black font-mono tabular-nums ${
              metrics.totalDiferencaCambial >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {metrics.totalDiferencaCambial >= 0 ? '+' : ''}
            {formatMoneyBr(metrics.totalDiferencaCambial, 'BRL')}
          </p>
          <p className="text-xs text-zinc-400">Valor Contrato R$ − Valor Título R$</p>
        </div>

        <div
          className={`rounded-2xl p-4 border space-y-1 ${
            metrics.vencidasCount > 0
              ? 'bg-rose-950/30 border-rose-500/60'
              : 'bg-zinc-950 border-zinc-800'
          }`}
        >
          <span className="text-[10px] font-black uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Parcelas Vencidas</span>
          </span>
          <p
            className={`text-xl font-black font-mono tabular-nums ${
              metrics.vencidasCount > 0 ? 'text-rose-400' : 'text-zinc-200'
            }`}
          >
            {metrics.vencidasCount} título(s)
          </p>
          <p className="text-xs font-mono text-rose-200/80 tabular-nums">
            {formatMoneyBr(metrics.vencidasBrl, 'BRL')} em atraso
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[230px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar processo, código cliente, importador, nº ordem ou contrato..."
              className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-yellow-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs">
            {(
              [
                { id: 'ALL', label: `Todos (${allRows.length})` },
                { id: 'OPEN', label: 'Em Aberto' },
                { id: 'OVERDUE', label: `Vencidos (${metrics.vencidasCount})` },
                { id: 'PAID', label: 'Liquidados' },
                { id: 'NO_PARCELS', label: 'Sem Parcelas' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === opt.id
                    ? 'bg-yellow-400 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={tipoOrdemFilter}
            onChange={(e) =>
              setTipoOrdemFilter(e.target.value as 'ALL' | 'SML' | 'CONTRATO' | 'VAZIO')
            }
            className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Tipo Ordem: Todos</option>
            <option value="CONTRATO">Somente CONTRATO</option>
            <option value="SML">Somente SML</option>
            <option value="VAZIO">Sem Tipo Ordem</option>
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
          <span className="text-zinc-400 font-semibold">Ordenar:</span>
          {(['VENCIMENTO', 'PROCESSO', 'CLIENTE', 'DIFERENCA'] as LedgerSortField[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => toggleSort(f)}
              className={`px-2.5 py-1 rounded-lg border font-bold inline-flex items-center gap-1 cursor-pointer ${
                sortField === f
                  ? 'bg-zinc-800 border-yellow-400/60 text-yellow-400'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              <span>
                {f === 'VENCIMENTO'
                  ? 'Vencimento'
                  : f === 'PROCESSO'
                  ? 'Processo'
                  : f === 'CLIENTE'
                  ? 'Cliente'
                  : 'Dif. Cambial'}
              </span>
              {sortField === f && <ArrowUpDown className="w-3 h-3" />}
            </button>
          ))}
        </div>
      </div>

      {/* 26-Column Spreadsheet Table */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-zinc-900 border-b border-zinc-800 text-[10px] font-black uppercase tracking-wider text-zinc-300">
                <th className="py-3 px-3 sticky left-0 z-20 bg-zinc-900 border-r border-zinc-800 whitespace-nowrap">
                  PROCESSO
                </th>
                <th className="py-3 px-3 whitespace-nowrap">CÓDIGO CLIENTE</th>
                <th className="py-3 px-3 sticky left-[96px] z-20 bg-zinc-900 border-r border-zinc-800 min-w-[180px]">
                  NOME CLIENTE
                </th>
                <th className="py-3 px-3 whitespace-nowrap">PAÍS</th>
                <th className="py-3 px-3 whitespace-nowrap">DATA NF</th>
                <th className="py-3 px-3 whitespace-nowrap">DATA EMBARQUE</th>
                <th className="py-3 px-3 whitespace-nowrap">INCOTERMS</th>
                <th className="py-3 px-3 whitespace-nowrap">MOEDA FAT</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">TOTAL DANFES R$</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">TOTAL INVOICE R$</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">TAXA COTAÇÃO USD</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">TOTAL INVOICE USD</th>
                <th className="py-3 px-3 whitespace-nowrap min-w-[140px]">PAYMENT TERMS</th>
                <th className="py-3 px-3 whitespace-nowrap">DATA VENCIMENTO PARCELA</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">VALOR R$ PARCELA EM TÍTULO</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">VALOR USD PARCELA EM TÍTULO</th>
                <th className="py-3 px-3 whitespace-nowrap">TIPO ORDEM (SML/CONTRATO)</th>
                <th className="py-3 px-3 whitespace-nowrap">DATA ORDEM</th>
                <th className="py-3 px-3 whitespace-nowrap">NR. ORDEM PAGAMENTO</th>
                <th className="py-3 px-3 whitespace-nowrap">DATA CONTRATO</th>
                <th className="py-3 px-3 whitespace-nowrap">NR. CONTRATO BANCO</th>
                <th className="py-3 px-3 whitespace-nowrap">NR. CONTRATO</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">TAXA CONTRATO</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">VALOR CONTRATO USD</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">VALOR CONTRATO R$</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">DIFERENÇA CAMBIAL</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={27} className="py-12 text-center text-zinc-400 text-xs">
                    Nenhum lançamento encontrado para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const rowBg = row.isOverdue
                    ? 'bg-rose-950/20 hover:bg-rose-950/35'
                    : row.pago
                    ? 'bg-emerald-950/15 hover:bg-emerald-950/25'
                    : 'hover:bg-zinc-900/70';

                  return (
                    <tr key={row.rowKey} className={`transition-colors ${rowBg}`}>
                      <td className="py-2.5 px-3 sticky left-0 z-10 bg-zinc-950 border-r border-zinc-800/80 font-mono font-black text-yellow-400 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewProcess(row.processId)}
                          className="hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{row.processo}</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-300 whitespace-nowrap">
                        {row.codigoCliente || '—'}
                      </td>
                      <td className="py-2.5 px-3 sticky left-[96px] z-10 bg-zinc-950 border-r border-zinc-800/80 font-bold text-white max-w-[200px] truncate">
                        {row.nomeCliente}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">{row.pais}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                        {row.dataNf ? formatOperationalDateBR(row.dataNf) : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                        {row.dataEmbarque ? formatOperationalDateBR(row.dataEmbarque) : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-zinc-200 whitespace-nowrap">
                        {row.incoterms}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-yellow-400 whitespace-nowrap">
                        {row.moedaFat}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                        {formatMoneyBr(row.totalDanfesBRL, 'BRL')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                        {formatMoneyBr(row.totalInvoiceBRL, 'BRL')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                        {formatRate(row.taxaCotacaoUSD)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-100 font-bold whitespace-nowrap">
                        {formatMoneyBr(row.totalInvoiceUSD, 'USD')}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                        {row.paymentTerms}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-mono tabular-nums whitespace-nowrap font-bold ${
                          row.isOverdue
                            ? 'text-rose-400 bg-rose-950/50'
                            : row.pago
                            ? 'text-emerald-400'
                            : 'text-zinc-100'
                        }`}
                      >
                        {row.dataVencimentoParcela
                          ? formatOperationalDateBR(row.dataVencimentoParcela)
                          : 'Gerar parcelas'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-100 font-semibold whitespace-nowrap">
                        {formatMoneyBr(row.valorBRLParcelaTitulo, 'BRL')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-100 font-semibold whitespace-nowrap">
                        {formatMoneyBr(row.valorUSDParcelaTitulo, 'USD')}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.tipoOrdem ? (
                          <span className="px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-yellow-300 font-black text-[10px]">
                            {row.tipoOrdem}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                        {row.dataOrdem ? formatOperationalDateBR(row.dataOrdem) : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-200 whitespace-nowrap">
                        {row.nrOrdemPagamento || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                        {row.dataContrato ? formatOperationalDateBR(row.dataContrato) : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-200 whitespace-nowrap">
                        {row.nrContratoBanco || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-200 whitespace-nowrap">
                        {row.nrContrato || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                        {formatRate(row.taxaContrato)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                        {formatMoneyBr(row.valorContratoUSD, 'USD')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-100 font-bold whitespace-nowrap">
                        {formatMoneyBr(row.valorContratoBRL, 'BRL')}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-black whitespace-nowrap ${
                          row.diferencaCambial === null
                            ? 'text-zinc-500'
                            : row.diferencaCambial >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {row.diferencaCambial !== null
                          ? `${row.diferencaCambial >= 0 ? '+' : ''}${formatMoneyBr(row.diferencaCambial, 'BRL')}`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {row.parcelaId ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openSettlementEditor(row)}
                                title="Editar Contrato / Câmbio da Parcela"
                                className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 hover:text-yellow-400 font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Câmbio</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickTogglePaid(row)}
                                title={row.pago ? 'Marcar como Em Aberto' : 'Marcar Parcela como Paga'}
                                className={`px-2 py-1 rounded-lg border font-bold inline-flex items-center gap-1 cursor-pointer ${
                                  row.pago
                                    ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
                                    : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-emerald-300'
                                }`}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{row.pago ? 'Pago' : 'Baixar'}</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openSettlementEditor(row)}
                              className="px-2.5 py-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CalendarClock className="w-3 h-3" />
                              <span>Gerar Parcelas</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal 1: Gerador Automático de Parcelas */}
      <Modal
        isOpen={Boolean(generatorProcess)}
        onClose={() => setGeneratorProcId(null)}
        title="Gerador Automático de Parcelas"
        subtitle={
          generatorProcess
            ? `${generatorProcess.id} — ${generatorProcess.cliente} (${generatorProcess.moeda} ${(generatorProcess.valorFOB || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {generatorProcess && (
          <form onSubmit={handleSaveGeneratedSchedule} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Condição de Pagamento</label>
                <input
                  type="text"
                  value={genCondicao}
                  onChange={(e) => setGenCondicao(e.target.value)}
                  placeholder="Ex: Cobrança Bancária, Carta de Crédito..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Rótulo Payment Terms</label>
                <input
                  type="text"
                  value={genPaymentLabel}
                  onChange={(e) => setGenPaymentLabel(e.target.value)}
                  placeholder="Ex: NET 30/60/90"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Data Base (NF / Embarque)</label>
                <input
                  type="date"
                  required
                  value={genDataBase}
                  onChange={(e) => setGenDataBase(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Número de Parcelas</label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  required
                  value={genNumParcelas}
                  onChange={(e) => setGenNumParcelas(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Intervalo Fixo (dias)</label>
                <input
                  type="number"
                  min={0}
                  value={genIntervalo}
                  onChange={(e) => setGenIntervalo(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Padrão Customizado (opcional)
                </label>
                <input
                  type="text"
                  value={genPadraoDias}
                  onChange={(e) => setGenPadraoDias(e.target.value)}
                  placeholder="Ex: 30/60/90 ou 15/45"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Taxa Cotação USD</label>
                <input
                  type="number"
                  step="0.0001"
                  min={0.01}
                  required
                  value={genTaxaUsd}
                  onChange={(e) => setGenTaxaUsd(Number(e.target.value) || DEFAULT_FX_RATES.usdBrl)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Total DANFEs (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={genTotalDanfesBrl}
                  onChange={(e) => setGenTotalDanfesBrl(Number(e.target.value) || 0)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Total Invoice (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={genTotalInvoiceBrl}
                  onChange={(e) => setGenTotalInvoiceBrl(Number(e.target.value) || 0)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>
            </div>

            {/* Live Preview */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 font-bold text-slate-700 flex items-center justify-between">
                <span>Prévia do Fluxo de Vencimentos</span>
                <span className="font-mono text-indigo-700">{previewGeneratedParcelas.length} parcela(s)</span>
              </div>
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                {previewGeneratedParcelas.map((parc) => (
                  <div
                    key={parc.id}
                    className="px-3.5 py-2 flex items-center justify-between font-mono text-xs"
                  >
                    <span className="font-bold text-slate-800">
                      Parcela {parc.numeroParcela}/{previewGeneratedParcelas.length}
                    </span>
                    <span className="text-slate-600">{formatOperationalDateBR(parc.dataVencimento)}</span>
                    <span className="text-slate-800 font-semibold">
                      {formatMoneyBr(parc.valorUSDTitle, 'USD')}
                    </span>
                    <span className="text-emerald-700 font-bold">
                      {formatMoneyBr(parc.valorBRLTitle, 'BRL')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <OutlinedButton type="button" onClick={() => setGeneratorProcId(null)}>
                Cancelar
              </OutlinedButton>
              <PrimaryButton type="submit" icon={<DollarSign className="w-3.5 h-3.5" />}>
                Gravar Parcelas no Processo
              </PrimaryButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal 2: Edição de Contrato de Câmbio / Ordem da Parcela */}
      <Modal
        isOpen={Boolean(editingRow)}
        onClose={() => setEditingRow(null)}
        title="Fechamento de Câmbio & Ordem de Pagamento"
        subtitle={
          editingRow
            ? `${editingRow.process.id} — Parcela ${editingRow.parcela.numeroParcela} (${editingRow.process.cliente})`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {editingRow && (
          <form onSubmit={handleSaveSettlement} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Data Vencimento</label>
                <input
                  type="date"
                  value={editDraft.dataVencimento || ''}
                  onChange={(e) => setEditDraft((prev) => ({ ...prev, dataVencimento: e.target.value }))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tipo Ordem (SML / Contrato)</label>
                <select
                  value={editDraft.tipoOrdem || ''}
                  onChange={(e) =>
                    setEditDraft((prev) => ({ ...prev, tipoOrdem: e.target.value as FinancialOrderType }))
                  }
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                >
                  <option value="">Sem definição</option>
                  <option value="CONTRATO">CONTRATO</option>
                  <option value="SML">SML</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Data Ordem</label>
                <input
                  type="date"
                  value={editDraft.dataOrdem || ''}
                  onChange={(e) => setEditDraft((prev) => ({ ...prev, dataOrdem: e.target.value }))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nr. Ordem Pagamento</label>
                <input
                  type="text"
                  value={editDraft.numeroOrdemPagamento || ''}
                  onChange={(e) =>
                    setEditDraft((prev) => ({ ...prev, numeroOrdemPagamento: e.target.value }))
                  }
                  placeholder="Ex: OP-2026-881"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Data Contrato</label>
                <input
                  type="date"
                  value={editDraft.dataContrato || ''}
                  onChange={(e) => setEditDraft((prev) => ({ ...prev, dataContrato: e.target.value }))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nr. Contrato Banco</label>
                <input
                  type="text"
                  value={editDraft.numeroContratoBanco || ''}
                  onChange={(e) =>
                    setEditDraft((prev) => ({ ...prev, numeroContratoBanco: e.target.value }))
                  }
                  placeholder="Ex: Banco do Brasil / Itaú"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nr. Contrato</label>
                <input
                  type="text"
                  value={editDraft.numeroContrato || ''}
                  onChange={(e) => setEditDraft((prev) => ({ ...prev, numeroContrato: e.target.value }))}
                  placeholder="Ex: ACC-90412"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Taxa Contrato</label>
                <input
                  type="number"
                  step="0.0001"
                  min={0}
                  value={editDraft.taxaContrato ?? ''}
                  onChange={(e) =>
                    setEditDraft((prev) => ({
                      ...prev,
                      taxaContrato: e.target.value ? Number(e.target.value) : undefined,
                      valorContratoBRL: undefined,
                    }))
                  }
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Valor Contrato USD</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={editDraft.valorContratoUSD ?? ''}
                  onChange={(e) =>
                    setEditDraft((prev) => ({
                      ...prev,
                      valorContratoUSD: e.target.value ? Number(e.target.value) : undefined,
                      valorContratoBRL: undefined,
                    }))
                  }
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
              <div>
                <span className="block text-[10px] font-sans font-bold uppercase text-slate-500">
                  Valor Título (R$)
                </span>
                <span className="font-bold text-slate-900">
                  {formatMoneyBr(editingRow.parcela.valorBRLTitle, 'BRL')}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-sans font-bold uppercase text-slate-500">
                  Valor Contrato (R$)
                </span>
                <span className="font-bold text-slate-900">{formatMoneyBr(draftPreviewBrl, 'BRL')}</span>
              </div>
              <div>
                <span className="block text-[10px] font-sans font-bold uppercase text-slate-500">
                  Diferença Cambial
                </span>
                <span
                  className={`font-black ${
                    draftPreviewDiff === null
                      ? 'text-slate-500'
                      : draftPreviewDiff >= 0
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {draftPreviewDiff !== null
                    ? `${draftPreviewDiff >= 0 ? '+' : ''}${formatMoneyBr(draftPreviewDiff, 'BRL')}`
                    : '—'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editDraft.pago)}
                  onChange={(e) => setEditDraft((prev) => ({ ...prev, pago: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                <span>Parcela Liquidada / Paga</span>
              </label>

              {editDraft.pago && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 font-semibold">Data Liquidação:</span>
                  <input
                    type="date"
                    value={editDraft.dataPagamento || todayIso}
                    onChange={(e) =>
                      setEditDraft((prev) => ({ ...prev, dataPagamento: e.target.value }))
                    }
                    className="p-1.5 bg-white border border-slate-200 rounded-lg font-mono text-slate-900"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <OutlinedButton type="button" onClick={() => setEditingRow(null)}>
                Cancelar
              </OutlinedButton>
              <PrimaryButton type="submit" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                Salvar Fechamento
              </PrimaryButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
