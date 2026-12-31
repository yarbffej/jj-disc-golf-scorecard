import React, { useMemo, useState } from 'react';
import {
  Play,
  Disc,
  History,
  BarChart3,
  Mic,
  CheckCircle2,
  Share2,
  Database,
  Copy,
  Download,
  FileText,
  Sparkles,
  Trophy,
  ArrowRight,
  Map as MapIcon
} from 'lucide-react';
import {
  ActiveRoundState,
  BgThemeMode,
  CaddieScenario,
  CourseTemplate,
  DiscItem,
  HistoricalRound
} from '../data/initialData';
import { formatRelativePar, getCoursePersonalBest } from '../utils/analytics';
import { generateFullChatGptReport } from '../utils/reportGenerator';
import { playChainRattleSfx } from '../utils/soundFx';

interface ThemeOption {
  id: BgThemeMode;
  label: string;
  surface: 'light' | 'dark';
  swatch: string;
}

interface HomeHubViewProps {
  courses: CourseTemplate[];
  bag: DiscItem[];
  history: HistoricalRound[];
  roundState: ActiveRoundState;
  hasActiveRound?: boolean;
  readOnly?: boolean;
  bgTheme: BgThemeMode;
  bgThemeOptions: ReadonlyArray<ThemeOption>;
  onChangeBgTheme: (theme: BgThemeMode) => void;
  onStartConfiguredRound: (params: {
    courseKey: string;
    windCondition: CaddieScenario;
    voiceRecordingConfirmed: boolean;
    activePlayerIds?: string[];
    initialTranscript?: string;
  }) => void;
  onResumeLiveRound: () => void;
  onOpenVoiceLogImporter?: () => void;
  onOpenShotFinder?: () => void;
  onNavigateTab: (
    tab: 'live' | 'atlas' | 'courses' | 'rivalry' | 'history' | 'sync' | 'dashboard',
    bagOwnerFilter?: 'jeffery' | 'jack' | 'all',
    courseKeyOrName?: string
  ) => void;
}

export const HomeHubView: React.FC<HomeHubViewProps> = ({
  courses,
  bag,
  history,
  roundState,
  hasActiveRound = false,
  readOnly = false,
  bgTheme,
  bgThemeOptions,
  onChangeBgTheme,
  onStartConfiguredRound,
  onResumeLiveRound,
  onOpenShotFinder,
  onNavigateTab
}) => {
  // Count how many times each course has been played in history
  const coursePlayCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of courses) {
      counts[c.key] = 0;
    }
    for (const r of history) {
      const nameLower = (r.courseName || '').toLowerCase();
      for (const c of courses) {
        if (
          nameLower.includes(c.name.toLowerCase()) ||
          (c.key === 'sarko' && (nameLower.includes('sar-ko-par') || nameLower.includes('sarko'))) ||
          (c.key === 'mize' && nameLower.includes('mize')) ||
          (c.key === 'artnine' && nameLower.includes('art nine')) ||
          (c.key === 'harmon' && nameLower.includes('harmon')) ||
          (c.key === 'blackhoof' &&
            nameLower.includes('black hoof') &&
            !nameLower.includes('championship')) ||
          (c.key === 'cedarridge' && nameLower.includes('cedar ridge')) ||
          (c.key === 'smp_wooded' && nameLower.includes('shawnee mission wooded')) ||
          (c.key === 'prairie_pass' &&
            (nameLower.includes('prairie pass') || nameLower.includes('blue valley'))) ||
          (c.key === 'prairie_center' && nameLower.includes('prairie center')) ||
          (c.key === 'wyandotte' && nameLower.includes('wyandotte') && !nameLower.includes('short')) ||
          (c.key === 'wyandotte_short' && nameLower.includes('wyandotte') && nameLower.includes('short')) ||
          (c.key === 'riverfest_shorts' && nameLower.includes('riverfest') && !nameLower.includes('long') && !nameLower.includes('yellow')) ||
          (c.key === 'riverfest_longs' && nameLower.includes('riverfest') && (nameLower.includes('long') || nameLower.includes('yellow'))) ||
          (c.key === 'rosedale_uptop_veteran' && nameLower.includes('rosedale')) ||
          (c.key === 'lexington_lake_red' && nameLower.includes('lexington')) ||
          (c.key === 'heritage_park' && nameLower.includes('heritage'))
        ) {
          counts[c.key] = (counts[c.key] || 0) + 1;
          break;
        }
      }
    }
    return counts;
  }, [courses, history]);

  // Sort courses by most frequently played, with Sar-Ko-Par Trails always #1 at the top
  const sortedCourses = useMemo(() => {
    return [...courses].sort((a, b) => {
      if (a.key === 'sarko') return -1;
      if (b.key === 'sarko') return 1;
      const countDiff = (coursePlayCounts[b.key] || 0) - (coursePlayCounts[a.key] || 0);
      if (countDiff !== 0) return countDiff;
      return a.name.localeCompare(b.name);
    });
  }, [courses, coursePlayCounts]);

  const [showStartWizard, setShowStartWizard] = useState(false);
  const [selectedCourseKey, setSelectedCourseKey] = useState<string>('sarko');
  const [soloMode, setSoloMode] = useState<boolean>(
    (roundState.activePlayerIds || ['jeffery', 'jack']).length === 1
  );
  const [reportCopied, setReportCopied] = useState<boolean>(false);
  const [shareLinkCopied, setShareLinkCopied] = useState<boolean>(false);
  const [showReportPreview, setShowReportPreview] = useState<boolean>(false);
  const [showHeroRecap, setShowHeroRecap] = useState<boolean>(false);

  const handleCopyShareLink = async () => {
    playChainRattleSfx('tap');
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://yarbffej.github.io/jj-disc-golf-scorecard/';
    const shareUrl = `${base}?share=1`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareLinkCopied(true);
      setTimeout(() => setShareLinkCopied(false), 3000);
    } catch {
      window.prompt('Copy this Read-Only Share Link:', shareUrl);
    }
  };

  const jefferyDiscs = bag.filter((d) => d.ownerId !== 'jack' && !d.archived);
  const jackDiscs = bag.filter((d) => d.ownerId === 'jack' && !d.archived);

  const fullChatGptReport = useMemo(
    () =>
      generateFullChatGptReport({
        history,
        bag,
        courses,
        roster: [
          { id: 'jeffery', name: 'Jeffery' },
          { id: 'jack', name: 'Jack' }
        ],
        roundState
      }),
    [history, bag, courses, roundState]
  );

  const handleCopyFullReport = async () => {
    playChainRattleSfx('tap');
    try {
      await navigator.clipboard.writeText(fullChatGptReport);
      setReportCopied(true);
      setTimeout(() => setReportCopied(false), 3500);
    } catch {
      setShowReportPreview(true);
    }
  };

  const handleDownloadFullReport = () => {
    playChainRattleSfx('tap');
    const blob = new Blob([fullChatGptReport], {
      type: 'text/plain;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DG_Full_Gemini_Report_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const chosenCourse =
    sortedCourses.find((c) => c.key === selectedCourseKey) || sortedCourses[0];

  const buildNotesAppStarterTemplate = () => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    const timeStr = now.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit'
    });
    const totalPar = chosenCourse.holes.reduce((s, h) => s + h.par, 0);
    const totalDist = chosenCourse.holes.reduce((s, h) => s + h.distance, 0);
    return `🎙️ ${chosenCourse.name} (${chosenCourse.totalHoles} Holes · Par ${totalPar} · ${totalDist.toLocaleString()} ft)
Date: ${today} · ${timeStr}
Players: ${soloMode ? 'Jeffery (Solo)' : 'Jeffery & Jack'}

`;
  };

  const handleOpenPhoneNotesShare = async () => {
    playChainRattleSfx('tap');
    const text = buildNotesAppStarterTemplate();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignore
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${chosenCourse.name} Voice Log (${new Date().toISOString().slice(0, 10)})`,
          text
        });
      } catch {
        // User cancelled share sheet
      }
    }
  };

  const handleConfirmTeeOff = () => {
    playChainRattleSfx('birdie');
    onStartConfiguredRound({
      courseKey: selectedCourseKey,
      windCondition: 'calm',
      voiceRecordingConfirmed: true,
      activePlayerIds: soloMode ? ['jeffery'] : ['jeffery', 'jack']
    });
    setShowStartWizard(false);
  };

  // Dynamic Zine Cover Hero Metadata (from Live Round or Latest Logged Round)
  const latestRound = history[0] || null;
  const heroCourseName = hasActiveRound
    ? roundState.courseName
    : latestRound?.courseName || 'Sar-Ko-Par Trails';
  const heroCourseShort = heroCourseName
    .replace(' Flying Disc', '')
    .replace(' Trails', '')
    .trim();

  const latestJeff = latestRound?.players.find((p) => p.id === 'jeffery');
  const latestPar =
    latestRound?.par ||
    latestRound?.holes.reduce((s, h) => s + (h.par || 3), 0) ||
    27;
  const latestRel = latestJeff ? latestJeff.total - latestPar : 0;
  const latestBogeys = latestRound
    ? latestRound.holes.filter((h) => (h.scores.jeffery || 0) > (h.par || 3)).length
    : 0;
  const latestBirdies = latestRound
    ? latestRound.holes.filter(
        (h) => (h.scores.jeffery || 0) > 0 && h.scores.jeffery < (h.par || 3)
      ).length
    : 0;

  const sarkoPB = getCoursePersonalBest(heroCourseName, 'jeffery', history);
  const jackSarkoPB = getCoursePersonalBest(heroCourseName, 'jack', history);

  const heroHeadline = hasActiveRound
    ? `LIVE CARD // HOLE #${roundState.currentHoleIndex + 1} AT ${heroCourseShort.toUpperCase()}`
    : latestRound && latestJeff
    ? `LOG #${history.length} // ${
        latestBogeys === 0 ? 'BOGEY-FREE ' : ''
      }${latestJeff.total} (${formatRelativePar(latestRel)}) AT ${heroCourseShort.toUpperCase()}`
    : `FIELD ZINE // READY FOR TEE-OFF!`;

  const heroStatusPill = hasActiveRound
    ? `H#${roundState.currentHoleIndex + 1} OF ${roundState.totalHoles}`
    : latestRound && latestJeff
    ? `${latestJeff.total} (${formatRelativePar(latestRel)}) · ${latestBirdies} BIRDIE${
        latestBirdies === 1 ? '' : 'S'
      }${latestBogeys === 0 ? ' · ZERO BOGEYS' : ''}`
    : 'READY TO THROW';

  const heroRecapLine = hasActiveRound
    ? `Current active round on ${roundState.date} · Tap to jump right back to Hole #${roundState.currentHoleIndex + 1}!`
    : (latestRound?.notes || 'View hole-by-hole throws, discs & voice commentary on the scorecard.');

  const activeVibeMeta =
    bgThemeOptions.find((opt) => opt.id === bgTheme) || bgThemeOptions[0];
  const isDarkVibe = activeVibeMeta?.surface === 'dark';

  const latestScoreDisplay = hasActiveRound
    ? `H#${roundState.currentHoleIndex + 1}`
    : latestJeff
    ? `${latestJeff.total}`
    : '—';
  const latestRelDisplay = hasActiveRound
    ? `OF ${roundState.totalHoles}`
    : latestJeff
    ? formatRelativePar(latestRel)
    : 'READY';
  const latestJack = latestRound?.players.find((p) => p.id === 'jack');

  const renderOdometer = (val: string) => (
    <span className="eb-odometer" aria-label={val}>
      {val.split('').map((ch, i) => (
        <span key={i} className="eb-odometer-digit text-xl sm:text-2xl">
          {ch}
        </span>
      ))}
    </span>
  );

  const latestJackRel = latestJack ? latestJack.total - latestPar : 0;
  const latestJackBirdies = latestRound
    ? latestRound.holes.filter(
        (h) => (h.scores.jack || 0) > 0 && h.scores.jack < (h.par || 3)
      ).length
    : 0;

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0 max-w-4xl mx-auto">
      {/* 1. EARTHBOUND PARTY STATUS & LATEST ROUND DIALOGUE WINDOW */}
      <section className="eb-window overflow-hidden">
        {/* Top Onett RPG Banner Strip */}
        <div className="eb-window-header-band px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider opacity-90">
              {hasActiveRound ? '⚡ ACTIVE ROUND IN PROGRESS' : `★ LOG #${history.length} · ${latestRound?.date || ''}`}
            </div>
            <h1 className="font-display text-base sm:text-xl font-bold uppercase leading-tight truncate mt-0.5 zine-keep-color">
              ⛳ {heroCourseShort}
            </h1>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-black/25 border border-white/30 font-mono-tabular text-[11px] font-extrabold uppercase whitespace-nowrap">
            Par {latestPar}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Iconic EarthBound Rolling HP-Counter Player Status Cards (Ness & Paula style!) */}
          <div className={`grid grid-cols-1 ${latestJack || hasActiveRound ? 'sm:grid-cols-2' : ''} gap-3`}>
            {/* JEFFERY BATTLE CARD */}
            <div className="eb-battle-card">
              <div className="eb-battle-header" data-player="jeffery">
                <span className="text-xs sm:text-sm uppercase">JEFFERY</span>
                <span className="font-mono-tabular text-[10px] opacity-90">
                  {hasActiveRound ? `HOLE ${roundState.currentHoleIndex + 1}` : `${latestBirdies} BIRDIE${latestBirdies === 1 ? '' : 'S'}`}
                </span>
              </div>
              <div className="eb-checker-trim" aria-hidden="true" />
              <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-mono-tabular text-[10px] font-extrabold uppercase opacity-65">
                    {hasActiveRound ? 'ACTIVE HOLE' : 'SCORE'}
                  </div>
                  <div className="font-mono-tabular text-sm sm:text-base font-extrabold">
                    {latestRelDisplay}
                  </div>
                </div>
                {renderOdometer(latestScoreDisplay)}
              </div>
            </div>

            {/* JACK BATTLE CARD (Shown when duo round) */}
            {!hasActiveRound && latestJack && (
              <div className="eb-battle-card">
                <div className="eb-battle-header" data-player="jack">
                  <span className="text-xs sm:text-sm uppercase">JACK</span>
                  <span className="font-mono-tabular text-[10px] opacity-90">
                    {latestJackBirdies} BIRDIE{latestJackBirdies === 1 ? '' : 'S'}
                  </span>
                </div>
                <div className="eb-checker-trim" aria-hidden="true" />
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-mono-tabular text-[10px] font-extrabold uppercase opacity-65">
                      SCORE
                    </div>
                    <div className="font-mono-tabular text-sm sm:text-base font-extrabold">
                      {formatRelativePar(latestJackRel)}
                    </div>
                  </div>
                  {renderOdometer(String(latestJack.total))}
                </div>
              </div>
            )}
          </div>

          {/* Primary 1-Tap Actions: Dead Simple for Anyone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {readOnly ? (
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onNavigateTab('courses', 'jeffery');
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#38BDF8] text-slate-950 font-display text-xs sm:text-sm font-bold uppercase flex items-center justify-center gap-2 zine-pill-btn"
              >
                <Disc className="w-4 h-4 shrink-0" />
                <span>▶ Browse Disc Cards ({jefferyDiscs.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  setShowStartWizard((v) => !v);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#22C55E] text-slate-950 font-display text-xs sm:text-sm font-bold uppercase flex items-center justify-center gap-2 zine-pill-btn"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>{showStartWizard ? 'Close Setup' : 'Start New Round'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playChainRattleSfx('tap');
                if (readOnly) {
                  onNavigateTab('history');
                } else {
                  onResumeLiveRound();
                }
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F4C44E] text-slate-950 font-display text-xs sm:text-sm font-bold uppercase flex items-center justify-center gap-2 zine-pill-btn"
            >
              <span>
                {readOnly
                  ? 'Round History'
                  : hasActiveRound
                  ? `Resume Hole #${roundState.currentHoleIndex + 1}`
                  : 'Open Last Scorecard'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          {/* Collapsed by Default: Round Story & Course Personal Bests */}
          <details className="eb-disclosure">
            <summary>
              <span className="eb-summary-label">Round Story &amp; Course PBs</span>
              <span className="font-mono-tabular text-[11px] opacity-70">
                PB: {sarkoPB.bestTotal ?? '—'}
              </span>
            </summary>
            <div className="eb-disclosure-body space-y-2.5 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs font-bold">
                <Trophy className="w-3.5 h-3.5 shrink-0 text-[#B45309]" />
                <span>
                  {heroCourseShort}: Jeffery Best{' '}
                  {sarkoPB.bestTotal !== null
                    ? `${sarkoPB.bestTotal} (${formatRelativePar(sarkoPB.bestRelPar || 0)})`
                    : '—'}
                  {jackSarkoPB.bestTotal !== null
                    ? ` · Jack Best ${jackSarkoPB.bestTotal} (${formatRelativePar(
                        jackSarkoPB.bestRelPar || 0
                      )})`
                    : ''}
                </span>
              </div>
              <p className="leading-relaxed opacity-90">{heroRecapLine}</p>
            </div>
          </details>
        </div>
      </section>

      {/* PRE-ROUND TEE-OFF WIZARD (EXPANDS CLEANLY WHEN "START NEW ROUND" IS TAPPED) */}
      {showStartWizard && (
        <div className="eb-window p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b hud-hairline pb-3">
            <h2 className="font-display text-base sm:text-lg font-bold uppercase">
              ⛳ Pick Course &amp; Players
            </h2>
            <button
              type="button"
              onClick={() => setShowStartWizard(false)}
              className="px-3 py-1 rounded-lg zine-pill-btn vibe-nav-idle text-xs font-extrabold"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3 min-w-0">
              {/* Solo vs Duo Quick Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playChainRattleSfx('tap');
                    setSoloMode(false);
                  }}
                  className={`py-2 px-2.5 rounded-lg text-xs font-extrabold border-2 transition-colors ${
                    !soloMode
                      ? 'bg-[#38BDF8] text-slate-950 border-[#1C1A2E]'
                      : 'vibe-nav-idle'
                  }`}
                >
                  👥 Jeffery &amp; Jack
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playChainRattleSfx('tap');
                    setSoloMode(true);
                  }}
                  className={`py-2 px-2.5 rounded-lg text-xs font-extrabold border-2 transition-colors ${
                    soloMode
                      ? 'bg-[#D93848] text-white border-[#1C1A2E]'
                      : 'vibe-nav-idle'
                  }`}
                >
                  👤 Solo (Jeffery)
                </button>
              </div>

              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {sortedCourses.map((c) => {
                  const isChosen = c.key === selectedCourseKey;
                  const dist = c.holes.reduce((s, h) => s + h.distance, 0);
                  const playCount = coursePlayCounts[c.key] || 0;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => {
                        playChainRattleSfx('tap');
                        setSelectedCourseKey(c.key);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border-2 transition-all flex items-center justify-between ${
                        isChosen
                          ? 'bg-[#F4C44E] text-slate-950 border-[#1C1A2E]'
                          : 'vibe-nav-idle'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm">{c.name}</span>
                          {playCount > 0 && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono-tabular font-extrabold bg-emerald-100 text-emerald-900">
                              {playCount}×
                            </span>
                          )}
                        </div>
                        <div className="text-xs opacity-75 font-mono-tabular">
                          {c.totalHoles} Holes · {dist.toLocaleString()} ft
                        </div>
                      </div>
                      {isChosen && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3 min-w-0">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                  <Mic className="w-4 h-4 shrink-0 text-[#D93848]" />
                  <span>Optional: Start Voice Note</span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenPhoneNotesShare}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl vibe-nav-idle font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 zine-pill-btn"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>Share Starter Note</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playChainRattleSfx('tap');
                    setShowStartWizard(false);
                    onNavigateTab('atlas', undefined, selectedCourseKey);
                  }}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#38BDF8] text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 zine-pill-btn"
                >
                  <MapIcon className="w-4 h-4 shrink-0" />
                  <span>Preview Map &amp; Holes</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirmTeeOff}
                className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#22C55E] text-slate-950 font-display font-bold uppercase text-sm sm:text-base flex items-center justify-center gap-2 zine-pill-btn"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Tee Off Hole #1</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. EARTHBOUND RPG COMMAND MENU (CLEAN 2×2 — ZERO TEXT CLUTTER!) */}
      <section className="eb-window p-4 sm:p-5 space-y-3" aria-label="Main Menu">
        <div className="flex items-center justify-between gap-2 pb-1">
          <h2 className="font-display text-xs sm:text-sm font-bold uppercase tracking-wide">
            COMMAND MENU
          </h2>
          <span className="font-mono-tabular text-[11px] font-bold opacity-70">
            {courses.length} Courses · {history.length} Rounds
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              playChainRattleSfx('tap');
              onNavigateTab('courses', 'jeffery');
            }}
            className="eb-cmd-btn"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="eb-cursor-arrow text-[#D93848]" aria-hidden="true">▶</span>
              <Disc className="w-4 h-4 shrink-0 text-[#D93848]" />
              <span className="font-display text-xs sm:text-sm uppercase truncate">Disc Cards</span>
            </span>
            <span className="font-mono-tabular text-xs font-extrabold px-2 py-0.5 rounded-md bg-black/10 shrink-0">
              {jefferyDiscs.length} + {jackDiscs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChainRattleSfx('tap');
              onNavigateTab('atlas');
            }}
            className="eb-cmd-btn"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="eb-cursor-arrow text-[#0E6B94]" aria-hidden="true">▶</span>
              <MapIcon className="w-4 h-4 shrink-0 text-[#0E6B94]" />
              <span className="font-display text-xs sm:text-sm uppercase truncate">Courses</span>
            </span>
            <span className="font-mono-tabular text-xs font-extrabold px-2 py-0.5 rounded-md bg-black/10 shrink-0">
              {courses.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChainRattleSfx('tap');
              onNavigateTab('history');
            }}
            className="eb-cmd-btn"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="eb-cursor-arrow text-[#B45309]" aria-hidden="true">▶</span>
              <History className="w-4 h-4 shrink-0 text-[#B45309]" />
              <span className="font-display text-xs sm:text-sm uppercase truncate">History</span>
            </span>
            <span className="font-mono-tabular text-xs font-extrabold px-2 py-0.5 rounded-md bg-black/10 shrink-0">
              {history.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playChainRattleSfx('tap');
              onNavigateTab('rivalry');
            }}
            className="eb-cmd-btn"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="eb-cursor-arrow text-[#15803D]" aria-hidden="true">▶</span>
              <BarChart3 className="w-4 h-4 shrink-0 text-[#15803D]" />
              <span className="font-display text-xs sm:text-sm uppercase truncate">Stats &amp; H2H</span>
            </span>
            <span className="font-mono-tabular text-xs font-extrabold px-2 py-0.5 rounded-md bg-black/10 shrink-0">
              VIEW
            </span>
          </button>
        </div>
      </section>

      {/* 3. COLLAPSED BY DEFAULT: TOOLS, SHARE LINK & FULL REPORT EXPORT */}
      <details className="eb-disclosure">
        <summary>
          <span className="eb-summary-label">Tools, Share Link &amp; Export Report</span>
          <span className="font-mono-tabular text-[11px] opacity-65">Tap to open</span>
        </summary>
        <div className="eb-disclosure-body space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenShotFinder && (
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onOpenShotFinder();
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#38BDF8] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 zine-pill-btn"
              >
                <span>🎯 Shot Finder</span>
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#F4C44E] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 zine-pill-btn"
              >
                {shareLinkCopied ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Copy Share Link</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyFullReport}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#22C55E] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 zine-pill-btn"
            >
              {reportCopied ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Report Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copy Report</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadFullReport}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg vibe-nav-idle font-extrabold text-xs flex items-center gap-1.5 zine-pill-btn"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>.TXT</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playChainRattleSfx('tap');
                setShowReportPreview((v) => !v);
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg vibe-nav-idle font-extrabold text-xs flex items-center gap-1.5 zine-pill-btn"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{showReportPreview ? 'Hide Text' : 'View Text'}</span>
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onNavigateTab('sync');
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg vibe-nav-idle font-extrabold text-xs flex items-center gap-1.5 zine-pill-btn"
              >
                <Database className="w-3.5 h-3.5 shrink-0" />
                <span>Data &amp; Backup</span>
              </button>
            )}
          </div>

          {showReportPreview && (
            <div className="space-y-2 pt-2 border-t hud-hairline">
              <div className="flex items-center justify-between text-xs opacity-80">
                <span>Full Report ({fullChatGptReport.length.toLocaleString()} chars)</span>
                <span className="font-bold hidden sm:inline">Click box + Cmd/Ctrl+A</span>
              </div>
              <textarea
                readOnly
                value={fullChatGptReport}
                onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                rows={12}
                className="w-full rounded-xl bg-white p-3 text-xs font-mono text-slate-900 border-2 border-[#1C1A2E] focus:outline-none"
              />
            </div>
          )}
        </div>
      </details>
    </div>
  );
};
