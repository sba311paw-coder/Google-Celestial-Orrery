import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { bvColorIndexToRgb, SelectedHygStar } from '../data/hygStars';

interface StarDetailsCardProps {
  star: SelectedHygStar | null;
  onClose: () => void;
}

function formatMagnitude(mag: number): string {
  const formatted = Math.abs(mag).toFixed(2);
  return mag < 0 ? `−${formatted}` : formatted;
}

export const StarDetailsCard: React.FC<StarDetailsCardProps> = ({ star, onClose }) => {
  if (!star) return null;

  const [r, g, b] = bvColorIndexToRgb(star.ci);
  const dotColor = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;

  const secondaryParts: string[] = [];
  if (star.bayerFlamsteed && star.bayerFlamsteed !== star.displayName) {
    secondaryParts.push(star.bayerFlamsteed);
  }
  if (star.hip && `HIP ${star.hip}` !== star.displayName) {
    secondaryParts.push(`HIP ${star.hip}`);
  }
  if (star.hd && `HD ${star.hd}` !== star.displayName && secondaryParts.length < 2) {
    secondaryParts.push(`HD ${star.hd}`);
  }

  return (
    <aside
      aria-label={`Star details: ${star.displayName}`}
      className="fixed bottom-20 left-4 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-700/80 bg-[#070b14]/95 shadow-2xl shadow-black/60 text-slate-100 pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/90">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/20"
            style={{ backgroundColor: dotColor, boxShadow: `0 0 8px ${dotColor}` }}
          />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 truncate leading-tight">
              {star.displayName}
            </h3>
            {secondaryParts.length > 0 && (
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {secondaryParts.join(' · ')}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close star details"
          className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 px-3.5 py-2.5 text-xs">
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-slate-500">Constellation</dt>
          <dd className="text-slate-200 font-medium mt-0.5 truncate">
            {star.constellationName ?? '—'}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-slate-500">Distance</dt>
          <dd className="text-slate-200 font-medium mt-0.5 truncate">{star.distanceLabel}</dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-slate-500">
            Apparent magnitude
          </dt>
          <dd className="text-slate-200 font-medium mt-0.5 font-mono">
            magnitude {formatMagnitude(star.mag)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] uppercase tracking-wider text-slate-500">Spectral type</dt>
          <dd className="text-slate-200 font-medium mt-0.5 font-mono truncate">
            {star.spectralType ?? 'Unknown'}
          </dd>
        </div>
      </dl>

      <div className="flex items-center justify-between px-3.5 py-1.5 border-t border-slate-800/80 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-indigo-400" />
          HYG v4.4 real star catalogue
        </span>
        {star.ci !== null && (
          <span className="font-mono text-slate-400">
            B−V {star.ci >= 0 ? '+' : '−'}
            {Math.abs(star.ci).toFixed(2)}
          </span>
        )}
      </div>
    </aside>
  );
};
