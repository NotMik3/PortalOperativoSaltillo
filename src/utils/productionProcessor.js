import * as XLSX from 'xlsx';

function normalizeHexColor(rgb) {
  if (!rgb) return '';
  let hex = String(rgb).toUpperCase().replace(/^#/, '');
  if (hex.length === 8) hex = hex.slice(2);
  return hex;
}

/**
 * Clasifica estrictamente solo los tres códigos RGB indicados:
 * - Amarillo: RGB(255, 255, 0) -> FFFF00 -> 1er Turno
 * - Verde:    RGB(0, 255, 0)   -> 00FF00 -> 2do Turno
 * - Azul:     RGB(0, 176, 240) -> 00B0F0 -> 3er Turno
 * Cualquier otro color no cuenta.
 */
function detectExactShiftFromCell(cell) {
  if (!cell || !cell.s) return null;
  const fg = cell.s.fgColor;
  if (!fg || fg.type !== 'rgb' || !fg.rgb) return null;

  const hex = normalizeHexColor(fg.rgb);
  if (hex === 'FFFF00') return '1er Turno';
  if (hex === '00FF00') return '2do Turno';
  if (hex === '00B0F0') return '3er Turno';
  return null;
}

function parseNumericCell(cell) {
  if (!cell || cell.v === null || cell.v === undefined || cell.v === '') return 0;
  if (typeof cell.v === 'number') return Number.isFinite(cell.v) ? cell.v : 0;
  const cleaned = String(cell.v).replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function classifyAreaHeader(text) {
  const t = String(text || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!t) return null;
  if (t === 'ruta' || t === 'rutas') return 'ruta';
  if (t === 'cajas' || t === 'caja') return 'cajas';
  if (t === 'piezas' || t === 'pieza' || t === 'secos' || t === 'seco') return 'piezas';
  if (t.includes('refri') || t.includes('frio')) return 'refri';
  return null;
}

function detectTableColumns(ws, range) {
  for (let r = range.s.r; r <= Math.min(range.e.r, 12); r++) {
    let foundRuta = null;
    let foundCajas = null;
    let foundPiezas = null;
    let foundRefri = null;

    const maxSearchCol = Math.min(range.e.c, 11);
    for (let c = range.s.c; c <= maxSearchCol; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cell || cell.v === null || cell.v === undefined) continue;
      const kind = classifyAreaHeader(cell.v);
      if (kind === 'ruta') foundRuta = c;
      if (kind === 'cajas' && foundRuta !== null && c > foundRuta && foundCajas === null) {
        foundCajas = c;
      }
      if (kind === 'piezas' && foundRuta !== null && c > foundRuta && foundPiezas === null) {
        foundPiezas = c;
      }
      if (kind === 'refri' && foundRuta !== null && c > foundRuta && foundRefri === null) {
        foundRefri = c;
      }
    }

    if (
      foundRuta !== null &&
      (foundCajas !== null || foundPiezas !== null || foundRefri !== null)
    ) {
      return {
        headerRow: r,
        startRow: r + 1,
        rutaCol: foundRuta,
        cajasCol: foundCajas ?? 6,
        piezasCol: foundPiezas ?? 7,
        refriCol: foundRefri ?? 8,
      };
    }
  }

  return {
    headerRow: 2,
    startRow: 3,
    rutaCol: 4,
    cajasCol: 6,
    piezasCol: 7,
    refriCol: 8,
  };
}

function extractDemandFromSheet(ws, ref) {
  const defaultDemand = { cajas: 0, piezas: 0, refri: 0, cellRef: 'N6' };
  if (!ws || !ref) return defaultDemand;

  const range = XLSX.utils.decode_range(ref);

  const readRightOf = (r, c) => {
    const labelCell = ws[XLSX.utils.encode_cell({ r, c })];
    const result = {
      cajas: 0,
      piezas: 0,
      refri: 0,
      cellRef: XLSX.utils.encode_cell({ r, c }),
      label: String(labelCell?.v || 'Demanda'),
    };

    const mappedCols = {};
    for (let dr = 1; dr <= 3; dr++) {
      if (r - dr < range.s.r) break;
      for (let dc = 1; dc <= 4; dc++) {
        const hdrCell = ws[XLSX.utils.encode_cell({ r: r - dr, c: c + dc })];
        const kind = classifyAreaHeader(hdrCell?.v);
        if (kind && ['cajas', 'piezas', 'refri'].includes(kind) && !mappedCols[dc]) {
          mappedCols[dc] = kind;
        }
      }
      if (Object.keys(mappedCols).length >= 2) break;
    }

    const v1 = parseNumericCell(ws[XLSX.utils.encode_cell({ r, c: c + 1 })]);
    const v2 = parseNumericCell(ws[XLSX.utils.encode_cell({ r, c: c + 2 })]);
    const v3 = parseNumericCell(ws[XLSX.utils.encode_cell({ r, c: c + 3 })]);

    if (Object.keys(mappedCols).length >= 2) {
      const vals = { 1: v1, 2: v2, 3: v3 };
      for (const [dcStr, areaKey] of Object.entries(mappedCols)) {
        result[areaKey] = vals[Number(dcStr)] || 0;
      }
    } else {
      result.cajas = v1;
      result.piezas = v2;
      result.refri = v3;
    }

    if (result.cajas || result.piezas || result.refri) {
      return result;
    }
    return null;
  };

  if (range.e.r >= 5 && range.e.c >= 13) {
    const n6Cell = ws['N6'];
    if (n6Cell && String(n6Cell.v || '').trim().toLowerCase().includes('demanda')) {
      const foundN6 = readRightOf(5, 13);
      if (foundN6) return foundN6;
    }
  }

  let fallbackMatch = null;
  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cell || cell.v === null || cell.v === undefined) continue;
      const txt = String(cell.v).trim().toLowerCase();
      if (txt === 'demanda' || txt.startsWith('demanda')) {
        const extracted = readRightOf(r, c);
        if (extracted) {
          if (txt === 'demanda') return extracted;
          if (!fallbackMatch) fallbackMatch = extracted;
        }
      }
    }
  }

  return fallbackMatch || defaultDemand;
}

export function parseProductionWorkbook(workbook) {
  const preferredSheet =
    workbook.Sheets['Demanda del día'] ||
    workbook.Sheets['Plan Producción'] ||
    workbook.Sheets[workbook.SheetNames[0]];

  if (!preferredSheet) {
    throw new Error('No se encontró ninguna hoja válida en el archivo de Plan de producción.');
  }

  const ref = preferredSheet['!ref'];
  if (!ref) {
    throw new Error('La hoja de producción está vacía.');
  }

  const range = XLSX.utils.decode_range(ref);
  const cols = detectTableColumns(preferredSheet, range);
  const demand = extractDemandFromSheet(preferredSheet, ref);

  const routes = [];
  const shiftTotals = {
    '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
    '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
    '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
  };

  const realizedTotals = {
    cajas: 0,
    piezas: 0,
    refri: 0,
  };

  const paintedHistory = {
    cajas: [],
    piezas: [],
    refri: [],
    all: [],
  };

  for (let r = cols.startRow; r <= range.e.r; r++) {
    const routeCell = preferredSheet[XLSX.utils.encode_cell({ r, c: cols.rutaCol })];
    const routeName =
      routeCell && routeCell.v !== undefined ? String(routeCell.v).trim() : '';

    const cajasCell = preferredSheet[XLSX.utils.encode_cell({ r, c: cols.cajasCol })];
    const piezasCell = preferredSheet[XLSX.utils.encode_cell({ r, c: cols.piezasCol })];
    const refriCell = preferredSheet[XLSX.utils.encode_cell({ r, c: cols.refriCol })];

    const cajasRaw = parseNumericCell(cajasCell);
    const piezasRaw = parseNumericCell(piezasCell);
    const refriRaw = parseNumericCell(refriCell);

    if (!routeName && !cajasRaw && !piezasRaw && !refriRaw) continue;
    if (routeName.toLowerCase() === 'ruta') continue;
    if (!routeName && (cajasRaw === demand.cajas || piezasRaw === demand.piezas)) continue;

    // Solo cuenta si el color coincide exactamente con Amarillo (255,255,0), Verde (0,255,0) o Azul (0,176,240)
    const cajasShift = detectExactShiftFromCell(cajasCell);
    const piezasShift = detectExactShiftFromCell(piezasCell);
    const refriShift = detectExactShiftFromCell(refriCell);

    const cajasPaintedVal = cajasShift ? cajasRaw : 0;
    const piezasPaintedVal = piezasShift ? piezasRaw : 0;
    const refriPaintedVal = refriShift ? refriRaw : 0;

    if (cajasShift) {
      shiftTotals[cajasShift].cajas += cajasPaintedVal;
      realizedTotals.cajas += cajasPaintedVal;
      paintedHistory.cajas.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Cajas',
        turno: cajasShift,
        valor: cajasPaintedVal,
      });
      paintedHistory.all.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Cajas',
        turno: cajasShift,
        valor: cajasPaintedVal,
      });
    }

    if (piezasShift) {
      shiftTotals[piezasShift].piezas += piezasPaintedVal;
      realizedTotals.piezas += piezasPaintedVal;
      paintedHistory.piezas.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Piezas',
        turno: piezasShift,
        valor: piezasPaintedVal,
      });
      paintedHistory.all.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Piezas',
        turno: piezasShift,
        valor: piezasPaintedVal,
      });
    }

    if (refriShift) {
      shiftTotals[refriShift].refri += refriPaintedVal;
      realizedTotals.refri += refriPaintedVal;
      paintedHistory.refri.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Refri',
        turno: refriShift,
        valor: refriPaintedVal,
      });
      paintedHistory.all.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Refri',
        turno: refriShift,
        valor: refriPaintedVal,
      });
    }

    routes.push({
      id: `route-${r}-${routeName || 'sin-ruta'}`,
      ruta: routeName || 'SIN RUTA',
      cajas: cajasPaintedVal,
      cajasShift: cajasShift || 'Sin color válido',
      piezas: piezasPaintedVal,
      piezasShift: piezasShift || 'Sin color válido',
      refri: refriPaintedVal,
      refriShift: refriShift || 'Sin color válido',
      totalRuta: cajasPaintedVal + piezasPaintedVal + refriPaintedVal,
    });
  }

  if (routes.length === 0) {
    throw new Error(
      'No se encontraron rutas con datos en las columnas de Ruta, Cajas, Piezas y Refri.'
    );
  }

  const remainingTotals = {
    cajas: (demand.cajas || 0) - realizedTotals.cajas,
    piezas: (demand.piezas || 0) - realizedTotals.piezas,
    refri: (demand.refri || 0) - realizedTotals.refri,
  };

  return {
    routes,
    shiftTotals,
    areaTotals: realizedTotals,
    remainingTotals,
    lastThreePainted: {
      cajas: paintedHistory.cajas.slice(-3),
      piezas: paintedHistory.piezas.slice(-3),
      refri: paintedHistory.refri.slice(-3),
      all: paintedHistory.all.slice(-3),
    },
    demand,
    detectedColumns: {
      ruta: XLSX.utils.encode_col(cols.rutaCol),
      cajas: XLSX.utils.encode_col(cols.cajasCol),
      piezas: XLSX.utils.encode_col(cols.piezasCol),
      refri: XLSX.utils.encode_col(cols.refriCol),
    },
  };
}
