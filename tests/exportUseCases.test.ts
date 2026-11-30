import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCIF,
  resolveProcessFinancials,
  getProcessAlertInfo,
  validateExportProcess,
  getProcessInactivityInfo,
} from '../src/domain/usecases/exportUseCases.ts';
import {
  addDaysToOperationalIso,
  diffOperationalCalendarDays,
  formatOperationalDateBR,
  getOperationalDateTimeMs,
  getOperationalMonthKey,
} from '../src/utils/dateUtils.ts';
import { isComexAdmin, ADMIN_ROLE } from '../src/data/repository/UserRepository.ts';
import { ProcessStatus, type ExportProcess } from '../src/types/exportProcess.ts';

function buildMinimalProcess(overrides: Partial<ExportProcess> = {}): ExportProcess {
  return {
    id: 'EX-2026-001',
    uuid: 'uuid-1',
    cliente: 'Cliente Teste',
    empresa: 'Pro Tork',
    paisDestino: 'Chile',
    portoOrigem: 'Paranaguá',
    portoDestino: 'San Antonio',
    modal: 'MARITIMO',
    incoterm: 'CIF',
    responsavel: 'Henrique',
    status: ProcessStatus.EMBARQUE,
    peso: 1200,
    valorFOB: 50000,
    valorCIF: 54500,
    frete: 4000,
    seguro: 500,
    freteEstimado: 4000,
    seguroEstimado: 500,
    valorCIFEstimado: 54500,
    moeda: 'USD',
    despachante: 'Despachante X',
    forwarder: 'Forwarder Y',
    abertura: '2026-03-01',
    embarque: '2026-03-10',
    previsao: '2026-03-12',
    previsaoEmbarque: '2026-03-15',
    observacoes: '',
    documentacao: [],
    timeline: [],
    anexos: [],
    checklist: [],
    arquivos: [],
    createdAt: '2026-03-01T12:00:00.000Z',
    updatedAt: '2026-03-10T12:00:00.000Z',
    ...overrides,
  };
}

test('calculateCIF clamps negative inputs to zero and sums accurately', () => {
  assert.equal(calculateCIF(10000, 1500, 250), 11750);
  assert.equal(calculateCIF(-500, 1500, -10), 1500);
  assert.equal(calculateCIF(Number.NaN, 200, 50), 250);
});

test('resolveProcessFinancials preserves estimated values alongside realized freight and insurance', () => {
  const res = resolveProcessFinancials({
    valorFOB: 100000,
    freteEstimado: 5000,
    seguroEstimado: 800,
    freteRealizado: 6200,
    seguroRealizado: 900,
  });

  assert.equal(res.valorFOB, 100000);
  assert.equal(res.freteEstimado, 5000);
  assert.equal(res.seguroEstimado, 800);
  assert.equal(res.valorCIFEstimado, 105800);
  assert.equal(res.freteRealizado, 6200);
  assert.equal(res.seguroRealizado, 900);
  assert.equal(res.valorCIFRealizado, 107100);
  assert.equal(res.hasRealizado, true);
  assert.equal(res.freteVigente, 6200);
  assert.equal(res.seguroVigente, 900);
  assert.equal(res.valorCIFVigente, 107100);
});

test('resolveProcessFinancials allows explicit zero realized freight while keeping estimated intact', () => {
  const res = resolveProcessFinancials({
    valorFOB: 40000,
    freteEstimado: 3000,
    seguroEstimado: 400,
    freteRealizado: 0,
  });

  assert.equal(res.freteEstimado, 3000);
  assert.equal(res.valorCIFEstimado, 43400);
  assert.equal(res.hasRealizado, true);
  assert.equal(res.freteVigente, 0);
  assert.equal(res.seguroVigente, 400);
  assert.equal(res.valorCIFRealizado, 40400);
  assert.equal(res.valorCIFVigente, 40400);
});

test('resolveProcessFinancials falls back to legacy frete/seguro when estimated fields were never migrated', () => {
  const res = resolveProcessFinancials({
    valorFOB: 25000,
    frete: 1800,
    seguro: 200,
  });

  assert.equal(res.freteEstimado, 1800);
  assert.equal(res.seguroEstimado, 200);
  assert.equal(res.valorCIFEstimado, 27000);
  assert.equal(res.hasRealizado, false);
  assert.equal(res.valorCIFVigente, 27000);
});

test('validateExportProcess rejects negative financials and missing mandatory fields', () => {
  const invalid = validateExportProcess({
    cliente: '',
    empresa: '',
    paisDestino: '',
    portoOrigem: '',
    portoDestino: '',
    abertura: '',
    peso: -10,
    valorFOB: -1,
    freteEstimado: -50,
    seguroRealizado: -5,
  });

  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.cliente);
  assert.ok(invalid.errors.peso);
  assert.ok(invalid.errors.valorFOB);
  assert.ok(invalid.errors.freteEstimado);
  assert.ok(invalid.errors.seguroRealizado);

  const valid = validateExportProcess(buildMinimalProcess());
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
});

test('operational date utilities compute exact calendar diffs and Sao Paulo timestamps', () => {
  assert.equal(diffOperationalCalendarDays('2026-03-10', '2026-03-15'), 5);
  assert.equal(diffOperationalCalendarDays('2026-03-15', '2026-03-10'), -5);
  assert.equal(addDaysToOperationalIso('2026-02-28', 1), '2026-03-01');
  assert.equal(formatOperationalDateBR('2026-03-09'), '09/03/2026');
  assert.equal(getOperationalMonthKey('2026-03-09'), '2026-03');

  const deadlineMs = getOperationalDateTimeMs('2026-03-10', '14:30');
  assert.equal(deadlineMs, new Date('2026-03-10T14:30:00-03:00').getTime());
});

test('getProcessAlertInfo flags overdue forecast unless confirmed or closed, and counts overdue tasks', () => {
  const overdueForecast = buildMinimalProcess({
    previsaoEmbarque: '2026-03-10',
    dataEmbarqueEfetiva: undefined,
    checklist: [
      { id: 't1', title: 'Emitir DU-E', completed: false, prazo: '2026-03-12' },
      { id: 't2', title: 'Enviar Invoice', completed: true, prazo: '2026-03-05' },
    ],
  });

  const alertInfo = getProcessAlertInfo(overdueForecast, '2026-03-15');
  assert.equal(alertInfo.hasAlert, true);
  assert.equal(alertInfo.isShipmentOverdue, true);
  assert.equal(alertInfo.shipmentDaysOverdue, 5);
  assert.equal(alertInfo.overdueTasksCount, 1);
  assert.deepEqual(alertInfo.overdueTaskIds, ['t1']);

  const confirmedShipment = buildMinimalProcess({
    previsaoEmbarque: '2026-03-10',
    dataEmbarqueEfetiva: '2026-03-11',
    checklist: [{ id: 't2', title: 'Enviar Invoice', completed: true, prazo: '2026-03-05' }],
  });
  const confirmedAlert = getProcessAlertInfo(confirmedShipment, '2026-03-15');
  assert.equal(confirmedAlert.isShipmentOverdue, false);
  assert.equal(confirmedAlert.hasAlert, false);

  const finalized = buildMinimalProcess({
    status: ProcessStatus.FINALIZADO,
    previsaoEmbarque: '2026-03-01',
    checklist: [{ id: 't1', title: 'Pendência antiga', completed: false, prazo: '2026-03-02' }],
  });
  assert.equal(getProcessAlertInfo(finalized, '2026-03-15').hasAlert, false);
});

test('getProcessInactivityInfo classifies NORMAL, ATENCAO and PARADO thresholds deterministically', () => {
  const baseNow = new Date('2026-03-20T12:00:00.000Z').getTime();
  const procAtAttention = buildMinimalProcess({ updatedAt: '2026-03-15T12:00:00.000Z' }); // 5 days
  const procStalled = buildMinimalProcess({ updatedAt: '2026-03-10T12:00:00.000Z' }); // 10 days

  assert.equal(
    getProcessInactivityInfo(procAtAttention, { normalMaxDays: 3, attentionMaxDays: 7 }, baseNow).level,
    'ATENCAO'
  );
  assert.equal(
    getProcessInactivityInfo(procStalled, { normalMaxDays: 3, attentionMaxDays: 7 }, baseNow).level,
    'PARADO'
  );
});

test('isComexAdmin enforces Administrador Comex RBAC accurately', () => {
  assert.equal(isComexAdmin({ role: ADMIN_ROLE }), true);
  assert.equal(isComexAdmin({ role: '  administrador comex ' }), true);
  assert.equal(isComexAdmin({ role: 'Analista Comex' }), false);
  assert.equal(isComexAdmin({ role: 'Operador' }), false);
  assert.equal(isComexAdmin({ role: '' }), false);
  assert.equal(isComexAdmin(null), false);
  assert.equal(isComexAdmin(undefined), false);
});
