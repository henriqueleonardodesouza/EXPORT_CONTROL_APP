import { GoogleGenAI, Type } from '@google/genai';
import type { Express } from 'express';
import {
  findProcessByPortalToken,
  getFileBlobDataUrl,
  getProcessPayloadById,
} from '../database.ts';
import { requireAuth } from '../security.ts';

interface CachedFxSnapshot {
  usdBrl: number;
  eurBrl: number;
  dateUsd?: string;
  dateEur?: string;
  fetchedAt: string;
  source: string;
  expiresAtMs: number;
}

let cachedFxRates: CachedFxSnapshot | null = null;

async function fetchBcbSeriesLatest(seriesId: number): Promise<{ rate: number; date: string } | null> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesId}/dados/ultimos/10?formato=json`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ data?: string; valor?: string | number }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const last = rows[rows.length - 1];
    const rate = parseFloat(String(last?.valor || '').replace(',', '.'));
    if (!Number.isFinite(rate) || rate <= 0) return null;
    return { rate, date: String(last?.data || '') };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripDataUrl(dataUrlOrBase64: string, fallbackMime: string): { mimeType: string; data: string } {
  const match = String(dataUrlOrBase64 || '').match(/^data:([^;]+);base64,(.+)$/s);
  if (match) {
    return { mimeType: match[1] || fallbackMime, data: match[2] };
  }
  return { mimeType: fallbackMime, data: String(dataUrlOrBase64 || '') };
}

export function registerFeatureRoutes(app: Express): void {
  // ==========================================
  // 1. PTAX LIVE CACHE (USD & EUR / BRL - BCB SGS)
  // ==========================================
  app.get('/api/ptax/latest', async (_req, res) => {
    const nowMs = Date.now();
    if (cachedFxRates && cachedFxRates.expiresAtMs > nowMs) {
      res.json({
        usdBrl: cachedFxRates.usdBrl,
        eurBrl: cachedFxRates.eurBrl,
        dateUsd: cachedFxRates.dateUsd,
        dateEur: cachedFxRates.dateEur,
        fetchedAt: cachedFxRates.fetchedAt,
        source: cachedFxRates.source,
      });
      return;
    }

    const [usd, eur] = await Promise.all([
      fetchBcbSeriesLatest(10813), // Dólar PTAX venda
      fetchBcbSeriesLatest(21619), // Euro PTAX venda
    ]);

    if (usd || eur) {
      const nextCache: CachedFxSnapshot = {
        usdBrl: usd?.rate ?? cachedFxRates?.usdBrl ?? 5.5,
        eurBrl: eur?.rate ?? cachedFxRates?.eurBrl ?? 6.0,
        dateUsd: usd?.date ?? cachedFxRates?.dateUsd,
        dateEur: eur?.date ?? cachedFxRates?.dateEur,
        fetchedAt: new Date().toISOString(),
        source: usd && eur ? 'BCB PTAX (Ao Vivo)' : 'BCB PTAX Parcial',
        expiresAtMs: nowMs + 60 * 60 * 1000, // 1h cache
      };
      cachedFxRates = nextCache;
      res.json({
        usdBrl: nextCache.usdBrl,
        eurBrl: nextCache.eurBrl,
        dateUsd: nextCache.dateUsd,
        dateEur: nextCache.dateEur,
        fetchedAt: nextCache.fetchedAt,
        source: nextCache.source,
      });
      return;
    }

    if (cachedFxRates) {
      res.json({
        usdBrl: cachedFxRates.usdBrl,
        eurBrl: cachedFxRates.eurBrl,
        dateUsd: cachedFxRates.dateUsd,
        dateEur: cachedFxRates.dateEur,
        fetchedAt: cachedFxRates.fetchedAt,
        source: `${cachedFxRates.source} (Cache)`,
      });
      return;
    }

    res.json({
      usdBrl: 5.5,
      eurBrl: 6.0,
      fetchedAt: new Date().toISOString(),
      source: 'Referência Offline (BCB indisponível)',
    });
  });

  // ==========================================
  // 2. PORTAL DO CLIENTE (SOMENTE LEITURA & SANITIZADO)
  // ==========================================
  app.get('/api/portal/:token', (req, res) => {
    const token = String(req.params.token || '').trim();
    const proc = findProcessByPortalToken(token);
    if (!proc) {
      res.status(404).json({ error: 'Link de acompanhamento inválido ou expirado.' });
      return;
    }

    const approvedFiles = Array.isArray(proc.arquivos)
      ? proc.arquivos
          .filter((f) => f && f.approvalStatus === 'APROVADO' && !f.isSuperseded)
          .map((f) => ({
            id: f.id,
            name: f.name,
            category: f.category,
            docType: f.docType,
            sizeLabel: f.sizeLabel,
            uploadedAt: f.uploadedAt,
            approvedAt: f.approvedAt,
            blobId: f.blobId,
            hasInlineData: Boolean(f.dataUrl && !f.blobId),
          }))
      : [];

    const publicTimeline = Array.isArray(proc.timeline)
      ? proc.timeline
          .filter((evt) => evt.type === 'STATUS_CHANGE' || evt.type === 'LOGISTICS_UPDATE')
          .map((evt) => ({
            id: evt.id,
            timestamp: evt.timestamp,
            title: evt.title,
            status: evt.status,
            type: evt.type,
          }))
      : [];

    const publicContainers = Array.isArray(proc.containers)
      ? proc.containers
          .map((c) => {
            if (!c || typeof c !== 'object') return '';
            const rec = c as { numero?: unknown };
            return typeof rec.numero === 'string' ? rec.numero.trim() : '';
          })
          .filter(Boolean)
      : [];

    // Nunca expõe custos reais, margens, contratos de câmbio, lacres internos ou observações privadas
    res.json({
      tracking: {
        id: proc.id,
        cliente: proc.cliente,
        empresa: proc.empresa,
        paisDestino: proc.paisDestino || proc.pais || '',
        portoOrigem: proc.portoOrigem || '',
        portoEmbarque: proc.portoEmbarque || '',
        portoDestino: proc.portoDestino || '',
        modal: proc.modal || 'MARITIMO',
        incoterm: proc.incoterm || 'FOB',
        status: proc.status || 'ABERTO',
        booking: proc.booking || '',
        blNumero: typeof proc.blNumero === 'string' ? proc.blNumero : '',
        navioViagemVoo: typeof proc.navioViagemVoo === 'string' ? proc.navioViagemVoo : '',
        etd:
          (typeof proc.etd === 'string' && proc.etd) ||
          (typeof proc.previsaoEmbarque === 'string' && proc.previsaoEmbarque) ||
          '',
        eta: typeof proc.eta === 'string' ? proc.eta : '',
        dataEmbarqueEfetiva:
          typeof proc.dataEmbarqueEfetiva === 'string' ? proc.dataEmbarqueEfetiva : '',
        peso: proc.peso || 0,
        containers: publicContainers,
        timeline: publicTimeline,
        approvedFiles,
        updatedAt: proc.updatedAt,
      },
    });
  });

  app.get('/api/portal/:token/file/:blobId', (req, res) => {
    const token = String(req.params.token || '').trim();
    const blobId = String(req.params.blobId || '').trim();
    const proc = findProcessByPortalToken(token);
    if (!proc) {
      res.status(404).json({ error: 'Portal inválido.' });
      return;
    }

    const matchedFile = Array.isArray(proc.arquivos)
      ? proc.arquivos.find(
          (f) =>
            f &&
            f.approvalStatus === 'APROVADO' &&
            !f.isSuperseded &&
            (f.blobId === blobId || f.id === blobId)
        )
      : undefined;

    if (!matchedFile) {
      res.status(403).json({ error: 'Documento não disponível para compartilhamento público.' });
      return;
    }

    const dataUrl =
      (matchedFile.blobId ? getFileBlobDataUrl(proc.id, String(matchedFile.blobId)) : null) ||
      (typeof matchedFile.dataUrl === 'string' ? matchedFile.dataUrl : null);

    if (!dataUrl) {
      res.status(404).json({ error: 'Conteúdo do documento não encontrado.' });
      return;
    }

    res.json({
      name: matchedFile.name,
      mimeType: matchedFile.mimeType,
      dataUrl,
    });
  });

  // ==========================================
  // 3. GEMINI AI — LEITOR DE PDF/INVOICE/BL & CONFERÊNCIA DE DIVERGÊNCIAS
  // ==========================================
  app.post('/api/ai/analyze-document', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        fileName?: string;
        mimeType?: string;
        dataUrl?: string;
      };
      if (!body?.dataUrl) {
        res.status(400).json({ error: 'Envie um arquivo em PDF ou imagem para análise.' });
        return;
      }

      let ai: GoogleGenAI;
      try {
        ai = getAiClient();
      } catch (cfgErr) {
        res.status(503).json({
          error:
            cfgErr instanceof Error
              ? cfgErr.message
              : 'Integração Gemini não configurada no servidor.',
        });
        return;
      }

      const fallbackMime = body.mimeType || 'application/pdf';
      const { mimeType, data } = stripDataUrl(body.dataUrl, fallbackMime);

      const prompt = `Você é um analista sênior de comércio exterior brasileiro (COMEX).
Analise o documento anexo (${body.fileName || 'documento'}) — que pode ser uma Proforma Invoice, Commercial Invoice, Packing List, NF-e/DANFE, DU-E ou Bill of Lading (BL/AWB).
Extraia exclusivamente dados presentes no documento para preencher o formulário de processo de exportação.
Converta datas para YYYY-MM-DD quando possível. Se não tiver certeza de um campo, omita ou deixe vazio.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              documentTypeDetected: { type: Type.STRING },
              cliente: { type: Type.STRING },
              codigoCliente: { type: Type.STRING },
              paisDestino: { type: Type.STRING },
              portoOrigem: { type: Type.STRING },
              portoDestino: { type: Type.STRING },
              modal: { type: Type.STRING, description: 'MARITIMO, AERO ou RODOVIARIO' },
              incoterm: { type: Type.STRING, description: 'EXW, FCA, FOB, CFR, CIF, CPT, CIP, DAP, DPU ou DDP' },
              moeda: { type: Type.STRING, description: 'USD, EUR ou BRL' },
              valorFOB: { type: Type.NUMBER },
              frete: { type: Type.NUMBER },
              seguro: { type: Type.NUMBER },
              pesoKg: { type: Type.NUMBER },
              volumeM3: { type: Type.STRING },
              dueNumero: { type: Type.STRING },
              nfeNumero: { type: Type.STRING },
              nfeChave: { type: Type.STRING },
              dataNf: { type: Type.STRING },
              booking: { type: Type.STRING },
              blNumero: { type: Type.STRING },
              navioViagemVoo: { type: Type.STRING },
              etd: { type: Type.STRING },
              eta: { type: Type.STRING },
              condicaoPagamento: { type: Type.STRING },
              containers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    numero: { type: Type.STRING },
                    lacre: { type: Type.STRING },
                  },
                },
              },
              itensPedido: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    codigo: { type: Type.STRING },
                    descricao: { type: Type.STRING },
                    ncm: { type: Type.STRING },
                    quantidade: { type: Type.NUMBER },
                    precoUnitario: { type: Type.NUMBER },
                    pesoUnitarioKg: { type: Type.NUMBER },
                  },
                },
              },
              observacoes: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      res.json({ extracted: parsed });
    } catch (err: unknown) {
      console.error('Gemini analyze-document error:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? `Falha na leitura por IA: ${err.message}`
            : 'Falha ao analisar documento com Gemini.',
      });
    }
  });

  app.post('/api/ai/compare-documents', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        processId?: string;
        fileIds?: string[];
      };
      const processId = String(body?.processId || '').trim();
      const row = getProcessPayloadById(processId);
      if (!row) {
        res.status(404).json({ error: 'Processo não encontrado.' });
        return;
      }

      let ai: GoogleGenAI;
      try {
        ai = getAiClient();
      } catch (cfgErr) {
        res.status(503).json({
          error:
            cfgErr instanceof Error
              ? cfgErr.message
              : 'Integração Gemini não configurada no servidor.',
        });
        return;
      }

      const proc = row.payload;
      const requestedIds = new Set(Array.isArray(body.fileIds) ? body.fileIds : []);
      const files = Array.isArray(proc.arquivos)
        ? proc.arquivos.filter(
            (f) => f && !f.isSuperseded && (requestedIds.size === 0 || requestedIds.has(String(f.id)))
          )
        : [];

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      const procSummary = {
        id: proc.id,
        cliente: proc.cliente,
        incoterm: proc.incoterm,
        moeda: proc.moeda,
        valorFOB: proc.valorFOB,
        valorCIF: proc.valorCIF,
        pesoKg: proc.peso,
        paisDestino: proc.paisDestino,
        portoOrigem: proc.portoOrigem,
        portoDestino: proc.portoDestino,
        dueNumero: proc.dueNumero,
        nfeNumero: proc.nfeNumero,
        blNumero: proc.blNumero,
        booking: proc.booking,
        containers: proc.containers,
        itensPedido: proc.itensPedido,
      };

      parts.push({
        text: `Você é auditor aduaneiro especialista em exportação brasileira.
Compare os documentos anexados abaixo entre si E contra os dados cadastrados no processo:
${JSON.stringify(procSummary, null, 2)}

Verifique divergências de:
1) Razão social / nome do importador
2) Peso líquido / peso bruto / quantidade de volumes
3) Valor total FOB/CIF e moeda
4) NCM, descrição de mercadoria e Incoterm
5) Número de container, lacre, BL/Booking, DU-E e NF-e

Liste apenas divergências reais ou pontos concretos de atenção encontrados nos anexos.`,
      });

      let attachedCount = 0;
      for (const file of files.slice(0, 5)) {
        const mime = typeof file.mimeType === 'string' ? file.mimeType : '';
        if (!mime.startsWith('application/pdf') && !mime.startsWith('image/')) {
          continue;
        }
        const rawDataUrl =
          (file.blobId ? getFileBlobDataUrl(proc.id, String(file.blobId)) : null) ||
          (typeof file.dataUrl === 'string' ? file.dataUrl : null);
        if (!rawDataUrl) continue;
        const stripped = stripDataUrl(rawDataUrl, mime);
        parts.push({
          text: `Arquivo anexado: ${file.name || 'sem nome'} (Tipo: ${file.docType || file.category || 'N/D'})`,
        });
        parts.push({ inlineData: stripped });
        attachedCount++;
      }

      if (attachedCount === 0) {
        res.status(400).json({
          error: 'Nenhum arquivo PDF ou imagem disponível neste processo para comparação.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              resumo: { type: Type.STRING },
              statusGeral: {
                type: Type.STRING,
                description: 'CONFORME ou DIVERGENCIAS_ENCONTRADAS',
              },
              arquivosAnalisados: { type: Type.NUMBER },
              divergencias: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    campo: { type: Type.STRING },
                    documentoA: { type: Type.STRING },
                    documentoB: { type: Type.STRING },
                    severidade: { type: Type.STRING, description: 'ALTA, MEDIA ou BAIXA' },
                    recomendacao: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      res.json({ result: parsed });
    } catch (err: unknown) {
      console.error('Gemini compare-documents error:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? `Falha na conferência por IA: ${err.message}`
            : 'Falha ao comparar documentos com Gemini.',
      });
    }
  });
}
