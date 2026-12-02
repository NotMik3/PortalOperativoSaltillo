import React, { useMemo } from 'react';

export const FESTIVITY_OPTIONS = [
  { id: 'auto', label: 'Automática (según fecha del calendario)', emojis: ['🎉', '✨', '🎊'] },
  { id: 'navidad', label: 'Navidad y Año Nuevo 🎄❄️🎅', emojis: ['🎄', '❄️', '🎅', '🎁', '⭐', '⛄'] },
  { id: 'muertos', label: 'Día de Muertos 💀🌼🕯️', emojis: ['💀', '🌼', '🕯️', '🧡', '🦋', '🍞'] },
  { id: 'patrias', label: 'Fiestas Patrias 🇲🇽🎺🌵', emojis: ['🇲🇽', '🎺', '🌵', '🎉', '🔥', '🌮'] },
  { id: 'valentin', label: 'San Valentín ❤️💘🌹', emojis: ['❤️', '💘', '🌹', '💖', '✨', '🍫'] },
  { id: 'halloween', label: 'Halloween 🎃👻🦇', emojis: ['🎃', '👻', '🦇', '🕷️', '🕸️', '🍬'] },
  { id: 'primavera', label: 'Primavera / Flores 🌸🦋🌻', emojis: ['🌸', '🦋', '🌻', '🌷', '☀️', '🐝'] },
  { id: 'verano', label: 'Verano / Sol ☀️🌴🌊', emojis: ['☀️', '🌴', '🌊', '🍉', '🕶️', '🍹'] },
];

export function resolveFestivityId(selectedFestivity = 'auto') {
  if (selectedFestivity && selectedFestivity !== 'auto') {
    return selectedFestivity;
  }
  const now = new Date();
  const mo = now.getMonth() + 1;
  const dy = now.getDate();
  if (mo === 12 || mo === 1) return 'navidad';
  if (mo === 11 && dy <= 5) return 'muertos';
  if (mo === 10 && dy >= 25) return 'halloween';
  if (mo === 9) return 'patrias';
  if (mo === 2 && dy >= 10 && dy <= 18) return 'valentin';
  if (mo >= 3 && mo <= 5) return 'primavera';
  return 'verano';
}

export default function FestivityOverlay({ active = false, festivityId = 'auto' }) {
  const resolvedId = resolveFestivityId(festivityId);
  const festObj = useMemo(
    () => FESTIVITY_OPTIONS.find((f) => f.id === resolvedId) || FESTIVITY_OPTIONS[1],
    [resolvedId]
  );

  const particles = useMemo(() => {
    const emojis = festObj.emojis;
    return Array.from({ length: 24 }, (_, idx) => {
      const emoji = emojis[idx % emojis.length];
      const leftPct = ((idx * 4.35 + (idx % 3) * 2.1) % 97).toFixed(2);
      const durationSec = (7 + (idx % 6) * 1.4).toFixed(1);
      const delaySec = ((idx * 0.65) % 8).toFixed(2);
      const sizePx = 18 + (idx % 4) * 5;
      const driftPx = idx % 2 === 0 ? 28 : -28;
      return {
        id: `fp-${resolvedId}-${idx}`,
        emoji,
        leftPct,
        durationSec,
        delaySec,
        sizePx,
        driftPx,
      };
    });
  }, [festObj, resolvedId]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-40 select-none"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="festivity-emoji-drop"
          style={{
            left: `${p.leftPct}%`,
            fontSize: `${p.sizePx}px`,
            animationDuration: `${p.durationSec}s`,
            animationDelay: `-${p.delaySec}s`,
            '--drift-x': `${p.driftPx}px`,
          }}
        >
          {p.emoji}
        </span>
      ))}
    </div>
  );
}
