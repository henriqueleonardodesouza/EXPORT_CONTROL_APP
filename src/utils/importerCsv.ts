import { normalizePersonType, PersonType } from '../data/repository/ImporterRepository';

export interface ParsedCsvImporterRow {
  codigoSenior: string;
  cliente: string;
  nomeFantasia: string;
  pais: string;
  nomeContato: string;
  numeroContato: string;
  emailContato: string;
  tipoPessoa: PersonType;
}

export interface CsvParseResult {
  rows: ParsedCsvImporterRow[];
  skippedRows: number;
  hasHeader: boolean;
}

function stripAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function detectDelimiter(firstLine: string): string {
  const candidates = [';', ',', '\t'];
  let best = ';';
  let bestCount = -1;

  for (const delim of candidates) {
    let inQuotes = false;
    let count = 0;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === delim && !inQuotes) {
        count++;
      }
    }
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }

  return bestCount > 0 ? best : ',';
}

function parseCsvMatrix(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const cleanText = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

type ColumnKey = keyof ParsedCsvImporterRow;

function matchHeaderColumn(header: string): ColumnKey | null {
  const h = stripAccents(header).replace(/[*/_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!h) return null;

  if (
    h === 'codigo senior' ||
    h === 'cod senior' ||
    h === 'senior' ||
    h === 'codigo' ||
    h === 'cod' ||
    h === 'codigo cliente' ||
    h === 'cod cliente' ||
    h === 'senior code'
  ) {
    return 'codigoSenior';
  }

  if (
    h === 'nome fantasia' ||
    h === 'fantasia' ||
    h === 'trade name' ||
    h === 'nome comercial'
  ) {
    return 'nomeFantasia';
  }

  if (
    h === 'cliente' ||
    h === 'importador' ||
    h.includes('nome do cliente') ||
    h.includes('nome cliente') ||
    h.includes('cliente importador') ||
    h.includes('razao social') ||
    h === 'empresa' ||
    h === 'importer' ||
    h === 'client' ||
    h === 'customer'
  ) {
    return 'cliente';
  }

  if (h === 'pais' || h === 'country' || h === 'pais destino' || h === 'pais de destino') {
    return 'pais';
  }

  if (
    h === 'nome do contato' ||
    h === 'nome contato' ||
    h === 'contato' ||
    h === 'contact' ||
    h === 'contact name'
  ) {
    return 'nomeContato';
  }

  if (
    h.includes('telefone') ||
    h.includes('whatsapp') ||
    h.includes('celular') ||
    h === 'fone' ||
    h === 'numero contato' ||
    h === 'numero do contato' ||
    h === 'phone' ||
    h === 'tel'
  ) {
    return 'numeroContato';
  }

  if (
    h === 'email' ||
    h === 'e mail' ||
    h.includes('email') ||
    h.includes('e-mail')
  ) {
    return 'emailContato';
  }

  if (
    h === 'tipo' ||
    h === 'tipo pessoa' ||
    h === 'tipo de pessoa' ||
    h === 'pf pj' ||
    h === 'tipo pf pj' ||
    h === 'pessoa' ||
    h === 'natureza'
  ) {
    return 'tipoPessoa';
  }

  return null;
}

export async function decodeCsvFileText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

export function parseImportersCsvText(rawText: string): CsvParseResult {
  const clean = rawText.replace(/^\uFEFF/, '').trim();
  if (!clean) {
    throw new Error('O arquivo CSV está vazio.');
  }

  const firstLine = clean.split(/\r?\n/)[0] || '';
  const delimiter = detectDelimiter(firstLine);
  const matrix = parseCsvMatrix(clean, delimiter);

  if (matrix.length === 0) {
    throw new Error('Nenhuma linha válida encontrada no arquivo CSV.');
  }

  const headerRow = matrix[0];
  const headerMapping = headerRow.map(matchHeaderColumn);
  const recognizedCount = headerMapping.filter(Boolean).length;
  const hasHeader = recognizedCount >= 1 && headerMapping.includes('cliente');

  const colIndex: Record<ColumnKey, number> = {
    codigoSenior: 0,
    cliente: 1,
    nomeFantasia: 2,
    pais: 3,
    nomeContato: 4,
    numeroContato: 5,
    emailContato: 6,
    tipoPessoa: 7,
  };

  if (hasHeader) {
    colIndex.codigoSenior = headerMapping.indexOf('codigoSenior');
    colIndex.cliente = headerMapping.indexOf('cliente');
    colIndex.nomeFantasia = headerMapping.indexOf('nomeFantasia');
    colIndex.pais = headerMapping.indexOf('pais');
    colIndex.nomeContato = headerMapping.indexOf('nomeContato');
    colIndex.numeroContato = headerMapping.indexOf('numeroContato');
    colIndex.emailContato = headerMapping.indexOf('emailContato');
    colIndex.tipoPessoa = headerMapping.indexOf('tipoPessoa');
  }

  const startIndex = hasHeader ? 1 : 0;
  const rows: ParsedCsvImporterRow[] = [];
  let skippedRows = 0;

  for (let i = startIndex; i < matrix.length; i++) {
    const line = matrix[i];
    const getCell = (idx: number) => (idx >= 0 && idx < line.length ? line[idx].trim() : '');

    const cliente = getCell(colIndex.cliente);
    if (!cliente) {
      skippedRows++;
      continue;
    }

    rows.push({
      codigoSenior: getCell(colIndex.codigoSenior),
      cliente,
      nomeFantasia: getCell(colIndex.nomeFantasia),
      pais: getCell(colIndex.pais),
      nomeContato: getCell(colIndex.nomeContato),
      numeroContato: getCell(colIndex.numeroContato),
      emailContato: getCell(colIndex.emailContato),
      tipoPessoa: normalizePersonType(getCell(colIndex.tipoPessoa)),
    });
  }

  if (rows.length === 0) {
    throw new Error(
      'Nenhum cliente válido encontrado. Verifique se a coluna "Nome do Cliente / Importador" está preenchida.'
    );
  }

  return {
    rows,
    skippedRows,
    hasHeader,
  };
}

export function downloadImportersCsvTemplate(): void {
  const headers = [
    'Código Senior',
    'Nome do Cliente / Importador',
    'Nome Fantasia',
    'País',
    'Nome do Contato',
    'Telefone / WhatsApp',
    'E-mail',
    'Tipo (PF / PJ)',
  ];
  const exampleRows = [
    [
      '10452',
      'MotoParts Europa GmbH',
      'MotoParts',
      'Alemanha',
      'Hans Weber',
      '+49 40 1234-5678',
      'hans.weber@motoparts.de',
      'PJ',
    ],
    [
      '10891',
      'Andes Motors S.A.',
      'Andes Motors',
      'Argentina',
      'Lucia Fernández',
      '+54 11 5555-8899',
      'compras@andesmotors.com.ar',
      'PJ',
    ],
  ];

  const escapeCell = (val: string) => {
    if (val.includes(';') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const csvLines = [headers, ...exampleRows]
    .map((row) => row.map(escapeCell).join(';'))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csvLines], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'modelo_clientes_importadores.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
