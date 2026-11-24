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

export const DEFAULT_CEDIS_LIST = [
  'Saltillo',
  'Monterrey',
  'Laguna',
  'Chihuahua',
  'Reynosa',
  'Tampico',
  'Monclova',
  'Nuevo Laredo',
];

export default function ConfigPanel({
  config,
  onSaveConfig,
  onResetDefaults,
  cedisName = 'Saltillo',
  cedisList = DEFAULT_CEDIS_LIST,
  onUpdateCedisList,
  onChangeCedis,
  shiftsConfig = DEFAULT_SHIFTS_CONFIG,
  onUpdateShiftsConfig,
  darkMode = false,
  onToggleDarkMode,
  initialSection = 'faltante',
}) {
  const [activeConfigTab, setActiveConfigTab] = useState(initialSection); // 'faltante' | 'tiendas' | 'turnos' | 'apariencia'
  const [piezasText, setPiezasText] = useState('');
  const [refriText, setRefriText] = useState('');
  const [cajasText, setCajasText] = useState('');
  const [uda5Text, setUda5Text] = useState('');
  const [commentsText, setCommentsText] = useState('');
  const [storesCommentsText, setStoresCommentsText] = useState('');
  const [localShifts, setLocalShifts] = useState(shiftsConfig);
  const [savedNotice, setSavedNotice] = useState(false);

  // Estados para agregar, editar y borrar CEDIS
  const [newCedisInput, setNewCedisInput] = useState('');
  const [editingCedisIdx, setEditingCedisIdx] = useState(null);
  const [editingCedisValue, setEditingCedisValue] = useState('');

  useEffect(() => {
    setActiveConfigTab(initialSection);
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
    setCommentsText((config.commentsCatalog || DEFAULT_COMMENTS_CATALOG).join('\n'));
    setStoresCommentsText(
      (config.storesCommentsCatalog || DEFAULT_STORES_COMMENTS_CATALOG).join('\n')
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
    onSaveConfig({
      piezas: parseLines(piezasText),
      refri: parseLines(refriText),
      cajas: parseLines(cajasText),
      uda5: parseLines(uda5Text),
      commentsCatalog: parsedComments.length > 0 ? parsedComments : DEFAULT_COMMENTS_CATALOG,
      storesCommentsCatalog:
        parsedStoresComments.length > 0
          ? parsedStoresComments
          : DEFAULT_STORES_COMMENTS_CATALOG,
    });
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
      className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 space-y-5"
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
              Administra parámetros de Faltante operativo, Seguimiento tiendas, Turnos, CEDIS y
              apariencia.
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

      {/* Sub-pestañas dentro de Configuración */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveConfigTab('faltante')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
            activeConfigTab === 'faltante'
              ? 'bg-oxxoRed text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Faltante operativo (Pasillos y Motivos)
        </button>

        <button
          type="button"
          onClick={() => setActiveConfigTab('tiendas')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
            activeConfigTab === 'tiendas'
              ? 'bg-oxxoYellow text-slate-900 shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          Seguimiento tiendas (Comentarios homologados)
        </button>

        <button
          type="button"
          onClick={() => setActiveConfigTab('turnos')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
            activeConfigTab === 'turnos'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Turnos operativos
        </button>

        <button
          type="button"
          onClick={() => setActiveConfigTab('apariencia')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
            activeConfigTab === 'apariencia'
              ? 'bg-oxxoDark text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          CEDIS y Personalización (Modo oscuro)
        </button>
      </div>

      {/* Sección 1: Configuración de Faltante Operativo */}
      {activeConfigTab === 'faltante' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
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
              {parseLines(commentsText).length} opciones para selector y gráfica
            </p>
          </div>
        </div>
      )}

      {/* Sección 2: Configuración de Seguimiento Tiendas */}
      {activeConfigTab === 'tiendas' && (
        <div className="max-w-xl space-y-3">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            <MessageSquarePlus className="w-4 h-4 text-oxxoRed" />
            Comentarios Homologados para Tiendas Cerradas y Aperturas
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
      )}

      {/* Sección 3: Configuración de Turnos Operativos */}
      {activeConfigTab === 'turnos' && (
        <div className="space-y-4 max-w-3xl">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Clock className="w-4 h-4 text-oxxoRed" />
              Horarios de Turnos Operativos (y opción General acumulada)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Configura el nombre y rango horario de cada turno para la detección automática y el
              selector superior. Además de estos 3 turnos, el selector incluye{' '}
              <strong>General (Acumulado 3 Turnos)</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {localShifts.map((shift, idx) => (
              <div
                key={shift.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3"
              >
                <div className="text-xs font-extrabold text-oxxoRed uppercase">
                  {shift.id}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Nombre visible
                  </label>
                  <input
                    type="text"
                    value={shift.shortLabel}
                    onChange={(e) =>
                      handleShiftFieldChange(idx, 'shortLabel', e.target.value)
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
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

      {/* Sección 4: Gestión de CEDIS (Agregar, Modificar, Borrar) y Modo Oscuro */}
      {activeConfigTab === 'apariencia' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <Building2 className="w-4 h-4 text-oxxoRed" />
              Administrar CEDIS (Agregar, Modificar o Borrar)
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selecciona el CEDIS activo para mostrarlo en el título:{' '}
              <strong>Portal operaciones {cedisName || 'Saltillo'}</strong>.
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

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
              {cedisList.map((item, idx) => {
                const isSelected = cedisName.toLowerCase() === item.toLowerCase();
                const isEditing = editingCedisIdx === idx;

                return (
                  <div
                    key={`${item}-${idx}`}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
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
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              isSelected ? 'bg-oxxoRed' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                          />
                          <span>{item}</span>
                          {isSelected && (
                            <span className="text-[10px] uppercase bg-oxxoRed text-white px-1.5 py-0.5 rounded">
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
                                : 'Borrar CEDIS'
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

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <Palette className="w-4 h-4 text-oxxoYellow" />
              Tema Visual de la Página
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cambia entre tema claro y modo oscuro en toda la interfaz.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onToggleDarkMode && onToggleDarkMode(false)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold border transition ${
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
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold border transition ${
                  darkMode
                    ? 'bg-oxxoRed text-white border-oxxoRed shadow-sm'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                }`}
              >
                <Moon className="w-4 h-4" />
                Modo Oscuro
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
