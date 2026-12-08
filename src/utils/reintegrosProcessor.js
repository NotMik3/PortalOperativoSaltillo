import * as XLSX from 'xlsx';

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\.0$/, '').trim();
}

function parseExcelDateToIso(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 20000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y) {
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${m}-${d}`;
    }
  }
  const str = String(val).trim();
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const latamMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (latamMatch) {
    return `${latamMatch[3]}-${latamMatch[2].padStart(2, '0')}-${latamMatch[1].padStart(2, '0')}`;
  }
  return str;
}

export function calcElapsedFromDate(fechaIso, horaStr = '') {
  if (!fechaIso) return { days: 0, hours: 0, label: 'Sin fecha' };
  const m = String(fechaIso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return { days: 0, hours: 0, label: 'Sin fecha' };
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (horaStr && String(horaStr).includes(':')) {
    const hm = String(horaStr).match(/(\d{1,2}):(\d{2})/);
    if (hm) dt.setHours(Number(hm[1]), Number(hm[2]), 0, 0);
  }
  const diffMs = Math.max(0, Date.now() - dt.getTime());
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (days > 0) {
    return { days, hours: totalHours, label: `${days}d ${remHours}h` };
  }
  return { days: 0, hours: totalHours, label: `${totalHours}h` };
}

export function parseReintegrosWorkbook(workbook) {
  const sheetName =
    workbook.SheetNames.find((n) => n.toLowerCase().includes('reintegr')) ||
    workbook.SheetNames?.[0];
  if (!sheetName) {
    throw new Error('El archivo Excel no contiene hojas válidas.');
  }
  const ws = workbook.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (!aoa || aoa.length < 2) {
    throw new Error('El archivo de tiendas por reintegrar no contiene filas.');
  }

  let headerIdx = 0;
  for (let r = 0; r < Math.min(aoa.length, 15); r++) {
    const row = aoa[r] || [];
    const joined = row.map((c) => cleanStr(c).toLowerCase()).join(' ');
    if (joined.includes('retek') || joined.includes('tienda') || joined.includes('cr')) {
      headerIdx = r;
      break;
    }
  }

  const headers = (aoa[headerIdx] || []).map((c) => cleanStr(c).toLowerCase());
  const retekCol = headers.findIndex((h) => h.includes('retek') || h === 'cr' || h.includes('clave'));
  const tiendaCol = headers.findIndex((h) => h.includes('tienda') || h.includes('nombre') || h.includes('sucursal'));
  const fechaCol = headers.findIndex((h) => h.includes('fecha') || h.includes('ingreso') || h.includes('aviso') || h.includes('cierre'));
  const horaCol = headers.findIndex((h) => h.includes('hora'));
  const motivoCol = headers.findIndex((h) => h.includes('motivo') || h.includes('razon') || h.includes('razón') || h.includes('causa'));
  const estatusCol = headers.findIndex((h) => h.includes('estatus') || h.includes('estado'));
  const respCol = headers.findIndex((h) => h.includes('resp') || h.includes('notific') || h.includes('usuario'));
  const comentCol = headers.findIndex((h) => h.includes('coment') || h.includes('obs') || h.includes('nota'));

  const rows = [];
  for (let r = headerIdx + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    if (row.every((c) => cleanStr(c) === '')) continue;

    const retek = cleanStr(retekCol !== -1 ? row[retekCol] : row[0]);
    const tienda = cleanStr(tiendaCol !== -1 ? row[tiendaCol] : row[1]);
    if (!retek && !tienda) continue;

    const fechaPendiente = parseExcelDateToIso(fechaCol !== -1 ? row[fechaCol] : row[2]);
    const horaPendiente = cleanStr(horaCol !== -1 ? row[horaCol] : '');
    const motivo = cleanStr(motivoCol !== -1 ? row[motivoCol] : '');
    const estatus = cleanStr(estatusCol !== -1 ? row[estatusCol] : '') || 'PENDIENTE';
    const responsable = cleanStr(respCol !== -1 ? row[respCol] : '');
    const comentario = cleanStr(comentCol !== -1 ? row[comentCol] : '');

    rows.push({
      id: `rein-${r}-${retek || tienda}`,
      retek,
      tienda,
      fechaPendiente,
      horaPendiente,
      motivo,
      estatus,
      responsable,
      comentario,
    });
  }

  return { rows };
}
