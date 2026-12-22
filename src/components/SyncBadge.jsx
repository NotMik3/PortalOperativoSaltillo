import React from 'react';
import { Cloud, CloudOff } from 'lucide-react';
import { useSyncStatus } from '../data/useSyncStatus';

function explainError(error) {
  const e = String(error || '');
  if (/variables de entorno|redis/i.test(e)) {
    return 'Falta conectar la base de datos (Upstash Redis) al proyecto en Vercel y volver a desplegar.';
  }
  if (/no json|unexpected token|<!doctype|<html/i.test(e)) {
    return 'La ruta /api/state no responde como API.';
  }
  if (/404|not found|no existe/i.test(e)) {
    return 'No se encontró /api/state.';
  }
  if (/failed to fetch|networkerror|load failed|network/i.test(e)) {
    return 'No hay red o el servidor no está disponible.';
  }
  return e || 'Motivo desconocido.';
}

export default function SyncBadge() {
  const { connected, everConnected, pending, lastSyncAt, error } = useSyncStatus();

  let tone = 'bg-white/15 text-white';
  let label = 'Local';
  let title = 'Sin servidor compartido: los datos se guardan sólo en este dispositivo.';
  let Icon = CloudOff;

  if (connected && pending === 0) {
    tone = 'bg-emerald-600 text-white';
    label = 'Sincronizado';
    Icon = Cloud;
    title = lastSyncAt
      ? `Sincronizado · Última sincronización: ${new Date(lastSyncAt).toLocaleTimeString('es-MX')}`
      : 'Sincronizado con el servidor.';
  } else if (connected && pending > 0) {
    tone = 'bg-amber-500 text-slate-900';
    label = `Sincronizando (${pending})`;
    Icon = Cloud;
    title = `Sincronizando: enviando ${pending} cambio(s) al servidor.`;
  } else if (!connected && everConnected) {
    tone = 'bg-red-600 text-white';
    label = pending > 0 ? `Sin conexión · ${pending}` : 'Sin conexión';
    title = 'Se perdió la conexión con el servidor. Tus cambios se guardan aquí y se enviarán al reconectar.';
  } else if (!connected && !everConnected && error) {
    tone = 'bg-amber-500 text-slate-900';
    label = 'Sin nube';
    title = `No se pudo conectar con el servidor compartido. ${explainError(error)}`;
  }

  return (
    <a
      href="/api/state"
      target="_blank"
      rel="noreferrer"
      role="status"
      aria-live="polite"
      aria-label={label}
      title={title}
      className={`group inline-flex items-center gap-0 hover:gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold shadow-sm no-underline transition-all ${tone}`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
        {label}
      </span>
    </a>
  );
}
