import { Currency, ExportProcess, Incoterm, TransportModal } from '../../types/exportProcess';
import { INITIAL_EXPORT_PROCESSES } from '../initialData';

export interface ProductMaster {
  id: string;
  nome: string;
  codigo?: string;
  ncm?: string;
  pesoUnitarioKg?: number;
  descricao?: string;
  updatedAt: string;
}

export interface CountryMaster {
  id: string;
  nome: string;
  codigoIso?: string;
  moedaPadrao?: Currency;
  exigenciasComuns?: string;
  updatedAt: string;
}

export interface PortMaster {
  id: string;
  nome: string;
  pais: string;
  modal: TransportModal;
  codigo?: string;
  updatedAt: string;
}

export interface IncotermMaster {
  id: string;
  codigo: Incoterm;
  nome: string;
  resumo: string;
}

export interface PartnerMaster {
  id: string;
  nome: string;
  contato?: string;
  telefone?: string;
  email?: string;
  pracaOuModal?: string;
  updatedAt: string;
}

export interface MasterDataStore {
  produtos: ProductMaster[];
  paises: CountryMaster[];
  portos: PortMaster[];
  incoterms: IncotermMaster[];
  agentesCarga: PartnerMaster[];
  transportadoras: PartnerMaster[];
  despachantes: PartnerMaster[];
}

const MASTER_DATA_STORAGE_KEY = 'EXPORT_FLOW_MASTER_DATA_V1';

const DEFAULT_INCOTERMS: IncotermMaster[] = [
  { id: 'inc-exw', codigo: 'EXW', nome: 'Ex Works', resumo: 'Mercadoria disponibilizada na fábrica do exportador.' },
  { id: 'inc-fca', codigo: 'FCA', nome: 'Free Carrier', resumo: 'Exportador entrega ao transportador indicado pelo comprador.' },
  { id: 'inc-cpt', codigo: 'CPT', nome: 'Carriage Paid To', resumo: 'Frete pago até o destino; risco transfere no primeiro transportador.' },
  { id: 'inc-cip', codigo: 'CIP', nome: 'Carriage and Insurance Paid To', resumo: 'Frete e seguro máximo pagos pelo exportador até o destino.' },
  { id: 'inc-dap', codigo: 'DAP', nome: 'Delivered at Place', resumo: 'Exportador assume custos e riscos até o local acordado (sem desembaraço).' },
  { id: 'inc-dpu', codigo: 'DPU', nome: 'Delivered at Place Unloaded', resumo: 'Mercadoria entregue e descarregada no local de destino.' },
  { id: 'inc-ddp', codigo: 'DDP', nome: 'Delivered Duty Paid', resumo: 'Responsabilidade máxima do exportador, incluindo impostos no destino.' },
  { id: 'inc-fas', codigo: 'FAS', nome: 'Free Alongside Ship', resumo: 'Mercadoria colocada ao lado do navio no porto de embarque.' },
  { id: 'inc-fob', codigo: 'FOB', nome: 'Free On Board', resumo: 'Risco e custos até a mercadoria cruzar a amurada do navio na origem.' },
  { id: 'inc-cfr', codigo: 'CFR', nome: 'Cost and Freight', resumo: 'Exportador paga o frete marítimo até o porto de destino.' },
  { id: 'inc-cif', codigo: 'CIF', nome: 'Cost, Insurance and Freight', resumo: 'Exportador paga custo, seguro e frete até o porto de destino.' },
];

function buildInitialMasterData(): MasterDataStore {
  const now = new Date().toISOString();

  const prodMap = new Map<string, ProductMaster>();
  const countryMap = new Map<string, CountryMaster>();
  const portMap = new Map<string, PortMaster>();
  const forwarderMap = new Map<string, PartnerMaster>();
  const carrierMap = new Map<string, PartnerMaster>();
  const brokerMap = new Map<string, PartnerMaster>();

  // Pro Tork common catalog defaults + initial processes
  const defaultProducts: Omit<ProductMaster, 'id' | 'updatedAt'>[] = [
    {
      nome: 'Capacete Evolution G8 (Caixa Master)',
      codigo: 'PT-CAP-G8',
      ncm: '6506.10.00',
      pesoUnitarioKg: 1.45,
      descricao: 'Capacete integral linha Evolution G8 homologado.',
    },
    {
      nome: 'Escapamento Esportivo V3 Pro Tork',
      codigo: 'PT-ESC-V3',
      ncm: '8714.10.00',
      pesoUnitarioKg: 3.2,
      descricao: 'Sistema de escapamento esportivo em alumínio/aço.',
    },
    {
      nome: 'Kit Plástico / Carenagem Motocross CRF',
      codigo: 'PT-PLAST-CRF',
      ncm: '8714.10.00',
      pesoUnitarioKg: 4.8,
      descricao: 'Kit completo de plásticos injetados de alta resistência.',
    },
  ];

  defaultProducts.forEach((p, idx) => {
    prodMap.set(p.nome.toLowerCase(), {
      ...p,
      id: `prd-pt-${idx}`,
      updatedAt: now,
    });
  });

  const defaultCountries: Omit<CountryMaster, 'id' | 'updatedAt'>[] = [
    { nome: 'Argentina', codigoIso: 'AR', moedaPadrao: 'USD', exigenciasComuns: 'Certificado de Origem ACE-14 / Mercosul' },
    { nome: 'Alemanha', codigoIso: 'DE', moedaPadrao: 'EUR', exigenciasComuns: 'Certificado de Origem / Conformidade CE' },
    { nome: 'Estados Unidos', codigoIso: 'US', moedaPadrao: 'USD', exigenciasComuns: 'ISF 10+2 / DOT / FCC quando aplicável' },
    { nome: 'Japão', codigoIso: 'JP', moedaPadrao: 'USD', exigenciasComuns: 'Certificado Sanitário / Inspeção MAPA' },
    { nome: 'China', codigoIso: 'CN', moedaPadrao: 'USD', exigenciasComuns: 'Fitossanitário / Laudo SGS' },
    { nome: 'Paraguai', codigoIso: 'PY', moedaPadrao: 'USD', exigenciasComuns: 'CRT / MIC-DTA / Certificado de Origem Mercosul' },
    { nome: 'Uruguai', codigoIso: 'UY', moedaPadrao: 'USD', exigenciasComuns: 'CRT / MIC-DTA / Certificado de Origem Mercosul' },
    { nome: 'Chile', codigoIso: 'CL', moedaPadrao: 'USD', exigenciasComuns: 'Certificado de Origem ACE-35' },
    { nome: 'Emirados Árabes', codigoIso: 'AE', moedaPadrao: 'USD', exigenciasComuns: 'Certificado Halal / Legalização Câmara Árabe' },
    { nome: 'Reino Unido', codigoIso: 'GB', moedaPadrao: 'USD', exigenciasComuns: 'Commercial Invoice / Packing List / Origem' },
    { nome: 'México', codigoIso: 'MX', moedaPadrao: 'USD', exigenciasComuns: 'Certificado de Origem / NOM quando aplicável' },
  ];

  defaultCountries.forEach((c, idx) => {
    countryMap.set(c.nome.toLowerCase(), {
      ...c,
      id: `cty-${idx}`,
      updatedAt: now,
    });
  });

  const defaultPorts: Omit<PortMaster, 'id' | 'updatedAt'>[] = [
    { nome: 'Porto de Paranaguá - PR', pais: 'Brasil', modal: 'MARITIMO', codigo: 'BRPNG' },
    { nome: 'Porto de Santos - SP', pais: 'Brasil', modal: 'MARITIMO', codigo: 'BRSSZ' },
    { nome: 'Porto de Itapoá - SC', pais: 'Brasil', modal: 'MARITIMO', codigo: 'BRIOA' },
    { nome: 'Porto de Navegantes - SC', pais: 'Brasil', modal: 'MARITIMO', codigo: 'BRNVT' },
    { nome: 'Aeroporto Internacional de Viracopos (VCP)', pais: 'Brasil', modal: 'AERO', codigo: 'VCP' },
    { nome: 'Aeroporto Internacional de Guarulhos (GRU)', pais: 'Brasil', modal: 'AERO', codigo: 'GRU' },
    { nome: 'Aduana de Foz do Iguaçu - PR', pais: 'Brasil', modal: 'RODOVIARIO', codigo: 'BRFOZ' },
    { nome: 'Aduana de Uruguaiana - RS', pais: 'Brasil', modal: 'RODOVIARIO', codigo: 'BRURG' },
  ];

  defaultPorts.forEach((pt, idx) => {
    portMap.set(pt.nome.toLowerCase(), {
      ...pt,
      id: `prt-def-${idx}`,
      updatedAt: now,
    });
  });

  INITIAL_EXPORT_PROCESSES.forEach((p, idx) => {
    if (p.produto && !prodMap.has(p.produto.toLowerCase())) {
      prodMap.set(p.produto.toLowerCase(), {
        id: `prd-seed-${idx}`,
        nome: p.produto,
        descricao: p.descricao,
        updatedAt: now,
      });
    }
    if (p.paisDestino && !countryMap.has(p.paisDestino.toLowerCase())) {
      countryMap.set(p.paisDestino.toLowerCase(), {
        id: `cty-seed-${idx}`,
        nome: p.paisDestino,
        moedaPadrao: p.moeda,
        updatedAt: now,
      });
    }
    if (p.portoOrigem && !portMap.has(p.portoOrigem.toLowerCase())) {
      portMap.set(p.portoOrigem.toLowerCase(), {
        id: `prt-orig-${idx}`,
        nome: p.portoOrigem,
        pais: 'Brasil',
        modal: p.modal,
        updatedAt: now,
      });
    }
    if (p.portoDestino && !portMap.has(p.portoDestino.toLowerCase())) {
      portMap.set(p.portoDestino.toLowerCase(), {
        id: `prt-dest-${idx}`,
        nome: p.portoDestino,
        pais: p.paisDestino,
        modal: p.modal,
        updatedAt: now,
      });
    }
    if (p.forwarder && !forwarderMap.has(p.forwarder.toLowerCase())) {
      forwarderMap.set(p.forwarder.toLowerCase(), {
        id: `fwd-seed-${idx}`,
        nome: p.forwarder,
        pracaOuModal: p.modal,
        updatedAt: now,
      });
    }
    if (p.transportadora && !carrierMap.has(p.transportadora.toLowerCase())) {
      carrierMap.set(p.transportadora.toLowerCase(), {
        id: `trp-seed-${idx}`,
        nome: p.transportadora,
        pracaOuModal: p.modal,
        updatedAt: now,
      });
    }
    if (p.despachante && !brokerMap.has(p.despachante.toLowerCase())) {
      brokerMap.set(p.despachante.toLowerCase(), {
        id: `dsp-seed-${idx}`,
        nome: p.despachante,
        pracaOuModal: p.portoOrigem,
        updatedAt: now,
      });
    }
  });

  return {
    produtos: Array.from(prodMap.values()).sort((a, b) => a.nome.localeCompare(b.nome)),
    paises: Array.from(countryMap.values()).sort((a, b) => a.nome.localeCompare(b.nome)),
    portos: Array.from(portMap.values()).sort((a, b) => a.nome.localeCompare(b.nome)),
    incoterms: DEFAULT_INCOTERMS,
    agentesCarga: Array.from(forwarderMap.values()).sort((a, b) => a.nome.localeCompare(b.nome)),
    transportadoras: Array.from(carrierMap.values()).sort((a, b) => a.nome.localeCompare(b.nome)),
    despachantes: Array.from(brokerMap.values()).sort((a, b) => a.nome.localeCompare(b.nome)),
  };
}

type MasterDataListener = (store: MasterDataStore) => void;

class MasterDataRepository {
  private listeners: MasterDataListener[] = [];
  private cache: MasterDataStore | null = null;

  constructor() {
    this.init();
  }

  private init(): void {
    if (typeof window === 'undefined') {
      this.cache = buildInitialMasterData();
      return;
    }
    const raw = localStorage.getItem(MASTER_DATA_STORAGE_KEY);
    if (!raw) {
      this.cache = buildInitialMasterData();
      this.saveToStorage(this.cache);
    } else {
      try {
        const parsed = JSON.parse(raw);
        const seeded = buildInitialMasterData();
        this.cache = {
          produtos: Array.isArray(parsed.produtos) ? parsed.produtos : seeded.produtos,
          paises: Array.isArray(parsed.paises) ? parsed.paises : seeded.paises,
          portos: Array.isArray(parsed.portos) ? parsed.portos : seeded.portos,
          incoterms: Array.isArray(parsed.incoterms) && parsed.incoterms.length > 0 ? parsed.incoterms : seeded.incoterms,
          agentesCarga: Array.isArray(parsed.agentesCarga) ? parsed.agentesCarga : seeded.agentesCarga,
          transportadoras: Array.isArray(parsed.transportadoras) ? parsed.transportadoras : seeded.transportadoras,
          despachantes: Array.isArray(parsed.despachantes) ? parsed.despachantes : seeded.despachantes,
        };
      } catch {
        this.cache = buildInitialMasterData();
        this.saveToStorage(this.cache);
      }
    }
  }

  private saveToStorage(store: MasterDataStore): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(MASTER_DATA_STORAGE_KEY, JSON.stringify(store));
  }

  private notify(): void {
    const data = this.getStore();
    this.listeners.forEach((l) => l(data));
  }

  public subscribe(listener: MasterDataListener): () => void {
    this.listeners.push(listener);
    listener(this.getStore());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public getStore(): MasterDataStore {
    if (!this.cache) this.init();
    const s = this.cache || buildInitialMasterData();
    return {
      produtos: [...s.produtos],
      paises: [...s.paises],
      portos: [...s.portos],
      incoterms: [...s.incoterms],
      agentesCarga: [...s.agentesCarga],
      transportadoras: [...s.transportadoras],
      despachantes: [...s.despachantes],
    };
  }

  public replaceStore(store: MasterDataStore): void {
    this.cache = store;
    this.saveToStorage(store);
    this.notify();
  }

  // Generic upsert/delete helpers per collection
  public upsertProduct(item: Omit<ProductMaster, 'id' | 'updatedAt'> & { id?: string }): void {
    const store = this.getStore();
    const now = new Date().toISOString();
    const idx = item.id
      ? store.produtos.findIndex((p) => p.id === item.id)
      : store.produtos.findIndex((p) => p.nome.toLowerCase() === item.nome.trim().toLowerCase());
    const next: ProductMaster = {
      id: item.id || `prd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nome: item.nome.trim(),
      codigo: item.codigo?.trim() || '',
      ncm: item.ncm?.trim() || '',
      pesoUnitarioKg: item.pesoUnitarioKg,
      descricao: item.descricao?.trim() || '',
      updatedAt: now,
    };
    if (idx >= 0) store.produtos[idx] = next;
    else store.produtos.push(next);
    store.produtos.sort((a, b) => a.nome.localeCompare(b.nome));
    this.replaceStore(store);
  }

  public deleteProduct(id: string): void {
    const store = this.getStore();
    store.produtos = store.produtos.filter((p) => p.id !== id);
    this.replaceStore(store);
  }

  public upsertCountry(item: Omit<CountryMaster, 'id' | 'updatedAt'> & { id?: string }): void {
    const store = this.getStore();
    const now = new Date().toISOString();
    const idx = item.id
      ? store.paises.findIndex((c) => c.id === item.id)
      : store.paises.findIndex((c) => c.nome.toLowerCase() === item.nome.trim().toLowerCase());
    const next: CountryMaster = {
      id: item.id || `cty-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nome: item.nome.trim(),
      codigoIso: item.codigoIso?.trim().toUpperCase() || '',
      moedaPadrao: item.moedaPadrao,
      exigenciasComuns: item.exigenciasComuns?.trim() || '',
      updatedAt: now,
    };
    if (idx >= 0) store.paises[idx] = next;
    else store.paises.push(next);
    store.paises.sort((a, b) => a.nome.localeCompare(b.nome));
    this.replaceStore(store);
  }

  public deleteCountry(id: string): void {
    const store = this.getStore();
    store.paises = store.paises.filter((c) => c.id !== id);
    this.replaceStore(store);
  }

  public upsertPort(item: Omit<PortMaster, 'id' | 'updatedAt'> & { id?: string }): void {
    const store = this.getStore();
    const now = new Date().toISOString();
    const idx = item.id
      ? store.portos.findIndex((p) => p.id === item.id)
      : store.portos.findIndex((p) => p.nome.toLowerCase() === item.nome.trim().toLowerCase());
    const next: PortMaster = {
      id: item.id || `prt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nome: item.nome.trim(),
      pais: item.pais.trim(),
      modal: item.modal,
      codigo: item.codigo?.trim().toUpperCase() || '',
      updatedAt: now,
    };
    if (idx >= 0) store.portos[idx] = next;
    else store.portos.push(next);
    store.portos.sort((a, b) => a.nome.localeCompare(b.nome));
    this.replaceStore(store);
  }

  public deletePort(id: string): void {
    const store = this.getStore();
    store.portos = store.portos.filter((p) => p.id !== id);
    this.replaceStore(store);
  }

  public upsertIncoterm(item: Omit<IncotermMaster, 'id'> & { id?: string }): void {
    const store = this.getStore();
    const idx = item.id
      ? store.incoterms.findIndex((i) => i.id === item.id)
      : store.incoterms.findIndex((i) => i.codigo === item.codigo);
    const next: IncotermMaster = {
      id: item.id || `inc-${item.codigo.toLowerCase()}`,
      codigo: item.codigo,
      nome: item.nome.trim(),
      resumo: item.resumo.trim(),
    };
    if (idx >= 0) store.incoterms[idx] = next;
    else store.incoterms.push(next);
    this.replaceStore(store);
  }

  public deleteIncoterm(id: string): void {
    const store = this.getStore();
    store.incoterms = store.incoterms.filter((i) => i.id !== id);
    this.replaceStore(store);
  }

  public upsertPartner(
    kind: 'agentesCarga' | 'transportadoras' | 'despachantes',
    item: Omit<PartnerMaster, 'id' | 'updatedAt'> & { id?: string }
  ): void {
    const store = this.getStore();
    const now = new Date().toISOString();
    const list = store[kind];
    const idx = item.id
      ? list.findIndex((p) => p.id === item.id)
      : list.findIndex((p) => p.nome.toLowerCase() === item.nome.trim().toLowerCase());
    const next: PartnerMaster = {
      id: item.id || `ptr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nome: item.nome.trim(),
      contato: item.contato?.trim() || '',
      telefone: item.telefone?.trim() || '',
      email: item.email?.trim() || '',
      pracaOuModal: item.pracaOuModal?.trim() || '',
      updatedAt: now,
    };
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    list.sort((a, b) => a.nome.localeCompare(b.nome));
    this.replaceStore(store);
  }

  public deletePartner(kind: 'agentesCarga' | 'transportadoras' | 'despachantes', id: string): void {
    const store = this.getStore();
    store[kind] = store[kind].filter((p) => p.id !== id);
    this.replaceStore(store);
  }

  /** Auto-learns reusable entries from any saved export process */
  public upsertFromProcess(process: Partial<ExportProcess>): void {
    const store = this.getStore();
    const now = new Date().toISOString();
    let changed = false;

    const paisNome = (process.pais || process.paisDestino || '').trim();
    if (paisNome && !store.paises.some((c) => c.nome.toLowerCase() === paisNome.toLowerCase())) {
      store.paises.push({
        id: `cty-${Date.now()}-auto`,
        nome: paisNome,
        moedaPadrao: process.moeda,
        updatedAt: now,
      });
      changed = true;
    }

    const produtoNome = (process.produto || '').trim();
    if (produtoNome && !store.produtos.some((p) => p.nome.toLowerCase() === produtoNome.toLowerCase())) {
      store.produtos.push({
        id: `prd-${Date.now()}-auto`,
        nome: produtoNome,
        descricao: process.descricao || '',
        updatedAt: now,
      });
      changed = true;
    }

    const portsToLearn: { nome?: string; pais: string }[] = [
      { nome: process.portoOrigem, pais: 'Brasil' },
      { nome: process.portoEmbarque, pais: 'Brasil' },
      { nome: process.portoDestino, pais: paisNome || 'Exterior' },
    ];
    portsToLearn.forEach((pt, idx) => {
      const clean = (pt.nome || '').trim();
      if (clean && !store.portos.some((p) => p.nome.toLowerCase() === clean.toLowerCase())) {
        store.portos.push({
          id: `prt-${Date.now()}-${idx}`,
          nome: clean,
          pais: pt.pais,
          modal: process.modal || 'MARITIMO',
          updatedAt: now,
        });
        changed = true;
      }
    });

    const fwd = (process.forwarder || '').trim();
    if (fwd && !store.agentesCarga.some((a) => a.nome.toLowerCase() === fwd.toLowerCase())) {
      store.agentesCarga.push({
        id: `fwd-${Date.now()}-auto`,
        nome: fwd,
        pracaOuModal: process.modal || 'MARITIMO',
        updatedAt: now,
      });
      changed = true;
    }

    const trp = (process.transportadora || '').trim();
    if (trp && !store.transportadoras.some((t) => t.nome.toLowerCase() === trp.toLowerCase())) {
      store.transportadoras.push({
        id: `trp-${Date.now()}-auto`,
        nome: trp,
        pracaOuModal: process.modal || 'RODOVIARIO',
        updatedAt: now,
      });
      changed = true;
    }

    const dsp = (process.despachante || '').trim();
    if (dsp && !store.despachantes.some((d) => d.nome.toLowerCase() === dsp.toLowerCase())) {
      store.despachantes.push({
        id: `dsp-${Date.now()}-auto`,
        nome: dsp,
        pracaOuModal: process.portoOrigem || '',
        updatedAt: now,
      });
      changed = true;
    }

    if (changed) {
      store.produtos.sort((a, b) => a.nome.localeCompare(b.nome));
      store.paises.sort((a, b) => a.nome.localeCompare(b.nome));
      store.portos.sort((a, b) => a.nome.localeCompare(b.nome));
      store.agentesCarga.sort((a, b) => a.nome.localeCompare(b.nome));
      store.transportadoras.sort((a, b) => a.nome.localeCompare(b.nome));
      store.despachantes.sort((a, b) => a.nome.localeCompare(b.nome));
      this.replaceStore(store);
    }
  }
}

export const masterDataRepository = new MasterDataRepository();
