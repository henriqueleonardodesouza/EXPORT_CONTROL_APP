import type { Express } from 'express';
import {
  IS_DEMO_MODE,
  getOperationalYear,
  sanitizeSafeId,
} from '../config.ts';
import {
  allocateNextProcessIdInTx,
  db,
  diffProcessFieldsServer,
  getMasterData,
  getMeta,
  getProcessPayloadById,
  listArchivedProcesses,
  listChecklistTemplates,
  listImporters,
  listProcesses,
  listUsers,
  recordAuditLog,
  runInTransaction,
  sanitizeProcessForStorage,
  saveMasterDataRow,
  setMeta,
  syncSequenceAboveExistingIds,
  upsertImporterRow,
  upsertProcessRow,
  upsertTemplateRow,
} from '../database.ts';
import {
  broadcastSse,
  isComexAdmin,
  requireAuth,
  sseClients,
  toPublicUser,
} from '../security.ts';
import type {
  AuthenticatedRequest,
  HttpStatusError,
  ServerChecklistTemplateRecord,
  ServerImporterRecord,
  ServerMasterData,
  ServerProcessRecord,
  ServerTimelineEvent,
} from '../types.ts';

function extractProcessIds(items: unknown[]): string[] {
  return items
    .map((item) =>
      item && typeof item === 'object' && 'id' in item
        ? String((item as { id?: unknown }).id || '')
        : ''
    )
    .filter(Boolean);
}

export function registerWorkspaceAndProcessRoutes(app: Express): void {
  // ==========================================
  // WORKSPACE SYNC, IMPORT, DEMO SEED & SSE
  // ==========================================
  app.get('/api/workspace', requireAuth, (_req, res) => {
    res.json({
      seeded: getMeta('seeded') === 'true',
      demoMode: IS_DEMO_MODE,
      processes: listProcesses(),
      importers: listImporters(),
      masterData: getMasterData(),
      checklistTemplates: listChecklistTemplates(),
      users: listUsers().map(toPublicUser),
    });
  });

  app.post('/api/workspace/seed', requireAuth, (req, res) => {
    const existingProcesses = listProcesses();
    const existingImporters = listImporters();
    const existingTemplates = listChecklistTemplates();
    const existingMasterData = getMasterData();

    runInTransaction(() => {
      if (
        !existingMasterData &&
        req.body?.masterData &&
        typeof req.body.masterData === 'object'
      ) {
        saveMasterDataRow(req.body.masterData as ServerMasterData);
      }

      if (
        existingTemplates.length === 0 &&
        Array.isArray(req.body?.checklistTemplates)
      ) {
        for (const tpl of req.body.checklistTemplates as ServerChecklistTemplateRecord[]) {
          if (tpl && tpl.id) upsertTemplateRow(tpl);
        }
      }

      if (IS_DEMO_MODE && existingProcesses.length === 0) {
        if (Array.isArray(req.body?.processes)) {
          const incomingProcs = req.body.processes as ServerProcessRecord[];
          incomingProcs.forEach((p, idx) => {
            if (p && p.id) upsertProcessRow(p, idx);
          });
          syncSequenceAboveExistingIds(extractProcessIds(incomingProcs));
        }
        if (
          existingImporters.length === 0 &&
          Array.isArray(req.body?.importers)
        ) {
          for (const imp of req.body.importers as ServerImporterRecord[]) {
            if (imp && imp.id) upsertImporterRow(imp);
          }
        }
        setMeta('seeded', 'true');
      }
    });

    const snapshot = {
      seeded: getMeta('seeded') === 'true',
      demoMode: IS_DEMO_MODE,
      processes: listProcesses(),
      importers: listImporters(),
      masterData: getMasterData(),
      checklistTemplates: listChecklistTemplates(),
    };

    broadcastSse('workspace', snapshot);
    res.json(snapshot);
  });

  app.post(
    '/api/workspace/reset-demo',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      if (!IS_DEMO_MODE) {
        res.status(403).json({
          error:
            'Restauração de dados de exemplo bloqueada neste ambiente. Para proteger processos reais, esta função só funciona com EXPORT_FLOW_DEMO_MODE=true.',
        });
        return;
      }

      if (!isComexAdmin(req.authUser)) {
        res.status(403).json({
          error:
            'Somente o Administrador Comex pode restaurar a base de demonstração.',
        });
        return;
      }

      if (!Array.isArray(req.body?.processes)) {
        res.status(400).json({ error: 'Pacote de demonstração inválido.' });
        return;
      }

      const incomingProcs = req.body.processes as ServerProcessRecord[];
      runInTransaction(() => {
        db.exec('DELETE FROM processes');
        db.exec('DELETE FROM file_blobs');
        db.exec('DELETE FROM sequences');

        incomingProcs.forEach((p, idx) => {
          if (p && p.id) upsertProcessRow(p, idx);
        });
        syncSequenceAboveExistingIds(extractProcessIds(incomingProcs));

        if (Array.isArray(req.body?.importers)) {
          db.exec('DELETE FROM importers');
          for (const imp of req.body.importers as ServerImporterRecord[]) {
            if (imp && imp.id) upsertImporterRow(imp);
          }
        }
        if (req.body?.masterData && typeof req.body.masterData === 'object') {
          saveMasterDataRow(req.body.masterData as ServerMasterData);
        }
        if (Array.isArray(req.body?.checklistTemplates)) {
          db.exec('DELETE FROM checklist_templates');
          for (const tpl of req.body
            .checklistTemplates as ServerChecklistTemplateRecord[]) {
            if (tpl && tpl.id) upsertTemplateRow(tpl);
          }
        }
        setMeta('seeded', 'true');
      });

      const snapshot = {
        seeded: true,
        demoMode: IS_DEMO_MODE,
        processes: listProcesses(),
        importers: listImporters(),
        masterData: getMasterData(),
        checklistTemplates: listChecklistTemplates(),
      };
      broadcastSse('workspace', snapshot);
      res.json(snapshot);
    }
  );

  app.post('/api/workspace/import', requireAuth, (req, res) => {
    const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const processes = Array.isArray(req.body?.processes)
      ? (req.body.processes as ServerProcessRecord[])
      : null;
    if (!processes || processes.length === 0) {
      res
        .status(400)
        .json({ error: 'Backup sem processos válidos para importação.' });
      return;
    }

    for (const p of processes) {
      if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id.trim()) {
        res
          .status(400)
          .json({ error: 'Processo inválido no pacote de backup (ID ausente).' });
        return;
      }
      if (typeof p.cliente !== 'string' || !p.cliente.trim()) {
        res.status(400).json({
          error: `Processo "${p.id}" inválido no backup (campo cliente ausente).`,
        });
        return;
      }
    }

    runInTransaction(() => {
      if (mode === 'replace') {
        db.exec('DELETE FROM processes');
      }

      processes.forEach((p, idx) => {
        upsertProcessRow(p, idx);
      });
      syncSequenceAboveExistingIds(extractProcessIds(processes));

      if (Array.isArray(req.body?.importers)) {
        if (mode === 'replace') db.exec('DELETE FROM importers');
        for (const imp of req.body.importers as ServerImporterRecord[]) {
          if (imp && imp.id) upsertImporterRow(imp);
        }
      }
      if (req.body?.masterData && typeof req.body.masterData === 'object') {
        saveMasterDataRow(req.body.masterData as ServerMasterData);
      }
      if (Array.isArray(req.body?.checklistTemplates)) {
        if (mode === 'replace') db.exec('DELETE FROM checklist_templates');
        for (const tpl of req.body
          .checklistTemplates as ServerChecklistTemplateRecord[]) {
          if (tpl && tpl.id) upsertTemplateRow(tpl);
        }
      }
      setMeta('seeded', 'true');
    });

    const snapshot = {
      seeded: true,
      demoMode: IS_DEMO_MODE,
      processes: listProcesses(),
      importers: listImporters(),
      masterData: getMasterData(),
      checklistTemplates: listChecklistTemplates(),
    };
    broadcastSse('workspace', snapshot);
    res.json(snapshot);
  });

  app.get('/api/events', requireAuth, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // ==========================================
  // PROCESSES & ATOMIC SEQUENCE ROUTES
  // ==========================================
  app.post('/api/processes/next-id', requireAuth, (req, res) => {
    const requestedYear = Number(req.body?.year);
    const year =
      Number.isInteger(requestedYear) &&
      requestedYear >= 2020 &&
      requestedYear <= 2100
        ? requestedYear
        : getOperationalYear();

    const id = runInTransaction(() => allocateNextProcessIdInTx(year));
    res.json({ id });
  });

  app.post('/api/processes', requireAuth, (req: AuthenticatedRequest, res) => {
    const mode = req.body?._mode === 'create' ? 'create' : 'upsert';
    const rawProc = { ...(req.body as ServerProcessRecord & { _mode?: string }) };
    delete rawProc._mode;

    if (!rawProc || typeof rawProc !== 'object' || !rawProc.cliente) {
      res.status(400).json({ error: 'Dados de processo inválidos.' });
      return;
    }

    try {
      const savedProc = runInTransaction(() => {
        const proc = sanitizeProcessForStorage(rawProc);
        const rawId = typeof proc.id === 'string' ? proc.id.trim() : '';

        if (!rawId || rawId.toUpperCase() === 'AUTO') {
          proc.id = allocateNextProcessIdInTx();
          if (Array.isArray(proc.timeline) && proc.timeline.length > 0) {
            proc.timeline = proc.timeline.map((evt: ServerTimelineEvent) => ({
              ...evt,
              description:
                typeof evt.description === 'string'
                  ? evt.description.replace(/\bAUTO\b/g, proc.id)
                  : evt.description,
            }));
          }
        } else if (mode === 'create') {
          const duplicate = db
            .prepare('SELECT id FROM processes WHERE id = ?')
            .get(rawId) as { id?: string } | undefined;
          if (duplicate) {
            const conflictErr: HttpStatusError = new Error(
              `Já existe um processo cadastrado com o código "${rawId}".`
            );
            conflictErr.statusCode = 409;
            throw conflictErr;
          }
          syncSequenceAboveExistingIds([rawId]);
        } else {
          syncSequenceAboveExistingIds([rawId]);
        }

        upsertProcessRow(proc);
        setMeta('seeded', 'true');
        recordAuditLog({
          actor: req.authUser,
          action: 'PROCESS_CREATE',
          entityType: 'process',
          entityId: proc.id,
          summary: `Processo ${proc.id} criado para ${proc.cliente} (FOB ${proc.moeda || 'USD'} ${Number(proc.valorFOB || 0).toLocaleString('pt-BR')}).`,
        });
        return proc;
      });

      broadcastSse('processes', { processes: listProcesses() });
      res.json({ process: savedProc });
    } catch (err: unknown) {
      const httpErr = err as HttpStatusError;
      const status = httpErr?.statusCode || 500;
      res
        .status(status)
        .json({ error: httpErr?.message || 'Erro ao salvar processo.' });
    }
  });

  app.put('/api/processes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const rawProc = req.body as ServerProcessRecord | undefined;
    const id = req.params.id;
    if (!rawProc || typeof rawProc !== 'object') {
      res.status(400).json({ error: 'Dados de processo inválidos.' });
      return;
    }

    try {
      const savedProc = runInTransaction(() => {
        const previousRow = getProcessPayloadById(id);
        const proc = sanitizeProcessForStorage({
          ...rawProc,
          id: rawProc.id && rawProc.id !== 'AUTO' ? rawProc.id : id,
        });

        if (id !== proc.id) {
          const existingOld = db
            .prepare('SELECT id, sort_order FROM processes WHERE id = ?')
            .get(id) as { id: string; sort_order: number } | undefined;
          if (existingOld) {
            const conflict = db
              .prepare('SELECT id FROM processes WHERE id = ?')
              .get(proc.id) as { id: string } | undefined;
            if (conflict) {
              const conflictErr: HttpStatusError = new Error(
                `O código "${proc.id}" já está em uso por outro processo.`
              );
              conflictErr.statusCode = 409;
              throw conflictErr;
            }
            db.prepare('DELETE FROM processes WHERE id = ?').run(id);
            db.prepare(
              'UPDATE file_blobs SET process_id = ? WHERE process_id = ?'
            ).run(proc.id, id);
            upsertProcessRow(proc, existingOld.sort_order);
          } else {
            upsertProcessRow(proc);
          }
        } else {
          upsertProcessRow(proc);
        }

        const changes = diffProcessFieldsServer(previousRow?.payload, proc);
        if (changes.length > 0) {
          recordAuditLog({
            actor: req.authUser,
            action: 'PROCESS_UPDATE',
            entityType: 'process',
            entityId: proc.id,
            summary: `Alterações em ${proc.id}: ${changes
              .slice(0, 4)
              .map((c) => `${c.label} (${c.before} → ${c.after})`)
              .join('; ')}${changes.length > 4 ? ` (+${changes.length - 4})` : ''}.`,
            details: changes,
          });
        }

        syncSequenceAboveExistingIds([proc.id]);
        setMeta('seeded', 'true');
        return proc;
      });

      broadcastSse('processes', { processes: listProcesses() });
      res.json({ process: savedProc });
    } catch (err: unknown) {
      const httpErr = err as HttpStatusError;
      const status = httpErr?.statusCode || 500;
      res
        .status(status)
        .json({ error: httpErr?.message || 'Erro ao atualizar processo.' });
    }
  });

  app.put('/api/processes', requireAuth, (req, res) => {
    if (!Array.isArray(req.body?.processes)) {
      res.status(400).json({ error: 'Lista de processos inválida.' });
      return;
    }

    const incomingProcs = req.body.processes as ServerProcessRecord[];
    runInTransaction(() => {
      db.exec('DELETE FROM processes WHERE deleted_at IS NULL');
      incomingProcs.forEach((p, idx) => {
        if (p && p.id) upsertProcessRow(p, idx);
      });
      syncSequenceAboveExistingIds(extractProcessIds(incomingProcs));
      setMeta('seeded', 'true');
    });

    const processes = listProcesses();
    broadcastSse('processes', { processes });
    res.json({ processes });
  });

  app.get('/api/processes/trash', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!isComexAdmin(req.authUser)) {
      res.status(403).json({
        error:
          'Somente o Administrador Comex pode acessar a lixeira de processos.',
      });
      return;
    }
    res.json({ processes: listArchivedProcesses() });
  });

  app.post(
    '/api/processes/:id/restore',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      if (!isComexAdmin(req.authUser)) {
        res.status(403).json({
          error:
            'Somente o Administrador Comex pode restaurar processos da lixeira.',
        });
        return;
      }

      const id = req.params.id;
      const existing = db
        .prepare(
          'SELECT id, payload_json, deleted_at FROM processes WHERE id = ? OR uuid = ?'
        )
        .get(id, id) as
        | { id: string; payload_json: string; deleted_at: string | null }
        | undefined;

      if (!existing || !existing.deleted_at) {
        res.status(404).json({ error: 'Processo não encontrado na lixeira.' });
        return;
      }

      const now = new Date().toISOString();
      let parsed: ServerProcessRecord;
      try {
        parsed = JSON.parse(existing.payload_json) as ServerProcessRecord;
      } catch {
        parsed = { id: existing.id };
      }

      const timeline = Array.isArray(parsed.timeline) ? parsed.timeline : [];
      parsed.updatedAt = now;
      parsed.atualizadoPor = req.authUser?.name || 'Administrador Comex';
      parsed.timeline = [
        ...timeline,
        {
          id: `evt-restore-${Date.now()}`,
          timestamp: now,
          title: 'Processo Restaurado da Lixeira',
          description: `Processo restaurado para a base ativa por ${req.authUser?.name || 'Administrador Comex'}.`,
          author: req.authUser?.name || 'Administrador Comex',
          status: String(parsed.status || 'ABERTO'),
          type: 'STATUS_CHANGE',
        },
      ];

      runInTransaction(() => {
        db.prepare(
          'UPDATE processes SET deleted_at = NULL, deleted_by = NULL, updated_at = ?, payload_json = ? WHERE id = ?'
        ).run(now, JSON.stringify(parsed), existing.id);

        recordAuditLog({
          actor: req.authUser,
          action: 'PROCESS_RESTORE',
          entityType: 'process',
          entityId: existing.id,
          summary: `Processo ${existing.id} restaurado da lixeira por ${req.authUser?.name || 'Administrador Comex'}.`,
        });
      });

      broadcastSse('processes', { processes: listProcesses() });
      res.json({ process: parsed, trash: listArchivedProcesses() });
    }
  );

  app.delete('/api/processes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!isComexAdmin(req.authUser)) {
      res.status(403).json({
        error:
          'Somente o Administrador Comex pode arquivar ou excluir processos.',
      });
      return;
    }

    const id = req.params.id;
    const permanent = String(req.query?.permanent || '').toLowerCase() === 'true';

    const existing = db
      .prepare(
        'SELECT id, cliente, deleted_at, payload_json FROM processes WHERE id = ? OR uuid = ?'
      )
      .get(id, id) as
      | {
          id: string;
          cliente: string;
          deleted_at: string | null;
          payload_json: string;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Processo não encontrado.' });
      return;
    }

    if (permanent) {
      if (!existing.deleted_at) {
        res.status(400).json({
          error:
            'Envie o processo para a lixeira antes de excluí-lo definitivamente.',
        });
        return;
      }

      runInTransaction(() => {
        db.prepare('DELETE FROM processes WHERE id = ?').run(existing.id);
        db.prepare('DELETE FROM file_blobs WHERE process_id = ?').run(existing.id);
        recordAuditLog({
          actor: req.authUser,
          action: 'PROCESS_PURGE',
          entityType: 'process',
          entityId: existing.id,
          summary: `Processo ${existing.id} (${existing.cliente}) e seus anexos foram removidos definitivamente da lixeira.`,
        });
      });

      broadcastSse('processes', { processes: listProcesses() });
      res.json({ ok: true, permanent: true, trash: listArchivedProcesses() });
      return;
    }

    const now = new Date().toISOString();
    const deletedBy = req.authUser?.name || 'Administrador Comex';
    runInTransaction(() => {
      db.prepare('UPDATE processes SET deleted_at = ?, deleted_by = ? WHERE id = ?').run(
        now,
        deletedBy,
        existing.id
      );
      recordAuditLog({
        actor: req.authUser,
        action: 'PROCESS_ARCHIVE',
        entityType: 'process',
        entityId: existing.id,
        summary: `Processo ${existing.id} (${existing.cliente}) movido para a lixeira (arquivos preservados).`,
      });
    });

    broadcastSse('processes', { processes: listProcesses() });
    res.json({ ok: true, archived: true });
  });

  // ==========================================
  // IMPORTERS, MASTER DATA & CHECKLIST TEMPLATES
  // ==========================================
  app.post('/api/importers', requireAuth, (req, res) => {
    const record = req.body as ServerImporterRecord | undefined;
    if (!record || !record.id) {
      res.status(400).json({ error: 'Dados do importador inválidos.' });
      return;
    }
    upsertImporterRow(record);
    broadcastSse('importers', { importers: listImporters() });
    res.json({ importer: record });
  });

  app.put('/api/importers', requireAuth, (req, res) => {
    if (!Array.isArray(req.body?.importers)) {
      res.status(400).json({ error: 'Lista de importadores inválida.' });
      return;
    }
    const items = req.body.importers as ServerImporterRecord[];
    runInTransaction(() => {
      db.exec('DELETE FROM importers');
      for (const imp of items) {
        if (imp && imp.id) upsertImporterRow(imp);
      }
    });
    const importers = listImporters();
    broadcastSse('importers', { importers });
    res.json({ importers });
  });

  app.delete('/api/importers/:id', requireAuth, (req, res) => {
    db.prepare('DELETE FROM importers WHERE id = ?').run(req.params.id);
    broadcastSse('importers', { importers: listImporters() });
    res.json({ ok: true });
  });

  app.put('/api/master-data', requireAuth, (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Dados do Cadastro Único inválidos.' });
      return;
    }
    saveMasterDataRow(req.body as ServerMasterData);
    const masterData = getMasterData();
    broadcastSse('masterData', { masterData });
    res.json({ masterData });
  });

  app.post('/api/checklist-templates', requireAuth, (req, res) => {
    const tpl = req.body as ServerChecklistTemplateRecord | undefined;
    if (!tpl || !tpl.id) {
      res.status(400).json({ error: 'Modelo de checklist inválido.' });
      return;
    }
    upsertTemplateRow(tpl);
    broadcastSse('checklistTemplates', { templates: listChecklistTemplates() });
    res.json({ template: tpl });
  });

  app.put('/api/checklist-templates/:id', requireAuth, (req, res) => {
    const tpl = req.body as ServerChecklistTemplateRecord | undefined;
    const id = req.params.id;
    if (!tpl) {
      res.status(400).json({ error: 'Modelo de checklist inválido.' });
      return;
    }
    const merged: ServerChecklistTemplateRecord = { ...tpl, id: tpl.id || id };
    upsertTemplateRow(merged);
    broadcastSse('checklistTemplates', { templates: listChecklistTemplates() });
    res.json({ template: merged });
  });

  app.put('/api/checklist-templates', requireAuth, (req, res) => {
    if (!Array.isArray(req.body?.templates)) {
      res.status(400).json({ error: 'Lista de modelos inválida.' });
      return;
    }
    const templatesInput = req.body.templates as ServerChecklistTemplateRecord[];
    runInTransaction(() => {
      db.exec('DELETE FROM checklist_templates');
      for (const tpl of templatesInput) {
        if (tpl && tpl.id) upsertTemplateRow(tpl);
      }
    });
    const templates = listChecklistTemplates();
    broadcastSse('checklistTemplates', { templates });
    res.json({ templates });
  });

  app.delete('/api/checklist-templates/:id', requireAuth, (req, res) => {
    db.prepare('DELETE FROM checklist_templates WHERE id = ?').run(req.params.id);
    broadcastSse('checklistTemplates', { templates: listChecklistTemplates() });
    res.json({ ok: true });
  });

  // ==========================================
  // PROCESS FILES STORAGE ROUTES (SQLITE BLOBS)
  // ==========================================
  app.post('/api/files/:processId/:blobId', requireAuth, (req, res) => {
    const safeProcess = sanitizeSafeId(req.params.processId);
    const safeBlob = sanitizeSafeId(req.params.blobId);
    if (!safeProcess || !safeBlob) {
      res.status(400).json({ error: 'Identificador de arquivo inválido.' });
      return;
    }
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== 'string' || !dataUrl) {
      res.status(400).json({ error: 'Conteúdo do arquivo ausente.' });
      return;
    }
    if (dataUrl.length > 20 * 1024 * 1024) {
      res.status(413).json({
        error: 'Arquivo excede o limite máximo suportado pelo servidor (15 MB).',
      });
      return;
    }

    const now = new Date().toISOString();
    const sizeBytes = Buffer.byteLength(dataUrl, 'utf-8');
    db.prepare(
      `INSERT INTO file_blobs (process_id, blob_id, data_url, size_bytes, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(process_id, blob_id) DO UPDATE SET
         data_url = excluded.data_url,
         size_bytes = excluded.size_bytes,
         updated_at = excluded.updated_at`
    ).run(safeProcess, safeBlob, dataUrl, sizeBytes, now);

    res.json({ ok: true });
  });

  app.get('/api/files/:processId/:blobId', requireAuth, (req, res) => {
    const safeProcess = sanitizeSafeId(req.params.processId);
    const safeBlob = sanitizeSafeId(req.params.blobId);
    if (!safeProcess || !safeBlob) {
      res.status(400).json({ error: 'Identificador de arquivo inválido.' });
      return;
    }

    const row = db
      .prepare(
        'SELECT data_url FROM file_blobs WHERE process_id = ? AND blob_id = ?'
      )
      .get(safeProcess, safeBlob) as { data_url?: string } | undefined;

    if (!row?.data_url) {
      res.status(404).json({ error: 'Arquivo não encontrado no servidor.' });
      return;
    }
    res.json({ dataUrl: row.data_url });
  });

  app.delete('/api/files/:processId/:blobId', requireAuth, (req, res) => {
    const safeProcess = sanitizeSafeId(req.params.processId);
    const safeBlob = sanitizeSafeId(req.params.blobId);
    if (!safeProcess || !safeBlob) {
      res.status(400).json({ error: 'Identificador de arquivo inválido.' });
      return;
    }
    db.prepare(
      'DELETE FROM file_blobs WHERE process_id = ? AND blob_id = ?'
    ).run(safeProcess, safeBlob);
    res.json({ ok: true });
  });
}
