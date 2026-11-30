import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertBrlToUsd,
  convertUsdToBrl,
  parseBrDateToIso,
  selectPreviousBusinessDayPtax,
} from '../src/domain/usecases/ptaxUseCases.ts';
import { validateAndParseBackupJson } from '../src/utils/backupValidation.ts';
import { ProcessStatus, type ExportProcess } from '../src/types/exportProcess.ts';

test('parseBrDateToIso converts DD/MM/YYYY to ISO YYYY-MM-DD', () => {
  assert.equal(parseBrDateToIso('05/03/2026'), '2026-03-05');
  assert.equal(parseBrDateToIso('31/12/2025'), '2025-12-31');
  assert.equal(parseBrDateToIso('invalid'), '');
});

test('selectPreviousBusinessDayPtax picks latest quote prior to today in chronological order', () => {
  const quote = selectPreviousBusinessDayPtax(
    [
      { data: '26/03/2026', valor: '5.7120' },
      { data: '27/03/2026', valor: '5,7455' },
      { data: '30/03/2026', valor: '5.8010' },
    ],
    '30/03/2026'
  );

  assert.deepEqual(quote, { rate: 5.7455, date: '27/03/2026' });

  const sameDayOnly = selectPreviousBusinessDayPtax(
    [{ data: '30/03/2026', valor: '5.8010' }],
    '30/03/2026'
  );
  assert.deepEqual(sameDayOnly, { rate: 5.801, date: '30/03/2026' });

  assert.equal(selectPreviousBusinessDayPtax([]), null);
});

test('USD <-> BRL conversions round accurately to 2 decimal places', () => {
  assert.equal(convertUsdToBrl(10000, 5.7455), 57455);
  assert.equal(convertUsdToBrl(123.45, 5.1234), 632.48);
  assert.equal(convertBrlToUsd(57455, 5.7455), 10000);
  assert.equal(convertBrlToUsd(1000, 0), 0);
  assert.equal(convertUsdToBrl(-100, 5.5), 0);
});

test('validateAndParseBackupJson validates processes, detects conflicts, and rejects negative numbers', () => {
  const existing: ExportProcess[] = [
    {
      id: 'EX-2026-001',
      uuid: 'u-1',
      cliente: 'Cliente Existente',
      empresa: 'Pro Tork',
      paisDestino: 'Chile',
      portoOrigem: 'Paranaguá',
      portoDestino: 'San Antonio',
      modal: 'MARITIMO',
      incoterm: 'FOB',
      responsavel: 'Henrique',
      status: ProcessStatus.ABERTO,
      peso: 100,
      valorFOB: 1000,
      valorCIF: 1000,
      moeda: 'USD',
      despachante: '',
      forwarder: '',
      abertura: '2026-03-01',
      embarque: '',
      previsao: '',
      observacoes: '',
      documentacao: [],
      timeline: [],
      anexos: [],
      createdAt: '2026-03-01T00:00:00.000Z',
      updatedAt: '2026-03-01T00:00:00.000Z',
    },
  ];

  const payload = JSON.stringify({
    version: 2,
    processes: [
      { id: 'EX-2026-001', cliente: 'Cliente Existente', valorFOB: 20000, freteEstimado: 1500 },
      { id: 'EX-2026-002', cliente: 'Novo Cliente', valorFOB: 35000, freteEstimado: 2000, seguroEstimado: 300 },
      { id: 'EX-2026-003', cliente: 'Invalido', valorFOB: -50 },
      { id: 'EX-2026-002', cliente: 'Duplicado', valorFOB: 100 },
    ],
  });

  const validated = validateAndParseBackupJson(payload, existing);
  assert.equal(validated.summary.validCount, 2);
  assert.equal(validated.summary.invalidCount, 2);
  assert.deepEqual(validated.conflictIds, ['EX-2026-001']);
  assert.deepEqual(validated.newIds, ['EX-2026-002']);
  assert.equal(validated.validProcesses[1].valorCIF, 37300);
});
