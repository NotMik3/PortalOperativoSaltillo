import * as XLSX from 'xlsx';

function normalizeHexColor(rgb) {
  if (!rgb) return '';
  let hex = String(rgb).toUpperCase().replace(/^#/, '').trim();
  if (hex.length === 8) hex = hex.slice(2);
  if (/^[0-9A-F]{6}$/.test(hex)) return hex;
  return '';
}

function rgbArrayToHex(rgbArr) {
  if (!Array.isArray(rgbArr) || rgbArr.length < 3) return '';
  const r = Math.max(0, Math.min(255, Number(rgbArr[0]) || 0));
  const g = Math.max(0, Math.min(255, Number(rgbArr[1]) || 0));
  const b = Math.max(0, Math.min(255, Number(rgbArr[2]) || 0));
  return (
    r.toString(16).padStart(2, '0') +
    g.toString(16).padStart(2, '0') +
    b.toString(16).padStart(2, '0')
  ).toUpperCase();
}

/**
 * Detecta el turno exclusivamente si el relleno coincide con:
 * - Amarillo: RGB(255, 255, 0) -> FFFF00 -> 1er Turno
 * - Verde:    RGB(0, 255, 0)   -> 00FF00 -> 2do Turno
 * - Azul:     RGB(0, 176, 240) -> 00B0F0 -> 3er Turno
 * Cualquier otro color no cuenta como surtido.
 */
function getCellFillHex(cell) {
  if (!cell || !cell.s) return '';
  const fg = cell.s.fgColor || cell.s.fill?.fgColor || null;
  if (!fg) return '';
  if (typeof fg.rgb === 'string' && fg.rgb.trim()) {
    return normalizeHexColor(fg.rgb);
  }
  if (Array.isArray(fg.rgb)) {
    return rgbArrayToHex(fg.rgb);
  }
  return '';
}

function detectExactShiftFromCell(cell) {
  const hex = getCellFillHex(cell);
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

function extractPlanByShiftFromSheet(ws, ref) {
  const emptyPlan = {
    '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
    '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
    '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
  };
  if (!ws || !ref) return emptyPlan;
  const range = XLSX.utils.decode_range(ref);

  const readBlockAt = (startR, startC) => {
    const areaCols = {};
    for (let dr = -1; dr <= 1; dr++) {
      const hr = startR + dr;
      if (hr < range.s.r || hr > range.e.r) continue;
      for (let dc = 1; dc <= 5; dc++) {
        const hCell = ws[XLSX.utils.encode_cell({ r: hr, c: startC + dc })];
        const kind = classifyAreaHeader(hCell?.v);
        if (kind && ['cajas', 'piezas', 'refri'].includes(kind) && !areaCols[kind]) {
          areaCols[kind] = startC + dc;
        }
      }
      if (Object.keys(areaCols).length >= 2) break;
    }

    const cCajas = areaCols.cajas ?? startC + 1;
    const cPiezas = areaCols.piezas ?? startC + 2;
    const cRefri = areaCols.refri ?? startC + 3;

    const shiftOrder = ['1er Turno', '2do Turno', '3er Turno'];
    const result = {
      '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
      '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
      '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
    };
    let foundAny = false;
    let sequentialIdx = 0;

    for (let sr = startR + 1; sr <= Math.min(range.e.r, startR + 10); sr++) {
      const lblCell = ws[XLSX.utils.encode_cell({ r: sr, c: startC })];
      const lbl = String(lblCell?.v || '').trim().toLowerCase();
      const vCajas = parseNumericCell(ws[XLSX.utils.encode_cell({ r: sr, c: cCajas })]);
      const vPiezas = parseNumericCell(ws[XLSX.utils.encode_cell({ r: sr, c: cPiezas })]);
      const vRefri = parseNumericCell(ws[XLSX.utils.encode_cell({ r: sr, c: cRefri })]);

      if (!lbl && !vCajas && !vPiezas && !vRefri) continue;

      let targetShift = null;
      if (lbl.includes('1er') || lbl.includes('turno 1') || lbl.includes('amarillo')) {
        targetShift = '1er Turno';
      } else if (lbl.includes('2do') || lbl.includes('turno 2') || lbl.includes('verde')) {
        targetShift = '2do Turno';
      } else if (lbl.includes('3er') || lbl.includes('turno 3') || lbl.includes('azul')) {
        targetShift = '3er Turno';
      } else if (sequentialIdx < 3) {
        targetShift = shiftOrder[sequentialIdx];
        sequentialIdx += 1;
      }

      if (targetShift) {
        foundAny = true;
        result[targetShift] = {
          cajas: vCajas,
          piezas: vPiezas,
          refri: vRefri,
        };
      }
    }

    return foundAny ? result : null;
  };

  // Prioridad 1: N9 (fila 8, col 13)
  if (range.e.r >= 8 && range.e.c >= 13) {
    const n9Cell = ws['N9'];
    if (n9Cell && n9Cell.v !== undefined && String(n9Cell.v).trim() !== '') {
      const fromN9 = readBlockAt(8, 13);
      if (fromN9) return fromN9;
    }
  }

  // Fallback: buscar celda que diga "plan"
  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cell || cell.v === null || cell.v === undefined) continue;
      const txt = String(cell.v).trim().toLowerCase();
      if (txt === 'plan' || txt.startsWith('plan')) {
        const extracted = readBlockAt(r, c);
        if (extracted) return extracted;
      }
    }
  }

  return emptyPlan;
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
  const planByShift = extractPlanByShiftFromSheet(preferredSheet, ref);

  const routes = [];
  const shiftTotals = {
    '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
    '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
    '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
  };

  const planTotals = {
    cajas: 0,
    piezas: 0,
    refri: 0,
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

    const cajasPlanVal = parseNumericCell(cajasCell);
    const piezasPlanVal = parseNumericCell(piezasCell);
    const refriPlanVal = parseNumericCell(refriCell);

    if (!routeName && !cajasPlanVal && !piezasPlanVal && !refriPlanVal) continue;
    if (routeName.toLowerCase() === 'ruta') continue;
    if (!routeName && (cajasPlanVal === demand.cajas || piezasPlanVal === demand.piezas)) continue;

    planTotals.cajas += cajasPlanVal;
    planTotals.piezas += piezasPlanVal;
    planTotals.refri += refriPlanVal;

    // Detecta el turno exclusivamente por RGB exacto:
    // Amarillo (255,255,0) -> 1er Turno | Verde (0,255,0) -> 2do Turno | Azul (0,176,240) -> 3er Turno
    const cajasShift = detectExactShiftFromCell(cajasCell);
    const piezasShift = detectExactShiftFromCell(piezasCell);
    const refriShift = detectExactShiftFromCell(refriCell);

    if (cajasShift) {
      shiftTotals[cajasShift].cajas += cajasPlanVal;
      realizedTotals.cajas += cajasPlanVal;
      paintedHistory.cajas.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Cajas',
        turno: cajasShift,
        valor: cajasPlanVal,
      });
      paintedHistory.all.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Cajas',
        turno: cajasShift,
        valor: cajasPlanVal,
      });
    }

    if (piezasShift) {
      shiftTotals[piezasShift].piezas += piezasPlanVal;
      realizedTotals.piezas += piezasPlanVal;
      paintedHistory.piezas.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Piezas',
        turno: piezasShift,
        valor: piezasPlanVal,
      });
      paintedHistory.all.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Piezas',
        turno: piezasShift,
        valor: piezasPlanVal,
      });
    }

    if (refriShift) {
      shiftTotals[refriShift].refri += refriPlanVal;
      realizedTotals.refri += refriPlanVal;
      paintedHistory.refri.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Refri',
        turno: refriShift,
        valor: refriPlanVal,
      });
      paintedHistory.all.push({
        row: r + 1,
        ruta: routeName || 'SIN RUTA',
        area: 'Refri',
        turno: refriShift,
        valor: refriPlanVal,
      });
    }

    const surtidoRuta =
      (cajasShift ? cajasPlanVal : 0) +
      (piezasShift ? piezasPlanVal : 0) +
      (refriShift ? refriPlanVal : 0);

    routes.push({
      id: `route-${r}-${routeName || 'sin-ruta'}`,
      ruta: routeName || 'SIN RUTA',
      cajas: cajasPlanVal,
      cajasShift: cajasShift || 'Sin surtir',
      cajasHex: getCellFillHex(cajasCell),
      piezas: piezasPlanVal,
      piezasShift: piezasShift || 'Sin surtir',
      piezasHex: getCellFillHex(piezasCell),
      refri: refriPlanVal,
      refriShift: refriShift || 'Sin surtir',
      refriHex: getCellFillHex(refriCell),
      totalRuta: cajasPlanVal + piezasPlanVal + refriPlanVal,
      surtidoRuta,
    });
  }

  if (routes.length === 0) {
    throw new Error(
      'No se encontraron rutas con datos en las columnas de Ruta, Cajas, Piezas y Refri.'
    );
  }

  const lastRoute = routes[routes.length - 1] || null;
  const sinRutaDemand = lastRoute
    ? {
        cajas: Number(lastRoute.cajas) || 0,
        piezas: Number(lastRoute.piezas) || 0,
        refri: Number(lastRoute.refri) || 0,
        ruta: lastRoute.ruta || 'SIN RUTA',
      }
    : { cajas: 0, piezas: 0, refri: 0, ruta: 'SIN RUTA' };

  const effectiveDemand =
    sinRutaDemand.cajas || sinRutaDemand.piezas || sinRutaDemand.refri
      ? {
          ...demand,
          cajas: sinRutaDemand.cajas,
          piezas: sinRutaDemand.piezas,
          refri: sinRutaDemand.refri,
          source: 'ultima_fila_plan',
        }
      : demand;

  const remainingTotals = {
    cajas: (effectiveDemand.cajas || 0) - realizedTotals.cajas,
    piezas: (effectiveDemand.piezas || 0) - realizedTotals.piezas,
    refri: (effectiveDemand.refri || 0) - realizedTotals.refri,
  };

  return {
    routes,
    shiftTotals,
    planTotals,
    areaTotals: realizedTotals,
    remainingTotals,
    sinRutaDemand,
    lastThreePainted: {
      cajas: paintedHistory.cajas.slice(-3),
      piezas: paintedHistory.piezas.slice(-3),
      refri: paintedHistory.refri.slice(-3),
      all: paintedHistory.all.slice(-3),
    },
    demand: effectiveDemand,
    planByShift,
    detectedColumns: {
      ruta: XLSX.utils.encode_col(cols.rutaCol),
      cajas: XLSX.utils.encode_col(cols.cajasCol),
      piezas: XLSX.utils.encode_col(cols.piezasCol),
      refri: XLSX.utils.encode_col(cols.refriCol),
    },
  };
}
