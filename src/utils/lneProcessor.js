import * as XLSX from 'xlsx';

export const DEFAULT_COMMENTS_CATALOG = [
  'En cero físico',
  'Reabasto pendiente',
  'Diferencia de inventario',
  'Ubicación bloqueada',
  'Merma / Dañado',
  'Pendiente de recibo',
  'Error de captura / sistema',
];

export const DEFAULT_CONFIG = {
  piezas: [],
  refri: [],
  cajas: [],
  uda5: [],
  posibleUda: [],
  chartableComments: [],
  userChartComment: '',
  commentsCatalog: DEFAULT_COMMENTS_CATALOG,
};

export function extractConfigFromWorkbook(workbook) {
  const configSheet = workbook.Sheets['Config'] || workbook.Sheets['CONFIG'];
  if (!configSheet) return null;

  const rows = XLSX.utils.sheet_to_json(configSheet, { header: 1, defval: '' });
  const piezas = new Set();
  const refri = new Set();
  const cajas = new Set();
  const uda5 = new Set();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const colA = String(row[0] ?? '').trim();
    const colB = String(row[1] ?? '').trim();
    const colC = String(row[2] ?? '').trim();
    const colD = String(row[3] ?? '').trim();

    if (colA) piezas.add(colA);
    if (colB) refri.add(colB);
    if (colC) cajas.add(colC);
    if (colD) uda5.add(colD);
  }

  return {
    piezas: Array.from(piezas),
    refri: Array.from(refri),
    cajas: Array.from(cajas),
    uda5: Array.from(uda5),
  };
}

function findDataStartRow(rows) {
  // Busca una fila de encabezados que contenga 'item' o 'pivote' o 'producto'
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const r = (rows[i] || []).map((c) => String(c ?? '').trim().toLowerCase());
    if (r.includes('item') || r.includes('pivote') || r.includes('producto')) {
      const hasTotalCol = r[0] === 'total';
      return { startIndex: i + 1, offset: hasTotalCol ? 1 : 0 };
    }
  }
  // Respaldo original: fila 6 (índice 5) y detección en fila 5 (índice 4)
  const headerA5 = String(rows[4]?.[0] ?? '').trim().toLowerCase();
  const hasTotalCol = headerA5 === 'total';
  return { startIndex: 5, offset: hasTotalCol ? 1 : 0 };
}

export function parseBaseRecords(workbook) {
  const matchedName = workbook.SheetNames.find(
    (name) => name.trim().toLowerCase() === 'cancelacionpiezas'
  );
  const sheetName = matchedName || workbook.SheetNames[0];

  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error("No se encontró ninguna hoja válida en el archivo Excel.");
  }

  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (!rows || rows.length < 2) {
    throw new Error('La hoja no contiene suficientes filas con datos.');
  }

  const { startIndex, offset } = findDataStartRow(rows);

  const records = [];
  for (let i = startIndex; i < rows.length; i++) {
    const r = rows[i] || [];
    const fecha = r[0 + offset] ?? '';
    const item = String(r[1 + offset] ?? '').trim();
    const paq = r[2 + offset] ?? '';
    const paqexist = String(r[3 + offset] ?? '').trim();
    const pivote = String(r[4 + offset] ?? '').trim();
    const producto = String(r[5 + offset] ?? '').trim();
    const usuario = String(r[6 + offset] ?? '').trim();

    if (!fecha && !item && !pivote && !producto) continue;

    records.push({
      total: 1,
      fecha,
      item,
      paq,
      paqexist,
      pivote,
      producto,
      usuario,
    });
  }

  if (records.length === 0) {
    throw new Error(
      `No se encontraron registros en la hoja '${sheetName}'. Verifica que contenga datos de Item, Pivote o Producto.`
    );
  }

  return { records, sheetName };
}

function matchesAllowedAisle(pivote, allowedList) {
  if (!pivote || !allowedList || allowedList.length === 0) return false;
  const val = String(pivote).trim();
  return allowedList.some((prefix) => {
    const p = String(prefix).trim();
    return p !== '' && (val === p || val.startsWith(p));
  });
}

function aggregateReport(filteredRows, { includeUda = false, sortDescending = true } = {}) {
  const map = new Map();

  for (const row of filteredRows) {
    const key = includeUda
      ? `${row.item}||${row.producto}||${row.pivote}||${row.paqexist}||${row.uda}`
      : `${row.item}||${row.producto}||${row.pivote}||${row.paqexist}`;

    const uKey = String(row.usuario || 'Sin usuario').trim() || 'Sin usuario';
    if (map.has(key)) {
      const existing = map.get(key);
      existing.sumaTotal += 1;
      if (!existing.users.includes(uKey)) {
        existing.users.push(uKey);
      }
      existing.userLines[uKey] = (existing.userLines[uKey] || 0) + 1;
      existing.rawRecords.push({ usuario: uKey, lines: 1 });
    } else {
      const uMap = { [uKey]: 1 };
      map.set(key, {
        id: key,
        item: row.item,
        producto: row.producto,
        pivote: row.pivote,
        paqexist: row.paqexist,
        usuario: uKey,
        users: [uKey],
        userLines: uMap,
        rawRecords: [{ usuario: uKey, lines: 1 }],
        ...(includeUda ? { uda: row.uda } : {}),
        sumaTotal: 1,
        comentario: '',
      });
    }
  }

  const result = Array.from(map.values());

  if (sortDescending) {
    result.sort((a, b) => b.sumaTotal - a.sumaTotal);
  }

  return result;
}

export function runLneAnalysis(baseRecords, config) {
  const uda5Set = new Set((config.uda5 || []).map((x) => String(x).trim()));

  const hasConfiguredAisles =
    (config.piezas && config.piezas.length > 0) ||
    (config.refri && config.refri.length > 0) ||
    (config.cajas && config.cajas.length > 0);

  // Si no hay pasillos configurados aún, muestra todos los registros base en Piezas para que el usuario vea el Excel de inmediato
  const rawPiezas = hasConfiguredAisles
    ? baseRecords.filter((r) => matchesAllowedAisle(r.pivote, config.piezas))
    : baseRecords;
  const piezas = aggregateReport(rawPiezas, { includeUda: false, sortDescending: true });

  const posibleUdaSet = new Set((config.posibleUda || []).map((x) => String(x).trim()));

  const rawRefri = baseRecords
    .filter((r) => matchesAllowedAisle(r.pivote, config.refri))
    .map((r) => {
      const code = String(r.item).trim();
      let udaTag = '';
      if (uda5Set.has(code)) udaTag = 'UDA5';
      else if (posibleUdaSet.has(code)) udaTag = 'POSIBLE UDA';
      return {
        ...r,
        uda: udaTag,
      };
    });
  const refri = aggregateReport(rawRefri, { includeUda: true, sortDescending: false });

  const rawCajas = baseRecords.filter((r) => matchesAllowedAisle(r.pivote, config.cajas));
  const cajas = aggregateReport(rawCajas, { includeUda: false, sortDescending: true });

  return {
    piezas,
    refri,
    cajas,
    stats: {
      totalBase: baseRecords.length,
      piezasRows: rawPiezas.length,
      refriRows: rawRefri.length,
      cajasRows: rawCajas.length,
    },
  };
}

export function summarizeComments(reportRows) {
  const counts = new Map();
  let sinComentario = 0;

  for (const row of reportRows) {
    const c = String(row.comentario || '').trim();
    if (!c) {
      sinComentario += 1;
      continue;
    }
    counts.set(c, (counts.get(c) || 0) + 1);
  }

  const list = Array.from(counts.entries())
    .map(([comentario, totalItems]) => ({ comentario, totalItems }))
    .sort((a, b) => b.totalItems - a.totalItems);

  return { list, sinComentario };
}
