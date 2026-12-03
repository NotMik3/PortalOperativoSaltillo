import React from 'react';
import { Cloud, CloudOff } from 'lucide-react';
import { useSyncStatus } from '../data/useSyncStatus';

// Traduce el error técnico a una causa y un arreglo entendibles.
function explainError(error) {
  const e = String(error || '');
  if (/variables de entorno|redis/i.test(e)) {
    return 'Falta conectar la base de datos (Upstash Redis) al proyecto en Vercel y volver a desplegar.';
  }
  if (/no json|unexpected token|<!doctype|<html/i.test(e)) {
    return 'La ruta /api/state no responde como API. Suele ser la protección de Vercel (Deployment Protection) o que la carpeta api no se desplegó.';
  }
  if (/404|not found|no existe/i.test(e)) {
    return 'No se encontró /api/state: la carpeta api no se desplegó.';
  }
  if (/failed to fetch|networkerror|load failed|network/i.test(e)) {
    return 'No hay red o el servidor no está disponible.';
  }
  return e || 'Motivo desconocido.';
}

/** Indicador del estado de sincronización con el servidor compartido. Un clic abre el diagnóstico (/api/state). */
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
      ? `Datos compartidos. Última sincronización: ${new Date(lastSyncAt).toLocaleTimeString('es-MX')}`
      : 'Datos compartidos con el servidor.';
  } else if (connected && pending > 0) {
    tone = 'bg-amber-500 text-slate-900';
    label = 'Guardando…';
    Icon = Cloud;
    title = `Enviando ${pending} cambio(s) al servidor.`;
  } else if (!connected && everConnected) {
    tone = 'bg-red-600 text-white';
    label = pending > 0 ? `Sin conexión · ${pending} pendiente(s)` : 'Sin conexión';
    title = 'Se perdió la conexión con el servidor. Tus cambios se guardan aquí y se enviarán al reconectar.';
  } else if (!connected && !everConnected && error) {
    // Nunca logró conectar: casi siempre es configuración del servidor
    tone = 'bg-amber-500 text-slate-900';
    label = 'Sin nube';
    title = `No se pudo conectar con el servidor compartido. ${explainError(error)} (clic para ver el estado)`;
  }

  return (
    <a
      href="/api/state"
      target="_blank"
      rel="noreferrer"
      role="status"
      aria-live="polite"
      title={title}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold shadow-sm no-underline ${tone}`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{label}</span>
    </a>
  );
}
