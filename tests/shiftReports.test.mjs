import assert from 'node:assert/strict';
import { splitRecordsByShift, buildShiftReports, summarizeShifts, mergeReports, withCommentsFrom, pickShiftReport, buildAccumulatedReports, getShiftDefs } from '../src/utils/shiftReports.js';
import { getShiftFromDate, DEFAULT_SHIFTS_CONFIG } from '../src/utils/shiftUtils.js';

// Mini versión de runLneAnalysis (misma forma de filas) para no depender de Excel
function analyze(records) {
  const make = (rows, uda) => { const m = new Map(); for (const r of rows) {
    const id = `${r.item}||${r.producto}||${r.pivote}||${r.paqexist}` + (uda ? `||${r.uda || ''}` : '');
    const u = r.usuario || 'Sin usuario';
    if (!m.has(id)) m.set(id, { id, item: r.item, producto: r.producto, pivote: r.pivote, paqexist: r.paqexist, usuario: u, users: [u], userLines: { [u]: 1 }, rawRecords: [{ usuario: u, lines: 1 }], ...(uda ? { uda: r.uda } : {}), sumaTotal: 1, comentario: '' });
    else { const e = m.get(id); e.sumaTotal++; e.userLines[u] = (e.userLines[u] || 0) + 1; e.rawRecords.push({ usuario: u, lines: 1 }); if (!e.users.includes(u)) e.users.push(u); } }
    return [...m.values()]; };
  const by = (p) => records.filter((r) => r.pivote.startsWith(p));
  return { piezas: make(by('P')), refri: make(by('R').map((r) => ({ ...r, uda: r.item === 'U1' ? 'UDA5' : '' })), true), cajas: make(by('C')) };
}
const rec = (hora, item, pivote, usuario) => ({ fecha: hora, item, producto: 'prod ' + item, pivote, paqexist: '1', usuario });
const cfg = { uda5: ['U1'] };
let n = 0; const ok = (m) => console.log(`  ✔ ${++n}. ${m}`);

// Archivo con los 3 turnos: 4 en el 1º (07-12h), 3 en el 2º (14-21h), 3 en el 3º (23:30 y 02:00 de madrugada)
const file = [
  rec('07:10', 'A1', 'P1', 'ana'), rec('08:00', 'A1', 'P1', 'beto'), rec('10:30', 'B2', 'C1', 'ana'), rec('12:59', 'R5', 'R1', 'carla'),
  rec('14:00', 'A1', 'P1', 'ana'), rec('18:45', 'C3', 'C2', 'dani'), rec('21:00', 'U1', 'R2', 'beto'),
  rec('23:30', 'B2', 'C1', 'eli'), rec('02:00', 'A1', 'P1', 'eli'), rec('05:59', 'D4', 'P3', 'eli'),
];
const split = splitRecordsByShift(file, DEFAULT_SHIFTS_CONFIG, '1er Turno');
assert.deepEqual(Object.fromEntries(Object.entries(split).map(([k, v]) => [k, v.length])), { '1er Turno': 4, '2do Turno': 3, '3er Turno': 3 });
ok('los registros se reparten por hora: 4 / 3 / 3 (el 3er turno cruza la medianoche)');

const sr = buildShiftReports(file, cfg, DEFAULT_SHIFTS_CONFIG, '1er Turno', analyze);
assert.deepEqual(Object.keys(sr).sort(), ['1er Turno', '2do Turno', '3er Turno']);
assert.equal(buildShiftReports(file.slice(0, 4), cfg, DEFAULT_SHIFTS_CONFIG, '1er Turno', analyze), null);
assert.equal(buildShiftReports([{ ...file[0], fecha: '' }], cfg, DEFAULT_SHIFTS_CONFIG, '1er Turno', analyze), null);
ok('un archivo de varios turnos genera 3 reportes; uno de un solo turno (o sin horas) no duplica datos');

const full = analyze(file);
const entry = { id: 'e1', uploadedAt: '2026-12-02T10:00:00Z', shift: getShiftFromDate(new Date(2026, 11, 2, 7, 10)), reports: full, shiftReports: sr };
const S = summarizeShifts([entry], DEFAULT_SHIFTS_CONFIG, cfg, 'e1');
assert.deepEqual(S.byShiftSummary.map((s) => s.lines), [4, 2, 3]);       // el turno 2 pierde 1 fila UDA (U1) -> 3 - 1
assert.equal(S.accumulated3Shifts, 9);
assert.equal(S.accumulated3Shifts, S.byShiftSummary.reduce((a, s) => a + s.lines, 0));
ok('líneas por turno 4 / 2 / 3 (excluye 1 fila UDA) y el acumulado es la suma = 9');
assert.deepEqual(S.byShiftSummary.map((s) => s.areaBreakdown), [
  { cajas: 1, piezas: 2, refri: 1 }, { cajas: 1, piezas: 1, refri: 0 }, { cajas: 1, piezas: 2, refri: 0 }]);
ok('el desglose por área (cajas/piezas/refri) de cada turno es correcto');

// Comentarios asignados en el reporte completo aparecen en el reporte de cada turno (antes llegaban vacíos)
const commented = { ...entry, reports: { ...full, piezas: full.piezas.map((r) => (r.item === 'A1' ? { ...r, comentario: 'Falta de producto' } : r)) } };
const S2 = summarizeShifts([commented], DEFAULT_SHIFTS_CONFIG, cfg, 'e1');
for (const s of S2.byShiftSummary) { const a1 = s.reports.piezas.find((r) => r.item === 'A1'); assert.equal(a1?.comentario, 'Falta de producto'); }
ok('los comentarios se conservan al ver un turno específico (esto vaciaba "Top usuarios / Ítems")');

// Acumulado: fusiona filas iguales de turnos distintos, con usuarios y conteos
const a1 = S2.accumulatedReport.piezas.find((r) => r.item === 'A1');
assert.equal(a1.sumaTotal, 4); assert.deepEqual(a1.userLines, { ana: 2, beto: 1, eli: 1 }); assert.equal(a1.rawRecords.length, 4); assert.equal(a1.comentario, 'Falta de producto');
ok('el acumulado suma el mismo ítem de los 3 turnos (A1: 4 líneas; ana 2, beto 1, eli 1)');

// Entradas viejas (sin shiftReports): se atribuyen a su turno; la más reciente por turno manda
const old1 = { id: 'o1', uploadedAt: '2026-12-02T08:00:00Z', shift: { id: '1er Turno', shortLabel: '1ER TURNO' }, reports: analyze(file.slice(0, 2)) };
const old2 = { id: 'o2', uploadedAt: '2026-12-02T16:00:00Z', shift: { id: '2do Turno', shortLabel: '2DO TURNO' }, reports: analyze(file.slice(4, 7)) };
const newer1 = { id: 'o3', uploadedAt: '2026-12-02T12:30:00Z', shift: { id: '1er Turno', shortLabel: '1ER TURNO' }, reports: analyze(file.slice(0, 4)) };
const S3 = summarizeShifts([old2, newer1, old1], DEFAULT_SHIFTS_CONFIG, cfg, null);
assert.deepEqual(S3.byShiftSummary.map((s) => s.lines), [4, 2, 0]); assert.equal(S3.accumulated3Shifts, 6);
ok('entradas sin desglose: gana la más reciente de cada turno (no se duplican) y los turnos vacíos cuentan 0');
const S4 = summarizeShifts([old2, newer1, old1], DEFAULT_SHIFTS_CONFIG, cfg, 'o1');
assert.equal(S4.byShiftSummary[0].lines, 2); ok('si estás viendo una carga concreta del historial, el turno muestra esa carga');

// Mismo resultado en cualquier dispositivo: sólo depende del historial (JSON viaja igual)
const viaJson = JSON.parse(JSON.stringify([entry]));
assert.deepEqual(summarizeShifts(viaJson, DEFAULT_SHIFTS_CONFIG, cfg, null).byShiftSummary.map((s) => s.lines), [4, 2, 3]);
ok('el resultado es idéntico tras viajar por JSON (otro dispositivo calcula lo mismo)');

// buildAccumulatedReports (pestaña Faltante > General): sin doble conteo
const accRep = buildAccumulatedReports([entry, old1], null, 'e1', DEFAULT_SHIFTS_CONFIG);
const total = (r) => ['piezas', 'refri', 'cajas'].reduce((s, a) => s + r[a].reduce((x, y) => x + y.sumaTotal, 0), 0);
assert.equal(total(accRep), 10); ok('Faltante > General suma 10 líneas (con UDA) sin contar dos veces la carga vieja del 1er turno');
assert.equal(buildAccumulatedReports([], full, null, DEFAULT_SHIFTS_CONFIG), full); ok('sin historial, usa el reporte en pantalla');
console.log(`\n${n} comprobaciones OK`);
