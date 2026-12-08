// Todas las claves de almacenamiento en un solo lugar.
//   shared: true  -> se comparte entre dispositivos (nube / servidor de la empresa)
//   shared: false -> preferencia del dispositivo (no se comparte)

export const KEYS = {
  // --- Preferencias de este dispositivo ---
  darkMode:        { key: 'portal_operaciones_dark_mode_v1', shared: false, codec: 'bool' },
  translucentMode: { key: 'portal_operaciones_translucent_mode_v1', shared: false, codec: 'bool' },
  palette:         { key: 'portal_operaciones_palette_v1', shared: false, codec: 'string' },
  paletteColors:   { key: 'portal_operaciones_palette_colors_v1', shared: false },
  blurColors:      { key: 'portal_operaciones_blur_colors_v1', shared: false },
  prodObsVisible:  { key: 'portal_operaciones_prod_obs_visible_v1', shared: false },

  // --- Configuración compartida ---
  personalization: { key: 'portal_operaciones_personalization_v1', shared: true },
  cedisList:       { key: 'portal_operaciones_cedis_list_v1', shared: true },
  cedisName:       { key: 'portal_operaciones_cedis_v1', shared: true, codec: 'string' },
  shifts:          { key: 'portal_operaciones_shifts_v1', shared: true },
  shiftCrews:      { key: 'portal_operaciones_shift_crews_v1', shared: true },
  avanceRules:     { key: 'portal_operaciones_avance_rules_v1', shared: true },
  config:          { key: 'lne_cedis_saltillo_config_v2', shared: true },

  // --- Datos operativos compartidos ---
  history:             { key: 'lne_cedis_saltillo_history_v2', shared: true },
  lneUpdatedAt:        { key: 'portal_operaciones_lne_updated_at_v1', shared: true, codec: 'string' },
  stores:              { key: 'lne_cedis_saltillo_stores_v2', shared: true },
  beerStores:          { key: 'portal_operaciones_beer_stores_v1', shared: true },
  topFneStores:        { key: 'portal_operaciones_top_fne_stores_v4', shared: true },
  reintegroStores:     { key: 'portal_operaciones_reintegro_stores_v1', shared: true },
  canastillasData:     { key: 'portal_operaciones_canastillas_v1', shared: true },
  relevantesList:      { key: 'portal_operaciones_relevantes_v1', shared: true },
  production:          { key: 'portal_operaciones_production_v1', shared: true },
  teamsByArea:         { key: 'portal_operaciones_teams_by_area_v4', shared: true },
  staff:               { key: 'portal_operaciones_staff_v4', shared: true },
  dashboardCrew:       { key: 'portal_operaciones_dashboard_crew_v1', shared: true, codec: 'string' },
  manualDemand:        { key: 'portal_operaciones_manual_demand_v1', shared: true },
  manualGoals:         { key: 'portal_operaciones_manual_goals_v1', shared: true },
  wowEmployees:        { key: 'portal_operaciones_cumplimiento_wow_v3', shared: true },
  leaveCalendar:       { key: 'portal_operaciones_shared_leave_calendar_v2', shared: true },
  productivityUploads: { key: 'portal_operaciones_tendencia_productividad_v1', shared: true },
  productivityObs:     { key: 'portal_operaciones_prod_observaciones_v1', shared: true },
};

export const opts = (k) => ({ shared: k.shared, codec: k.codec || 'json' });
