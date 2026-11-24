import * as XLSX from 'xlsx';

export const DEFAULT_STORES_COMMENTS_CATALOG = [
  'ELIMINAR HASTA NUEVO AVISO',
  'CIERRE DEFINITIVO DE TIENDA',
  'ELIMINAR SOLAMENTE 2 PEDIDOS',
  'SE RETIRA DEL ARCHIVO',
  'ENTREGADA',
  'PENDIENTE DE APERTURA',
  'REAPERTURA CONFIRMADA',
];

function cleanRetek(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\.0$/, '').trim();
}

function formatExcelDate(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y) {
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${m}-${d}`;
    }
  }
  return String(val).trim();
}

export function parseStoresWorkbook(workbook) {
  const closedSheet = workbook.Sheets['TIENDAS CERRADAS'];
  const openingsSheet = workbook.Sheets['APERTURAS'];

  if (!closedSheet && !openingsSheet) {
    throw new Error(
      "El archivo no contiene las hojas 'TIENDAS CERRADAS' ni 'APERTURAS'."
    );
  }

  const closedRaw = closedSheet
    ? XLSX.utils.sheet_to_json(closedSheet, { defval: '' })
    : [];

  const closedStores = closedRaw
    .map((row, idx) => ({
      id: `closed-${idx}`,
      retek: cleanRetek(row['RETEK']),
      tienda: String(row['TIENDA'] || '').trim(),
      fechaAviso: formatExcelDate(row['FECHA DE AVISO']),
      notifico: String(row['NOTIFICO'] || 'Sin especificar').trim() || 'Sin especificar',
      comentario: String(row['COMENTARIO'] || '').trim(),
    }))
    .filter((item) => item.retek || item.tienda);

  const closedRetekSet = new Set(closedStores.map((c) => c.retek).filter(Boolean));

  const openingsRaw = openingsSheet
    ? XLSX.utils.sheet_to_json(openingsSheet, { range: 1, defval: '' })
    : [];

  const openingsStores = openingsRaw
    .map((row, idx) => {
      const retek = cleanRetek(row['RETEK']);
      return {
        id: `open-${idx}`,
        retek,
        tienda: String(row['TIENDA'] || '').trim(),
        fechaAviso: formatExcelDate(row['FECHA aviso'] || row['FECHA DE AVISO']),
        notifico: String(row['NOTIFICO'] || 'Sin especificar').trim() || 'Sin especificar',
        fechaApertura: formatExcelDate(row['FECHA DE APERTURA']),
        estatus: String(row['ESTATUS'] || '').trim(),
        mes: String(row['MES'] || '').trim(),
        anio: cleanRetek(row['AÑO']),
        comentario: String(row['COMENTARIOS'] || row['COMENTARIO'] || '').trim(),
        wasInClosedList: retek ? closedRetekSet.has(retek) : false,
      };
    })
    .filter((item) => item.retek || item.tienda);

  return { closedStores, openingsStores };
}

export function summarizeStoreComments(rows) {
  const counts = new Map();
  let sinComentario = 0;

  for (const row of rows) {
    const c = String(row.comentario || '').trim();
    if (!c) {
      sinComentario += 1;
      continue;
    }
    counts.set(c, (counts.get(c) || 0) + 1);
  }

  const list = Array.from(counts.entries())
    .map(([comentario, total]) => ({ comentario, total }))
    .sort((a, b) => b.total - a.total);

  return { list, sinComentario };
}
