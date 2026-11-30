import React from 'react';
import {
  ContainerSealItem,
  Currency,
  DueCanal,
  ExportProcess,
  FormValidationResult,
  TransportModal,
} from '../../../types/exportProcess';
import {
  CountryMasterRecord,
  PartnerMasterRecord,
  PortMasterRecord,
} from '../../../data/repository/MasterDataRepository';
import { MasterSelectInput, MasterSelectOption } from '../../common/MasterSelectInput';
import { DatePickerInput } from '../../common/DatePickerInput';
import { calculateDemurrageStatus } from '../../../domain/usecases/operationalRulesUseCases';
import { formatOperationalDateBR } from '../../../utils/dateUtils';
import { ProcessFieldChangeHandler } from './processFormTypes';
import { Clock, Container, FileSpreadsheet, Plus, ShieldCheck, Ship, Trash2 } from 'lucide-react';

interface ProcessLogisticsStepProps {
  formData: Partial<ExportProcess>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<ExportProcess>>>;
  handleFieldChange: ProcessFieldChangeHandler;
  validationResult: FormValidationResult;
  setValidationResult: React.Dispatch<React.SetStateAction<FormValidationResult>>;
  countryOptions: MasterSelectOption<CountryMasterRecord>[];
  portOptions: MasterSelectOption<PortMasterRecord>[];
  brokerOptions: MasterSelectOption<PartnerMasterRecord>[];
  forwarderOptions: MasterSelectOption<PartnerMasterRecord>[];
  carrierOptions: MasterSelectOption<PartnerMasterRecord>[];
  equipmentSummary: string;
}

export const ProcessLogisticsStep: React.FC<ProcessLogisticsStepProps> = ({
  formData,
  setFormData,
  handleFieldChange,
  validationResult,
  setValidationResult,
  countryOptions,
  portOptions,
  brokerOptions,
  forwarderOptions,
  carrierOptions,
  equipmentSummary,
}) => {
  const containers = formData.containers || [];
  const demurrageInfo = calculateDemurrageStatus(formData);

  const handleAddContainer = () => {
    const next: ContainerSealItem = {
      id: `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      numero: '',
      lacre: '',
    };
    handleFieldChange('containers', [...containers, next]);
  };

  const handleUpdateContainer = (id: string, patch: Partial<ContainerSealItem>) => {
    handleFieldChange(
      'containers',
      containers.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const handleDeleteContainer = (id: string) => {
    handleFieldChange(
      'containers',
      containers.filter((c) => c.id !== id)
    );
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider border-b border-zinc-800 pb-2">
        2. Rota Internacional, Aduana (DU-E/NF-e), Containers &amp; Demurrage
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <MasterSelectInput<CountryMasterRecord>
          label="País de Destino"
          required
          value={formData.paisDestino || ''}
          onChangeText={(val) => handleFieldChange('paisDestino', val)}
          onSelectOption={(opt) => {
            const c = opt.payload;
            setFormData((prev) => ({
              ...prev,
              paisDestino: c.nome,
              pais: prev.pais || c.nome,
              moeda: c.moedaPadrao || prev.moeda,
            }));
            setValidationResult((prev) => {
              if (!prev.errors.paisDestino) return prev;
              const nextErrors = { ...prev.errors };
              delete nextErrors.paisDestino;
              return { isValid: Object.keys(nextErrors).length === 0, errors: nextErrors };
            });
          }}
          options={countryOptions}
          hasError={Boolean(validationResult.errors.paisDestino)}
          placeholder="Ex: Japão, Alemanha, Estados Unidos, China..."
        />

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Modal *
          </label>
          <select
            value={formData.modal || 'MARITIMO'}
            onChange={(e) => handleFieldChange('modal', e.target.value as TransportModal)}
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
          >
            <option value="MARITIMO" className="bg-zinc-900 text-white">
              MARÍTIMO
            </option>
            <option value="AERO" className="bg-zinc-900 text-white">
              AÉREO
            </option>
            <option value="RODOVIARIO" className="bg-zinc-900 text-white">
              RODOVIÁRIO
            </option>
          </select>
        </div>

        {(formData.modal || 'MARITIMO') === 'MARITIMO' && (
          <div className="md:col-span-2 p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-1.5 font-black text-yellow-400 uppercase text-[11px] tracking-wider">
                <Container className="w-3.5 h-3.5" />
                <span>Equipamento(s)</span>
              </label>
              {equipmentSummary && (
                <span className="px-2.5 py-0.5 rounded-md bg-yellow-400 text-black font-black text-[11px]">
                  {equipmentSummary}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                  Quantidade (1 a 10)
                </span>
                <select
                  value={formData.equipamentoQtd || ''}
                  onChange={(e) => handleFieldChange('equipamentoQtd', e.target.value)}
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                >
                  <option value="" className="bg-zinc-900 text-zinc-400">
                    Selecione (1 a 10)
                  </option>
                  {Array.from({ length: 10 }, (_, idx) => String(idx + 1)).map((num) => (
                    <option key={num} value={num} className="bg-zinc-900 text-white">
                      {num}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                  Modalidade / Tamanho
                </span>
                <select
                  value={formData.equipamentoTamanho || ''}
                  onChange={(e) => handleFieldChange('equipamentoTamanho', e.target.value)}
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                >
                  <option value="" className="bg-zinc-900 text-zinc-400">
                    Selecione (LCL / 20 / 40)
                  </option>
                  <option value="LCL" className="bg-zinc-900 text-white">
                    LCL
                  </option>
                  <option value="20" className="bg-zinc-900 text-white">
                    20
                  </option>
                  <option value="40" className="bg-zinc-900 text-white">
                    40
                  </option>
                </select>
              </div>

              <div>
                <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                  Tipo de Equipamento
                </span>
                <select
                  value={formData.equipamentoTipo || ''}
                  onChange={(e) => handleFieldChange('equipamentoTipo', e.target.value)}
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                >
                  <option value="" className="bg-zinc-900 text-zinc-400">
                    Selecione (DRY / HC)
                  </option>
                  <option value="DRY" className="bg-zinc-900 text-white">
                    DRY
                  </option>
                  <option value="HC" className="bg-zinc-900 text-white">
                    HC
                  </option>
                </select>
              </div>
            </div>
          </div>
        )}

        <MasterSelectInput<PortMasterRecord>
          label="Porto / Local de Origem"
          required
          value={formData.portoOrigem || ''}
          onChangeText={(val) => handleFieldChange('portoOrigem', val)}
          onSelectOption={(opt) => handleFieldChange('portoOrigem', opt.payload.nome)}
          options={portOptions}
          placeholder="Ex: Porto de Santos - SP"
        />

        <MasterSelectInput<PortMasterRecord>
          label="Porto de Embarque"
          accentLabel
          value={formData.portoEmbarque || ''}
          onChangeText={(val) => handleFieldChange('portoEmbarque', val)}
          onSelectOption={(opt) => handleFieldChange('portoEmbarque', opt.payload.nome)}
          options={portOptions}
          placeholder="Ex: Porto de Paranaguá - PR / Terminal TCP"
        />

        <MasterSelectInput<PortMasterRecord>
          label="Porto / Local de Destino"
          required
          value={formData.portoDestino || ''}
          onChangeText={(val) => handleFieldChange('portoDestino', val)}
          onSelectOption={(opt) => handleFieldChange('portoDestino', opt.payload.nome)}
          options={portOptions}
          placeholder="Ex: Porto de Yokohama"
        />

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Booking
          </label>
          <input
            type="text"
            value={formData.booking || ''}
            onChange={(e) => handleFieldChange('booking', e.target.value)}
            placeholder="Ex: BKG-MAEU-9948210"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>

        {/* BL / Navio / ETD / ETA */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
          <div className="flex items-center gap-2 font-black text-sky-400 uppercase text-[11px] tracking-wider">
            <Ship className="w-4 h-4" />
            <span>Conhecimento de Embarque, Navio / Voo &amp; ETD / ETA</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Nº BL / AWB / CRT
              </span>
              <input
                type="text"
                value={formData.blNumero || ''}
                onChange={(e) => handleFieldChange('blNumero', e.target.value)}
                placeholder="Ex: MAEU92817261"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-mono font-bold text-white text-xs"
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Navio / Viagem ou Voo
              </span>
              <input
                type="text"
                value={formData.navioViagemVoo || ''}
                onChange={(e) => handleFieldChange('navioViagemVoo', e.target.value)}
                placeholder="Ex: MSC Gülsün / V.412E"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white text-xs"
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-sky-300 uppercase mb-1">
                ETD (Partida Prevista)
              </span>
              <DatePickerInput
                value={formData.etd || ''}
                onChange={(val) => handleFieldChange('etd', val)}
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-emerald-300 uppercase mb-1">
                ETA (Chegada Prevista)
              </span>
              <DatePickerInput
                value={formData.eta || ''}
                onChange={(val) => handleFieldChange('eta', val)}
              />
            </div>
          </div>
        </div>

        {/* Aduaneiro & Fiscal Estruturado: DU-E + NF-e */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
          <div className="flex items-center gap-2 font-black text-amber-300 uppercase text-[11px] tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Registros Fiscais (NF-e) &amp; Aduaneiros (DU-E / Canal)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Número DU-E
              </span>
              <input
                type="text"
                value={formData.dueNumero || ''}
                onChange={(e) => handleFieldChange('dueNumero', e.target.value)}
                placeholder="Ex: 26BR000192837-4"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-mono font-bold text-white text-xs"
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Canal DU-E
              </span>
              <select
                value={formData.dueCanal || ''}
                onChange={(e) => handleFieldChange('dueCanal', e.target.value as DueCanal)}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white text-xs cursor-pointer"
              >
                <option value="">Aguardando</option>
                <option value="VERDE">VERDE (Desembaraçada)</option>
                <option value="AMARELO">AMARELO (Análise Doc.)</option>
                <option value="VERMELHO">VERMELHO (Conferência Física)</option>
                <option value="CINZA">CINZA (Especial)</option>
              </select>
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Número NF-e
              </span>
              <input
                type="text"
                value={formData.nfeNumero || ''}
                onChange={(e) => handleFieldChange('nfeNumero', e.target.value)}
                placeholder="Ex: 000.145.920"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-mono font-bold text-white text-xs"
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Data NF-e
              </span>
              <DatePickerInput
                value={formData.dataNf || ''}
                onChange={(val) => handleFieldChange('dataNf', val)}
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Chave NF-e (44 dígitos)
              </span>
              <input
                type="text"
                maxLength={44}
                value={formData.nfeChave || ''}
                onChange={(e) => handleFieldChange('nfeChave', e.target.value)}
                placeholder="Chave de acesso..."
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-mono text-white text-xs"
              />
            </div>
          </div>
        </div>

        {/* Containers e Lacres */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-black text-yellow-400 uppercase text-[11px] tracking-wider">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Containers &amp; Lacres ({containers.length})</span>
            </div>
            <button
              type="button"
              onClick={handleAddContainer}
              className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Container</span>
            </button>
          </div>

          {containers.length === 0 ? (
            <p className="text-[11px] text-zinc-500">
              Nenhum container vinculado ainda. Cadastre para pesquisar diretamente pelo número na barra de busca.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {containers.map((cnt) => (
                <div
                  key={cnt.id}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800"
                >
                  <input
                    type="text"
                    value={cnt.numero}
                    onChange={(e) =>
                      handleUpdateContainer(cnt.id, { numero: e.target.value.toUpperCase() })
                    }
                    placeholder="Container (Ex: MSCU1234567)"
                    className="flex-1 p-2 bg-zinc-900 border border-zinc-700 rounded-lg font-mono font-bold text-yellow-300 text-xs"
                  />
                  <input
                    type="text"
                    value={cnt.lacre}
                    onChange={(e) => handleUpdateContainer(cnt.id, { lacre: e.target.value })}
                    placeholder="Lacre"
                    className="w-28 p-2 bg-zinc-900 border border-zinc-700 rounded-lg font-mono text-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteContainer(cnt.id)}
                    className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 cursor-pointer"
                    title="Remover container"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Controle de Free Time & Demurrage */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-black text-rose-300 uppercase text-[11px] tracking-wider">
              <Clock className="w-4 h-4" />
              <span>Controle de Free Time &amp; Demurrage / Detention</span>
            </div>
            {demurrageInfo.hasConfig && (
              <span
                className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase ${
                  demurrageInfo.isExpired
                    ? 'bg-rose-950 text-rose-300 border border-rose-500/50'
                    : demurrageInfo.isNearExpiry
                    ? 'bg-amber-950 text-amber-300 border border-amber-500/50'
                    : 'bg-emerald-950 text-emerald-300 border border-emerald-500/50'
                }`}
              >
                {demurrageInfo.isExpired
                  ? `Expirado há ${demurrageInfo.expiredDays}d (Est.: ${demurrageInfo.moeda} ${demurrageInfo.estimatedCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
                  : `Limite: ${formatOperationalDateBR(demurrageInfo.dataLimite)} (${demurrageInfo.remainingDays}d restantes)`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Descrição Free Time
              </span>
              <input
                type="text"
                value={formData.freeTime || ''}
                onChange={(e) => handleFieldChange('freeTime', e.target.value)}
                placeholder="Ex: 14 dias"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white text-xs"
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Retirada Container Vazio
              </span>
              <DatePickerInput
                value={formData.dataRetiradaContainer || ''}
                onChange={(val) => handleFieldChange('dataRetiradaContainer', val)}
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Dias de Free Time
              </span>
              <input
                type="number"
                min={0}
                value={formData.freeTimeDias ?? ''}
                onChange={(e) =>
                  handleFieldChange(
                    'freeTimeDias',
                    e.target.value ? Number(e.target.value) : undefined
                  )
                }
                placeholder="Ex: 14"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-mono font-bold text-white text-xs"
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Diária Demurrage / Container
              </span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={formData.custoDiarioDemurrage ?? ''}
                onChange={(e) =>
                  handleFieldChange(
                    'custoDiarioDemurrage',
                    e.target.value ? Number(e.target.value) : undefined
                  )
                }
                placeholder="Ex: 120.00"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-mono font-bold text-white text-xs"
              />
            </div>

            <div>
              <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                Moeda Demurrage
              </span>
              <select
                value={formData.moedaDemurrage || 'USD'}
                onChange={(e) => handleFieldChange('moedaDemurrage', e.target.value as Currency)}
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white text-xs cursor-pointer"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="BRL">BRL</option>
              </select>
            </div>
          </div>
        </div>

        <MasterSelectInput<PartnerMasterRecord>
          label="Despachante Alfandegário"
          value={formData.despachante || ''}
          onChangeText={(val) => handleFieldChange('despachante', val)}
          onSelectOption={(opt) => handleFieldChange('despachante', opt.payload.nome)}
          options={brokerOptions}
          placeholder="Ex: Comex Alpha Despachos"
        />

        <MasterSelectInput<PartnerMasterRecord>
          label="Agente de Carga (Forwarder)"
          value={formData.forwarder || ''}
          onChangeText={(val) => handleFieldChange('forwarder', val)}
          onSelectOption={(opt) => handleFieldChange('forwarder', opt.payload.nome)}
          options={forwarderOptions}
          placeholder="Ex: Maersk Logistics Line"
        />

        <MasterSelectInput<PartnerMasterRecord>
          label="Transportadora Rodoviária / Coleta"
          accentLabel
          value={formData.transportadora || ''}
          onChangeText={(val) => handleFieldChange('transportadora', val)}
          onSelectOption={(opt) => handleFieldChange('transportadora', opt.payload.nome)}
          options={carrierOptions}
          placeholder="Ex: Expresso Mercosul Logística"
        />
      </div>
    </div>
  );
};
