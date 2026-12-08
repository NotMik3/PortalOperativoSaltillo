import * as XLSX from 'xlsx';

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function parseNum(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val ?? '').replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeColor(raw) {
  const s = cleanStr(raw).toLowerCase();
  if (s.includes('azul') || s.includes('blue')) return 'azul';
  if (s.includes('amarill') || s.includes('yellow')) return 'amarilla';
  return '';
}

function normalizeEstado(raw) {
  const s = cleanStr(raw).toLowerCase();
  if (s.includes('limpi') || s.includes('clean') || s.includes('dispon')) return 'limpias';
  if (s.includes('suci') || s.includes('dirty') || s.includes('lav')) return 'sucias';
  return '';
}

/**
 * Lee un Excel externo de inventario de canastillas.
 * Soporta varios formatos flexibles:
 *  A) Tabla por filas con columnas como: TIPO / COLOR (Azul / Amarilla), ESTADO / CONDICION (Limpia / Sucia), CANTIDAD / TOTAL, AREA / UBICACION, NOTA
 *  B) Tabla matricial con filas (Azul, Amarilla) y columnas (Limpias, Sucias)
 */
export function parseCanastillasWorkbook(workbook) {
  const sheetName =
    workbook.SheetNames.find((n) => n.toLowerCase().includes('canastill')) ||
    workbook.SheetNames?.[0];
  if (!sheetName) {
    throw new Error('El archivo Excel no contiene hojas válidas.');
  }
  const ws = workbook.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (!aoa || aoa.length < 2) {
    throw new Error('El archivo de canastillas no contiene suficientes filas.');
  }

  let headerIdx = 0;
  for (let r = 0; r < Math.min(aoa.length, 15); r++) {
    const row = aoa[r] || [];
    const joined = row.map((c) => cleanStr(c).toLowerCase()).join(' ');
    if (
      joined.includes('canastill') ||
      joined.includes('color') ||
      joined.includes('tipo') ||
      joined.includes('limpi') ||
      joined.includes('suci') ||
      joined.includes('azul') ||
      joined.includes('amarill')
    ) {
      headerIdx = r;
      break;
    }
  }

  const headers = (aoa[headerIdx] || []).map((c) => cleanStr(c).toLowerCase());
  const tipoCol = headers.findIndex((h) => h.includes('tipo') || h.includes('color') || h.includes('canastill'));
  const estadoCol = headers.findIndex((h) => h.includes('estado') || h.includes('condic') || h.includes('estatus'));
  const cantCol = headers.findIndex((h) => h.includes('cant') || h.includes('total') || h.includes('pza') || h.includes('pieza') || h.includes('exist'));
  const limpiasCol = headers.findIndex((h) => h.includes('limpi'));
  const suciasCol = headers.findIndex((h) => h.includes('suci'));
  const areaCol = headers.findIndex((h) => h.includes('area') || h.includes('área') || h.includes('ubic') || h.includes('zona'));
  const notaCol = headers.findIndex((h) => h.includes('nota') || h.includes('coment') || h.includes('obs'));

  let azulLimpias = 0;
  let azulSucias = 0;
  let amarillaLimpias = 0;
  let amarillaSucias = 0;
  const rows = [];

  for (let r = headerIdx + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    if (row.every((c) => cleanStr(c) === '')) continue;

    // Caso B: columnas separadas Limpias / Sucias en la misma fila
    if (limpiasCol !== -1 || suciasCol !== -1) {
      const rawTipo = tipoCol !== -1 ? row[tipoCol] : row[0];
      const color = normalizeColor(rawTipo);
      if (!color) continue;
      const lVal = limpiasCol !== -1 ? Math.max(0, parseNum(row[limpiasCol])) : 0;
      const sVal = suciasCol !== -1 ? Math.max(0, parseNum(row[suciasCol])) : 0;
      if (color === 'azul') {
        azulLimpias += lVal;
        azulSucias += sVal;
      } else {
        amarillaLimpias += lVal;
        amarillaSucias += sVal;
      }
      const area = areaCol !== -1 ? cleanStr(row[areaCol]) : '';
      const nota = notaCol !== -1 ? cleanStr(row[notaCol]) : '';
      if (lVal > 0) {
        rows.push({
          id: `can-${r}-l`,
          tipo: color === 'azul' ? 'Azul' : 'Amarilla',
          estado: 'Limpia',
          cantidad: lVal,
          area,
          nota,
        });
      }
      if (sVal > 0) {
        rows.push({
          id: `can-${r}-s`,
          tipo: color === 'azul' ? 'Azul' : 'Amarilla',
          estado: 'Sucia',
          cantidad: sVal,
          area,
          nota,
        });
      }
      continue;
    }

    // Caso A: filas con Tipo + Estado + Cantidad
    const rawTipo = tipoCol !== -1 ? row[tipoCol] : row[0];
    const color = normalizeColor(rawTipo);
    if (!color) continue;

    const rawEst = estadoCol !== -1 ? row[estadoCol] : row[1];
    const estado = normalizeEstado(rawEst) || 'limpias';
    const qty = cantCol !== -1 ? Math.max(0, parseNum(row[cantCol])) : Math.max(0, parseNum(row[2]));
    const area = areaCol !== -1 ? cleanStr(row[areaCol]) : '';
    const nota = notaCol !== -1 ? cleanStr(row[notaCol]) : '';

    if (color === 'azul') {
      if (estado === 'limpias') azulLimpias += qty;
      else azulSucias += qty;
    } else {
      if (estado === 'limpias') amarillaLimpias += qty;
      else amarillaSucias += qty;
    }

    rows.push({
      id: `can-${r}`,
      tipo: color === 'azul' ? 'Azul' : 'Amarilla',
      estado: estado === 'limpias' ? 'Limpia' : 'Sucia',
      cantidad: qty,
      area,
      nota,
    });
  }

  return {
    azul: { limpias: azulLimpias, sucias: azulSucias },
    amarilla: { limpias: amarillaLimpias, sucias: amarillaSucias },
    rows,
  };
}
