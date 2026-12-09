import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Factory,
  UploadCloud,
  FileSpreadsheet,
  Search,
  Filter,
  Download,
  RefreshCw,
  XCircle,
  AlertCircle,
  Trash2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  RotateCcw,
} from 'lucide-react';

// ============================================================================
// EXTRACCIÓN UNIFICADA ZONE INQUIRY (PDF RDM + EXCEL ABLE2EXTRACT)
// ============================================================================
// Mapeo de zonas / columnas del reporte ZONE INQUIRY:
// - T/D, Route, Creation Date, Dest, Distros
// - Zonas: C9, CA, F1 / P1, P5 (y F5), F3, RE, CH, FV, CN, EV, PO
// Consolidación por área operativa del plan de producción:
//   * CAJAS -> CA
//   * SECOS -> F1 + P1 + F5 + P5 + F3
//   * REFRI -> RE + CH
// ============================================================================

const ALL_ZONE_TOKENS = new Set([
  'C9', 'CA', 'F1', 'P1', 'F5', 'P5', 'F3', 'RE', 'CH', 'FV', 'CN', 'EV', 'PO', 'EC', 'CC', 'CE', 'PV',
]);

const NON_ROUTE_WORDS = new Set([
  'ZONE', 'INQUIRY', 'FECHA', 'CONSULTA', 'FROM', 'TSP', 'TSF', 'LINEA', 'DE',
  'SURTIDO', 'TOTAL', 'TOTAL:', 'SUBTOTAL', 'ROUTE', 'RUTA', 'CREATION', 'DATE',
  'DEST', 'DISTROS', 'RETEK', 'STORE', 'TIENDA', 'FOLIO', 'PAGINA', 'PAGE',
  'HOJA', 'HORA', 'TIME', 'TD', 'T/D', 'JAN', 'FEB', 'MAR', 'APR', 'MAY',
  'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC', 'ENE', 'ABR', 'AGO', 'DIC',
  ...ALL_ZONE_TOKENS,
]);

const DATE_STR_RE = /^\d{1,2}-[A-Z]{3}-\d{2,4}$/i;
const DISTRO_RE = /^\d{8,12}$/;
const ROUTE_CODE_RE = /^(?:[A-Z]{1,8}[-_ ]?[A-Z0-9]{0,8}|[0-9]{1,4}[-_ ]?[A-Z]{1,6}[A-Z0-9]{0,4}|[A-Z]{1,4}[0-9]{1,5})$/;

function isRouteToken(rawStr) {
  const up = String(rawStr || '').trim().toUpperCase().replace(/:$/, '');
  if (!up || up.length < 2 || up.length > 14) return false;
  if (NON_ROUTE_WORDS.has(up)) return false;
  if (DATE_STR_RE.test(up) || DISTRO_RE.test(up)) return false;
  if (/^[-+]?\d+(?:[.,]\d+)?$/.test(up)) return false;
  return ROUTE_CODE_RE.test(up);
}

function normalizeZoneColName(rawHeader) {
  const up = String(rawHeader || '').trim().toUpperCase().replace(/\s+/g, '');
  if (up === 'F1/P1' || up === 'P1/F1') return 'F1';
  return up;
}

function numVal(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const cleaned = String(v ?? '').replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Localiza la fila de encabezados en una matriz AOA (proveniente de Excel o PDF)
 * y devuelve los índices de Route y de cada zona presente.
 */
function findHeaderAndCols(rows) {
  let headerRowIdx = -1;
  let colRouteIdx = -1;

  for (let r = 0; r < Math.min(rows.length, 35); r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length; c++) {
      const cellUp = String(row[c] ?? '').trim().toUpperCase();
      if (cellUp === 'ROUTE' || cellUp === 'RUTA') {
        headerRowIdx = r;
        colRouteIdx = c;
        break;
      }
    }
    if (headerRowIdx !== -1) break;
  }

  if (headerRowIdx === -1 || colRouteIdx === -1) {
    throw new Error("No se encontró el encabezado 'Route' en el archivo.");
  }

  const headerRow = rows[headerRowIdx] || [];
  const colIndexByName = {};
  for (let c = 0; c < headerRow.length; c++) {
    const key = normalizeZoneColName(headerRow[c]);
    if (key && colIndexByName[key] === undefined) {
      colIndexByName[key] = c;
    }
  }

  // Valida que exista al menos CA y alguna zona de secos o refri
  const hasAnyZone = ['CA', 'F1', 'P1', 'F5', 'P5', 'F3', 'RE', 'CH'].some(
    (z) => colIndexByName[z] !== undefined
  );
  if (!hasAnyZone) {
    throw new Error('No se encontraron columnas de zonas válidas (CA, F1/P1, P5/F5, F3, RE, CH).');
  }

  return { headerRowIdx, colRouteIdx, colIndexByName };
}

/**
 * Consolida una matriz unificada [encabezados, ...filas] en rutas únicas sumadas
 * (equivalente a tabla dinámica por Route).
 */
function consolidateUnifiedAoaToPlan(aoa) {
  const { headerRowIdx, colRouteIdx, colIndexByName } = findHeaderAndCols(aoa);

  const getCell = (row, name) => {
    const idx = colIndexByName[name];
    return idx !== undefined ? numVal(row[idx]) : 0;
  };

  const mapRutas = new Map();
  let lastValidRoute = '';

  for (let r = headerRowIdx + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const rawCell = String(row[colRouteIdx] ?? '').trim();
    const upperCell = rawCell.toUpperCase().replace(/\s+/g, '');

    // Ignorar encabezados repetidos, totales y líneas vacías sin datos
    if (
      upperCell === 'ROUTE' ||
      upperCell === 'RUTA' ||
      upperCell.startsWith('TOTAL') ||
      upperCell.startsWith('SUBTOTAL') ||
      upperCell === 'NAN'
    ) {
      continue;
    }

    const valCajas = getCell(row, 'CA');
    const valSecos =
      getCell(row, 'F1') +
      getCell(row, 'P1') +
      getCell(row, 'F5') +
      getCell(row, 'P5') +
      getCell(row, 'F3');
    const valRefri = getCell(row, 'RE') + getCell(row, 'CH');

    const hasNumericLoad = valCajas !== 0 || valSecos !== 0 || valRefri !== 0;

    // En ZONE INQUIRY las filas de una misma ruta pueden venir agrupadas (Route solo en el 1er renglón)
    let ruta = '';
    if (upperCell !== '' && upperCell !== '0' && isRouteToken(upperCell)) {
      ruta = upperCell;
      lastValidRoute = ruta;
    } else if (upperCell === '' && hasNumericLoad && lastValidRoute) {
      ruta = lastValidRoute;
    } else {
      continue;
    }

    if (!hasNumericLoad && !mapRutas.has(ruta)) {
      mapRutas.set(ruta, { ruta, cajas: 0, secos: 0, refri: 0 });
      continue;
    }

    const prevPivot = mapRutas.get(ruta);
    if (!prevPivot) {
      mapRutas.set(ruta, {
        ruta,
        cajas: valCajas,
        secos: valSecos,
        refri: valRefri,
      });
    } else {
      prevPivot.cajas += valCajas;
      prevPivot.secos += valSecos;
      prevPivot.refri += valRefri;
    }
  }

  return Array.from(mapRutas.values())
    .sort((a, b) => a.ruta.localeCompare(b.ruta, 'es', { numeric: true }))
    .map((item, idx) => ({
      id: `plan-${idx}-${item.ruta}`,
      ...item,
    }));
}

// ============================================================================
// PARSER NATIVO DE PDF (ZONE INQUIRY MULTIPÁGINA SIN DEPENDENCIAS EXTERNAS)
// ============================================================================

async function decompressFlateBytes(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') return null;
  for (const fmt of ['deflate', 'deflate-raw']) {
    try {
      const ds = new DecompressionStream(fmt);
      const writer = ds.writable.getWriter();
      writer.write(compressedBytes);
      writer.close();
      const outBuf = await new Response(ds.readable).arrayBuffer();
      return new TextDecoder('latin1').decode(new Uint8Array(outBuf));
    } catch {
      // probar siguiente formato
    }
  }
  return null;
}

function decodePdfLiteralString(rawLiteral) {
  return rawLiteral
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function decodePdfHexString(hexStr) {
  const clean = hexStr.replace(/\s+/g, '');
  if (!clean) return '';
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
  // Detecta UTF-16BE con BOM FEFF o pares 00XX típicos de reportes RDM/Oracle
  if (padded.startsWith('FEFF') || (padded.length >= 4 && padded.slice(0, 2) === '00')) {
    let out = '';
    for (let i = padded.startsWith('FEFF') ? 4 : 0; i + 3 < padded.length; i += 4) {
      const code = parseInt(padded.slice(i, i + 4), 16);
      if (code > 0) out += String.fromCharCode(code);
    }
    return out;
  }
  let out = '';
  for (let i = 0; i + 1 < padded.length; i += 2) {
    const code = parseInt(padded.slice(i, i + 2), 16);
    if (code >= 32) out += String.fromCharCode(code);
  }
  return out;
}

function parsePdfTextShowArgs(argBody) {
  // Soporta literales (texto) y cadenas hexadecimales <0041...> dentro de Tj o [...] TJ
  const tokens = [];
  const re = /\((?:\\.|[^()\\])*\)|<([0-9A-Fa-f\s]+)>/g;
  let m;
  while ((m = re.exec(argBody)) !== null) {
    if (m[0].startsWith('(')) {
      tokens.push(decodePdfLiteralString(m[0].slice(1, -1)));
    } else if (m[1]) {
      tokens.push(decodePdfHexString(m[1]));
    }
  }
  return tokens.join('');
}

async function extractPdfContentStreamsText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const rawStr = new TextDecoder('latin1').decode(bytes);
  const pagesItems = [];

  let pos = 0;
  while (pos < rawStr.length) {
    const streamIdx = rawStr.indexOf('stream', pos);
    if (streamIdx === -1) break;
    let dataStart = streamIdx + 6;
    if (rawStr[dataStart] === '\r' && rawStr[dataStart + 1] === '\n') dataStart += 2;
    else if (rawStr[dataStart] === '\n' || rawStr[dataStart] === '\r') dataStart += 1;

    const endIdx = rawStr.indexOf('endstream', dataStart);
    if (endIdx === -1) break;

    const dictLookback = rawStr.slice(Math.max(0, streamIdx - 350), streamIdx);
    const isFlate = /\/FlateDecode/.test(dictLookback);
    let contentStr = rawStr.slice(dataStart, endIdx);

    if (isFlate) {
      let trimEnd = endIdx;
      while (trimEnd > dataStart && (bytes[trimEnd - 1] === 10 || bytes[trimEnd - 1] === 13)) {
        trimEnd -= 1;
      }
      const decompressed = await decompressFlateBytes(bytes.slice(dataStart, trimEnd));
      if (decompressed) contentStr = decompressed;
    }

    const positionedItems = [];
    let curX = 0;
    let curY = 0;
    let lineStartX = 0;
    let leadingY = 12;
    let fontSize = 8;

    const btBlocks = contentStr.match(/BT[\s\S]*?ET/g) || [];
    for (const block of btBlocks) {
      // Tokeniza operadores de posicionamiento y texto dentro del bloque BT..ET
      const opRe =
        /([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+Tm|([-0-9.]+)\s+([-0-9.]+)\s+TD|([-0-9.]+)\s+([-0-9.]+)\s+Td|([-0-9.]+)\s+TL|\/[A-Za-z0-9_.-]+\s+([-0-9.]+)\s+Tf|T\*|(\[(?:\\.|[^\]])*\])\s*TJ|((?:\((?:\\.|[^()\\])*\)|<[0-9A-Fa-f\s]+>))\s*Tj|((?:\((?:\\.|[^()\\])*\)|<[0-9A-Fa-f\s]+>))\s*'/g;

      let om;
      while ((om = opRe.exec(block)) !== null) {
        if (om[5] !== undefined && om[6] !== undefined) {
          // Tm
          curX = parseFloat(om[5]) || 0;
          curY = parseFloat(om[6]) || 0;
          lineStartX = curX;
        } else if (om[7] !== undefined && om[8] !== undefined) {
          // TD
          const tx = parseFloat(om[7]) || 0;
          const ty = parseFloat(om[8]) || 0;
          leadingY = -ty;
          lineStartX += tx;
          curX = lineStartX;
          curY += ty;
        } else if (om[9] !== undefined && om[10] !== undefined) {
          // Td
          const tx = parseFloat(om[9]) || 0;
          const ty = parseFloat(om[10]) || 0;
          lineStartX += tx;
          curX = lineStartX;
          curY += ty;
        } else if (om[11] !== undefined) {
          // TL
          leadingY = parseFloat(om[11]) || leadingY;
        } else if (om[12] !== undefined) {
          // Tf
          const fs = parseFloat(om[12]);
          if (fs > 0 && fs < 72) fontSize = fs;
        } else if (om[0] === 'T*') {
          curX = lineStartX;
          curY -= leadingY;
        } else if (om[13] !== undefined || om[14] !== undefined || om[15] !== undefined) {
          if (om[15] !== undefined) {
            curX = lineStartX;
            curY -= leadingY;
          }
          const rawArg = om[13] ?? om[14] ?? om[15];
          const text = parsePdfTextShowArgs(rawArg);
          const charW = Math.max(fontSize * 0.55, 3.8);
          const estWidth = Math.max(text.length * charW, 4);
          if (text.trim()) {
            positionedItems.push({
              x: curX,
              y: curY,
              width: estWidth,
              str: text,
            });
          }
          curX += estWidth;
        }
      }
    }

    if (positionedItems.length > 0) {
      pagesItems.push(positionedItems);
    }

    pos = endIdx + 9;
  }

  return pagesItems;
}

/**
 * Convierte los elementos posicionados (x, y) de todas las páginas del PDF
 * en una tabla AOA unificada con columnas:
 * ['Route', 'C9', 'CA', 'F1', 'P1', 'P5', 'F5', 'F3', 'RE', 'CH', 'FV', 'CN', 'EV', 'PO']
 */
function buildAoaFromPositionedItems(pagesItems) {
  const columns = ['Route', 'C9', 'CA', 'F1', 'P1', 'P5', 'F5', 'F3', 'RE', 'CH', 'FV', 'CN', 'EV', 'PO'];
  const parsedRows = [];
  let persistedColRanges = null;
  let persistedIgnoreRanges = [];
  let lastRouteForContinuation = null;

  const allPreparedPages = [];

  for (const pageItems of pagesItems) {
    // Agrupa por coordenada Y con tolerancia de ±2.5 pt para alinear renglones de la tabla
    const sortedByY = [...pageItems].sort((a, b) => b.y - a.y || a.x - b.x);
    const yBuckets = [];

    for (const it of sortedByY) {
      const rawStr = String(it.str || '');
      if (!rawStr.trim()) continue;
      let bucket = yBuckets.find((b) => Math.abs(b.y - it.y) <= 4.0);
      if (!bucket) {
        bucket = { y: it.y, items: [] };
        yBuckets.push(bucket);
      }
      bucket.items.push(it);
    }

    const lines = yBuckets.map((bucket) => {
      const tokens = [];
      for (const it of bucket.items) {
        const rawStr = String(it.str || '');
        const totalLen = Math.max(rawStr.length, 1);
        const totalWidth = it.width && it.width > 0 ? it.width : totalLen * 4.6;
        const charW = totalWidth / totalLen;

        const regex = /\S+/g;
        let m;
        while ((m = regex.exec(rawStr)) !== null) {
          const tok = m[0];
          const tokStartX = it.x + m.index * charW;
          const tokWidth = tok.length * charW;
          tokens.push({
            x: tokStartX,
            centerX: tokStartX + tokWidth / 2,
            rightX: tokStartX + tokWidth,
            str: tok,
          });
        }
      }
      return tokens.sort((a, b) => a.x - b.x);
    });

    allPreparedPages.push(lines);
  }

  for (const lines of allPreparedPages) {
    // 1. Detecta fila de encabezados en la página (Route + zonas como C9, CA, F1/P1, P5, F3, RE, CH, etc.)
    let headerCols = null;
    let ignoreCols = [];

    for (const ln of lines) {
      const found = {};
      const ignored = [];
      for (const t of ln) {
        const up = normalizeZoneColName(t.str);
        if ((up === 'ROUTE' || up === 'RUTA') && !found.ROUTE) {
          found.ROUTE = t;
        } else if (ALL_ZONE_TOKENS.has(up) && !found[up]) {
          found[up] = t;
        } else if (
          up === 'T/D' ||
          up === 'TD' ||
          up === 'DEST' ||
          up === 'RETEK' ||
          up === 'STORE' ||
          up === 'DISTROS' ||
          up === 'CREATION' ||
          up === 'DATE'
        ) {
          ignored.push(t);
        }
      }
      const zoneCount = Object.keys(found).filter((k) => k !== 'ROUTE').length;
      if (found.ROUTE && zoneCount >= 2) {
        headerCols = found;
        ignoreCols = ignored;
        break;
      }
    }

    if (headerCols) {
      // Construye fronteras X usando tanto las columnas objetivo como las columnas a ignorar (T/D, Dest, Distros)
      const allMarkers = [
        ...Object.entries(headerCols).map(([name, tok]) => ({
          name,
          isZoneOrRoute: true,
          x: tok.x,
          centerX: tok.centerX,
          rightX: tok.rightX,
        })),
        ...ignoreCols.map((tok) => ({
          name: `IGNORE_${tok.str}`,
          isZoneOrRoute: false,
          x: tok.x,
          centerX: tok.centerX,
          rightX: tok.rightX,
        })),
      ].sort((a, b) => a.centerX - b.centerX);

      const computedRanges = allMarkers.map((h, idx) => {
        const prev = allMarkers[idx - 1];
        const next = allMarkers[idx + 1];
        const leftBound = prev ? (prev.centerX + h.centerX) / 2 : h.x - 40;
        const rightBound = next ? (h.centerX + next.centerX) / 2 : h.rightX + 40;
        return { ...h, leftBound, rightBound };
      });

      persistedColRanges = computedRanges.filter((r) => r.isZoneOrRoute);
      persistedIgnoreRanges = computedRanges.filter((r) => !r.isZoneOrRoute);
    }

    if (!persistedColRanges) continue;

    const routeRange = persistedColRanges.find((r) => r.name === 'ROUTE') || null;
    const zoneRanges = persistedColRanges.filter((r) => r.name !== 'ROUTE');

    for (const ln of lines) {
      if (!ln || ln.length === 0) continue;

      // Descarta fila de encabezados o fila final de Total:
      const lineJoinedUpper = ln.map((t) => t.str.toUpperCase()).join(' ');
      if (
        lineJoinedUpper.includes('ZONE INQUIRY') ||
        lineJoinedUpper.includes('CREATION DATE') ||
        /\bTOTAL\s*:?/.test(lineJoinedUpper) ||
        /\bSUBTOTAL\b/.test(lineJoinedUpper)
      ) {
        continue;
      }

      // Busca token de Route dentro de la columna Route
      let routeTok = null;
      if (routeRange) {
        routeTok =
          ln.find(
            (t) =>
              isRouteToken(t.str) &&
              t.centerX >= routeRange.leftBound - 12 &&
              t.centerX <= routeRange.rightBound + 12
          ) || null;
      }

      const lineNumsByCol = {
        C9: 0, CA: 0, F1: 0, P1: 0, P5: 0, F5: 0, F3: 0, RE: 0, CH: 0, FV: 0, CN: 0, EV: 0, PO: 0,
      };
      let foundAnyNumOnLine = false;

      for (const t of ln) {
        if (routeTok && t === routeTok) continue;
        const up = t.str.toUpperCase();
        if (DATE_STR_RE.test(up) || DISTRO_RE.test(up)) continue;

        // Ignora valores que caigan dentro de T/D, Dest o Distros
        const inIgnoredCol = persistedIgnoreRanges.some(
          (ir) => t.centerX >= ir.leftBound && t.centerX <= ir.rightBound
        );
        if (inIgnoredCol) continue;

        const cleanedNum = t.str.replace(/,/g, '');
        if (!/^[-+]?\d+(\.\d+)?$/.test(cleanedNum)) continue;
        const val = parseFloat(cleanedNum);
        if (!Number.isFinite(val)) continue;

        // Asigna el número a la zona cuya banda X contenga su centro o borde derecho
        let matchedRange =
          zoneRanges.find(
            (r) =>
              (t.centerX >= r.leftBound && t.centerX <= r.rightBound) ||
              (t.rightX >= r.leftBound && t.rightX <= r.rightBound)
          ) || null;

        // Si cae ligeramente fuera del borde por alineación derecha, busca la zona más cercana dentro de 28 pt
        if (!matchedRange && zoneRanges.length > 0) {
          let best = null;
          let bestDist = Infinity;
          for (const r of zoneRanges) {
            const dist = Math.min(Math.abs(t.centerX - r.centerX), Math.abs(t.rightX - r.centerX));
            if (dist < bestDist) {
              bestDist = dist;
              best = r;
            }
          }
          if (best && bestDist <= 28) matchedRange = best;
        }

        if (matchedRange && lineNumsByCol[matchedRange.name] !== undefined) {
          lineNumsByCol[matchedRange.name] += val;
          foundAnyNumOnLine = true;
        }
      }

      if (routeTok) {
        const ruta = routeTok.str.toUpperCase().replace(/\s+/g, '');
        lastRouteForContinuation = ruta;
        parsedRows.push([
          ruta,
          lineNumsByCol.C9,
          lineNumsByCol.CA,
          lineNumsByCol.F1,
          lineNumsByCol.P1,
          lineNumsByCol.P5,
          lineNumsByCol.F5,
          lineNumsByCol.F3,
          lineNumsByCol.RE,
          lineNumsByCol.CH,
          lineNumsByCol.FV,
          lineNumsByCol.CN,
          lineNumsByCol.EV,
          lineNumsByCol.PO,
        ]);
      } else if (foundAnyNumOnLine && lastRouteForContinuation) {
        // Fila agrupada perteneciente a la ruta anterior (sin repetir el código de ruta)
        parsedRows.push([
          lastRouteForContinuation,
          lineNumsByCol.C9,
          lineNumsByCol.CA,
          lineNumsByCol.F1,
          lineNumsByCol.P1,
          lineNumsByCol.P5,
          lineNumsByCol.F5,
          lineNumsByCol.F3,
          lineNumsByCol.RE,
          lineNumsByCol.CH,
          lineNumsByCol.FV,
          lineNumsByCol.CN,
          lineNumsByCol.EV,
          lineNumsByCol.PO,
        ]);
      }
    }
  }

  if (parsedRows.length === 0) return null;
  return [columns, ...parsedRows];
}

async function extractUnifiedAoaFromPdf(arrayBuffer) {
  const pagesItems = await extractPdfContentStreamsText(arrayBuffer);
  const structured = buildAoaFromPositionedItems(pagesItems);
  if (structured && structured.length > 1) {
    return structured;
  }
  throw new Error(
    'No se pudieron extraer las filas de rutas y zonas del PDF ZONE INQUIRY. Verifica que sea el reporte tabular de RDM y no una imagen escaneada.'
  );
}

function extractUnifiedAoaFromExcel(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('No se encontró ninguna hoja válida en el archivo Excel.');
  }

  const sheetsToScan = wb.Sheets['PEGAR INFO']
    ? [wb.Sheets['PEGAR INFO']]
    : wb.SheetNames.map((name) => wb.Sheets[name]).filter(Boolean);

  const combinedAoa = [];
  let sharedHeader = null;

  for (const ws of sheetsToScan) {
    const sheetAoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    if (!sheetAoa || sheetAoa.length === 0) continue;
    try {
      const parsedCols = findHeaderAndCols(sheetAoa);
      if (!sharedHeader) {
        sharedHeader = parsedCols;
        combinedAoa.push(...sheetAoa);
      } else {
        // Hojas siguientes cortadas: toma solo las filas posteriores a su encabezado
        combinedAoa.push(...sheetAoa.slice(parsedCols.headerRowIdx + 1));
      }
    } catch {
      if (sharedHeader) {
        combinedAoa.push(...sheetAoa);
      }
    }
  }

  return combinedAoa;
}

export default function PlanProduccionBuilderTab() {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [sourceFormat, setSourceFormat] = useState(''); // 'PDF' | 'EXCEL'
  const [error, setError] = useState('');
  const [planRows, setPlanRows] = useState([]);
  const [dragRowId, setDragRowId] = useState(null);
  const [dragOverRowId, setDragOverRowId] = useState(null);
  const [customOrderActive, setCustomOrderActive] = useState(false);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [colFilters, setColFilters] = useState({
    ruta: '',
    cajas: '',
    secos: '',
    refri: '',
  });

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      const buffer = await file.arrayBuffer();
      const isPdf =
        file.type === 'application/pdf' || String(file.name || '').toLowerCase().endsWith('.pdf');

      // Ambos formatos producen la misma estructura tabular unificada (AOA)
      const unifiedAoa = isPdf
        ? await extractUnifiedAoaFromPdf(buffer)
        : extractUnifiedAoaFromExcel(buffer);

      if (!unifiedAoa || unifiedAoa.length === 0) {
        throw new Error('El archivo no contiene datos tabulares válidos.');
      }

      const sortedRows = consolidateUnifiedAoaToPlan(unifiedAoa);
      if (sortedRows.length === 0) {
        throw new Error('No se encontraron rutas válidas debajo del encabezado Route.');
      }

      setPlanRows(sortedRows);
      setColFilters({ ruta: '', cajas: '', secos: '', refri: '' });
      setFileName(file.name);
      setSourceFormat(isPdf ? 'PDF ZONE INQUIRY' : 'Excel');
    } catch (err) {
      setError(err?.message || 'Error al procesar el archivo.');
    }
  };

  const handleClearAll = () => {
    setPlanRows([]);
    setFileName('');
    setSourceFormat('');
    setError('');
    setCustomOrderActive(false);
    setDragRowId(null);
    setDragOverRowId(null);
    setSearch('');
    setColFilters({ ruta: '', cajas: '', secos: '', refri: '' });
  };

  const clearAllFilters = () => {
    setSearch('');
    setColFilters({ ruta: '', cajas: '', secos: '', refri: '' });
  };

  const moveRowBetween = (sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setPlanRows((prev) => {
      const srcIdx = prev.findIndex((r) => r.id === sourceId);
      const tgtIdx = prev.findIndex((r) => r.id === targetId);
      if (srcIdx === -1 || tgtIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(srcIdx, 1);
      next.splice(tgtIdx, 0, moved);
      return next;
    });
    setCustomOrderActive(true);
  };

  const nudgeRow = (rowId, delta) => {
    setPlanRows((prev) => {
      const idx = prev.findIndex((r) => r.id === rowId);
      if (idx === -1) return prev;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setCustomOrderActive(true);
  };

  const handleResetAlphabeticalOrder = () => {
    setPlanRows((prev) =>
      [...prev].sort((a, b) => a.ruta.localeCompare(b.ruta, 'es', { numeric: true }))
    );
    setCustomOrderActive(false);
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const baseList = customOrderActive
      ? planRows
      : [...planRows].sort((a, b) => a.ruta.localeCompare(b.ruta, 'es', { numeric: true }));
    return baseList.filter((row) => {
      if (q) {
        const matchGlobal =
          row.ruta.toLowerCase().includes(q) ||
          String(row.cajas).toLowerCase().includes(q) ||
          String(row.secos).toLowerCase().includes(q) ||
          String(row.refri).toLowerCase().includes(q);
        if (!matchGlobal) return false;
      }
      if (colFilters.ruta && !row.ruta.toLowerCase().includes(colFilters.ruta.toLowerCase())) {
        return false;
      }
      if (colFilters.cajas && !String(row.cajas).includes(colFilters.cajas)) {
        return false;
      }
      if (colFilters.secos && !String(row.secos).includes(colFilters.secos)) {
        return false;
      }
      if (colFilters.refri && !String(row.refri).includes(colFilters.refri)) {
        return false;
      }
      return true;
    });
  }, [planRows, search, colFilters, customOrderActive]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        cajas: acc.cajas + (Number(r.cajas) || 0),
        secos: acc.secos + (Number(r.secos) || 0),
        refri: acc.refri + (Number(r.refri) || 0),
      }),
      { cajas: 0, secos: 0, refri: 0 }
    );
  }, [filteredRows]);

  const hasActiveFilters =
    search.trim() !== '' || Object.values(colFilters).some((v) => v.trim() !== '');

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    const rowsToExport = filteredRows.map((r) => ({
      RUTA: r.ruta,
      CAJAS: r.cajas,
      SECOS: r.secos,
      REFRI: r.refri,
    }));
    rowsToExport.push({
      RUTA: 'TOTAL GENERAL',
      CAJAS: totals.cajas,
      SECOS: totals.secos,
      REFRI: totals.refri,
    });
    const ws = XLSX.utils.json_to_sheet(rowsToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Avance de produccion');
    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Avance_de_produccion_${today}.xlsx`);
  };

  return (
    <div className="space-y-5">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv,.pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            handleFile(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Factory className="w-4 h-4 text-oxxoYellow" />
            <span>PLAN DE PRODUCCION</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border transition ${
                showFilters
                  ? 'bg-oxxoYellow text-slate-900 border-oxxoYellow'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/40'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filtros
            </button>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 bg-white text-oxxoRed hover:bg-red-50 text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Cargar PDF o Excel
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel
            </button>

            {customOrderActive && (
              <button
                type="button"
                onClick={handleResetAlphabeticalOrder}
                title="Restaurar orden original por ruta"
                className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/40 text-xs font-bold px-3 py-2 rounded-lg transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Orden original
              </button>
            )}

            {planRows.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-bold px-3 py-2 rounded-lg transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Borrar
              </button>
            )}
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Rutas: <strong className="text-oxxoYellow">{filteredRows.length}</strong> de{' '}
              {planRows.length}
            </span>
            {sourceFormat && (
              <span className="px-2 py-0.5 rounded bg-white/10 text-oxxoYellow font-bold text-[11px]">
                {sourceFormat}
              </span>
            )}
            {fileName && <span className="text-slate-300">{fileName}</span>}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-white underline font-semibold"
              >
                <XCircle className="w-3.5 h-3.5" />
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ruta..."
              className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-oxxoRed" />
          <div>
            <p className="font-semibold">Error</p>
            <p>{error}</p>
          </div>
        </div>
      )}

      {planRows.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-xl p-10 text-center transition ${
              dragging
                ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/70 hover:border-oxxoRed'
            }`}
          >
            <div className="mx-auto w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/70 text-oxxoRed flex items-center justify-center mb-4">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Crear plan de producción
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-xl mx-auto">
              Sube directamente el <strong>PDF ZONE INQUIRY</strong> descargado de RDM o el{' '}
              <strong>Excel (.xlsx)</strong> procesado con Able2Extract. Ambos se consolidan automáticamente por ruta y zona.
            </p>
            <div>
              <button
                type="button"
                className="mt-5 inline-flex items-center gap-2 bg-oxxoRed hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Seleccionar PDF o Excel
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex justify-center">
          <div className="w-fit max-w-full bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto max-h-[68vh]">
              <table className="w-auto table-auto text-center border-collapse text-xs">
                <thead className="bg-oxxoDark text-white sticky top-0 z-10 select-none">
                  <tr>
                    <th className="py-2.5 px-2 font-bold whitespace-nowrap" title="Arrastra o mueve renglones">
                      ORDEN
                    </th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">RUTA</th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">CAJAS</th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">SECOS</th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">REFRI</th>
                  </tr>
                  {showFilters && (
                    <tr className="bg-slate-800 border-t border-slate-600">
                      <th className="p-1.5"></th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.ruta}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, ruta: e.target.value }))
                          }
                          placeholder="Ruta..."
                          className="w-24 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.cajas}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, cajas: e.target.value }))
                          }
                          placeholder="Cajas..."
                          className="w-20 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.secos}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, secos: e.target.value }))
                          }
                          placeholder="Secos..."
                          className="w-20 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.refri}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, refri: e.target.value }))
                          }
                          placeholder="Refri..."
                          className="w-20 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                    </tr>
                  )}
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-6 text-center text-slate-400">
                        Sin registros que coincidan con los filtros.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, rIdx) => {
                      const isOver = dragOverRowId === row.id && dragRowId !== row.id;
                      return (
                        <tr
                          key={row.id}
                          draggable
                          onDragStart={(e) => {
                            setDragRowId(row.id);
                            setDragOverRowId(row.id);
                            if (e.dataTransfer) {
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', row.id);
                            }
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverRowId !== row.id) setDragOverRowId(row.id);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const srcId =
                              dragRowId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
                            moveRowBetween(srcId, row.id);
                            setDragRowId(null);
                            setDragOverRowId(null);
                          }}
                          onDragEnd={() => {
                            setDragRowId(null);
                            setDragOverRowId(null);
                          }}
                          className={`transition-colors ${
                            isOver
                              ? 'border-t-2 border-oxxoRed bg-amber-50/80 dark:bg-amber-950/30'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <td className="py-1.5 px-2 whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5 text-slate-400">
                              <span
                                title="Arrastrar renglón"
                                className="cursor-grab active:cursor-grabbing p-0.5 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                              <button
                                type="button"
                                onClick={() => nudgeRow(row.id, -1)}
                                disabled={rIdx === 0}
                                title="Subir renglón"
                                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => nudgeRow(row.id, 1)}
                                disabled={rIdx === filteredRows.length - 1}
                                title="Bajar renglón"
                                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-4 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {row.ruta}
                          </td>
                          <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.cajas.toLocaleString('es-MX')}
                          </td>
                          <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.secos.toLocaleString('es-MX')}
                          </td>
                          <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.refri.toLocaleString('es-MX')}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>

                {filteredRows.length > 0 && (
                  <tfoot className="bg-oxxoRed text-white font-extrabold border-t-2 border-slate-300 dark:border-slate-700">
                    <tr>
                      <td className="py-2.5 px-2 whitespace-nowrap"></td>
                      <td className="py-2.5 px-4 whitespace-nowrap">TOTAL GENERAL</td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {totals.cajas.toLocaleString('es-MX')}
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {totals.secos.toLocaleString('es-MX')}
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {totals.refri.toLocaleString('es-MX')}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
