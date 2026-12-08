import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  RotateCcw,
  CheckCircle2,
  MessageSquarePlus,
  Layers,
  Store,
  Palette,
  Moon,
  Sun,
  Building2,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Clock,
  Award,
  TrendingUp,
  Factory,
  Sliders,
  Download,
  Upload,
  Sparkles,
  Eye,
  Monitor,
} from 'lucide-react';
import { DEFAULT_COMMENTS_CATALOG } from '../utils/lneProcessor';
import { DEFAULT_STORES_COMMENTS_CATALOG } from '../utils/storesProcessor';
import { DEFAULT_SHIFTS_CONFIG } from '../utils/shiftUtils';
import { DEFAULT_WOW_CONFIG } from '../config/defaults';
import { FESTIVITY_OPTIONS } from './FestivityOverlay';
import { DEFAULT_CEDIS_LIST, DEFAULT_DASHBOARD_CARDS, DEFAULT_PERSONALIZATION, COLOR_PALETTES, DEFAULT_AVANCE_RULES, DEFAULT_INCENTIVE_TIERS, PALETTE_BASE_COLORS } from '../config/defaults';
export { DEFAULT_CEDIS_LIST, DEFAULT_DASHBOARD_CARDS, DEFAULT_PERSONALIZATION, COLOR_PALETTES, DEFAULT_AVANCE_RULES };






const CONFIG_GROUPS = [
  {
    groupLabel: 'General del Portal',
    items: [
      { id: 'cedis', label: 'CEDIS', desc: 'Sucursales y centro activo', icon: Building2 },
      { id: 'apariencia', label: 'Personalización', desc: 'Temas RGB, festividades, proyector y respaldo', icon: Palette },
      { id: 'turnos', label: 'Rol de turnos', desc: 'Horarios y detección de turno', icon: Clock },
    ],
  },
  {
    groupLabel: 'Operación y Módulos',
    items: [
      { id: 'wow', label: 'Cumplimiento WOW', desc: 'Días de Hábitos CS, Agenda y meta BBS', icon: Award },
      { id: 'avance', label: 'Avance de producción', desc: 'Reglas de color y alerta por %', icon: Factory },
      { id: 'tiendas', label: 'Aperturas / cerradas', desc: 'Catálogos de comentarios de tiendas', icon: Store },
      { id: 'faltante', label: 'Faltante operativo', desc: 'Pasillos, UDA5 y comentarios', icon: Layers },
      { id: 'productividad', label: 'Tendencia productividad', desc: 'Observaciones y umbrales por surtidor', icon: TrendingUp },
    ],
  },
];

const ALL_CONFIG_TABS = CONFIG_GROUPS.flatMap((g) => g.items);

const DASHBOARD_CARD_LABELS = [
  { key: 'avance', label: 'Avance de producción (Cajas / Piezas / Refri)' },
  { key: 'surtidores', label: 'Surtidores por área (Pase de lista)' },
  { key: 'faltante', label: 'Faltante operativo (minimizable)' },
  { key: 'cerradas', label: 'Tiendas cerradas' },
  { key: 'aperturas', label: 'Aperturas pendientes' },
  { key: 'reintegros', label: 'Tiendas pendientes por reintegrar' },
  { key: 'canastillas', label: 'Inventario de canastillas (Azul / Amarilla)' },
  { key: 'relevantes', label: 'Temas relevantes (Coordinación)' },
  { key: 'productividadTop', label: 'Tendencia productividad · TOP surtidores e incentivos' },
  { key: 'calendario', label: 'Calendario semanal y próximas vacaciones' },
  { key: 'wow', label: 'Indicador Cumplimiento WOW' },
  { key: 'cerveza', label: 'Tiendas SAL sin cerveza' },
  { key: 'topFne', label: 'Tiendas TOP FNE' },
];

export default function ConfigPanel({
  config,
  onSaveConfig,
  onResetDefaults,
  cedisName = 'Saltillo',
  cedisList = DEFAULT_CEDIS_LIST,
  onUpdateCedisList,
  onChangeCedis,
  avanceRules = DEFAULT_AVANCE_RULES,
  onUpdateAvanceRules,
  shiftsConfig = DEFAULT_SHIFTS_CONFIG,
  onUpdateShiftsConfig,
  darkMode = false,
  onToggleDarkMode,
  paletteId = 'oxxo-clasico',
  onChangePalette,
  paletteColors = {},
  onChangePaletteColors,
  personalization = DEFAULT_PERSONALIZATION,
  onUpdatePersonalization,
  initialSection = 'cedis',
  onUpdateConfigState,
}) {
  const validInitial = ALL_CONFIG_TABS.some((t) => t.id === initialSection)
    ? initialSection
    : 'cedis';

  const importInputRef = useRef(null);
  const [activeConfigTab, setActiveConfigTab] = useState(validInitial);
  const [piezasText, setPiezasText] = useState('');
  const [refriText, setRefriText] = useState('');
  const [cajasText, setCajasText] = useState('');
  const [uda5Text, setUda5Text] = useState('');
  const [posibleUdaText, setPosibleUdaText] = useState('');
  const [chartableComments, setChartableComments] = useState([]);
  const [userChartComment, setUserChartComment] = useState('');
  const [commentsText, setCommentsText] = useState('');
  const [storesCommentsText, setStoresCommentsText] = useState('');
  const [fneCommentsText, setFneCommentsText] = useState('');
  const [localAvanceRules, setLocalAvanceRules] = useState(
    Array.isArray(avanceRules) && avanceRules.length > 0
      ? avanceRules
      : DEFAULT_AVANCE_RULES
  );
  const [newRuleArea, setNewRuleArea] = useState('TODAS');
  const [newRulePct, setNewRulePct] = useState('50');
  const [newRuleColor, setNewRuleColor] = useState('amber');
  const [newRuleBlink, setNewRuleBlink] = useState(true);
  const [localShifts, setLocalShifts] = useState(shiftsConfig);
  const [savedNotice, setSavedNotice] = useState('');

  // WOW config local state
  const [wowHabitosRule, setWowHabitosRule] = useState(
    () => config?.wowConfig?.habitosRule || DEFAULT_WOW_CONFIG.habitosRule
  );
  const [wowAgendaRule, setWowAgendaRule] = useState(
    () => config?.wowConfig?.agendaRule || DEFAULT_WOW_CONFIG.agendaRule
  );
  const [wowBbsGoal, setWowBbsGoal] = useState(
    () => String(config?.wowConfig?.bbsGoal ?? DEFAULT_WOW_CONFIG.bbsGoal)
  );

  // Productivity config local state
  const [prodShowObs, setProdShowObs] = useState(() =>
    typeof config?.productivityConfig?.showObservaciones === 'boolean'
      ? config.productivityConfig.showObservaciones
      : true
  );
  const [prodDropPct, setProdDropPct] = useState(() =>
    String(Math.round((Number(config?.productivityConfig?.dropThreshold ?? 0.4) || 0.4) * 100))
  );
  const [prodLowRatePct, setProdLowRatePct] = useState(() =>
    String(Math.round((Number(config?.productivityConfig?.lowRateRatio ?? 0.65) || 0.65) * 100))
  );
  const [incentiveTiers, setIncentiveTiers] = useState(() =>
    Array.isArray(config?.productivityConfig?.incentiveTiers) && config.productivityConfig.incentiveTiers.length > 0
      ? config.productivityConfig.incentiveTiers
      : DEFAULT_INCENTIVE_TIERS
  );
  const [newIncLabel, setNewIncLabel] = useState('');
  const [newIncMinQty, setNewIncMinQty] = useState('1500');
  const [newIncReward, setNewIncReward] = useState('$500');
  const [newIncColor, setNewIncColor] = useState('emerald');

  const [blurColors, setBlurColors] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_blur_colors_v1');
      if (saved) {
        const p = JSON.parse(saved);
        if (p?.c1 && p?.c2 && p?.c3) return p;
      }
    } catch {
      // Ignorar
    }
    return { c1: '#E30613', c2: '#FBB017', c3: '#38BDF8' };
  });

  const [newCedisInput, setNewCedisInput] = useState('');
  const [editingCedisIdx, setEditingCedisIdx] = useState(null);
  const [editingCedisValue, setEditingCedisValue] = useState('');

  const pState = {
    ...DEFAULT_PERSONALIZATION,
    ...(personalization || {}),
    dashboardCards: {
      ...DEFAULT_DASHBOARD_CARDS,
      ...(personalization?.dashboardCards || {}),
    },
  };

  // Colores elegidos para el tema activo (se guardan por tema; los que no se tocan usan los del tema)
  const baseThemeColors = PALETTE_BASE_COLORS[paletteId]?.[darkMode ? 'dark' : 'light'] || null;
  const themeOverrides = paletteColors?.[paletteId] || {};
  const themeColors = baseThemeColors ? { ...baseThemeColors, ...themeOverrides } : null;
  const hasThemeOverrides = Object.keys(themeOverrides).length > 0;
  const setThemeColor = (key, value) => {
    if (!onChangePaletteColors) return;
    onChangePaletteColors({ ...paletteColors, [paletteId]: { ...themeOverrides, [key]: value } });
  };
  const resetThemeColors = () => {
    if (!onChangePaletteColors) return;
    const next = { ...paletteColors };
    delete next[paletteId];
    onChangePaletteColors(next);
  };

  const patchPersonalization = (patch) => {
    if (!onUpdatePersonalization) return;
    onUpdatePersonalization((prev) => ({
      ...DEFAULT_PERSONALIZATION,
      ...(prev || {}),
      ...patch,
    }));
  };

  useEffect(() => {
    if (ALL_CONFIG_TABS.some((t) => t.id === initialSection)) {
      setActiveConfigTab(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    setLocalShifts(
      Array.isArray(shiftsConfig) && shiftsConfig.length > 0
        ? shiftsConfig
        : DEFAULT_SHIFTS_CONFIG
    );
  }, [shiftsConfig]);

  useEffect(() => {
    setPiezasText((config.piezas || []).join('\n'));
    setRefriText((config.refri || []).join('\n'));
    setCajasText((config.cajas || []).join('\n'));
    setUda5Text((config.uda5 || []).join('\n'));
    setPosibleUdaText((config.posibleUda || []).join('\n'));
    setChartableComments(Array.isArray(config.chartableComments) ? config.chartableComments : []);
    setUserChartComment(config.userChartComment || '');
    setCommentsText((config.commentsCatalog || DEFAULT_COMMENTS_CATALOG).join('\n'));
    setStoresCommentsText(
      (config.storesCommentsCatalog || DEFAULT_STORES_COMMENTS_CATALOG).join('\n')
    );
    setFneCommentsText(
      (config.fneCommentsCatalog || DEFAULT_STORES_COMMENTS_CATALOG).join('\n')
    );
    if (config.wowConfig) {
      setWowHabitosRule(config.wowConfig.habitosRule || DEFAULT_WOW_CONFIG.habitosRule);
      setWowAgendaRule(config.wowConfig.agendaRule || DEFAULT_WOW_CONFIG.agendaRule);
      setWowBbsGoal(String(config.wowConfig.bbsGoal ?? DEFAULT_WOW_CONFIG.bbsGoal));
    }
  }, [config]);

  const parseLines = (text) =>
    Array.from(
      new Set(
        text
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

  const handleShiftFieldChange = (idx, field, val) => {
    setLocalShifts((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [field]: val } : s))
    );
  };

  const triggerNotice = (text) => {
    setSavedNotice(text);
    setTimeout(() => setSavedNotice(''), 2800);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const parsedComments = parseLines(commentsText);
    const parsedStoresComments = parseLines(storesCommentsText);
    const parsedFneComments = parseLines(fneCommentsText);

    const nextWowCfg = {
      habitosRule: wowHabitosRule,
      agendaRule: wowAgendaRule,
      bbsGoal: Math.max(1, parseInt(wowBbsGoal, 10) || 3),
    };

    const nextProdCfg = {
      showObservaciones: Boolean(prodShowObs),
      dropThreshold: Math.max(0.05, Math.min(0.95, (Number(prodDropPct) || 40) / 100)),
      lowRateRatio: Math.max(0.1, Math.min(1.0, (Number(prodLowRatePct) || 65) / 100)),
      incentiveTiers: incentiveTiers.map((t) => ({
        ...t,
        minQty: Math.max(1, Number(t.minQty) || 0),
      })),
    };

    if (onUpdateConfigState) {
      onUpdateConfigState((prev) => ({
        ...prev,
        wowConfig: nextWowCfg,
        productivityConfig: nextProdCfg,
      }));
    }
    try {
      localStorage.setItem('portal_operaciones_prod_obs_visible_v1', JSON.stringify(Boolean(prodShowObs)));
    } catch {}

    onSaveConfig({
      ...config,
      piezas: parseLines(piezasText),
      refri: parseLines(refriText),
      cajas: parseLines(cajasText),
      uda5: parseLines(uda5Text),
      posibleUda: parseLines(posibleUdaText),
      chartableComments,
      userChartComment,
      commentsCatalog: parsedComments.length > 0 ? parsedComments : DEFAULT_COMMENTS_CATALOG,
      storesCommentsCatalog:
        parsedStoresComments.length > 0
          ? parsedStoresComments
          : DEFAULT_STORES_COMMENTS_CATALOG,
      fneCommentsCatalog:
        parsedFneComments.length > 0
          ? parsedFneComments
          : DEFAULT_STORES_COMMENTS_CATALOG,
      wowConfig: nextWowCfg,
      productivityConfig: nextProdCfg,
    });
    if (onUpdateAvanceRules) {
      onUpdateAvanceRules(localAvanceRules);
    }
    if (onUpdateShiftsConfig) {
      onUpdateShiftsConfig(localShifts);
    }
    triggerNotice('Cambios guardados');
  };

  const handleExportSettingsJson = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      cedisName,
      cedisList,
      darkMode,
      paletteId,
      paletteColors,
      blurColors,
      personalization: pState,
      avanceRules: localAvanceRules,
      shiftsConfig: localShifts,
      config,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Respaldo_Config_Portal_${String(cedisName || 'CEDIS').replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    triggerNotice('Respaldo JSON descargado');
  };

  const handleImportSettingsJson = async (file) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed.cedisList && Array.isArray(parsed.cedisList) && onUpdateCedisList) {
        onUpdateCedisList(parsed.cedisList);
      }
      if (parsed.cedisName && onChangeCedis) {
        onChangeCedis(parsed.cedisName);
      }
      if (typeof parsed.darkMode === 'boolean' && onToggleDarkMode) {
        onToggleDarkMode(parsed.darkMode);
      }
      if (parsed.paletteId && onChangePalette) {
        onChangePalette(parsed.paletteId);
      }
      if (parsed.paletteColors && typeof parsed.paletteColors === 'object' && onChangePaletteColors) {
        onChangePaletteColors(parsed.paletteColors);
      }
      if (parsed.blurColors) {
        setBlurColors(parsed.blurColors);
        try {
          localStorage.setItem('portal_operaciones_blur_colors_v1', JSON.stringify(parsed.blurColors));
        } catch {}
      }
      if (parsed.personalization && onUpdatePersonalization) {
        onUpdatePersonalization({
          ...DEFAULT_PERSONALIZATION,
          ...parsed.personalization,
        });
      }
      if (Array.isArray(parsed.avanceRules) && onUpdateAvanceRules) {
        setLocalAvanceRules(parsed.avanceRules);
        onUpdateAvanceRules(parsed.avanceRules);
      }
      if (Array.isArray(parsed.shiftsConfig) && onUpdateShiftsConfig) {
        setLocalShifts(parsed.shiftsConfig);
        onUpdateShiftsConfig(parsed.shiftsConfig);
      }
      if (parsed.config && onSaveConfig) {
        onSaveConfig(parsed.config);
      }
      triggerNotice('Configuración restaurada desde respaldo');
    } catch {
      triggerNotice('Error al leer el archivo de respaldo');
    }
  };

  const handleAddCedis = () => {
    const clean = newCedisInput.trim();
    if (!clean) return;
    const exists = cedisList.some((c) => c.toLowerCase() === clean.toLowerCase());
    if (!exists && onUpdateCedisList) {
      onUpdateCedisList([...cedisList, clean]);
    }
    if (onChangeCedis) {
      onChangeCedis(clean);
    }
    setNewCedisInput('');
  };

  const handleStartEditCedis = (idx, currentVal) => {
    setEditingCedisIdx(idx);
    setEditingCedisValue(currentVal);
  };

  const handleConfirmEditCedis = (idx) => {
    const clean = editingCedisValue.trim();
    if (!clean) return;
    const oldVal = cedisList[idx];
    const updatedList = cedisList.map((item, i) => (i === idx ? clean : item));
    if (onUpdateCedisList) {
      onUpdateCedisList(updatedList);
    }
    if (onChangeCedis && cedisName.toLowerCase() === oldVal.toLowerCase()) {
      onChangeCedis(clean);
    }
    setEditingCedisIdx(null);
    setEditingCedisValue('');
  };

  const handleDeleteCedis = (idx) => {
    if (cedisList.length <= 1) return;
    const target = cedisList[idx];
    const updatedList = cedisList.filter((_, i) => i !== idx);
    if (onUpdateCedisList) {
      onUpdateCedisList(updatedList);
    }
    if (onChangeCedis && cedisName.toLowerCase() === target.toLowerCase()) {
      onChangeCedis(updatedList[0]);
    }
    if (editingCedisIdx === idx) {
      setEditingCedisIdx(null);
    }
  };

  const activeTabMeta = ALL_CONFIG_TABS.find((t) => t.id === activeConfigTab) || ALL_CONFIG_TABS[0];

  return (
    <form
      onSubmit={handleSave}
      className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors"
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            handleImportSettingsJson(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      {/* Barra superior estilo Panel de Configuración */}
      <div className="bg-slate-900 dark:bg-slate-950 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-oxxoRed text-white shadow-sm">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base md:text-lg font-extrabold tracking-tight">
                Ajustes y Configuración del Sistema
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-oxxoYellow">
                {String(cedisName || 'Saltillo').toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Administra preferencias generales, temas Full RGB LED, festividades animadas y módulos.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 bg-emerald-950/90 border border-emerald-700 px-3 py-2 rounded-lg">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 hover:text-white bg-white/10 hover:bg-white/15 px-3.5 py-2 rounded-lg transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar valores
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white bg-oxxoRed hover:bg-red-700 px-4 py-2 rounded-lg transition shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            Guardar configuración
          </button>
        </div>
      </div>

      {/* Cuerpo dividido: Menú lateral de categorías + Panel derecho de ajustes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[64vh]">
        {/* Columna izquierda de navegación de ajustes */}
        <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 space-y-5">
          {CONFIG_GROUPS.map((grp) => (
            <div key={grp.groupLabel} className="space-y-1.5">
              <div className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {grp.groupLabel}
              </div>
              <div className="space-y-1">
                {grp.items.map((item) => {
                  const IconComponent = item.icon;
                  const isActive = activeConfigTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveConfigTab(item.id)}
                      className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                        isActive
                          ? 'bg-white dark:bg-slate-900 text-oxxoRed shadow-sm border border-slate-200 dark:border-slate-700'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-900/50'
                      }`}
                    >
                      <div
                        className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
                          isActive
                            ? 'bg-oxxoRed text-white'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <IconComponent className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{item.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Columna derecha: Contenido de la sección elegida */}
        <div className="lg:col-span-9 p-5 md:p-6 space-y-5">
          <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                {activeTabMeta.label}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeTabMeta.desc}
              </p>
            </div>
          </div>

          {/* 1. CEDIS */}
          {activeConfigTab === 'cedis' && (
            <div className="max-w-2xl space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    CEDIS activo en el encabezado
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-extrabold text-[11px]">
                    {String(cedisName || 'Saltillo').toUpperCase()}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCedisInput}
                    onChange={(e) => setNewCedisInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCedis();
                      }
                    }}
                    placeholder="Nombre del nuevo CEDIS..."
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                  />
                  <button
                    type="button"
                    onClick={handleAddCedis}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {cedisList.map((item, idx) => {
                  const isSelected = cedisName.toLowerCase() === item.toLowerCase();
                  const isEditing = editingCedisIdx === idx;

                  return (
                    <div
                      key={`${item}-${idx}`}
                      className={`flex items-center justify-between gap-2 px-4 py-3 text-xs ${
                        isSelected
                          ? 'bg-red-50/70 dark:bg-red-950/30 font-bold'
                          : 'bg-white dark:bg-slate-950'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editingCedisValue}
                            onChange={(e) => setEditingCedisValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleConfirmEditCedis(idx);
                              }
                            }}
                            autoFocus
                            className="flex-1 px-2.5 py-1 text-xs border border-oxxoRed rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleConfirmEditCedis(idx)}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCedisIdx(null)}
                            className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onChangeCedis && onChangeCedis(item)}
                            className="flex items-center gap-2.5 text-left flex-1 text-slate-800 dark:text-slate-100 hover:text-oxxoRed"
                          >
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                isSelected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-700'
                              }`}
                            />
                            <span>{item}</span>
                            {isSelected && (
                              <span className="text-[10px] uppercase bg-emerald-600 text-white px-2 py-0.5 rounded-full font-bold">
                                Activo
                              </span>
                            )}
                          </button>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditCedis(idx, item)}
                              title="Modificar CEDIS"
                              className="p-1.5 text-slate-500 hover:text-amber-600 rounded transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCedis(idx)}
                              disabled={cedisList.length <= 1}
                              title="Quitar CEDIS"
                              className="p-1.5 text-slate-500 hover:text-red-600 rounded transition disabled:opacity-30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Personalización completa */}
          {activeConfigTab === 'apariencia' && (
            <div className="max-w-4xl space-y-5">
              {/* Bloque A: Tema Claro / Oscuro + Densidad / Modo Proyector */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 space-y-3">
                  <div>
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Modo de interfaz
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Alterna entre tema claro y tema oscuro.
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleDarkMode && onToggleDarkMode(false)}
                      className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition ${
                        !darkMode
                          ? 'bg-oxxoYellow text-slate-900 border-oxxoYellow shadow-sm'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      <Sun className="w-4 h-4" />
                      Claro
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleDarkMode && onToggleDarkMode(true)}
                      className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition ${
                        darkMode
                          ? 'bg-oxxoRed text-white border-oxxoRed shadow-sm'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <Moon className="w-4 h-4" />
                      Oscuro
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <Monitor className="w-4 h-4 text-oxxoRed" />
                    <div>
                      <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        Densidad y Modo Proyector
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Ajusta espacios y tamaño de texto para pantalla o celular.
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    {[
                      { id: 'compact', label: 'Proyector' },
                      { id: 'normal', label: 'Normal' },
                      { id: 'wide', label: 'Amplia' },
                    ].map((dOpt) => (
                      <button
                        key={dOpt.id}
                        type="button"
                        onClick={() => patchPersonalization({ density: dOpt.id })}
                        className={`py-2 px-2 rounded-lg font-bold border transition ${
                          pState.density === dOpt.id
                            ? 'bg-oxxoRed text-white border-oxxoRed shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {dOpt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bloque B: Paletas de color, Full RGB Luces LED y Festividades */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 p-4 space-y-3">
                <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Paletas de color y temas animados
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {COLOR_PALETTES.map((pal) => {
                    const active = paletteId === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => onChangePalette && onChangePalette(pal.id)}
                        className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-left text-xs transition ${
                          active
                            ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30 font-bold text-slate-900 dark:text-white shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <span className="truncate">{pal.name}</span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <span
                            className="w-4 h-4 rounded-full border border-slate-400/50"
                            style={{ backgroundColor: paletteColors?.[pal.id]?.primary || pal.swatchA }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-slate-400/50"
                            style={{ backgroundColor: paletteColors?.[pal.id]?.secondary || pal.swatchB }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-slate-400/50"
                            style={{ backgroundColor: pal.swatchC }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Colores del tema activo (todos los temas, excepto Blur que tiene los suyos más abajo) */}
                {themeColors && (
                  <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                        Colores de este tema
                      </span>
                      <button
                        type="button"
                        onClick={resetThemeColors}
                        disabled={!hasThemeOverrides}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Restablecer colores
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      {[
                        { key: 'primary', label: 'Principal', hint: 'Encabezado y botones' },
                        { key: 'secondary', label: 'Secundario', hint: 'Acentos y detalles' },
                        { key: 'dark', label: 'Oscuro', hint: 'Paneles y textos oscuros' },
                      ].map((c) => (
                        <label
                          key={c.key}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
                        >
                          <span className="min-w-0">
                            <span className="block font-bold text-slate-800 dark:text-slate-100">{c.label}</span>
                            <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">{c.hint}</span>
                          </span>
                          <input
                            type="color"
                            aria-label={`Color ${c.label.toLowerCase()} del tema`}
                            value={String(themeColors[c.key]).slice(0, 7).toLowerCase()}
                            onChange={(e) => setThemeColor(c.key, e.target.value)}
                            className="h-8 w-10 shrink-0 cursor-pointer rounded border border-slate-300 dark:border-slate-600 bg-transparent"
                          />
                        </label>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Los colores se guardan en este dispositivo para este tema.
                      {paletteId === 'full-rgb-led' && ' En Full RGB, el ciclo de luces alterna entre tus colores Principal y Secundario.'}
                    </p>
                  </div>
                )}

                {/* Controles específicos si elige Full RGB Luces LED */}
                {paletteId === 'full-rgb-led' && (
                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-fuchsia-500 animate-spin" />
                      <div>
                        <div className="font-extrabold text-slate-800 dark:text-slate-100">
                          Velocidad de transición Full RGB LED
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Ciclo continuo de luces neón RGB en barras, encabezados y bordes.
                        </div>
                      </div>
                    </div>
                    <select
                      value={String(pState.rgbSpeedSec || 6)}
                      onChange={(e) =>
                        patchPersonalization({ rgbSpeedSec: Number(e.target.value) || 6 })
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      <option value="3">Rápido (3s)</option>
                      <option value="6">Normal (6s)</option>
                      <option value="12">Suave (12s)</option>
                    </select>
                  </div>
                )}

                {/* Controles específicos si elige Animado Blur */}
                {paletteId === 'oxxo-blur-animado' && (
                  <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Colores del tema animado Blur
                    </span>
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <span>Color 1</span>
                        <input
                          type="color"
                          value={blurColors.c1}
                          onChange={(e) => {
                            const next = { ...blurColors, c1: e.target.value };
                            setBlurColors(next);
                            document.documentElement.style.setProperty('--blur-color-1', next.c1);
                            try { localStorage.setItem('portal_operaciones_blur_colors_v1', JSON.stringify(next)); } catch {}
                          }}
                          className="w-7 h-7 cursor-pointer bg-transparent border-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <span>Color 2</span>
                        <input
                          type="color"
                          value={blurColors.c2}
                          onChange={(e) => {
                            const next = { ...blurColors, c2: e.target.value };
                            setBlurColors(next);
                            document.documentElement.style.setProperty('--blur-color-2', next.c2);
                            try { localStorage.setItem('portal_operaciones_blur_colors_v1', JSON.stringify(next)); } catch {}
                          }}
                          className="w-7 h-7 cursor-pointer bg-transparent border-0"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <span>Color 3</span>
                        <input
                          type="color"
                          value={blurColors.c3}
                          onChange={(e) => {
                            const next = { ...blurColors, c3: e.target.value };
                            setBlurColors(next);
                            document.documentElement.style.setProperty('--blur-color-3', next.c3);
                            try { localStorage.setItem('portal_operaciones_blur_colors_v1', JSON.stringify(next)); } catch {}
                          }}
                          className="w-7 h-7 cursor-pointer bg-transparent border-0"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Controles específicos si elige Festividades */}
                {paletteId === 'estaciones-mexico' && (
                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-extrabold text-slate-800 dark:text-slate-100">
                          Festividad activa
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Elige una festividad específica o déjala en Automática según la fecha.
                        </div>
                      </div>
                      <select
                        value={pState.festivityId || 'auto'}
                        onChange={(e) => patchPersonalization({ festivityId: e.target.value })}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                      >
                        {FESTIVITY_OPTIONS.map((fOpt) => (
                          <option key={fOpt.id} value={fOpt.id}>
                            {fOpt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-bold">
                      <span>Lluvia de emojis animados cayendo por la pantalla</span>
                      <input
                        type="checkbox"
                        checked={pState.festivityEmojis !== false}
                        onChange={(e) => patchPersonalization({ festivityEmojis: e.target.checked })}
                        className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Bloque C: Alertas, parpadeo y formatos de fecha/hora/números */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 space-y-3">
                  <div className="font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Alertas y efectos visuales
                  </div>

                  <label className="flex items-center justify-between gap-3 font-bold text-slate-700 dark:text-slate-200">
                    <span>Parpadeo en alertas críticas</span>
                    <input
                      type="checkbox"
                      checked={pState.globalBlink !== false}
                      onChange={(e) => patchPersonalization({ globalBlink: e.target.checked })}
                      className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 font-bold text-slate-700 dark:text-slate-200">
                    <span>
                      Íconos animados en el dashboard
                      <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        Se detienen solos si tu sistema pide reducir movimiento.
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={pState.animateDashboardIcons !== false}
                      onChange={(e) => patchPersonalization({ animateDashboardIcons: e.target.checked })}
                      className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Estilo de resaltado:
                    </span>
                    <select
                      value={pState.alertStyle || 'card'}
                      onChange={(e) => patchPersonalization({ alertStyle: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      <option value="card">Tarjeta + Borde</option>
                      <option value="contrast">Alto contraste subrayado</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 space-y-3">
                  <div className="font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Formato de números y hora
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Separador numérico:
                    </span>
                    <select
                      value={pState.numberLocale || 'es-MX'}
                      onChange={(e) => patchPersonalization({ numberLocale: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      <option value="es-MX">1,250 (México)</option>
                      <option value="de-DE">1.250 (Punto)</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Formato de reloj:
                    </span>
                    <select
                      value={pState.timeFormat || '24h'}
                      onChange={(e) => patchPersonalization({ timeFormat: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    >
                      <option value="24h">24 horas (14:30)</option>
                      <option value="12h">12 horas (2:30 p. m.)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Bloque D: Mostrar / ocultar tarjetas del Dashboard */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <Eye className="w-4 h-4 text-oxxoRed" />
                  <span>Tarjetas visibles en el Dashboard</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {DASHBOARD_CARD_LABELS.map((cItem) => {
                    const checked = pState.dashboardCards?.[cItem.key] !== false;
                    return (
                      <label
                        key={cItem.key}
                        className="cursor-pointer flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-semibold"
                      >
                        <span className="truncate">{cItem.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            patchPersonalization({
                              dashboardCards: {
                                ...pState.dashboardCards,
                                [cItem.key]: e.target.checked,
                              },
                            })
                          }
                          className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Bloque E: Exportar / Importar respaldo de configuración */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-extrabold text-slate-800 dark:text-slate-100">
                    Respaldo de ajustes y catálogos (JSON)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Exporta o importa tus paletas, reglas, horarios y comentarios en otro equipo.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportSettingsJson}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exportar ajustes
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold bg-slate-800 hover:bg-slate-700 text-white transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Importar ajustes
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. Cumplimiento WOW (Configurable) */}
          {activeConfigTab === 'wow' && (
            <div className="max-w-3xl space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Frecuencia de Hábitos CS (Check diario)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Define qué días de la semana aplican para marcar como realizado en Hábitos CS.
                    </div>
                  </div>
                  <select
                    value={wowHabitosRule}
                    onChange={(e) => setWowHabitosRule(e.target.value)}
                    className="px-3 py-2 text-xs font-bold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                  >
                    <option value="lv_t1_t2_ls_t1">Lun-Vie (T1 y T2) · Lun-Sáb (T1)</option>
                    <option value="lv_all">Lunes a Viernes (Todos los turnos)</option>
                    <option value="ls_all">Lunes a Sábado (Todos los turnos)</option>
                    <option value="ld_all">Lunes a Domingo (Todos los turnos)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Frecuencia de Agenda Operativa (Check diario)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Define qué días de la semana aplican para marcar como realizado en Agenda Operativa.
                    </div>
                  </div>
                  <select
                    value={wowAgendaRule}
                    onChange={(e) => setWowAgendaRule(e.target.value)}
                    className="px-3 py-2 text-xs font-bold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                  >
                    <option value="lv_t1_t2_ls_t1">Lun-Vie (T1 y T2) · Lun-Sáb (T1)</option>
                    <option value="lv_all">Lunes a Viernes (Todos los turnos)</option>
                    <option value="ls_all">Lunes a Sábado (Todos los turnos)</option>
                    <option value="ld_all">Lunes a Domingo (Todos los turnos)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    Meta semanal de BBS para marcar como Cumplido
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cantidad requerida por semana (por defecto: 3 BBS = Cumplido).
                  </div>
                </div>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={wowBbsGoal}
                  onChange={(e) => setWowBbsGoal(e.target.value)}
                  className="w-24 px-3 py-2 text-xs font-mono font-extrabold text-right border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-oxxoRed"
                />
              </div>
            </div>
          )}

          {/* 4. Avance de producción */}
          {activeConfigTab === 'avance' && (
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950">
                <select
                  value={newRuleArea}
                  onChange={(e) => setNewRuleArea(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="TODAS">Todas las áreas</option>
                  <option value="cajas">Cajas</option>
                  <option value="piezas">Piezas</option>
                  <option value="refri">Refri</option>
                </select>

                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={newRulePct}
                  onChange={(e) => setNewRulePct(e.target.value)}
                  placeholder="% Restante menor a..."
                  className="w-32 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                />

                <select
                  value={newRuleColor}
                  onChange={(e) => setNewRuleColor(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="emerald">Verde</option>
                  <option value="amber">Amarillo</option>
                  <option value="red">Rojo</option>
                  <option value="sky">Azul</option>
                  <option value="purple">Morado</option>
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-2">
                  <input
                    type="checkbox"
                    checked={newRuleBlink}
                    onChange={(e) => setNewRuleBlink(e.target.checked)}
                    className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed"
                  />
                  Parpadea
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const pctVal = Number(newRulePct);
                    if (Number.isNaN(pctVal) || pctVal <= 0 || pctVal > 100) return;
                    setLocalAvanceRules((prev) => [
                      ...prev,
                      {
                        id: `a-${Date.now()}`,
                        area: newRuleArea,
                        maxRemainingPct: pctVal,
                        color: newRuleColor,
                        blink: newRuleBlink,
                      },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar regla
                </button>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {localAvanceRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs bg-white dark:bg-slate-950"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={rule.area || 'TODAS'}
                        onChange={(e) =>
                          setLocalAvanceRules((prev) =>
                            prev.map((item) =>
                              item.id === rule.id ? { ...item, area: e.target.value } : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        <option value="TODAS">Todas</option>
                        <option value="cajas">Cajas</option>
                        <option value="piezas">Piezas</option>
                        <option value="refri">Refri</option>
                      </select>

                      <span>Restante &lt;</span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={rule.maxRemainingPct}
                        onChange={(e) =>
                          setLocalAvanceRules((prev) =>
                            prev.map((item) =>
                              item.id === rule.id
                                ? { ...item, maxRemainingPct: Number(e.target.value) || 0 }
                                : item
                            )
                          )
                        }
                        className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-right"
                      />
                      <span className="font-bold">%</span>

                      <select
                        value={rule.color}
                        onChange={(e) =>
                          setLocalAvanceRules((prev) =>
                            prev.map((item) =>
                              item.id === rule.id ? { ...item, color: e.target.value } : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        <option value="emerald">Verde</option>
                        <option value="amber">Amarillo</option>
                        <option value="red">Rojo</option>
                        <option value="sky">Azul</option>
                        <option value="purple">Morado</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setLocalAvanceRules((prev) =>
                            prev.map((item) =>
                              item.id === rule.id ? { ...item, blink: !item.blink } : item
                            )
                          )
                        }
                        className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                          rule.blink
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {rule.blink ? 'Parpadeo ON' : 'Parpadeo OFF'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setLocalAvanceRules((prev) => prev.filter((item) => item.id !== rule.id))
                      }
                      className="p-1.5 text-slate-500 hover:text-red-600 rounded transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Faltante operativo */}
          {activeConfigTab === 'faltante' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Pasillos Piezas (Col A)
                  </label>
                  <textarea
                    rows={7}
                    value={piezasText}
                    onChange={(e) => setPiezasText(e.target.value)}
                    placeholder={'Ej:\n54\n55'}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {parseLines(piezasText).length} pasillos
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Pasillos Refri (Col B)
                  </label>
                  <textarea
                    rows={7}
                    value={refriText}
                    onChange={(e) => setRefriText(e.target.value)}
                    placeholder={'Ej:\n10\n11'}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {parseLines(refriText).length} pasillos
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Pasillos Cajas (Col C)
                  </label>
                  <textarea
                    rows={7}
                    value={cajasText}
                    onChange={(e) => setCajasText(e.target.value)}
                    placeholder={'Ej:\n20\n21'}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {parseLines(cajasText).length} pasillos
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Ítems UDA5 Refri (Col D)
                  </label>
                  <textarea
                    rows={7}
                    value={uda5Text}
                    onChange={(e) => setUda5Text(e.target.value)}
                    placeholder="Códigos de Item UDA5..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {parseLines(uda5Text).length} ítems UDA5
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Posible UDA (Col E)
                  </label>
                  <textarea
                    rows={7}
                    value={posibleUdaText}
                    onChange={(e) => setPosibleUdaText(e.target.value)}
                    placeholder="Códigos de Posible UDA..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {parseLines(posibleUdaText).length} ítems Posible UDA
                  </p>
                </div>

                <div className="bg-amber-50/60 dark:bg-amber-950/20 p-3 rounded-xl border border-amber-200/80 dark:border-amber-800/50">
                  <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 mb-1.5">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-oxxoRed" />
                    Comentarios Homologados
                  </label>
                  <textarea
                    rows={7}
                    value={commentsText}
                    onChange={(e) => setCommentsText(e.target.value)}
                    placeholder="Escribe opciones estándar..."
                    className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                  />
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                    {parseLines(commentsText).length} opciones
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Comentarios a graficar
                  </div>
                  <div className="flex flex-wrap gap-2 min-h-[34px]">
                    {parseLines(commentsText).map((optName) => {
                      const active = chartableComments.some(
                        (x) => String(x).toLowerCase() === String(optName).toLowerCase()
                      );
                      return (
                        <button
                          key={optName}
                          type="button"
                          onClick={() =>
                            setChartableComments((prev) => {
                              const exists = prev.some(
                                (x) => String(x).toLowerCase() === String(optName).toLowerCase()
                              );
                              if (exists) {
                                return prev.filter(
                                  (x) => String(x).toLowerCase() !== String(optName).toLowerCase()
                                );
                              }
                              return [...prev, optName];
                            })
                          }
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                            active
                              ? 'bg-oxxoRed text-white border-oxxoRed'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-oxxoRed'
                          }`}
                        >
                          {optName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Comentario a graficar por usuario
                  </div>
                  <select
                    value={userChartComment}
                    onChange={(e) => setUserChartComment(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 font-semibold focus:outline-none focus:border-oxxoRed"
                  >
                    <option value="">-- Elegir comentario para gráfica por usuario --</option>
                    {parseLines(commentsText).map((optName) => (
                      <option key={optName} value={optName}>
                        {optName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 6. Rol de turnos */}
          {activeConfigTab === 'turnos' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl">
              {localShifts.map((shift, idx) => (
                <div
                  key={shift.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3"
                >
                  <div className="text-xs font-extrabold text-oxxoRed uppercase">
                    {String(shift.id || '').toUpperCase()}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Nombre visible
                    </label>
                    <input
                      type="text"
                      value={shift.shortLabel}
                      onChange={(e) =>
                        handleShiftFieldChange(idx, 'shortLabel', e.target.value.toUpperCase())
                      }
                      className="w-full px-2.5 py-1.5 text-xs uppercase border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Inicio
                      </label>
                      <input
                        type="time"
                        value={shift.startTime}
                        onChange={(e) =>
                          handleShiftFieldChange(idx, 'startTime', e.target.value)
                        }
                        className="w-full px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Fin
                      </label>
                      <input
                        type="time"
                        value={shift.endTime}
                        onChange={(e) =>
                          handleShiftFieldChange(idx, 'endTime', e.target.value)
                        }
                        className="w-full px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 7. Seguimiento a tiendas */}
          {activeConfigTab === 'tiendas' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 space-y-2.5">
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <MessageSquarePlus className="w-4 h-4 text-oxxoRed" />
                  Comentarios para Aperturas / tiendas cerradas
                </label>
                <textarea
                  rows={8}
                  value={storesCommentsText}
                  onChange={(e) => setStoresCommentsText(e.target.value)}
                  placeholder="Un comentario homologado por línea..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                />
                <p className="text-[11px] text-slate-400">
                  {parseLines(storesCommentsText).length} comentarios configurados
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 space-y-2.5">
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <MessageSquarePlus className="w-4 h-4 text-oxxoRed" />
                  Comentarios para tiendas auditadas FNE
                </label>
                <textarea
                  rows={8}
                  value={fneCommentsText}
                  onChange={(e) => setFneCommentsText(e.target.value)}
                  placeholder="Un comentario homologado FNE por línea..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-oxxoRed"
                />
                <p className="text-[11px] text-slate-400">
                  {parseLines(fneCommentsText).length} comentarios FNE configurados
                </p>
              </div>
            </div>
          )}

          {/* 8. Tendencia productividad */}
          {activeConfigTab === 'productividad' && (
            <div className="max-w-3xl space-y-5">
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-xs font-bold">
                <span>Mostrar columna y bloque de Observaciones por surtidor</span>
                <input
                  type="checkbox"
                  checked={prodShowObs}
                  onChange={(e) => setProdShowObs(e.target.checked)}
                  className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-1.5">
                  <span className="block font-bold text-slate-700 dark:text-slate-200">
                    Umbral de caída entre horas (% restante)
                  </span>
                  <input
                    type="number"
                    min="5"
                    max="95"
                    value={prodDropPct}
                    onChange={(e) => setProdDropPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </label>

                <label className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-1.5">
                  <span className="block font-bold text-slate-700 dark:text-slate-200">
                    Umbral bajo rendimiento vs promedio (% equipo)
                  </span>
                  <input
                    type="number"
                    min="10"
                    max="100"
                    value={prodLowRatePct}
                    onChange={(e) => setProdLowRatePct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </label>
              </div>

              {/* Configuración de Incentivos por Cantidad Surtida */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3 text-xs">
                <div>
                  <div className="font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Metas de Incentivo por Cantidad Surtida (Dashboard)
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Configura con cuánta cantidad surtida el colaborador alcanza cada nivel de incentivo.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newIncLabel}
                    onChange={(e) => setNewIncLabel(e.target.value)}
                    placeholder="Nivel (ej. Bono Platino)"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    min="1"
                    value={newIncMinQty}
                    onChange={(e) => setNewIncMinQty(e.target.value)}
                    placeholder="Cantidad mínima"
                    className="w-32 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <input
                    type="text"
                    value={newIncReward}
                    onChange={(e) => setNewIncReward(e.target.value)}
                    placeholder="Incentivo (ej. $800)"
                    className="w-32 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  />
                  <select
                    value={newIncColor}
                    onChange={(e) => setNewIncColor(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  >
                    <option value="amber">Ámbar / Bronce</option>
                    <option value="sky">Azul / Plata</option>
                    <option value="emerald">Verde / Oro</option>
                    <option value="purple">Morado / VIP</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const q = Number(newIncMinQty);
                      if (!newIncLabel.trim() || !q || q <= 0) return;
                      setIncentiveTiers((prev) =>
                        [
                          ...prev,
                          {
                            id: `inc-${Date.now()}`,
                            label: newIncLabel.trim(),
                            minQty: q,
                            reward: newIncReward.trim() || 'Bono',
                            color: newIncColor,
                          },
                        ].sort((a, b) => Number(a.minQty) - Number(b.minQty))
                      );
                      setNewIncLabel('');
                    }}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar nivel
                  </button>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {incentiveTiers.map((tier) => (
                    <div
                      key={tier.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-white dark:bg-slate-900"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={tier.label}
                          onChange={(e) =>
                            setIncentiveTiers((prev) =>
                              prev.map((x) => (x.id === tier.id ? { ...x, label: e.target.value } : x))
                            )
                          }
                          className="w-32 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
                        />
                        <span>Meta:</span>
                        <input
                          type="number"
                          min="1"
                          value={tier.minQty}
                          onChange={(e) =>
                            setIncentiveTiers((prev) =>
                              prev.map((x) =>
                                x.id === tier.id ? { ...x, minQty: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold text-right"
                        />
                        <span>Incentivo:</span>
                        <input
                          type="text"
                          value={tier.reward}
                          onChange={(e) =>
                            setIncentiveTiers((prev) =>
                              prev.map((x) => (x.id === tier.id ? { ...x, reward: e.target.value } : x))
                            )
                          }
                          className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-extrabold text-emerald-600"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setIncentiveTiers((prev) => prev.filter((x) => x.id !== tier.id))
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
