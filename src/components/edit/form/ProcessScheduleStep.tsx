import React from 'react';
import {
  ChecklistTemplate,
  ExportProcess,
  FormValidationResult,
  PIPELINE_STAGE_ORDER,
  ProcessStatus,
  STATUS_CONFIGS,
} from '../../../types/exportProcess';
import { DatePickerInput } from '../../common/DatePickerInput';
import { ProcessFieldChangeHandler } from './processFormTypes';
import { ListChecks, Sparkles } from 'lucide-react';

interface ProcessScheduleStepProps {
  formData: Partial<ExportProcess>;
  handleFieldChange: ProcessFieldChangeHandler;
  validationResult: FormValidationResult;
  isEditing: boolean;
  templates: ChecklistTemplate[];
  selectedTemplateId: string;
  onSelectTemplateId: (id: string) => void;
  selectedModuleIds: string[];
  onToggleModuleId: (id: string) => void;
  useSmartChecklist?: boolean;
  onToggleSmartChecklist?: (enabled: boolean) => void;
}

export const ProcessScheduleStep: React.FC<ProcessScheduleStepProps> = ({
  formData,
  handleFieldChange,
  validationResult,
  isEditing,
  templates,
  selectedTemplateId,
  onSelectTemplateId,
  selectedModuleIds,
  onToggleModuleId,
  useSmartChecklist = true,
  onToggleSmartChecklist,
}) => {
  const statusOptions: ProcessStatus[] =
    formData.status && !PIPELINE_STAGE_ORDER.includes(formData.status)
      ? [formData.status, ...PIPELINE_STAGE_ORDER]
      : PIPELINE_STAGE_ORDER;

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-2">
        <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider">
          4. Status, Deadlines &amp; Cronograma de Datas
        </h3>
        <span className="text-[11px] text-zinc-400">
          Digite no formato DD/MM/AAAA ou clique no ícone do calendário
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            Status do Processo *
          </label>
          <select
            value={formData.status || ProcessStatus.ABERTO}
            onChange={(e) => handleFieldChange('status', e.target.value as ProcessStatus)}
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
          >
            {statusOptions.map((st) => (
              <option key={st} value={st} className="bg-zinc-900 text-white">
                {STATUS_CONFIGS[st]?.label || st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            Data de Abertura *
          </label>
          <div className="grid grid-cols-3 gap-2">
            <DatePickerInput
              value={formData.abertura || ''}
              onChange={(val) => handleFieldChange('abertura', val)}
              hasError={Boolean(validationResult.errors.abertura)}
              className="col-span-2"
            />
            <input
              type="time"
              value={formData.horaAbertura || '09:00'}
              onChange={(e) => handleFieldChange('horaAbertura', e.target.value)}
              className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Data de Produção
          </label>
          <DatePickerInput
            value={formData.dataProducao || ''}
            onChange={(val) => handleFieldChange('dataProducao', val)}
          />
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Data de Aprovação
          </label>
          <DatePickerInput
            value={formData.dataAprovacao || ''}
            onChange={(val) => handleFieldChange('dataAprovacao', val)}
          />
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Data da Instrução
          </label>
          <DatePickerInput
            value={formData.dataInstrucao || ''}
            onChange={(val) => handleFieldChange('dataInstrucao', val)}
          />
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Deadline Draft
          </label>
          <div className="grid grid-cols-3 gap-2">
            <DatePickerInput
              value={formData.embarque || ''}
              onChange={(val) => handleFieldChange('embarque', val)}
              className="col-span-2"
            />
            <input
              type="time"
              value={formData.horaEmbarque || ''}
              onChange={(e) => handleFieldChange('horaEmbarque', e.target.value)}
              className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Deadline Carga
          </label>
          <div className="grid grid-cols-3 gap-2">
            <DatePickerInput
              value={formData.previsao || ''}
              onChange={(val) => handleFieldChange('previsao', val)}
              className="col-span-2"
            />
            <input
              type="time"
              value={formData.horaPrevisao || ''}
              onChange={(e) => handleFieldChange('horaPrevisao', e.target.value)}
              className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
            />
          </div>
        </div>

        {/* Previsão vs Embarque Confirmado */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="font-black text-sky-400 uppercase text-[11px] tracking-wider">
              Planejamento vs. Realização de Embarque
            </span>
            <span className="text-[11px] text-zinc-400">
              Ao confirmar a data efetiva, a previsão original permanece preservada no histórico e no calendário.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-black text-sky-300 uppercase text-[11px] tracking-wider mb-1.5">
                Previsão de Embarque (Planejada)
              </label>
              <DatePickerInput
                value={formData.previsaoEmbarque || ''}
                onChange={(val) => handleFieldChange('previsaoEmbarque', val)}
              />
            </div>

            <div>
              <label className="block font-black text-emerald-300 uppercase text-[11px] tracking-wider mb-1.5">
                Embarque Confirmado (Data Efetiva)
              </label>
              <div className="grid grid-cols-3 gap-2">
                <DatePickerInput
                  value={formData.dataEmbarqueEfetiva || ''}
                  onChange={(val) => handleFieldChange('dataEmbarqueEfetiva', val)}
                  className="col-span-2"
                />
                <input
                  type="time"
                  value={formData.horaEmbarqueEfetiva || ''}
                  onChange={(e) => handleFieldChange('horaEmbarqueEfetiva', e.target.value)}
                  className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 text-xs transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        {!isEditing && (
          <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="flex items-center space-x-2 font-black text-yellow-400 uppercase text-[11px] tracking-wider">
                <ListChecks className="w-4 h-4" />
                <span>Modelo de Checklist de Pendências Inicial</span>
              </label>
              <span className="text-[11px] text-zinc-400">
                Selecionado automaticamente conforme o modal ({formData.modal || 'MARITIMO'})
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                  Modelo Base da Operação
                </span>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => onSelectTemplateId(e.target.value)}
                  className="w-full p-3 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white focus:border-yellow-400 text-xs cursor-pointer"
                >
                  {templates
                    .filter((t) => !t.isModule)
                    .map((t) => (
                      <option key={t.id} value={t.id} className="bg-zinc-900 text-white">
                        {t.name} ({t.items.length} tarefas)
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                  Módulos / Exigências Adicionais
                </span>
                <div className="flex flex-wrap gap-2 pt-1">
                  {templates
                    .filter((t) => t.isModule)
                    .map((mod) => {
                      const checked = selectedModuleIds.includes(mod.id);
                      return (
                        <label
                          key={mod.id}
                          className={`inline-flex items-center space-x-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            checked
                              ? 'bg-yellow-400/15 border-yellow-400/50 text-yellow-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleModuleId(mod.id)}
                            className="accent-yellow-400"
                          />
                          <span>{mod.name}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            {onToggleSmartChecklist && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-zinc-950 border border-yellow-400/30 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSmartChecklist}
                  onChange={(e) => onToggleSmartChecklist(e.target.checked)}
                  className="mt-0.5 accent-yellow-400"
                />
                <div className="text-xs">
                  <span className="font-black text-yellow-300 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      Gerar Checklist Inteligente por Incoterm ({formData.incoterm || 'FOB'}) + Calcular Prazos Automáticos
                    </span>
                  </span>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Adapta tarefas de frete/seguro/destino conforme o Incoterm e calcula automaticamente os prazos relativos aos Deadlines (Draft, Carga, ETD e ETA).
                  </p>
                </div>
              </label>
            )}
          </div>
        )}

        <div className="md:col-span-2">
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            Observações Internas
          </label>
          <textarea
            rows={4}
            value={formData.observacoes || ''}
            onChange={(e) => handleFieldChange('observacoes', e.target.value)}
            placeholder="Anotações adicionais de compliance, câmbio, carta de crédito..."
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-medium text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>
      </div>
    </div>
  );
};
