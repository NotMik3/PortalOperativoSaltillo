// Valores por defecto y catálogos de la app (datos puros, sin React).
// Viven aquí —y no dentro de los componentes— para poder cargar las pestañas bajo demanda.

// --- Configuración / personalización ---
export const DEFAULT_CEDIS_LIST = ['Saltillo'];
export const DEFAULT_DASHBOARD_CARDS = {
  avance: true,
  surtidores: true,
  faltante: true,
  cerradas: true,
  aperturas: true,
  wow: true,
  gestion: true,
  cerveza: true,
  topFne: true,
};
export const DEFAULT_PERSONALIZATION = {
  density: 'normal', // 'compact' | 'normal' | 'wide'
  globalBlink: true,
  alertStyle: 'card', // 'card' | 'soft' | 'contrast'
  numberLocale: 'es-MX', // 'es-MX' | 'en-US'
  timeFormat: '24h', // '24h' | '12h'
  rgbSpeedSec: 6,
  festivityId: 'auto',
  festivityEmojis: true,
  dashboardCards: DEFAULT_DASHBOARD_CARDS,
};
export const COLOR_PALETTES = [
  {
    id: 'oxxo-clasico',
    name: 'OXXO Clásico',
    swatchA: '#E30613',
    swatchB: '#FBB017',
    swatchC: '#FFFFFF',
  },
  {
    id: 'carmesi-intenso',
    name: 'Carmesí Intenso',
    swatchA: '#B5040E',
    swatchB: '#FBB017',
    swatchC: '#FFFFFF',
  },
  {
    id: 'mono-negro-blanco',
    name: 'Monocromático N/B',
    swatchA: '#0F172A',
    swatchB: '#64748B',
    swatchC: '#E2E8F0',
  },
  {
    id: 'mono-blanco-negro',
    name: 'Monocromático B/N',
    swatchA: '#F8FAFC',
    swatchB: '#94A3B8',
    swatchC: '#1E293B',
  },
  {
    id: 'oxxo-blur-animado',
    name: 'Animado Blur Personalizado',
    swatchA: '#E30613',
    swatchB: '#FBB017',
    swatchC: '#38BDF8',
  },
  {
    id: 'full-rgb-led',
    name: 'Full RGB · Luces LED Animadas',
    swatchA: '#FF004C',
    swatchB: '#00E676',
    swatchC: '#00B0FF',
  },
  {
    id: 'estaciones-mexico',
    name: 'Festividades (Con lluvia de emojis en movimiento)',
    swatchA: '#16A34A',
    swatchB: '#EA580C',
    swatchC: '#FACC15',
  },
];
export const DEFAULT_AVANCE_RULES = [
  { id: 'a1', area: 'TODAS', maxRemainingPct: 30, color: 'emerald', blink: true },
  { id: 'a2', area: 'TODAS', maxRemainingPct: 70, color: 'amber', blink: true },
  { id: 'a3', area: 'TODAS', maxRemainingPct: 100, color: 'red', blink: true },
];

// --- Plantillas (personal y equipos) ---
export const WORK_AREAS = ['Cajas', 'Secos', 'Refri'];
export const TRIPULACION_SHIFTS = ['Tripulacion A', 'Tripulacion B', 'Tripulacion C'];
export const DEFAULT_TEAMS_BY_AREA = {
  Cajas: ['Alimentacion', 'Surtido'],
  Secos: ['Alimentacion', 'Surtido', 'Consolidacion'],
  Refri: ['Alimentacion', 'Surtido'],
};
export const DEFAULT_STAFF = [
  {
    id: 'st-1',
    nombre: 'Carlos Mendoza',
    nomina: '10482',
    turno: 'Tripulacion A',
    area: 'Secos',
    equipo: 'Surtido',
    asistencia: 'ASISTIO',
    flexibilidad: '',
  },
  {
    id: 'st-2',
    nombre: 'Ana Torres',
    nomina: '10519',
    turno: 'Tripulacion A',
    area: 'Secos',
    equipo: 'Alimentacion',
    asistencia: 'ASISTIO',
    flexibilidad: 'Surtido',
  },
  {
    id: 'st-3',
    nombre: 'Luis Herrera',
    nomina: '10604',
    turno: 'Tripulacion B',
    area: 'Cajas',
    equipo: 'Surtido',
    asistencia: 'FALTA',
    flexibilidad: '',
  },
];

// --- Cumplimiento WOW ---
export const DEFAULT_WOW_CONFIG = {
  habitosRule: 'lv_t1_t2_ls_t1', // 'lv_t1_t2_ls_t1' | 'lv_all' | 'ls_all' | 'ld_all'
  agendaRule: 'lv_t1_t2_ls_t1',
  bbsGoal: 3,
  includeSaturdayT1: true,
};
