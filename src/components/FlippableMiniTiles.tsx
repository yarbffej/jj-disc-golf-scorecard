import React, { useState } from 'react';
import { DiscItem, getDiscCardImageUrl } from '../data/initialData';
import { DiscTelemetryRow, formatRelativePar } from '../utils/analytics';

export type MiniTileAccent = 'lime' | 'cyan' | 'yellow' | 'pink';

export interface FlippableDiscStatTileProps {
  row: DiscTelemetryRow;
  variant: 'favorites' | 'mostUsed' | 'leastThrown' | 'toughest';
  rank?: number;
  maxHolesForBar?: number;
  compact?: boolean;
  onOpenCard?: (disc: DiscItem) => void;
}

const VARIANT_ACCENT: Record<FlippableDiscStatTileProps['variant'], MiniTileAccent> = {
  favorites: 'lime',
  mostUsed: 'cyan',
  leastThrown: 'yellow',
  toughest: 'pink'
};

function formatAvgRelPar(avg: number | null): string {
  if (avg === null) return '—';
  if (avg > 0) return `+${avg}`;
  return `${avg}`;
}

export const FlippableDiscStatTile: React.FC<FlippableDiscStatTileProps> = ({
  row,
  variant,
  rank,
  maxHolesForBar,
  compact = false,
  onOpenCard
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const accent = VARIANT_ACCENT[variant];
  const thumbUrl = getDiscCardImageUrl(row.disc);
  const flightTag = `[${row.disc.speed}|${row.disc.glide}|${row.disc.turn}|${row.disc.fade}]`;

  const toggleFlip = () => setIsFlipped((prev) => !prev);
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleFlip();
    }
  };

  const usagePct =
    variant === 'mostUsed' && maxHolesForBar
      ? Math.max(10, Math.round((row.totalHolesUsed / Math.max(1, maxHolesForBar)) * 100))
      : null;

  return (
    <div
      className="mini-flip-scene"
      data-accent={accent}
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label={`${row.disc.name} — tap to ${isFlipped ? 'show stats' : 'read commentary and course notes'}`}
      onClick={toggleFlip}
      onKeyDown={handleKeyDown}
    >
      <div className={`mini-flip-card ${isFlipped ? 'is-flipped' : ''}`}>
        {/* FRONT FACE: Clean, Scannable Thumbnail + Disc Name + 2-3 Key Stats */}
        <div
          className={`mini-flip-face mini-flip-front ${
            compact ? 'min-h-[90px] p-2' : 'min-h-[98px] p-2.5'
          } flex items-center gap-2.5`}
        >
          {/* Portrait Trading-Card Thumbnail */}
          <div
            className={`${
              compact ? 'w-10 h-[54px]' : 'w-11 h-[60px]'
            } rounded-md overflow-hidden shrink-0 mini-flip-thumb relative flex items-center justify-center`}
          >
            {thumbUrl ? (
              <img
                src={thumbUrl}
                alt={row.disc.name}
                loading="lazy"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <span
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: row.disc.colorHex }}
              />
            )}
          </div>

          {/* Core Scannable Info (Zero Commentary Paragraphs) */}
          <div className="min-w-0 flex-1 flex flex-col justify-center gap-1">
            <div className="flex items-center justify-between gap-1.5">
              <div className="min-w-0 flex items-center gap-1">
                {rank !== undefined && (
                  <span className="font-mono-tabular text-[11px] font-extrabold mini-accent-text shrink-0">
                    #{rank}
                  </span>
                )}
                <span className="text-xs font-extrabold truncate mini-ink-text">
                  {row.disc.name}
                  {row.disc.archived ? ' (Vault)' : ''}
                </span>
              </div>
              <span
                className="mini-flip-indicator shrink-0"
                title="Tap to flip for commentary"
                aria-hidden="true"
              >
                ↻
              </span>
            </div>

            {variant === 'favorites' && (
              <div className="flex items-center justify-between gap-1.5 font-mono-tabular">
                {row.totalHolesUsed > 0 ? (
                  <>
                    <span className="text-[11px] font-extrabold mini-accent-text truncate">
                      ★ {row.birdies} ({row.birdieRate}%)
                    </span>
                    <span className="text-[10.5px] font-bold mini-muted-text shrink-0">
                      {row.totalHolesUsed}H · Avg {formatAvgRelPar(row.avgRelPar)}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-extrabold mini-accent-text truncate">
                      {flightTag}
                    </span>
                    <span className="text-[10.5px] font-bold mini-muted-text shrink-0">
                      0H · New
                    </span>
                  </>
                )}
              </div>
            )}

            {variant === 'mostUsed' && (
              <>
                <div className="flex items-center justify-between gap-1.5 font-mono-tabular">
                  <span className="text-[11px] font-extrabold mini-accent-text shrink-0">
                    {row.totalHolesUsed} {row.totalHolesUsed === 1 ? 'Hole' : 'Holes'}
                  </span>
                  <span className="text-[10.5px] font-bold mini-muted-text truncate">
                    {row.birdies}★ · {row.teeAndFairwayThrows}T / {row.puttAndApproachThrows}P
                  </span>
                </div>
                {usagePct !== null && (
                  <div className="w-full h-1.5 rounded-full hud-telemetry-track overflow-hidden">
                    <div
                      style={{ width: `${usagePct}%` }}
                      className="h-full rounded-full mini-accent-bg"
                    />
                  </div>
                )}
              </>
            )}

            {variant === 'leastThrown' && (
              <div className="flex items-center justify-between gap-1.5 font-mono-tabular">
                <span className="text-[11px] font-extrabold mini-accent-text shrink-0">
                  {row.totalHolesUsed} {row.totalHolesUsed === 1 ? 'Hole' : 'Holes'}
                </span>
                <span className="text-[10.5px] font-bold mini-muted-text truncate">
                  {row.totalHolesUsed === 0
                    ? 'Awaiting Debut'
                    : row.birdies > 0
                    ? `${row.birdies}★ Birdie · ${row.disc.type.replace(' Driver', '')}`
                    : `${row.disc.type.replace(' Driver', '')} · ${row.disc.stabilitySlot}`}
                </span>
              </div>
            )}

            {variant === 'toughest' && (
              <div className="flex items-center justify-between gap-1.5 font-mono-tabular">
                <span className="text-[11px] font-extrabold mini-accent-text shrink-0">
                  Avg {formatAvgRelPar(row.avgRelPar)}
                </span>
                <span className="text-[10.5px] font-bold mini-muted-text truncate">
                  {row.totalHolesUsed}H · {row.parOrBetterRate}% Par+
                </span>
              </div>
            )}

            {/* Clean 3rd micro-stat line (non-commentary) */}
            {variant !== 'mostUsed' && (
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono-tabular mini-muted-text">
                <span className="truncate">
                  {row.totalHolesUsed > 0
                    ? `Top: ${row.topCourse}`
                    : row.disc.weightGrams
                    ? `${row.disc.weightGrams}g · ${row.disc.plastic}`
                    : row.disc.plastic}
                </span>
                <span className="shrink-0 opacity-85">{flightTag}</span>
              </div>
            )}
          </div>
        </div>

        {/* BACK FACE: Full Commentary / Debut Notes + Top Course + Quick Card Jump */}
        <div
          className={`mini-flip-face mini-flip-back ${
            compact ? 'p-2' : 'p-2.5'
          } flex flex-col justify-between gap-1`}
        >
          <div className="flex items-center justify-between gap-1.5 border-b hud-hairline pb-1 shrink-0">
            <span className="text-[10.5px] font-extrabold truncate mini-accent-text">
              {row.disc.name}
              {row.topCourse !== '—' ? ` · ${row.topCourse}` : ''}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {onOpenCard && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenCard(row.disc);
                  }}
                  className="mini-open-card-btn"
                  title={`Open ${row.disc.name} trading card`}
                >
                  Card ↗
                </button>
              )}
              <span className="mini-flip-indicator" aria-hidden="true">
                ↻
              </span>
            </div>
          </div>

          <p className="text-[10.5px] leading-snug mini-ink-text mini-flip-scroll overflow-y-auto flex-1 pr-1">
            {row.commentaryVerdict}
          </p>

          <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono-tabular mini-muted-text shrink-0 pt-0.5">
            <span className="truncate">
              {row.disc.weightGrams ? `${row.disc.weightGrams}g · ` : ''}
              {flightTag}
            </span>
            <span className="shrink-0">
              {row.lastUsedDate ? `Last ${row.lastUsedDate.slice(5)}` : '0H Logged'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface FlippableFormChipProps {
  courseName: string;
  shortCourse: string;
  fullDate: string;
  holesCount: number;
  totalScore: number;
  rawRelPar: number;
  birdies: number;
  quickNote: string;
}

export const FlippableFormChip: React.FC<FlippableFormChipProps> = ({
  courseName,
  shortCourse,
  fullDate,
  holesCount,
  totalScore,
  rawRelPar,
  birdies,
  quickNote
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const accent: MiniTileAccent = rawRelPar <= 0 ? 'lime' : 'cyan';

  const toggleFlip = () => setIsFlipped((prev) => !prev);
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleFlip();
    }
  };

  return (
    <div
      className="mini-flip-scene"
      data-accent={accent}
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label={`${courseName} (${totalScore}, ${formatRelativePar(rawRelPar)}) — tap to flip for date and round notes`}
      onClick={toggleFlip}
      onKeyDown={handleKeyDown}
    >
      <div className={`mini-flip-card ${isFlipped ? 'is-flipped' : ''}`}>
        {/* FRONT: Course + Score + Relative Par */}
        <div className="mini-flip-face mini-flip-front min-h-[88px] px-2.5 py-2 flex flex-col justify-between text-left">
          <div className="flex items-center justify-between gap-1">
            <span
              title={courseName}
              className="text-[10.5px] font-bold mini-muted-text truncate block flex-1"
            >
              {shortCourse}
            </span>
            <span className="mini-flip-indicator shrink-0" aria-hidden="true">
              ↻
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-1 font-mono-tabular mt-1">
            <span
              className={`font-display text-xl font-black leading-none ${
                rawRelPar <= 0 ? 'mini-accent-text' : 'mini-ink-text'
              }`}
            >
              {totalScore}
            </span>
            <span className="text-xs font-extrabold mini-accent-text">
              {formatRelativePar(rawRelPar)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[9.5px] font-mono-tabular mini-muted-text mt-1">
            <span>{holesCount}H</span>
            <span>{birdies > 0 ? `${birdies}★ Birdie${birdies === 1 ? '' : 's'}` : fullDate.slice(5)}</span>
          </div>
        </div>

        {/* BACK: Date + Quick Round Note */}
        <div className="mini-flip-face mini-flip-back p-2 flex flex-col justify-between gap-1 text-left">
          <div className="flex items-center justify-between gap-1 border-b hud-hairline pb-0.5 shrink-0">
            <span className="text-[10px] font-mono-tabular font-extrabold mini-accent-text truncate">
              {fullDate}
            </span>
            <span className="mini-flip-indicator shrink-0" aria-hidden="true">
              ↻
            </span>
          </div>
          <p className="text-[10px] leading-snug mini-ink-text mini-flip-scroll overflow-y-auto flex-1 pr-1">
            {quickNote}
          </p>
        </div>
      </div>
    </div>
  );
};

export interface FlippableLoadoutTileProps {
  disc: DiscItem;
  slotLabel: string;
  roleText: string;
  accent?: MiniTileAccent;
  onOpenCard?: (disc: DiscItem) => void;
}

export const FlippableLoadoutTile: React.FC<FlippableLoadoutTileProps> = ({
  disc,
  slotLabel,
  roleText,
  accent = 'cyan',
  onOpenCard
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const thumbUrl = getDiscCardImageUrl(disc);
  const flightTag = `[${disc.speed}|${disc.glide}|${disc.turn}|${disc.fade}]`;

  const toggleFlip = () => setIsFlipped((prev) => !prev);
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleFlip();
    }
  };

  return (
    <div
      className="mini-flip-scene"
      data-accent={accent}
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label={`${disc.name} (${slotLabel}) — tap to flip for tactical bag role`}
      onClick={toggleFlip}
      onKeyDown={handleKeyDown}
    >
      <div className={`mini-flip-card ${isFlipped ? 'is-flipped' : ''}`}>
        {/* FRONT: Clean Thumbnail + Slot + Disc Name + Flight Numbers */}
        <div className="mini-flip-face mini-flip-front min-h-[92px] p-2.5 flex items-center gap-2.5">
          <div className="w-11 h-[60px] rounded-md overflow-hidden shrink-0 mini-flip-thumb relative flex items-center justify-center">
            {thumbUrl ? (
              <img
                src={thumbUrl}
                alt={disc.name}
                loading="lazy"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <span
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: disc.colorHex }}
              />
            )}
          </div>

          <div className="min-w-0 flex-1 flex flex-col justify-center gap-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10.5px] font-mono-tabular font-extrabold mini-accent-text truncate">
                {slotLabel} · {flightTag}
              </span>
              <span className="mini-flip-indicator shrink-0" aria-hidden="true">
                ↻
              </span>
            </div>
            <div className="text-xs sm:text-sm font-extrabold mini-ink-text truncate">
              {disc.weightGrams ? `${disc.weightGrams}g ` : ''}
              {disc.name}
            </div>
            <div className="text-[10px] font-mono-tabular mini-muted-text truncate">
              {disc.type} · {disc.stabilitySlot} · {disc.plastic}
            </div>
          </div>
        </div>

        {/* BACK: Full Tactical Bag Role + Quick Card Jump */}
        <div className="mini-flip-face mini-flip-back p-2.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between gap-1.5 border-b hud-hairline pb-1 shrink-0">
            <span className="text-[10.5px] font-mono-tabular font-extrabold mini-accent-text truncate">
              {slotLabel} · {disc.name}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {onOpenCard && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenCard(disc);
                  }}
                  className="mini-open-card-btn"
                  title={`Open ${disc.name} trading card`}
                >
                  Card ↗
                </button>
              )}
              <span className="mini-flip-indicator" aria-hidden="true">
                ↻
              </span>
            </div>
          </div>
          <p className="text-[10.5px] leading-snug mini-ink-text mini-flip-scroll overflow-y-auto flex-1 pr-1">
            {roleText}
          </p>
        </div>
      </div>
    </div>
  );
};
