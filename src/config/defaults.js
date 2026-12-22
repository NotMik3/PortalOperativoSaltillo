// Valores por defecto y catálogos de la app (datos puros, sin React).

export const DEFAULT_CEDIS_LIST = ['Saltillo'];
export const DEFAULT_DASHBOARD_CARDS = {
  avance: true,
  surtidores: true,
  faltante: true,
  cerradas: true,
  aperturas: true,
  reintegros: true,
  canastillas: true,
  relevantes: true,
  productividadTop: true,
  calendario: true,
  wow: true,
  cerveza: true,
  topFne: true,
};
// Distribución compacta de 12 columnas pensada para verse completa en una sola pantalla o proyector
export const DEFAULT_DASHBOARD_LAYOUT = [
  { id: 'avance', span: 3, heightPx: 230, order: 0 },
  { id: 'surtidores', span: 3, heightPx: 230, order: 1 },
  { id: 'faltante', span: 3, heightPx: 230, order: 2 },
  { id: 'canastillas', span: 3, heightPx: 230, order: 3 },
  { id: 'productividadTop', span: 4, heightPx: 215, order: 4 },
  { id: 'calendario', span: 5, heightPx: 215, order: 5 },
  { id: 'wow', span: 3, heightPx: 215, order: 6 },
  { id: 'cerradas', span: 3, heightPx: 185, order: 7 },
  { id: 'aperturas', span: 3, heightPx: 185, order: 8 },
  { id: 'reintegros', span: 2, heightPx: 185, order: 9 },
  { id: 'cerveza', span: 2, heightPx: 185, order: 10 },
  { id: 'topFne', span: 2, heightPx: 185, order: 11 },
];
export const DEFAULT_PERSONALIZATION = {
  globalBlink: true,
  alertStyle: 'card',
  numberLocale: 'es-MX',
  timeFormat: '24h',
  rgbSpeedSec: 6,
  festivityId: 'auto',
  festivityEmojis: true,
  animateDashboardIcons: true,
  dashboardCards: DEFAULT_DASHBOARD_CARDS,
  dashboardLayout: DEFAULT_DASHBOARD_LAYOUT,
};
export const COLOR_PALETTES = [
  { id: 'obsidiana-pro', name: 'Obsidiana Pro (Minimalista)', swatchA: '#090D16', swatchB: '#38BDF8', swatchC: '#E2E8F0' },
  { id: 'oxxo-clasico', name: 'OXXO Clásico', swatchA: '#E30613', swatchB: '#FBB017', swatchC: '#FFFFFF' },
  { id: 'carmesi-intenso', name: 'Carmesí Intenso', swatchA: '#B5040E', swatchB: '#FBB017', swatchC: '#FFFFFF' },
  { id: 'mono-negro-blanco', name: 'Monocromático N/B', swatchA: '#0F172A', swatchB: '#64748B', swatchC: '#E2E8F0' },
  { id: 'mono-blanco-negro', name: 'Monocromático B/N', swatchA: '#F8FAFC', swatchB: '#94A3B8', swatchC: '#1E293B' },
  { id: 'oxxo-blur-animado', name: 'Animado Blur Personalizado', swatchA: '#E30613', swatchB: '#FBB017', swatchC: '#38BDF8' },
  { id: 'full-rgb-led', name: 'Full RGB · Luces LED Animadas', swatchA: '#FF004C', swatchB: '#00E676', swatchC: '#00B0FF' },
  { id: 'estaciones-mexico', name: 'Festividades (Con lluvia de emojis en movimiento)', swatchA: '#16A34A', swatchB: '#EA580C', swatchC: '#FACC15' },
];
export const DEFAULT_AVANCE_RULES = [
  { id: 'a1', area: 'TODAS', maxRemainingPct: 30, color: 'emerald', blink: true },
  { id: 'a2', area: 'TODAS', maxRemainingPct: 70, color: 'amber', blink: true },
  { id: 'a3', area: 'TODAS', maxRemainingPct: 100, color: 'red', blink: true },
];

export const WORK_AREAS = ['Cajas', 'Secos', 'Refri'];
export const TRIPULACION_SHIFTS = ['Tripulacion A', 'Tripulacion B', 'Tripulacion C'];
export const DEFAULT_SHIFT_CREWS = {
  '1er Turno': 'Tripulacion A',
  '2do Turno': 'Tripulacion B',
  '3er Turno': 'Tripulacion C',
};
export const DEFAULT_TEAMS_BY_AREA = {
  Cajas: ['Alimentacion', 'Surtido'],
  Secos: ['Alimentacion', 'Surtido', 'Consolidacion'],
  Refri: ['Alimentacion', 'Surtido'],
};
export const DEFAULT_STAFF = [
  { id: 'st-1', nombre: 'Carlos Mendoza', nomina: '10482', turno: 'Tripulacion A', area: 'Secos', equipo: 'Surtido', asistencia: 'ASISTIO', flexibilidad: '' },
  { id: 'st-2', nombre: 'Ana Torres', nomina: '10519', turno: 'Tripulacion A', area: 'Secos', equipo: 'Alimentacion', asistencia: 'ASISTIO', flexibilidad: 'Surtido' },
  { id: 'st-3', nombre: 'Luis Herrera', nomina: '10604', turno: 'Tripulacion B', area: 'Cajas', equipo: 'Surtido', asistencia: 'FALTA', flexibilidad: '' },
];

export const DEFAULT_WOW_CONFIG = {
  habitosRule: 'lv_t1_t2_ls_t1',
  agendaRule: 'lv_t1_t2_ls_t1',
  bbsGoal: 3,
  includeSaturdayT1: true,
};

export const DEFAULT_INCENTIVE_TIERS = [
  { id: 'inc-1', minQty: 6000, reward: '$300' },
  { id: 'inc-2', minQty: 8000, reward: '$600' },
  { id: 'inc-3', minQty: 10000, reward: '$1,000' },
];

export const PALETTE_BASE_COLORS = {
  'obsidiana-pro':     { light: { primary: '#0f172a', secondary: '#0284c7', dark: '#090d16' }, dark: { primary: '#0b0f19', secondary: '#38bdf8', dark: '#05070b' } },
  'oxxo-clasico':      { light: { primary: '#E30613', secondary: '#FBB017', dark: '#373737' }, dark: { primary: '#C80511', secondary: '#FBB017', dark: '#181c26' } },
  'carmesi-intenso':   { light: { primary: '#B5040E', secondary: '#FBB017', dark: '#2B1215' }, dark: { primary: '#991B1B', secondary: '#F59E0B', dark: '#1f1014' } },
  'mono-negro-blanco': { light: { primary: '#0f172a', secondary: '#e2e8f0', dark: '#1e293b' }, dark: { primary: '#1e293b', secondary: '#e2e8f0', dark: '#0f172a' } },
  'mono-blanco-negro': { light: { primary: '#f8fafc', secondary: '#0f172a', dark: '#334155' }, dark: { primary: '#334155', secondary: '#f8fafc', dark: '#1e293b' } },
  'full-rgb-led':      { light: { primary: '#ff0055', secondary: '#00e5ff', dark: '#090d16' }, dark: { primary: '#ff0055', secondary: '#00e5ff', dark: '#090d16' } },
  'estaciones-mexico': { light: { primary: '#15803D', secondary: '#FBBF24', dark: '#1E293B' }, dark: { primary: '#15803D', secondary: '#FBBF24', dark: '#1E293B' } },
};

export const DEFAULT_ALERT_THRESHOLDS = {
  reintegroWarnDays: 1,
  reintegroCriticalDays: 3,
  canastillasLowClean: 100,
  faltanteHighLines: 50,
};

export const SHIFT_CLOSE_MODULES = [
  { id: 'produccion', label: 'Avance de producción' },
  { id: 'faltante', label: 'Faltante operativo' },
  { id: 'relevantes', label: 'Temas relevantes' },
  { id: 'tiendas', label: 'Tiendas cerradas y aperturas' },
  { id: 'reintegros', label: 'Pendientes por reintegrar' },
  { id: 'canastillas', label: 'Inventario de canastillas' },
  { id: 'asistencia', label: 'Asistencia y surtidores' },
  { id: 'productividad', label: 'Tendencia de productividad' },
];
