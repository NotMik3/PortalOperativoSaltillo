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

const ROUTE_CODE_RE = /^(?:[A-Z]{1,8}[-_ ]?[A-Z0-9]{0,8}|[0-9]{1,4}[-_ ]?[A-Z]{1,6}[A-Z0-9]{0,4}|[A-Z]{1,4}[0-9]{1,5})$/;
const NON_ROUTE_WORDS = new Set([
  'ZONE', 'INQUIRY', 'FECHA', 'CONSULTA', 'FROM', 'TSP', 'TSF', 'LINEA', 'DE',
  'SURTIDO', 'TOTAL', 'ROUTE', 'RUTA', 'CREATION', 'DATE', 'DEST', 'DISTROS',
  'RETEK', 'STORE', 'TIENDA', 'FOLIO', 'PAGINA', 'PAGE', 'HOJA', 'HORA', 'TIME',
  'CA', 'F1', 'F5', 'F3', 'RE', 'CH', 'FV', 'C9', 'EC', 'CC', 'CE', 'P1',
  'PV', 'CN', 'EV', 'PO', 'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC', 'ENE', 'ABR', 'AGO', 'DIC',
]);

function isRouteToken(rawStr) {
  const up = String(rawStr || '').trim().toUpperCase();
  if (!up || up.length < 2 || up.length > 14) return false;
  if (NON_ROUTE_WORDS.has(up)) return false;
  if (DATE_STR_RE.test(up) || DISTRO_RE.test(up)) return false;
  if (/^[-+]?\d+(?:[.,]\d+)?$/.test(up)) return false;
  return ROUTE_CODE_RE.test(up);
}
const DATE_STR_RE = /^\d{1,2}-[A-Z]{3}-\d{2}$/i;
const DISTRO_RE = /^\d{8,12}$/;

function findHeaderAndCols(rows) {
  let headerRowIdx = -1;
  let colRouteIdx = -1;

  for (let r = 0; r < Math.min(rows.length, 25); r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length; c++) {
      if (String(row[c] ?? '').trim().toUpperCase() === 'ROUTE') {
        headerRowIdx = r;
        colRouteIdx = c;
        break;
      }
    }
    if (headerRowIdx !== -1) break;
  }

  if (headerRowIdx === -1 || colRouteIdx === -1) {
    throw new Error("No se encontró el encabezado 'Route'.");
  }

  const headerRow = rows[headerRowIdx] || [];
  const colIndexByName = {};
  for (let c = 0; c < headerRow.length; c++) {
    const key = String(headerRow[c] ?? '').trim().toUpperCase();
    if (key && colIndexByName[key] === undefined) {
      colIndexByName[key] = c;
    }
  }

  
  const required = ['CA', 'F1', 'F3', 'RE', 'CH'];
  const missing = required.filter((k) => colIndexByName[k] === undefined);
  if (missing.length > 0) {
    throw new Error(`Faltan columnas requeridas: ${missing.join(', ')}.`);
  }

  if (colIndexByName.F5 === undefined) {
    colIndexByName.F5 = colIndexByName.F3;
  }

  return { headerRowIdx, colRouteIdx, colIndexByName };
}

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

async function extractPdfContentStreamsText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const rawStr = new TextDecoder('latin1').decode(bytes);
  const pagesLines = [];

  let pos = 0;
  while (pos < rawStr.length) {
    const streamIdx = rawStr.indexOf('stream', pos);
    if (streamIdx === -1) break;
    let dataStart = streamIdx + 6;
    if (rawStr[dataStart] === '\r' && rawStr[dataStart + 1] === '\n') dataStart += 2;
    else if (rawStr[dataStart] === '\n' || rawStr[dataStart] === '\r') dataStart += 1;

    const endIdx = rawStr.indexOf('endstream', dataStart);
    if (endIdx === -1) break;

    const dictLookback = rawStr.slice(Math.max(0, streamIdx - 300), streamIdx);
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

    // Extrae operadores de texto PDF con coordenadas Tm / Td / Tj / TJ
    const positionedItems = [];
    let curX = 0;
    let curY = 0;
    const btBlocks = contentStr.match(/BT[\s\S]*?ET/g) || [];
    for (const block of btBlocks) {
      const ops = block.split(/\r?\n/);
      for (const op of ops) {
        const tmMatch = op.match(/([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+Tm/);
        if (tmMatch) {
          curX = parseFloat(tmMatch[5]) || 0;
          curY = parseFloat(tmMatch[6]) || 0;
        }
        const tdMatch = op.match(/([-0-9.]+)\s+([-0-9.]+)\s+T[dD]/);
        if (tdMatch) {
          curX += parseFloat(tdMatch[1]) || 0;
          curY += parseFloat(tdMatch[2]) || 0;
        }
        const tjArrMatch = op.match(/\[([\s\S]*?)\]\s*TJ/);
        if (tjArrMatch) {
          const parts = [];
          const inner = tjArrMatch[1];
          const segRe = /\(([^()\\]|\\.)*\)/g;
          let sm;
          while ((sm = segRe.exec(inner)) !== null) {
            parts.push(sm[1].replace(/\\([()\\])/g, '$1'));
          }
          const joinedTj = parts.join('');
          if (joinedTj.trim()) {
            positionedItems.push({
              x: curX,
              y: curY,
              width: Math.max(joinedTj.length * 5, 10),
              str: joinedTj,
            });
          }
        } else {
          const strMatches = op.match(/\(([^()\\]|\\.)*\)/g) || [];
          if (strMatches.length > 0) {
            const joined = strMatches
              .map((m) => m.slice(1, -1).replace(/\\([()\\])/g, '$1'))
              .join('');
            if (joined.trim()) {
              positionedItems.push({
                x: curX,
                y: curY,
                width: Math.max(joined.length * 5, 10),
                str: joined,
              });
            }
          }
        }
      }
    }

    if (positionedItems.length > 0) {
      pagesLines.push(positionedItems);
    }

    pos = endIdx + 9;
  }

  return pagesLines;
}

function buildAoaFromPositionedItems(pagesItems) {
  const columns = ['Route', 'CA', 'F1', 'F5', 'F3', 'RE', 'CH'];
  const parsedRows = [];
  let persistedColRanges = null;
  let persistedRetekRange = null;
  let lastRouteForContinuation = null;

  const allPreparedPages = [];

  for (const pageItems of pagesItems) {
    const linesMap = new Map();
    for (const it of pageItems) {
      const rawStr = String(it.str || '');
      if (!rawStr.trim()) continue;
      const totalLen = Math.max(rawStr.length, 1);
      const totalWidth = it.width && it.width > 0 ? it.width : totalLen * 5.2;
      const charW = totalWidth / totalLen;

      const regex = /\S+/g;
      let m;
      while ((m = regex.exec(rawStr)) !== null) {
        const tok = m[0];
        const tokStartX = it.x + m.index * charW;
        const tokWidth = tok.length * charW;
        const tokCenterX = tokStartX + tokWidth / 2;
        const tokRightX = tokStartX + tokWidth;
        const yKey = Math.round(it.y / 4) * 4;
        if (!linesMap.has(yKey)) linesMap.set(yKey, []);
        linesMap.get(yKey).push({
          x: tokStartX,
          centerX: tokCenterX,
          rightX: tokRightX,
          str: tok,
        });
      }
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) => linesMap.get(y).sort((a, b) => a.x - b.x));
    allPreparedPages.push(lines);
  }

  // Si ninguna página tiene encabezado explícito, infiere posiciones X de columnas desde filas con ruta y números
  const hasExplicitHeaderAnywhere = allPreparedPages.some((lines) =>
    lines.some((ln) => {
      const ups = new Set(ln.map((t) => t.str.toUpperCase()));
      const hasRt = ups.has('ROUTE') || ups.has('RUTA');
      const zoneHits = ['CA', 'F1', 'F5', 'F3', 'RE', 'CH'].filter((z) => ups.has(z)).length;
      return hasRt && zoneHits >= 2;
    })
  );

  let inferredRanges = null;
  if (!hasExplicitHeaderAnywhere) {
    const sampleDataLines = [];
    for (const lines of allPreparedPages) {
      for (const ln of lines) {
        const rt = ln.find((t) => isRouteToken(t.str));
        const nums = ln.filter((t) => {
          if (t === rt) return false;
          const up = t.str.toUpperCase();
          if (DATE_STR_RE.test(up) || DISTRO_RE.test(up)) return false;
          return /^[-+]?\d+(?:,\d{3})*(?:\.\d+)?$/.test(t.str);
        });
        if (rt && nums.length >= 1) {
          sampleDataLines.push({ rt, nums });
        }
      }
    }
    if (sampleDataLines.length > 0) {
      const sortedNums = sampleDataLines[0].nums.slice().sort((a, b) => a.centerX - b.centerX);
      const zoneNames = ['CA', 'F1', 'F5', 'F3', 'RE', 'CH'];
      const ordered = [
        { name: 'ROUTE', x: sampleDataLines[0].rt.x, centerX: sampleDataLines[0].rt.centerX, rightX: sampleDataLines[0].rt.rightX },
        ...sortedNums.slice(0, zoneNames.length).map((n, i) => ({
          name: zoneNames[i],
          x: n.x,
          centerX: n.centerX,
          rightX: n.rightX,
        })),
      ].sort((a, b) => a.centerX - b.centerX);

      inferredRanges = ordered.map((h, idx) => {
        const prev = ordered[idx - 1];
        const next = ordered[idx + 1];
        const leftBound = prev ? (prev.centerX + h.centerX) / 2 : h.x - 50;
        const rightBound = next ? (h.centerX + next.centerX) / 2 : h.rightX + 50;
        return { name: h.name, leftBound, rightBound, centerX: h.centerX };
      });
    }
  }

  for (const lines of allPreparedPages) {
    let headerCols = null;
    let retekHeaderTok = null;
    for (const ln of lines) {
      const found = {};
      let foundRetek = null;
      for (const t of ln) {
        const up = t.str.toUpperCase();
        if ((up === 'ROUTE' || up === 'RUTA') && !found.ROUTE) found.ROUTE = t;
        if ((up === 'RETEK' || up === 'STORE' || up === 'TIENDA') && !foundRetek) {
          foundRetek = t;
        }
        if (up === 'CA' && !found.CA) found.CA = t;
        if (up === 'F1' && !found.F1) found.F1 = t;
        if (up === 'F5' && !found.F5) found.F5 = t;
        if (up === 'F3' && !found.F3) found.F3 = t;
        if (up === 'RE' && !found.RE) found.RE = t;
        if (up === 'CH' && !found.CH) found.CH = t;
      }
      const zoneCount = ['CA', 'F1', 'F5', 'F3', 'RE', 'CH'].filter((k) => Boolean(found[k])).length;
      if (found.ROUTE && zoneCount >= 1) {
        headerCols = found;
        retekHeaderTok = foundRetek;
        break;
      }
    }

    if (headerCols) {
      const orderedHeaders = Object.entries(headerCols)
        .map(([name, tok]) => ({
          name,
          x: tok.x,
          centerX: tok.centerX,
          rightX: tok.rightX,
        }))
        .sort((a, b) => a.centerX - b.centerX);

      persistedColRanges = orderedHeaders.map((h, idx) => {
        const prev = orderedHeaders[idx - 1];
        const next = orderedHeaders[idx + 1];
        const leftBound = prev ? (prev.centerX + h.centerX) / 2 : h.x - 45;
        const rightBound = next ? (h.centerX + next.centerX) / 2 : h.rightX + 45;
        return { name: h.name, leftBound, rightBound, centerX: h.centerX };
      });

      if (retekHeaderTok) {
        persistedRetekRange = {
          leftBound: retekHeaderTok.x - 25,
          rightBound: retekHeaderTok.rightX + 25,
        };
      }
    }

    let colRanges = persistedColRanges || inferredRanges;
    if (!colRanges) {
      // Respaldo posicional si no hay encabezados ni muestras previas
      colRanges = [
        { name: 'ROUTE', leftBound: -9999, rightBound: 140, centerX: 50 },
        { name: 'CA', leftBound: 140, rightBound: 220, centerX: 180 },
        { name: 'F1', leftBound: 220, rightBound: 290, centerX: 255 },
        { name: 'F5', leftBound: 290, rightBound: 360, centerX: 325 },
        { name: 'F3', leftBound: 360, rightBound: 430, centerX: 395 },
        { name: 'RE', leftBound: 430, rightBound: 500, centerX: 465 },
        { name: 'CH', leftBound: 500, rightBound: 9999, centerX: 540 },
      ];
    }

    const routeRange = colRanges.find((r) => r.name === 'ROUTE') || null;

    for (const ln of lines) {
      let routeTok = null;
      if (routeRange) {
        routeTok =
          ln.find(
            (t) =>
              isRouteToken(t.str) &&
              t.centerX >= routeRange.leftBound - 25 &&
              t.centerX <= routeRange.rightBound + 25
          ) || null;
      }
      if (!routeTok) {
        routeTok =
          ln.find((t) => {
            if (!isRouteToken(t.str)) return false;
            if (
              persistedRetekRange &&
              t.centerX >= persistedRetekRange.leftBound &&
              t.centerX <= persistedRetekRange.rightBound
            ) {
              return false;
            }
            return true;
          }) || null;
      }

      const lineNumsByCol = { CA: 0, F1: 0, F5: 0, F3: 0, RE: 0, CH: 0 };
      let foundAnyNumOnLine = false;
      const numericTokens = [];

      for (const t of ln) {
        if (routeTok && t === routeTok) continue;
        const up = t.str.toUpperCase();
        if (DATE_STR_RE.test(up) || DISTRO_RE.test(up)) continue;

        if (
          persistedRetekRange &&
          t.centerX >= persistedRetekRange.leftBound &&
          t.centerX <= persistedRetekRange.rightBound
        ) {
          continue;
        }

        const cleanedNum = t.str.replace(/,/g, '');
        if (!/^[-+]?\d+(\.\d+)?$/.test(cleanedNum)) continue;
        const val = parseFloat(cleanedNum);
        if (!Number.isFinite(val)) continue;

        numericTokens.push({ ...t, val });
        foundAnyNumOnLine = true;

        const matchedRange =
          colRanges.find(
            (r) =>
              r.name !== 'ROUTE' &&
              ((t.centerX >= r.leftBound && t.centerX <= r.rightBound) ||
                (t.rightX >= r.leftBound && t.rightX <= r.rightBound))
          ) || null;

        if (matchedRange && lineNumsByCol[matchedRange.name] !== undefined) {
          lineNumsByCol[matchedRange.name] += val;
        }
      }

      // Si las columnas detectadas no cubrieron ningún número de la línea, reparte los números en orden de zonas
      const sumMappedZones = Object.values(lineNumsByCol).reduce((a, b) => a + b, 0);
      if (foundAnyNumOnLine && sumMappedZones === 0 && numericTokens.length > 0) {
        const zoneOrder = ['CA', 'F1', 'F5', 'F3', 'RE', 'CH'];
        numericTokens.slice(0, zoneOrder.length).forEach((nt, i) => {
          lineNumsByCol[zoneOrder[i]] += nt.val;
        });
      }

      if (routeTok) {
        const ruta = routeTok.str.toUpperCase().replace(/\s+/g, '');
        lastRouteForContinuation = ruta;
        if (foundAnyNumOnLine) {
          parsedRows.push([
            ruta,
            lineNumsByCol.CA,
            lineNumsByCol.F1,
            lineNumsByCol.F5,
            lineNumsByCol.F3,
            lineNumsByCol.RE,
            lineNumsByCol.CH,
          ]);
        }
      } else if (foundAnyNumOnLine) {
        const activeRoute = lastRouteForContinuation || 'RUTA';
        parsedRows.push([
          activeRoute,
          lineNumsByCol.CA,
          lineNumsByCol.F1,
          lineNumsByCol.F5,
          lineNumsByCol.F3,
          lineNumsByCol.RE,
          lineNumsByCol.CH,
        ]);
      }
    }
  }

  if (parsedRows.length === 0) return null;
  return [columns, ...parsedRows];
}

async function extractTextFromPdfBuffer(arrayBuffer) {
  let pagesItems = [];
  try {
    const pdfjsSpec = 'pdfjs-dist/legacy/build/pdf.mjs';
    const pdfjsLib = await import(/* @vite-ignore */ pdfjsSpec);
    if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '';
    }
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      disableWorker: true,
      useWorkerFetch: false,
      isEvalSupported: false,
    });
    const pdf = await loadingTask.promise;
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const items = (content.items || []).map((item) => ({
        x: item.transform?.[4] ?? 0,
        y: item.transform?.[5] ?? 0,
        width: item.width ?? 0,
        str: item.str || '',
      }));
      if (items.length > 0) pagesItems.push(items);
    }
  } catch {
    pagesItems = [];
  }

  if (pagesItems.length === 0) {
    pagesItems = await extractPdfContentStreamsText(arrayBuffer);
  }

  const structured = buildAoaFromPositionedItems(pagesItems);
  if (structured && structured.length > 1) {
    return structured;
  }

  throw new Error(
    'No se pudieron alinear las columnas Route, CA, F1, F5, F3, RE y CH en el PDF.'
  );
}

function numVal(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const cleaned = String(v ?? '').replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

// Agrupa y suma por ruta repetida (estilo tabla dinámica) y por zona: CAJAS, SECOS, REFRI
export default function PlanProduccionBuilderTab() {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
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

      let aoa = [];
      if (isPdf) {
        aoa = await extractTextFromPdfBuffer(buffer);
        if (!aoa || aoa.length === 0) {
          throw new Error(
            'No se pudo extraer texto tabular del PDF. Si el PDF es escaneado o una imagen, súbelo en Excel (.xlsx).'
          );
        }
      } else {
        const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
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
            // Si una hoja secundaria no repite encabezado pero tiene columnas en las mismas posiciones que la primera
            if (sharedHeader) {
              combinedAoa.push(...sheetAoa);
            }
          }
        }

        aoa = combinedAoa;
      }
      if (!aoa || aoa.length === 0) {
        throw new Error('La hoja no contiene datos.');
      }

      const { headerRowIdx, colRouteIdx, colIndexByName } = findHeaderAndCols(aoa);
      const cCA = colIndexByName.CA;
      const cF1 = colIndexByName.F1;
      const cF5 = colIndexByName.F5;
      const cF3 = colIndexByName.F3;
      const cCH = colIndexByName.CH;
      const cRE = colIndexByName.RE;

      const mapRutas = new Map();

      // Consolidación tipo tabla dinámica por columna Route:
      // Suma por cada ruta repetida su cantidad en cada zona (CAJAS, SECOS, REFRI)
      for (let r = headerRowIdx + 1; r < aoa.length; r++) {
        const row = aoa[r] || [];
        const rutaRaw = String(row[colRouteIdx] ?? '').trim();
        const rutaUpper = rutaRaw.toUpperCase().replace(/\s+/g, '');

        if (
          rutaUpper !== '' &&
          rutaUpper !== 'ROUTE' &&
          rutaUpper !== 'NAN' &&
          rutaUpper !== '0'
        ) {
          const valCajas = numVal(row[cCA]);
          const valSecos = numVal(row[cF1]) + numVal(row[cF5]) + numVal(row[cF3]);
          const valRefri = numVal(row[cRE]) + numVal(row[cCH]);

          const prevPivot = mapRutas.get(rutaUpper);
          if (!prevPivot) {
            mapRutas.set(rutaUpper, {
              ruta: rutaUpper,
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
      }

      const sortedRows = Array.from(mapRutas.values())
        .sort((a, b) => a.ruta.localeCompare(b.ruta, 'es', { numeric: true }))
        .map((item, idx) => ({
          id: `plan-${idx}-${item.ruta}`,
          ...item,
        }));

      if (sortedRows.length === 0) {
        throw new Error('No hay datos válidos debajo del encabezado de Route.');
      }

      setPlanRows(sortedRows);
      setColFilters({ ruta: '', cajas: '', secos: '', refri: '' });
      setFileName(file.name);
    } catch (err) {
      setError(err?.message || 'Error al procesar el archivo.');
    }
  };

  const handleClearAll = () => {
    setPlanRows([]);
    setFileName('');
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
              Cargar Excel / PDF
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

      <div className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 px-4 py-2.5 rounded-lg text-xs font-semibold">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <div>
          El método de carga por PDF aún no está listo. Para mejores resultados, sube tu EXCEL acomodado con Able2Extract.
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
              Sube tu PDF descargado de RDM de la pestaña route por zona, o sube tu EXCEL acomodado con Able2Extract.
            </p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-bold text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Aviso: El método por PDF aún no está listo; utiliza preferentemente el archivo EXCEL acomodado con Able2Extract.</span>
            </div>
            <div>
              <button
                type="button"
                className="mt-5 inline-flex items-center gap-2 bg-oxxoRed hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Seleccionar archivo (Excel o PDF)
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
