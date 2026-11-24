import React from 'react';

/**
 * Gráfica circular / de pastel en SVG con porcentaje central y tooltip al pasar el cursor.
 * Usa los colores de la paleta activa (oxxoRed, oxxoYellow, oxxoDark).
 */
export default function PastelPieChart({
  value = 0,
  total = 0,
  label = '',
  primaryColor = 'var(--color-primary, #E30613)',
  secondaryColor = 'var(--color-secondary, #FBB017)',
  trackColor = 'rgba(148, 163, 184, 0.22)',
  size = 76,
  strokeWidth = 10,
}) {
  const safeTotal = Number(total) > 0 ? Number(total) : 0;
  const safeVal = Math.max(0, Number(value) || 0);
  const pct = safeTotal > 0 ? Math.min(100, (safeVal / safeTotal) * 100) : 0;
  const remainingPct = Math.max(0, 100 - pct);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        title={`${label}: ${safeVal.toLocaleString('es-MX')} (${pct.toFixed(1)}%) · Restante: ${remainingPct.toFixed(1)}%`}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          {remainingPct > 0 && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={secondaryColor}
              strokeWidth={strokeWidth}
              strokeDasharray={`${(remainingPct / 100) * circumference} ${circumference}`}
              strokeDashoffset={-circumference + dashOffset}
              className="transition-all duration-500"
            />
          )}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={primaryColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <span className="absolute text-xs font-black text-slate-800 dark:text-white">
          {pct.toFixed(0)}%
        </span>
      </div>
      {label && (
        <span className="mt-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
          {label}
        </span>
      )}
    </div>
  );
}
