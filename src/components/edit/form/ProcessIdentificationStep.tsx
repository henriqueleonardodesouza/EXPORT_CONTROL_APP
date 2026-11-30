import React, { useRef } from 'react';
import {
  ExportProcess,
  FormValidationResult,
  ProcessOrderItem,
} from '../../../types/exportProcess';
import { ImporterRecord } from '../../../data/repository/ImporterRepository';
import {
  CountryMasterRecord,
  ProductMasterRecord,
} from '../../../data/repository/MasterDataRepository';
import { User } from '../../../data/repository/UserRepository';
import { FormattedNumberInput } from '../../common/FormattedNumberInput';
import { MasterSelectInput, MasterSelectOption } from '../../common/MasterSelectInput';
import { downloadProformaRecord } from '../../../utils/pdfDownload';
import { ProcessFieldChangeHandler } from './processFormTypes';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Database,
  Download,
  FileText,
  Loader2,
  Package,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react';

interface ProcessIdentificationStepProps {
  formData: Partial<ExportProcess>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<ExportProcess>>>;
  handleFieldChange: ProcessFieldChangeHandler;
  validationResult: FormValidationResult;
  isEditing: boolean;
  activeUserName: string;
  usersList: User[];
  importers: ImporterRecord[];
  filteredImporters: ImporterRecord[];
  isImporterDropdownOpen: boolean;
  setIsImporterDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showAllImporters: boolean;
  setShowAllImporters: React.Dispatch<React.SetStateAction<boolean>>;
  autoFilledNotice: string | null;
  setAutoFilledNotice: React.Dispatch<React.SetStateAction<string | null>>;
  importerDropdownRef: React.RefObject<HTMLDivElement | null>;
  onSelectImporter: (importer: ImporterRecord) => void;
  onDeleteImporter: (e: React.MouseEvent, id: string) => void;
  countryOptions: MasterSelectOption<CountryMasterRecord>[];
  productOptions: MasterSelectOption<ProductMasterRecord>[];
  proformaInputRef: React.RefObject<HTMLInputElement | null>;
  proformaError: string | null;
  proformaFeedback: string | null;
  onProformaFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveProforma: () => void;
  onRemoveProforma: () => void;
  masterProducts?: ProductMasterRecord[];
  onAiExtractDocument?: (file: File) => void;
  aiExtracting?: boolean;
  aiNotice?: string | null;
  aiError?: string | null;
}

export const ProcessIdentificationStep: React.FC<ProcessIdentificationStepProps> = ({
  formData,
  setFormData,
  handleFieldChange,
  validationResult,
  isEditing,
  activeUserName,
  usersList,
  importers,
  filteredImporters,
  isImporterDropdownOpen,
  setIsImporterDropdownOpen,
  showAllImporters,
  setShowAllImporters,
  autoFilledNotice,
  setAutoFilledNotice,
  importerDropdownRef,
  onSelectImporter,
  onDeleteImporter,
  countryOptions,
  productOptions,
  proformaInputRef,
  proformaError,
  proformaFeedback,
  onProformaFileChange,
  onSaveProforma,
  onRemoveProforma,
  masterProducts = [],
  onAiExtractDocument,
  aiExtracting = false,
  aiNotice,
  aiError,
}) => {
  const aiInputRef = useRef<HTMLInputElement>(null);
  const items = formData.itensPedido || [];
  const itemsTotalFob = items.reduce(
    (sum, it) => sum + (Number(it.quantidade) || 0) * (Number(it.precoUnitario) || 0),
    0
  );
  const itemsTotalKg = items.reduce(
    (sum, it) => sum + (Number(it.quantidade) || 0) * (Number(it.pesoUnitarioKg) || 0),
    0
  );

  const handleAddOrderItem = () => {
    const nextItem: ProcessOrderItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      codigo: '',
      descricao: '',
      ncm: '',
      quantidade: 1,
      precoUnitario: 0,
      pesoUnitarioKg: 0,
    };
    handleFieldChange('itensPedido', [...items, nextItem]);
  };

  const handleUpdateOrderItem = (id: string, patch: Partial<ProcessOrderItem>) => {
    handleFieldChange(
      'itensPedido',
      items.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  };

  const handleDeleteOrderItem = (id: string) => {
    handleFieldChange(
      'itensPedido',
      items.filter((it) => it.id !== id)
    );
  };

  const handleApplyItemsTotals = () => {
    if (itemsTotalFob > 0) {
      handleFieldChange('valorFOB', Math.round(itemsTotalFob * 100) / 100);
    }
    if (itemsTotalKg > 0) {
      handleFieldChange('peso', Math.round(itemsTotalKg * 1000) / 1000);
    }
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider">
          1. Identificação do Cliente, Proforma e Carga(s)
        </h3>

        {onAiExtractDocument && (
          <div className="flex items-center gap-2">
            <input
              ref={aiInputRef}
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onAiExtractDocument(file);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={aiExtracting}
              onClick={() => aiInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-black text-xs inline-flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
            >
              {aiExtracting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              )}
              <span>
                {aiExtracting ? 'Lendo documento com IA...' : 'Preencher de Invoice / BL (IA)'}
              </span>
            </button>
          </div>
        )}
      </div>

      {aiNotice && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-600/50 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{aiNotice}</span>
        </div>
      )}

      {aiError && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-600/50 text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{aiError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            ID / Nome Personalizado do Processo *
          </label>
          <input
            type="text"
            value={formData.id === 'AUTO' ? '' : formData.id || ''}
            onChange={(e) => handleFieldChange('id', e.target.value)}
            placeholder="Ex: EX-2026-001 ou LOTE-JAPAO-2026"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-extrabold text-yellow-400 placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
          <p className="text-[11px] text-zinc-400 mt-1">
            Deixe em branco para gerar sequência única automática no servidor.
          </p>
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Código do Cliente (ERP / Senior)
          </label>
          <input
            type="text"
            value={formData.codigoCliente || ''}
            onChange={(e) => handleFieldChange('codigoCliente', e.target.value)}
            placeholder="Ex: CLI-00412"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-mono font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
          <p className="text-[11px] text-zinc-400 mt-1">
            Vinculado automaticamente ao selecionar um importador cadastrado com Código Senior.
          </p>
        </div>

        <div ref={importerDropdownRef} className="relative">
          <div className="flex items-center justify-between mb-1.5 gap-2">
            <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider">
              Cliente Importador *
            </label>
            <button
              type="button"
              onClick={() => {
                setShowAllImporters(true);
                setIsImporterDropdownOpen((prev) => !prev);
              }}
              className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/30 text-yellow-400 font-black text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
            >
              <Database className="w-3 h-3" />
              <span>Base ({importers.length})</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform ${
                  isImporterDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              value={formData.cliente || ''}
              onFocus={() => {
                if (importers.length > 0 && !formData.cliente) {
                  setShowAllImporters(true);
                  setIsImporterDropdownOpen(true);
                }
              }}
              onChange={(e) => {
                handleFieldChange('cliente', e.target.value);
                setShowAllImporters(false);
                setAutoFilledNotice(null);
                if (importers.length > 0) {
                  setIsImporterDropdownOpen(true);
                }
              }}
              placeholder="Digite novo importador ou selecione da base..."
              className={`w-full p-3 pr-10 bg-zinc-900 border rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all ${
                validationResult.errors.cliente
                  ? 'border-rose-500 ring-1 ring-rose-500'
                  : 'border-zinc-700'
              }`}
            />
            <button
              type="button"
              title="Abrir lista da base de importadores"
              onClick={() => {
                setShowAllImporters(true);
                setIsImporterDropdownOpen((prev) => !prev);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  isImporterDropdownOpen ? 'rotate-180 text-yellow-400' : ''
                }`}
              />
            </button>
          </div>

          {autoFilledNotice ? (
            <p className="text-[11px] text-emerald-400 font-bold mt-1 flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{autoFilledNotice}</span>
            </p>
          ) : (
            <p className="text-[10px] text-zinc-400 mt-1">
              Selecione um cliente da base para preencher País e Contatos automaticamente, ou digite um novo para salvar ao cadastrar.
            </p>
          )}

          {isImporterDropdownOpen && (
            <div className="absolute left-0 right-0 z-40 mt-1.5 bg-zinc-950 border border-yellow-400/50 rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-3.5 py-2 bg-black border-b border-zinc-800 flex items-center justify-between gap-2">
                <span className="text-[10px] font-black text-yellow-400 uppercase tracking-wider flex items-center space-x-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>Base de Importadores ({filteredImporters.length})</span>
                </span>
                {!showAllImporters &&
                  formData.cliente &&
                  importers.length > filteredImporters.length && (
                    <button
                      type="button"
                      onClick={() => setShowAllImporters(true)}
                      className="text-[10px] font-bold text-zinc-300 hover:text-yellow-400 underline cursor-pointer"
                    >
                      Ver todos ({importers.length})
                    </button>
                  )}
              </div>

              {filteredImporters.length === 0 ? (
                <div className="p-4 text-center space-y-1">
                  <p className="text-xs font-bold text-zinc-300">
                    Nenhum importador encontrado na base para &ldquo;{formData.cliente}&rdquo;.
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Continue digitando e preencha País e Contatos: ele será salvo automaticamente na base ao salvar o processo.
                  </p>
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-zinc-800/80">
                  {filteredImporters.map((imp) => (
                    <div
                      key={imp.id}
                      onClick={() => onSelectImporter(imp)}
                      className="px-3.5 py-2.5 hover:bg-zinc-900 cursor-pointer transition-colors flex items-start justify-between gap-2 group"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center space-x-2 flex-wrap">
                          {imp.codigoSenior && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 font-mono font-bold text-[10px]">
                              Senior: {imp.codigoSenior}
                            </span>
                          )}
                          <span className="font-black text-white group-hover:text-yellow-400 text-xs transition-colors">
                            {imp.cliente}
                          </span>
                          {imp.nomeFantasia && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 font-bold text-[10px]">
                              {imp.nomeFantasia}
                            </span>
                          )}
                          {imp.tipoPessoa && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-200 font-black text-[10px]">
                              {imp.tipoPessoa}
                            </span>
                          )}
                          {imp.pais && (
                            <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-yellow-400 font-bold text-[10px]">
                              {imp.pais}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {[imp.nomeContato, imp.numeroContato, imp.emailContato]
                            .filter(Boolean)
                            .join(' • ') || 'Sem dados de contato salvos'}
                        </p>
                      </div>

                      <button
                        type="button"
                        title="Remover importador da base"
                        onClick={(e) => onDeleteImporter(e, imp.id)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            Empresa Exportadora *
          </label>
          <input
            type="text"
            value={formData.empresa || ''}
            onChange={(e) => handleFieldChange('empresa', e.target.value)}
            placeholder="Ex: Marlon Bonilha Ltda"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>

        <MasterSelectInput<CountryMasterRecord>
          label="País"
          accentLabel
          value={formData.pais || ''}
          onChangeText={(val) => handleFieldChange('pais', val)}
          onSelectOption={(opt) => {
            const c = opt.payload;
            setFormData((prev) => ({
              ...prev,
              pais: c.nome,
              paisDestino:
                !prev.paisDestino || prev.paisDestino === prev.pais ? c.nome : prev.paisDestino,
              moeda: c.moedaPadrao || prev.moeda,
            }));
          }}
          options={countryOptions}
          placeholder="Ex: Japão, Estados Unidos, Alemanha..."
        />

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Nome do Contato
          </label>
          <input
            type="text"
            value={formData.nomeContato || ''}
            onChange={(e) => handleFieldChange('nomeContato', e.target.value)}
            placeholder="Ex: Kenji Takahashi"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            N° de Contato
          </label>
          <input
            type="text"
            value={formData.numeroContato || ''}
            onChange={(e) => handleFieldChange('numeroContato', e.target.value)}
            placeholder="Ex: +81 3-1234-5678 / (43) 99999-9999"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            E-mail
          </label>
          <input
            type="email"
            value={formData.emailContato || ''}
            onChange={(e) => handleFieldChange('emailContato', e.target.value)}
            placeholder="Ex: contato@cliente.com"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>

        {/* PROFORMA */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="flex items-center space-x-2 font-black text-yellow-400 uppercase text-[11px] tracking-wider">
              <FileText className="w-4 h-4" />
              <span>PROFORMA (Orçamento em PDF)</span>
            </label>

            {formData.proforma && (
              <span
                className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  formData.proforma.saved
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-yellow-400/15 text-yellow-300 border border-yellow-400/30'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>
                  {formData.proforma.saved
                    ? 'Salvo no Processo'
                    : 'Arquivo Anexado (Clique em Salvar)'}
                </span>
              </span>
            )}
          </div>

          <input
            ref={proformaInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={onProformaFileChange}
            className="hidden"
          />

          {formData.proforma ? (
            <div className="p-3.5 rounded-xl bg-black border border-zinc-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-yellow-400/15 text-yellow-400 shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-extrabold text-white text-xs truncate">
                    {formData.proforma.name}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    PDF {formData.proforma.size ? `• ${formData.proforma.size}` : ''}{' '}
                    {formData.proforma.uploadedAt
                      ? `• Enviado em ${formData.proforma.uploadedAt}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => proformaInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold flex items-center space-x-1.5 cursor-pointer text-xs transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Substituir</span>
                </button>

                <button
                  type="button"
                  onClick={onSaveProforma}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center space-x-1.5 cursor-pointer text-xs transition-colors shadow-sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar</span>
                </button>

                <button
                  type="button"
                  onClick={() => void downloadProformaRecord(formData.proforma!, formData.id)}
                  className="px-3 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black flex items-center space-x-1.5 cursor-pointer text-xs transition-colors shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar PDF</span>
                </button>

                <button
                  type="button"
                  onClick={onRemoveProforma}
                  title="Remover Proforma"
                  className="p-2 rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-950/60 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-center sm:text-left">
                <p className="font-bold text-zinc-200 text-xs">
                  Nenhum arquivo PROFORMA anexado a este processo
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Faça o upload do orçamento em PDF para salvar e baixar quando precisar.
                </p>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => proformaInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black flex items-center space-x-2 cursor-pointer text-xs uppercase tracking-wider shadow-sm transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>Anexar Arquivo PDF</span>
                </button>
              </div>
            </div>
          )}

          {proformaError && (
            <p className="text-[11px] text-rose-400 font-bold flex items-center space-x-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{proformaError}</span>
            </p>
          )}

          {proformaFeedback && (
            <p className="text-[11px] text-emerald-400 font-bold flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{proformaFeedback}</span>
            </p>
          )}
        </div>

        {/* PRODUTO PRINCIPAL */}
        <div className="md:col-span-2">
          <MasterSelectInput<ProductMasterRecord>
            label="Produto Principal"
            accentLabel
            value={formData.produto || ''}
            onChangeText={(val) => handleFieldChange('produto', val)}
            onSelectOption={(opt) => {
              const prod = opt.payload;
              setFormData((prev) => ({
                ...prev,
                produto: prod.nome,
                descricao: prod.descricao || prev.descricao,
                cargas: prev.cargas ? prev.cargas : prod.nome,
              }));
            }}
            options={productOptions}
            placeholder="Selecione um produto cadastrado ou digite um novo..."
            helperText="Selecione um item do Cadastro Único para preencher produto e descrição automaticamente."
          />
        </div>

        {/* CARGA(S) */}
        <div className="md:col-span-2">
          <label className="flex items-center space-x-1.5 font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            <Package className="w-3.5 h-3.5" />
            <span>Carga(s)</span>
          </label>
          <textarea
            rows={3}
            value={formData.cargas || ''}
            onChange={(e) => handleFieldChange('cargas', e.target.value)}
            placeholder={
              'Ex: Carga 01 - Capacetes Evolution G8 / Carga 02 - Escapamentos V3\nOu liste uma carga por linha dentro deste mesmo quadro...'
            }
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-medium text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all leading-relaxed"
          />
          <p className="text-[11px] text-zinc-400 mt-1">
            Insira todas as cargas juntas neste mesmo quadro, na frente ou na linha abaixo.
          </p>
        </div>

        {/* ITENS DO PEDIDO (Composição p/ Invoice e Packing List) */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-black text-yellow-400 uppercase text-[11px] tracking-wider block">
                Itens do Pedido ({items.length}) — Invoice &amp; Packing List
              </span>
              <span className="text-[10px] text-zinc-400">
                Cadastre os SKUs para geração automática de Commercial Invoice e Packing List em PDF.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={handleApplyItemsTotals}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer transition-colors"
                >
                  Aplicar Total ao FOB ({itemsTotalFob.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}) &amp; Peso
                </button>
              )}
              <button
                type="button"
                onClick={handleAddOrderItem}
                className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar Item</span>
              </button>
            </div>
          </div>

          {items.length > 0 && (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 items-end"
                >
                  <div className="sm:col-span-2">
                    <span className="block text-[9px] uppercase font-bold text-zinc-400 mb-1">
                      SKU / Cód.
                    </span>
                    <input
                      type="text"
                      value={item.codigo || ''}
                      onChange={(e) => handleUpdateOrderItem(item.id, { codigo: e.target.value })}
                      placeholder="SKU"
                      className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg font-mono text-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <span className="block text-[9px] uppercase font-bold text-zinc-400 mb-1">
                      Descrição do Produto *
                    </span>
                    <input
                      type="text"
                      list="master-products-datalist"
                      value={item.descricao}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = masterProducts.find(
                          (mp) => mp.nome.toLowerCase() === val.toLowerCase()
                        );
                        handleUpdateOrderItem(item.id, {
                          descricao: val,
                          ...(matched
                            ? { codigo: matched.codigo || item.codigo, ncm: matched.ncm || item.ncm }
                            : {}),
                        });
                      }}
                      placeholder="Descrição comercial em inglês/português"
                      className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg text-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <span className="block text-[9px] uppercase font-bold text-zinc-400 mb-1">
                      NCM
                    </span>
                    <input
                      type="text"
                      value={item.ncm || ''}
                      onChange={(e) => handleUpdateOrderItem(item.id, { ncm: e.target.value })}
                      placeholder="6506.10"
                      className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg font-mono text-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <span className="block text-[9px] uppercase font-bold text-zinc-400 mb-1">
                      Qtd.
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={item.quantidade}
                      onChange={(e) =>
                        handleUpdateOrderItem(item.id, { quantidade: Number(e.target.value) || 0 })
                      }
                      className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg font-mono text-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <span className="block text-[9px] uppercase font-bold text-zinc-400 mb-1">
                      Preço Unit.
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.precoUnitario}
                      onChange={(e) =>
                        handleUpdateOrderItem(item.id, { precoUnitario: Number(e.target.value) || 0 })
                      }
                      className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg font-mono text-yellow-400 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <span className="block text-[9px] uppercase font-bold text-zinc-400 mb-1">
                      Kg Unit.
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.pesoUnitarioKg ?? 0}
                      onChange={(e) =>
                        handleUpdateOrderItem(item.id, { pesoUnitarioKg: Number(e.target.value) || 0 })
                      }
                      className="w-full p-2 bg-zinc-900 border border-zinc-700 rounded-lg font-mono text-zinc-200 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeleteOrderItem(item.id)}
                      className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-900 cursor-pointer"
                      title="Remover item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <datalist id="master-products-datalist">
                {masterProducts.map((mp) => (
                  <option key={mp.id} value={mp.nome} />
                ))}
              </datalist>
            </div>
          )}
        </div>

        <div>
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            Peso Bruto Total (Kg) *
          </label>
          <FormattedNumberInput
            value={formData.peso ?? 0}
            onChange={(val) => handleFieldChange('peso', val)}
            decimals={3}
            placeholder="Ex: 1.000,000"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Total Previsto de M³
          </label>
          <input
            type="text"
            value={formData.totalPrevistoM3 || ''}
            onChange={(e) => handleFieldChange('totalPrevistoM3', e.target.value)}
            placeholder="Ex: 68,50 m³"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>

        {/* ANALISTA RESPONSÁVEL & RASTREABILIDADE */}
        <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
          <span className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider">
            Analista Responsável &amp; Rastreabilidade Automática
          </span>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="flex items-center space-x-1.5 font-black text-yellow-400 uppercase text-[10px] tracking-wider mb-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Responsável pelo Processo *</span>
              </label>
              <select
                value={formData.responsavel || activeUserName}
                onChange={(e) => handleFieldChange('responsavel', e.target.value)}
                className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
              >
                {usersList.map((u) => (
                  <option key={u.id} value={u.name} className="bg-zinc-900 text-white">
                    {u.name} ({u.role})
                  </option>
                ))}
                {formData.responsavel &&
                  !usersList.some((u) => u.name === formData.responsavel) && (
                    <option value={formData.responsavel} className="bg-zinc-900 text-white">
                      {formData.responsavel}
                    </option>
                  )}
              </select>
              <p className="text-[10px] text-zinc-400 mt-1">
                Analista exibido no Kanban e responsável pelas entregas.
              </p>
            </div>

            <div>
              <label className="flex items-center space-x-1.5 font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1.5">
                <UserCheck className="w-3.5 h-3.5 text-yellow-400" />
                <span>Usuário de Criação</span>
              </label>
              <input
                type="text"
                readOnly
                value={
                  isEditing
                    ? formData.criadoPor || formData.responsavel || activeUserName
                    : activeUserName
                }
                className="w-full p-3 bg-black/70 border border-zinc-700 rounded-xl font-bold text-yellow-400 cursor-not-allowed text-xs"
              />
              <p className="text-[10px] text-zinc-400 mt-1">
                {isEditing
                  ? 'Autor original do cadastro.'
                  : `Registrado automaticamente como ${activeUserName}.`}
              </p>
            </div>

            <div>
              <label className="flex items-center space-x-1.5 font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1.5">
                <UserCog className="w-3.5 h-3.5 text-emerald-400" />
                <span>Última Alteração</span>
              </label>
              <input
                type="text"
                readOnly
                value={
                  isEditing
                    ? formData.atualizadoPor || 'Nenhuma alteração anterior'
                    : 'Será registrado após alterações'
                }
                className="w-full p-3 bg-black/70 border border-zinc-700 rounded-xl font-bold text-zinc-200 cursor-not-allowed text-xs"
              />
              <p className="text-[10px] text-zinc-400 mt-1">
                {isEditing
                  ? `Atualizado para ${activeUserName} ao salvar.`
                  : 'Atualizado automaticamente em cada edição.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
