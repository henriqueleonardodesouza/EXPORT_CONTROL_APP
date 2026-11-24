import React, { useState, useEffect } from 'react';
import {
  importerRepository,
  ImporterRecord,
} from '../../data/repository/ImporterRepository';
import {
  masterDataRepository,
  MasterDataStore,
} from '../../data/repository/MasterDataRepository';
import { userRepository, User } from '../../data/repository/UserRepository';
import { Currency, Incoterm, TransportModal } from '../../types/exportProcess';
import {
  Database,
  Users,
  Package,
  Globe,
  Anchor,
  FileCheck2,
  Ship,
  Truck,
  ShieldCheck,
  UserCheck,
  Plus,
  Trash2,
  Search,
  Edit3,
  Check,
  X,
} from 'lucide-react';

type MasterTab =
  | 'clientes'
  | 'produtos'
  | 'paises'
  | 'portos'
  | 'incoterms'
  | 'agentes'
  | 'transportadoras'
  | 'despachantes'
  | 'responsaveis';

interface MasterDataScreenProps {
  onOpenUserModal: () => void;
}

export const MasterDataScreen: React.FC<MasterDataScreenProps> = ({
  onOpenUserModal,
}) => {
  const [activeTab, setActiveTab] = useState<MasterTab>('clientes');
  const [search, setSearch] = useState('');

  const [importers, setImporters] = useState<ImporterRecord[]>(() =>
    importerRepository.getAll()
  );
  const [store, setStore] = useState<MasterDataStore>(() =>
    masterDataRepository.getStore()
  );
  const [users, setUsers] = useState<User[]>(() => userRepository.getUsers());

  // Form drafts
  const [editingId, setEditingId] = useState<string | null>(null);
  const [field1, setField1] = useState('');
  const [field2, setField2] = useState('');
  const [field3, setField3] = useState('');
  const [field4, setField4] = useState('');
  const [field5, setField5] = useState('');

  useEffect(() => {
    const u1 = importerRepository.subscribe(setImporters);
    const u2 = masterDataRepository.subscribe(setStore);
    const u3 = userRepository.subscribe((list) => setUsers(list));
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  const clearDraft = () => {
    setEditingId(null);
    setField1('');
    setField2('');
    setField3('');
    setField4('');
    setField5('');
  };

  const handleTabChange = (tab: MasterTab) => {
    setActiveTab(tab);
    setSearch('');
    clearDraft();
  };

  const tabs: { id: MasterTab; label: string; icon: any; count: number }[] = [
    { id: 'clientes', label: 'Clientes / Importadores', icon: Users, count: importers.length },
    { id: 'produtos', label: 'Produtos', icon: Package, count: store.produtos.length },
    { id: 'paises', label: 'Países', icon: Globe, count: store.paises.length },
    { id: 'portos', label: 'Portos / Recintos', icon: Anchor, count: store.portos.length },
    { id: 'incoterms', label: 'Incoterms', icon: FileCheck2, count: store.incoterms.length },
    { id: 'agentes', label: 'Agentes de Carga', icon: Ship, count: store.agentesCarga.length },
    { id: 'transportadoras', label: 'Transportadoras', icon: Truck, count: store.transportadoras.length },
    { id: 'despachantes', label: 'Despachantes', icon: ShieldCheck, count: store.despachantes.length },
    { id: 'responsaveis', label: 'Responsáveis Internos', icon: UserCheck, count: users.length },
  ];

  const q = search.trim().toLowerCase();

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!field1.trim()) return;

    switch (activeTab) {
      case 'clientes':
        importerRepository.upsertFromProcess({
          cliente: field1.trim(),
          pais: field2.trim(),
          nomeContato: field3.trim(),
          numeroContato: field4.trim(),
          emailContato: field5.trim(),
        });
        break;
      case 'produtos':
        masterDataRepository.upsertProduct({
          id: editingId || undefined,
          nome: field1.trim(),
          codigo: field2.trim(),
          ncm: field3.trim(),
          pesoUnitarioKg: field4 ? Number(field4) : undefined,
          descricao: field5.trim(),
        });
        break;
      case 'paises':
        masterDataRepository.upsertCountry({
          id: editingId || undefined,
          nome: field1.trim(),
          codigoIso: field2.trim(),
          moedaPadrao: (field3 as Currency) || 'USD',
          exigenciasComuns: field4.trim(),
        });
        break;
      case 'portos':
        masterDataRepository.upsertPort({
          id: editingId || undefined,
          nome: field1.trim(),
          pais: field2.trim() || 'Brasil',
          modal: (field3 as TransportModal) || 'MARITIMO',
          codigo: field4.trim(),
        });
        break;
      case 'incoterms':
        masterDataRepository.upsertIncoterm({
          id: editingId || undefined,
          codigo: field1.trim().toUpperCase() as Incoterm,
          nome: field2.trim(),
          resumo: field3.trim(),
        });
        break;
      case 'agentes':
        masterDataRepository.upsertPartner('agentesCarga', {
          id: editingId || undefined,
          nome: field1.trim(),
          contato: field2.trim(),
          telefone: field3.trim(),
          email: field4.trim(),
          pracaOuModal: field5.trim(),
        });
        break;
      case 'transportadoras':
        masterDataRepository.upsertPartner('transportadoras', {
          id: editingId || undefined,
          nome: field1.trim(),
          contato: field2.trim(),
          telefone: field3.trim(),
          email: field4.trim(),
          pracaOuModal: field5.trim(),
        });
        break;
      case 'despachantes':
        masterDataRepository.upsertPartner('despachantes', {
          id: editingId || undefined,
          nome: field1.trim(),
          contato: field2.trim(),
          telefone: field3.trim(),
          email: field4.trim(),
          pracaOuModal: field5.trim(),
        });
        break;
    }
    clearDraft();
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* Header Banner */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-yellow-400" />
            <span>Cadastro Único (Base Reutilizável Comex)</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
            Centralize clientes, produtos, países, portos, incoterms e prestadores logísticos. Ao abrir um novo processo, os campos são preenchidos automaticamente com um clique.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar registros..."
            className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          />
        </div>
      </div>

      {/* 9-Tab Selector */}
      <div className="flex flex-wrap gap-1.5 bg-zinc-950 p-2 rounded-2xl border border-zinc-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-yellow-400 text-black font-black'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-black/75' : 'text-zinc-500'
                }`}
              >
                ({tab.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Add / Edit Form (except Responsaveis which links to UserModal) */}
      {activeTab === 'responsaveis' ? (
        <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs space-y-1">
            <h3 className="text-sm font-black text-white">Responsáveis Internos (Analistas Comex)</h3>
            <p className="text-zinc-400">
              Os responsáveis internos são sincronizados com os usuários do sistema para atribuição em processos e checklists.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenUserModal}
            className="px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4" />
            <span>Gerenciar Usuários & Analistas</span>
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSaveEntry}
          className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white">
              {editingId ? 'Editar Registro' : 'Adicionar Novo Registro'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={clearDraft}
                className="text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancelar edição</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {activeTab === 'clientes' && (
              <>
                <input
                  required
                  placeholder="Nome do Cliente / Importador *"
                  value={field1}
                  onChange={(e) => setField1(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-semibold"
                />
                <input
                  placeholder="País"
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="Nome do Contato"
                  value={field3}
                  onChange={(e) => setField3(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="Telefone / WhatsApp"
                  value={field4}
                  onChange={(e) => setField4(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="E-mail"
                  value={field5}
                  onChange={(e) => setField5(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
              </>
            )}

            {activeTab === 'produtos' && (
              <>
                <input
                  required
                  placeholder="Nome do Produto / Linha *"
                  value={field1}
                  onChange={(e) => setField1(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-semibold lg:col-span-2"
                />
                <input
                  placeholder="Código / SKU"
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="NCM (ex: 6506.10.00)"
                  value={field3}
                  onChange={(e) => setField3(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-mono"
                />
                <input
                  placeholder="Descrição resumida"
                  value={field5}
                  onChange={(e) => setField5(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
              </>
            )}

            {activeTab === 'paises' && (
              <>
                <input
                  required
                  placeholder="Nome do País *"
                  value={field1}
                  onChange={(e) => setField1(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-semibold"
                />
                <input
                  placeholder="Código ISO (ex: AR, DE)"
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-mono"
                />
                <select
                  value={field3 || 'USD'}
                  onChange={(e) => setField3(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-bold"
                >
                  <option value="USD">Moeda: USD</option>
                  <option value="EUR">Moeda: EUR</option>
                  <option value="BRL">Moeda: BRL</option>
                </select>
                <input
                  placeholder="Exigências / Certificados comuns"
                  value={field4}
                  onChange={(e) => setField4(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white lg:col-span-2"
                />
              </>
            )}

            {activeTab === 'portos' && (
              <>
                <input
                  required
                  placeholder="Nome do Porto / Aeroporto / Aduana *"
                  value={field1}
                  onChange={(e) => setField1(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-semibold lg:col-span-2"
                />
                <input
                  placeholder="País"
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <select
                  value={field3 || 'MARITIMO'}
                  onChange={(e) => setField3(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-bold"
                >
                  <option value="MARITIMO">Marítimo</option>
                  <option value="AERO">Aéreo</option>
                  <option value="RODOVIARIO">Rodoviário</option>
                </select>
                <input
                  placeholder="Código UN/LOCODE (ex: BRPNG)"
                  value={field4}
                  onChange={(e) => setField4(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-mono"
                />
              </>
            )}

            {activeTab === 'incoterms' && (
              <>
                <input
                  required
                  placeholder="Sigla (ex: FOB, CIF) *"
                  value={field1}
                  onChange={(e) => setField1(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-mono font-black"
                />
                <input
                  required
                  placeholder="Nome Completo *"
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="Resumo de Responsabilidade"
                  value={field3}
                  onChange={(e) => setField3(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white lg:col-span-3"
                />
              </>
            )}

            {(activeTab === 'agentes' ||
              activeTab === 'transportadoras' ||
              activeTab === 'despachantes') && (
              <>
                <input
                  required
                  placeholder="Razão Social / Nome *"
                  value={field1}
                  onChange={(e) => setField1(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white font-semibold"
                />
                <input
                  placeholder="Nome do Contato"
                  value={field2}
                  onChange={(e) => setField2(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="Telefone"
                  value={field3}
                  onChange={(e) => setField3(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="E-mail"
                  value={field4}
                  onChange={(e) => setField4(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
                <input
                  placeholder="Praça / Modal"
                  value={field5}
                  onChange={(e) => setField5(e.target.value)}
                  className="p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white"
                />
              </>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              {editingId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{editingId ? 'Atualizar Cadastro' : 'Salvar no Cadastro'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Records List */}
      <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden">
        <div className="divide-y divide-zinc-800">
          {activeTab === 'clientes' &&
            importers
              .filter(
                (i) =>
                  !q ||
                  i.cliente.toLowerCase().includes(q) ||
                  i.pais.toLowerCase().includes(q) ||
                  i.nomeContato.toLowerCase().includes(q)
              )
              .map((imp) => (
                <div
                  key={imp.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/50 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-white text-sm">{imp.cliente}</p>
                    <p className="text-zinc-400 mt-0.5 truncate">
                      {[imp.pais, imp.nomeContato, imp.numeroContato, imp.emailContato]
                        .filter(Boolean)
                        .join(' · ') || 'Sem detalhes complementares'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(imp.id);
                        setField1(imp.cliente);
                        setField2(imp.pais);
                        setField3(imp.nomeContato);
                        setField4(imp.numeroContato);
                        setField5(imp.emailContato);
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 cursor-pointer"
                      title="Carregar para edição"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => importerRepository.delete(imp.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

          {activeTab === 'produtos' &&
            store.produtos
              .filter(
                (p) =>
                  !q ||
                  p.nome.toLowerCase().includes(q) ||
                  (p.ncm || '').toLowerCase().includes(q) ||
                  (p.codigo || '').toLowerCase().includes(q)
              )
              .map((prod) => (
                <div
                  key={prod.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/50 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-white text-sm">{prod.nome}</p>
                    <p className="text-zinc-400 mt-0.5 truncate">
                      {[
                        prod.codigo ? `SKU: ${prod.codigo}` : '',
                        prod.ncm ? `NCM: ${prod.ncm}` : '',
                        prod.descricao,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Sem NCM / descrição'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(prod.id);
                        setField1(prod.nome);
                        setField2(prod.codigo || '');
                        setField3(prod.ncm || '');
                        setField4(prod.pesoUnitarioKg ? String(prod.pesoUnitarioKg) : '');
                        setField5(prod.descricao || '');
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => masterDataRepository.deleteProduct(prod.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

          {activeTab === 'paises' &&
            store.paises
              .filter((c) => !q || c.nome.toLowerCase().includes(q))
              .map((cty) => (
                <div
                  key={cty.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/50 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-white text-sm">
                      {cty.nome} {cty.codigoIso ? `(${cty.codigoIso})` : ''}
                    </p>
                    <p className="text-zinc-400 mt-0.5 truncate">
                      {[cty.moedaPadrao ? `Moeda: ${cty.moedaPadrao}` : '', cty.exigenciasComuns]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(cty.id);
                        setField1(cty.nome);
                        setField2(cty.codigoIso || '');
                        setField3(cty.moedaPadrao || 'USD');
                        setField4(cty.exigenciasComuns || '');
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => masterDataRepository.deleteCountry(cty.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

          {activeTab === 'portos' &&
            store.portos
              .filter(
                (p) =>
                  !q ||
                  p.nome.toLowerCase().includes(q) ||
                  p.pais.toLowerCase().includes(q)
              )
              .map((prt) => (
                <div
                  key={prt.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/50 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-white text-sm">{prt.nome}</p>
                    <p className="text-zinc-400 mt-0.5">
                      {[prt.pais, prt.modal, prt.codigo].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(prt.id);
                        setField1(prt.nome);
                        setField2(prt.pais);
                        setField3(prt.modal);
                        setField4(prt.codigo || '');
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => masterDataRepository.deletePort(prt.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

          {activeTab === 'incoterms' &&
            store.incoterms
              .filter(
                (i) =>
                  !q ||
                  i.codigo.toLowerCase().includes(q) ||
                  i.nome.toLowerCase().includes(q)
              )
              .map((inc) => (
                <div
                  key={inc.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/50 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-white text-sm">
                      <span className="font-mono text-yellow-400 mr-2">{inc.codigo}</span>
                      <span>{inc.nome}</span>
                    </p>
                    <p className="text-zinc-400 mt-0.5">{inc.resumo}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(inc.id);
                        setField1(inc.codigo);
                        setField2(inc.nome);
                        setField3(inc.resumo);
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => masterDataRepository.deleteIncoterm(inc.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

          {(activeTab === 'agentes' ||
            activeTab === 'transportadoras' ||
            activeTab === 'despachantes') && (() => {
              const kind =
                activeTab === 'agentes'
                  ? 'agentesCarga'
                  : activeTab === 'transportadoras'
                  ? 'transportadoras'
                  : 'despachantes';
              return store[kind]
                .filter((p) => !q || p.nome.toLowerCase().includes(q))
                .map((partner) => (
                  <div
                    key={partner.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/50 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-white text-sm">{partner.nome}</p>
                      <p className="text-zinc-400 mt-0.5 truncate">
                        {[
                          partner.pracaOuModal,
                          partner.contato,
                          partner.telefone,
                          partner.email,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Sem contato cadastrado'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(partner.id);
                          setField1(partner.nome);
                          setField2(partner.contato || '');
                          setField3(partner.telefone || '');
                          setField4(partner.email || '');
                          setField5(partner.pracaOuModal || '');
                        }}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => masterDataRepository.deletePartner(kind, partner.id)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ));
            })()}

          {activeTab === 'responsaveis' &&
            users
              .filter(
                (u) =>
                  !q ||
                  u.name.toLowerCase().includes(q) ||
                  u.email.toLowerCase().includes(q) ||
                  u.role.toLowerCase().includes(q)
              )
              .map((u) => (
                <div
                  key={u.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-900/50 text-xs"
                >
                  <div>
                    <p className="font-extrabold text-white text-sm">{u.name}</p>
                    <p className="text-zinc-400 mt-0.5">
                      {u.role} · {u.email}
                    </p>
                  </div>
                </div>
              ))}
        </div>
      </div>
    </div>
  );
};
