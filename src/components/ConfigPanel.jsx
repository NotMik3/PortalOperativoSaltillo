import React, { useState, useEffect } from 'react';
import {
  Settings,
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
} from 'lucide-react';
import { DEFAULT_COMMENTS_CATALOG } from '../utils/lneProcessor';
import { DEFAULT_STORES_COMMENTS_CATALOG } from '../utils/storesProcessor';
import { DEFAULT_SHIFTS_CONFIG } from '../utils/shiftUtils';

export const DEFAULT_CEDIS_LIST = ['Saltillo'];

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
    name: 'Animado Blur OXXO',
    swatchA: '#E30613',
    swatchB: '#FBB017',
    swatchC: '#FFE4E6',
  },
  {
    id: 'estaciones-mexico',
    name: 'Estaciones del Año Oficiales de México (Primavera · Verano · Otoño · Invierno)',
    swatchA: '#16A34A',
    swatchB: '#0284C7',
    swatchC: '#EA580C',
  },
];

export const DEFAULT_AVANCE_RULES = [
  { id: 'a1', area: 'TODAS', maxRemainingPct: 30, color: 'emerald', blink: true },
  { id: 'a2', area: 'TODAS', maxRemainingPct: 70, color: 'amber', blink: true },
  { id: 'a3', area: 'TODAS', maxRemainingPct: 100, color: 'red', blink: true },
];

const GENERAL_CONFIG_TABS = [
  { id: 'cedis', label: 'CEDIS', icon: Building2 },
  { id: 'apariencia', label: 'Personalización', icon: Palette },
  { id: 'turnos', label: 'Rol de turnos', icon: Clock },
];

const MODULE_CONFIG_TABS = [
  { id: 'avance', label: 'Avance de producción', group: 'Mesa de control', icon: Layers },
  { id: 'tiendas', label: 'Aperturas / tiendas cerradas', group: 'Mesa de control', icon: Store },
  { id: 'faltante', label: 'Faltante operativo', group: 'Coordinación', icon: Layers },
  { id: 'productividad', label: 'Tendencia productividad', group: 'Motor productivo', icon: Layers },
];

const ALL_CONFIG_TABS = [...GENERAL_CONFIG_TABS, ...MODULE_CONFIG_TABS];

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
  translucentMode = false,
  onToggleTranslucentMode,
  paletteId = 'mono-negro-blanco',
  onChangePalette,
  initialSection = 'cedis',
  onUpdateConfigState,
}) {
  const validInitial = ALL_CONFIG_TABS.some((t) => t.id === initialSection)
    ? initialSection
    : 'cedis';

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
  const [savedNotice, setSavedNotice] = useState(false);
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

  const handleSave = (e) => {
    e.preventDefault();
    const parsedComments = parseLines(commentsText);
    const parsedStoresComments = parseLines(storesCommentsText);
    const parsedFneComments = parseLines(fneCommentsText);
    if (onUpdateConfigState) {
      onUpdateConfigState((prev) => ({
        ...prev,
        productivityConfig: {
          showObservaciones: Boolean(prodShowObs),
          dropThreshold: Math.max(0.05, Math.min(0.95, (Number(prodDropPct) || 40) / 100)),
          lowRateRatio: Math.max(0.1, Math.min(1.0, (Number(prodLowRatePct) || 65) / 100)),
        },
      }));
    }
    try {
      localStorage.setItem('portal_operaciones_prod_obs_visible_v1', JSON.stringify(Boolean(prodShowObs)));
    } catch {}
    onSaveConfig({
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
    });
    if (onUpdateAvanceRules) {
      onUpdateAvanceRules(localAvanceRules);
    }
    if (onUpdateShiftsConfig) {
      onUpdateShiftsConfig(localShifts);
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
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

  return (
    <form
      onSubmit={handleSave}
      className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 space-y-5 transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-oxxoDark dark:text-slate-100">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Configuración del Portal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cedis, Faltante operativo, Personalizacion, Rol de turnos y Seguimiento a tiendas.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
              Guardado
            </span>
          )}
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-200 hover:text-slate-900 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 px-3 py-2 rounded-lg transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar valores
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-oxxoRed hover:bg-red-700 px-4 py-2 rounded-lg transition shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            Guardar cambios
          </button>
        </div>
      </div>

      {/* Configuración general del portal vs Configuración de módulos */}
      <div className="flex flex-col gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
            Portal:
          </span>
          {GENERAL_CONFIG_TABS.map((tab) => {
            const IconComponent = tab.icon;
            const isActive = activeConfigTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveConfigTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                  isActive
                    ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <IconComponent className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
            Módulos:
          </span>
          {MODULE_CONFIG_TABS.map((tab) => {
            const IconComponent = tab.icon;
            const isActive = activeConfigTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveConfigTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                  isActive
                    ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <IconComponent className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Cedis */}
      {activeConfigTab === 'cedis' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <Building2 className="w-4 h-4 text-oxxoRed" />
            Gestión de CEDIS
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            CEDIS activo: <strong>{String(cedisName || 'Saltillo').toUpperCase()}</strong>.
            Puedes agregar, modificar o quitar CEDIS cuando lo requieras.
          </p>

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
              placeholder="Agregar nuevo CEDIS..."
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

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {cedisList.map((item, idx) => {
              const isSelected = cedisName.toLowerCase() === item.toLowerCase();
              const isEditing = editingCedisIdx === idx;

              return (
                <div
                  key={`${item}-${idx}`}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs ${
                    isSelected
                      ? 'bg-red-50/80 dark:bg-red-950/30 font-bold'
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
                        className="flex-1 px-2 py-1 text-xs border border-oxxoRed rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmEditCedis(idx)}
                        title="Guardar nombre"
                        className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCedisIdx(null)}
                        title="Cancelar"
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
                        className="flex items-center gap-2 text-left flex-1 text-slate-800 dark:text-slate-100 hover:text-oxxoRed"
                      >
                        {isSelected ? (
                          <span className="relative flex h-3 w-3 shrink-0" title="CEDIS activo">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
                          </span>
                        ) : (
                          <span className="w-3 h-3 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
                        )}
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
                          className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 rounded transition"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCedis(idx)}
                          disabled={cedisList.length <= 1}
                          title={
                            cedisList.length <= 1
                              ? 'Debe quedar al menos un CEDIS'
                              : 'Quitar CEDIS'
                          }
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 rounded transition disabled:opacity-30 disabled:cursor-not-allowed"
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

      {/* Pestaña Avance de produccion: parpadeo y color por área según porcentaje restante */}
      {activeConfigTab === 'avance' && (
        <div className="max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Avance de producción — Parpadeo y color por área (% restante)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Elige el porcentaje de restante y el color parpadeante para cada área (Cajas, Piezas,
              Refri o Todas) en el Dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={newRuleArea}
              onChange={(e) => setNewRuleArea(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-oxxoRed"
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
              className="w-32 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
            />

            <select
              value={newRuleColor}
              onChange={(e) => setNewRuleColor(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-oxxoRed"
            >
              <option value="emerald">Verde</option>
              <option value="amber">Amarillo</option>
              <option value="red">Rojo</option>
              <option value="sky">Azul</option>
              <option value="purple">Morado</option>
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 px-2">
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
              Agregar
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {localAvanceRules.map((rule) => (
              <div
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs bg-white dark:bg-slate-950"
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

                  <span className="text-slate-600 dark:text-slate-300">Restante &lt;</span>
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
                    className={`px-2 py-1 rounded text-[10px] font-bold ${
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
                  title="Quitar regla"
                  className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 rounded transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Faltante operativo */}
      {activeConfigTab === 'faltante' && (
        <div className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Pasillos Piezas (Col A)
            </label>
            <textarea
              rows={10}
              value={piezasText}
              onChange={(e) => setPiezasText(e.target.value)}
              placeholder={'Ej:\n54\n55'}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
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
              rows={10}
              value={refriText}
              onChange={(e) => setRefriText(e.target.value)}
              placeholder={'Ej:\n10\n11'}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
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
              rows={10}
              value={cajasText}
              onChange={(e) => setCajasText(e.target.value)}
              placeholder={'Ej:\n20\n21'}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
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
              rows={10}
              value={uda5Text}
              onChange={(e) => setUda5Text(e.target.value)}
              placeholder="Códigos de Item UDA5..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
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
              rows={10}
              value={posibleUdaText}
              onChange={(e) => setPosibleUdaText(e.target.value)}
              placeholder="Códigos de Posible UDA..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-oxxoRed"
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
              rows={10}
              value={commentsText}
              onChange={(e) => setCommentsText(e.target.value)}
              placeholder="Escribe opciones estándar..."
              className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-oxxoRed"
            />
            <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
              {parseLines(commentsText).length} opciones
            </p>
          </div>
        </div>

        {/* Comentarios a graficar: solo los que aparecen en Comentarios Homologados, en blanco por defecto */}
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

        {/* Elegir qué comentario graficar por usuario dependiendo el comentario */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Comentario a graficar por usuario
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={userChartComment}
              onChange={(e) => setUserChartComment(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-oxxoRed"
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

      {/* 3. Personalizacion */}
      {activeConfigTab === 'apariencia' && (
        <div className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <Palette className="w-4 h-4 text-oxxoRed" />
            Tema visual, translúcido y paletas ({darkMode ? 'Modo Oscuro' : 'Modo Claro'})
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Alterna entre modo claro y oscuro, activa el modo translúcido con efectos blur y elige
            la paleta de colores o monocromática para todo el portal y sus gráficas.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleDarkMode && onToggleDarkMode(false)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold border transition ${
                !darkMode
                  ? 'bg-oxxoYellow text-slate-900 border-oxxoYellow shadow-sm'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Sun className="w-4 h-4" />
              Modo Claro
            </button>

            <button
              type="button"
              onClick={() => onToggleDarkMode && onToggleDarkMode(true)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold border transition ${
                darkMode
                  ? 'bg-oxxoRed text-white border-oxxoRed shadow-sm'
                  : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
              }`}
            >
              <Moon className="w-4 h-4" />
              Modo Oscuro
            </button>


          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Paletas de color y monocromáticas
            </span>
            <div className="grid grid-cols-1 gap-2">
              {COLOR_PALETTES.map((pal) => {
                const active = paletteId === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => onChangePalette && onChangePalette(pal.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border text-left text-xs transition ${
                      active
                        ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30 font-bold text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <span className="truncate">{pal.name}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <span
                        className="w-4 h-4 rounded-full border border-slate-400/50"
                        style={{ backgroundColor: pal.swatchA }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-slate-400/50"
                        style={{ backgroundColor: pal.swatchB }}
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
          </div>

          {paletteId === 'oxxo-blur-animado' && (
            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Colores del tema animado Blur
              </span>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <label className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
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
                <label className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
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
                <label className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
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

          {paletteId === 'estaciones-mexico' && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
              Decoración activa de temporada y festividades oficiales de México según la fecha del calendario.
            </div>
          )}
        </div>
      )}

      {/* 4. Rol de turnos */}
      {activeConfigTab === 'turnos' && (
        <div className="space-y-4 max-w-3xl">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Clock className="w-4 h-4 text-oxxoRed" />
              Rol de turnos operativos (y opción General acumulada)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Configura el nombre y rango horario de cada turno para la detección automática y el
              selector superior. Además de estos 3 turnos, el selector incluye{' '}
              <strong>General (Acumulado 3 turnos)</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                    className="w-full px-2.5 py-1.5 text-xs uppercase border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Hora inicio
                    </label>
                    <input
                      type="time"
                      value={shift.startTime}
                      onChange={(e) =>
                        handleShiftFieldChange(idx, 'startTime', e.target.value)
                      }
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Hora fin
                    </label>
                    <input
                      type="time"
                      value={shift.endTime}
                      onChange={(e) =>
                        handleShiftFieldChange(idx, 'endTime', e.target.value)
                      }
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Seguimiento a tiendas */}
      {activeConfigTab === 'tiendas' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
          <div className="space-y-3">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <MessageSquarePlus className="w-4 h-4 text-oxxoRed" />
              Comentarios homologados para Aperturas / tiendas cerradas
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Estas opciones aparecerán como sugerencias rápidas al editar comentarios en la tabla y
              alimentarán los filtros y gráficas.
            </p>
            <textarea
              rows={9}
              value={storesCommentsText}
              onChange={(e) => setStoresCommentsText(e.target.value)}
              placeholder="Un comentario homologado por línea..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-oxxoRed"
            />
            <p className="text-[11px] text-slate-400">
              {parseLines(storesCommentsText).length} comentarios homologados configurados
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <MessageSquarePlus className="w-4 h-4 text-oxxoRed" />
              Comentarios homologados para tiendas auditadas FNE
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Opciones homologadas para elegir en tiendas auditadas de TOP FNE.
            </p>
            <textarea
              rows={9}
              value={fneCommentsText}
              onChange={(e) => setFneCommentsText(e.target.value)}
              placeholder="Un comentario homologado para tiendas auditadas FNE por línea..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-oxxoRed"
            />
            <p className="text-[11px] text-slate-400">
              {parseLines(fneCommentsText).length} comentarios homologados FNE configurados
            </p>
          </div>
        </div>
      )}
      {/* 6. Tendencia productividad (Motor productivo) */}
      {activeConfigTab === 'productividad' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Tendencia productividad · Observaciones por surtidor
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Configura si se muestran las observaciones en el análisis por surtidor y los umbrales de alerta.
            </p>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-xs font-bold">
            <span>Mostrar columna y bloque de Observaciones por surtidor</span>
            <input
              type="checkbox"
              checked={prodShowObs}
              onChange={(e) => setProdShowObs(e.target.checked)}
              className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="block font-bold text-slate-700 dark:text-slate-200">
                Umbral de caída entre horas (% restante)
              </span>
              <input
                type="number"
                min="5"
                max="95"
                value={prodDropPct}
                onChange={(e) => setProdDropPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="block font-bold text-slate-700 dark:text-slate-200">
                Umbral bajo rendimiento vs promedio (% equipo)
              </span>
              <input
                type="number"
                min="10"
                max="100"
                value={prodLowRatePct}
                onChange={(e) => setProdLowRatePct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </label>
          </div>
        </div>
      )}

    </form>
  );
}
