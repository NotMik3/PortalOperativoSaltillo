import React from 'react';
import { Cloud, CloudOff } from 'lucide-react';
import { useSyncStatus } from '../data/useSyncStatus';

/** Indicador del estado de sincronización con el servidor compartido. */
export default function SyncBadge() {
  const { connected, everConnected, pending, lastSyncAt } = useSyncStatus();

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
  }

  return (
    <span
      role="status"
      aria-live="polite"
      title={title}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold shadow-sm ${tone}`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}
