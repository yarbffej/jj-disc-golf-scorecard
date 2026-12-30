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

  return (
    <div className="space-y-6 sm:space-y-8 min-w-0">
      {/* 0. FULL-BLEED EDITORIAL SPORTS BROADCAST BANNER (LATEST ROUND / LIVE CARD) */}
      <section className="hud-hero-banner -mx-3 sm:-mx-8 px-4 sm:px-8 py-5 sm:py-7 space-y-4">
        {/* Top Angled Broadcast Ribbons */}
        <div className="relative z-10 flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="hud-diagonal-ribbon text-[10px] sm:text-[11px]">
            {hasActiveRound ? '⚡ LIVE BROADCAST' : `★ LOG #${history.length}`}
          </span>
          <span className="hud-diagonal-ribbon-alt text-[10px] sm:text-[11px] max-w-full truncate">
            ⛳ {heroCourseShort}
            {latestRound?.date ? ` · ${latestRound.date}` : ''}
          </span>
          {!hasActiveRound && latestRound && (
            <span className="font-mono-tabular text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 opacity-90">
              {latestBirdies} BIRDIE{latestBirdies === 1 ? '' : 'S'}
              {latestBogeys === 0 ? ' · BOGEY-FREE' : ''}
            </span>
          )}
        </div>

        {/* Oversized Editorial Score Stage + Broadcast Headline */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-end">
          {/* Oversized Score Typography */}
          <div className="md:col-span-4 lg:col-span-3 flex items-baseline gap-3 min-w-0">
            <span className="hud-giant-score text-[3.4rem] sm:text-[4.6rem] lg:text-[5.25rem] zine-keep-color">
              {latestScoreDisplay}
            </span>
            <div className="space-y-0.5 min-w-0">
              <div className="font-mono-tabular text-lg sm:text-2xl font-black leading-none zine-keep-color">
                {latestRelDisplay}
              </div>
              <div className="font-mono-tabular text-[10px] font-extrabold uppercase tracking-widest opacity-85">
                {hasActiveRound
                  ? 'IN PROGRESS'
                  : latestJack
                  ? `VS JACK ${latestJack.total}`
                  : `PAR ${latestPar}`}
              </div>
            </div>
          </div>

          {/* Editorial Headline + Collapsible Round Recap */}
          <div className="md:col-span-8 lg:col-span-9 space-y-2 min-w-0">
            <h1 className="font-display text-xl sm:text-3xl lg:text-[2.1rem] font-black uppercase leading-[1.06] tracking-tight break-words zine-keep-color">
              {heroHeadline}
            </h1>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  setShowHeroRecap((open) => !open);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-current/35 bg-black/15 text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider hover:bg-black/25 transition-colors zine-keep-color"
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{showHeroRecap ? 'Hide Recap ▴' : 'Read Recap ▾'}</span>
              </button>
              {showHeroRecap && (
                <p className="text-xs sm:text-sm font-semibold leading-snug opacity-95 max-w-3xl">
                  {heroRecapLine}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Hairline Broadcast Ticker (Course PBs + Direct Scorecard Action) */}
        <div className="relative z-10 pt-3 border-t border-current/25 flex flex-wrap items-center justify-between gap-2.5 min-w-0">
          <div className="flex items-start sm:items-center gap-2 text-[11px] sm:text-xs font-mono-tabular font-bold min-w-0 leading-snug">
            <Trophy className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>{heroCourseShort.toUpperCase()} PBs:</strong> Jeffery{' '}
              {sarkoPB.bestTotal !== null
                ? `${sarkoPB.bestTotal} (${formatRelativePar(sarkoPB.bestRelPar || 0)})`
                : '—'}
              {jackSarkoPB.bestTotal !== null
                ? ` · Jack ${jackSarkoPB.bestTotal} (${formatRelativePar(
                    jackSarkoPB.bestRelPar || 0
                  )})`
                : ` · Avg ${sarkoPB.avgTotal ?? '—'}`}
            </span>
          </div>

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
            className="px-3.5 py-1.5 rounded-full bg-[#39FF14] text-slate-950 zine-pill-btn text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
          >
            <span>
              {readOnly
                ? 'View Round History'
                : hasActiveRound
                ? 'Resume Live Card'
                : 'Open Full Scorecard'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* PRE-ROUND TEE-OFF WIZARD (COURSE + NOTES VOICE RECORDING PROMPT) */}
      {showStartWizard && (
        <div className="border-y hud-hairline py-5 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b hud-hairline pb-3">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase">
              ⛳ New Round Setup
            </h2>
            <button
              type="button"
              onClick={() => setShowStartWizard(false)}
              className="px-3.5 py-1.5 rounded-full zine-pill-btn vibe-nav-idle text-xs font-extrabold"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* STEP 1: CHOOSE COURSE & PLAYERS (SOLO VS DUO) */}
            <div className="space-y-3 min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FF2E93] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-tight">
                  Course &amp; Players (Most Played First)
                </h3>
              </div>

              {/* Solo vs Duo Quick Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border hud-hairline">
                <button
                  type="button"
                  onClick={() => {
                    playChainRattleSfx('tap');
                    setSoloMode(false);
                  }}
                  className={`py-2 px-2.5 rounded-lg text-xs font-extrabold transition-colors ${
                    !soloMode
                      ? 'bg-[#00F0FF] text-slate-950'
                      : isDarkVibe
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-950'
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
                  className={`py-2 px-2.5 rounded-lg text-xs font-extrabold transition-colors ${
                    soloMode
                      ? 'bg-[#FF2E93] text-white'
                      : isDarkVibe
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  👤 Solo (Jeffery Only)
                </button>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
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
                      className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between ${
                        isChosen
                          ? 'bg-[#FACC15] text-slate-950 border-[#0F172A]'
                          : isDarkVibe
                          ? 'vibe-nav-idle hover:opacity-100'
                          : 'bg-white/80 text-slate-900 border-slate-900/20 hover:border-[#0F172A]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm">{c.name}</span>
                          {playCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono-tabular font-extrabold bg-emerald-100 text-emerald-900">
                              {playCount} {playCount === 1 ? 'Round' : 'Rounds'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs opacity-80">
                          {c.location} · {c.totalHoles} Holes ({dist.toLocaleString()} ft)
                        </div>
                      </div>
                      {isChosen && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 2: VOICE RECORDING & IPHONE NOTES APP PROMPT */}
            <div className="flex flex-col justify-between space-y-4 lg:border-l lg:pl-6 hud-hairline min-w-0">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#39FF14] text-slate-950 font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-tight">
                    Start Voice / Notes Recording!
                  </h3>
                </div>

                <div className="py-3 border-y hud-hairline">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#FF2E93]">
                    <Mic className="w-4 h-4 shrink-0" />
                    <span>Reminder: Record Your Round Commentary!</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenPhoneNotesShare}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#39FF14] text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 zine-pill-btn"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>Share Starter Note</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t hud-hairline flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                playChainRattleSfx('tap');
                setShowStartWizard(false);
                onNavigateTab('atlas', undefined, selectedCourseKey);
              }}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2 rounded-full bg-[#00F0FF] text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 zine-pill-btn"
            >
              <MapIcon className="w-4 h-4 shrink-0" />
              <span>Preview {chosenCourse.name} Layout</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmTeeOff}
              className="w-full sm:w-auto min-h-[48px] px-8 py-2.5 rounded-full bg-[#39FF14] text-slate-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 zine-pill-btn"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Tee Off on Hole #1 Now</span>
            </button>
          </div>
        </div>
      )}

      {/* 1. ASYMMETRIC ARCADE HUD COMMAND DECK (HERO CTA LEFT + SLANTED NAV STRIPS RIGHT) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch min-w-0">
        {/* LEFT ANCHOR (5 COLS): PROMINENT OPEN-CANVAS HERO CTA */}
        <div className="lg:col-span-5 hud-hero-cta p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[11px] font-extrabold uppercase tracking-widest text-[#39FF14]">
                {readOnly ? '00 // COLLECTOR SHOWCASE' : '00 // NEXT TEE-OFF'}
              </span>
              <span className="font-mono-tabular text-[11px] font-bold opacity-75">
                {courses.length} COURSES · {history.length} LOGS
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-black uppercase leading-[1.04] tracking-tight">
              {readOnly ? 'Explore the Bag.' : 'Hit the Chains.'}
            </h2>

            <p className="text-xs sm:text-sm opacity-80 leading-relaxed max-w-sm">
              {readOnly
                ? 'Read-only showcase of Jeffery & Jack’s 3D disc trading cards, course layouts, round logs, and career rivalry stats.'
                : 'Pick a course, lock in solo or duo with Jack, and launch live hole-by-hole caddie scoring & voice tracking.'}
            </p>
          </div>

          <div className="space-y-2.5 pt-2 border-t hud-hairline">
            {readOnly ? (
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onNavigateTab('courses', 'jeffery');
                }}
                className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#00F0FF] text-slate-950 font-display font-black uppercase tracking-wide text-sm sm:text-base flex items-center justify-center gap-2 zine-pill-btn"
              >
                <Disc className="w-4 h-4 shrink-0" />
                <span>Browse Disc Cards ({jefferyDiscs.length})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  setShowStartWizard(true);
                }}
                className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#39FF14] text-slate-950 font-display font-black uppercase tracking-wide text-sm sm:text-base flex items-center justify-center gap-2 zine-pill-btn"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Start New Round</span>
              </button>
            )}

            {onOpenShotFinder && (
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onOpenShotFinder();
                }}
                className="w-full py-2 px-3 rounded-full border hud-hairline text-xs font-extrabold flex items-center justify-between gap-2 hover:opacity-100 opacity-90 transition-opacity"
              >
                <span className="truncate">🎯 RHBH Shot Finder (Distance + Left / Right)</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#00F0FF]" />
              </button>
            )}
          </div>
        </div>

        {/* RIGHT STACK (7 COLS): 4 SLANTED HIGH-CONTRAST ARCADE NAVIGATION STRIPS */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-2.5 min-w-0">
          {/* STRIP 01: DISC CARDS (With Direct Jeffery / Jack Bag Hits) */}
          <div
            style={{ '--strip-accent': 'var(--dg-pink, #FF2E93)' } as React.CSSProperties}
            className="hud-slant-strip pl-6 sm:pl-8 pr-4 sm:pr-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <button
              type="button"
              onClick={() => {
                playChainRattleSfx('tap');
                onNavigateTab('courses', 'jeffery');
              }}
              className="flex items-center gap-3 min-w-0 text-left flex-1"
            >
              <span className="font-mono-tabular text-xs font-black text-[#FF2E93] shrink-0">
                01
              </span>
              <Disc className="w-4 h-4 text-[#FF2E93] shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-black uppercase tracking-tight leading-tight">
                  Disc Cards &amp; Bag Armory
                </div>
                <div className="font-mono-tabular text-[10.5px] opacity-75 truncate">
                  3D Collector Cards · Flight Paths · Vault
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onNavigateTab('courses', 'jeffery');
                }}
                className="px-3 py-1 rounded-full bg-[#FF2E93] text-white text-[11px] font-mono-tabular font-extrabold whitespace-nowrap"
              >
                Jeffery ({jefferyDiscs.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onNavigateTab('courses', 'jack');
                }}
                className="px-3 py-1 rounded-full bg-[#00F0FF] text-slate-950 text-[11px] font-mono-tabular font-extrabold whitespace-nowrap"
              >
                Jack ({jackDiscs.length})
              </button>
            </div>
          </div>

          {/* STRIP 02: COURSE LAYOUTS & UDISC MAPS */}
          <button
            type="button"
            onClick={() => {
              playChainRattleSfx('tap');
              onNavigateTab('atlas');
            }}
            style={{ '--strip-accent': 'var(--dg-cyan, #00F0FF)' } as React.CSSProperties}
            className="hud-slant-strip pl-6 sm:pl-8 pr-4 sm:pr-6 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="font-mono-tabular text-xs font-black text-[#00F0FF] shrink-0">
                02
              </span>
              <MapIcon className="w-4 h-4 text-[#00F0FF] shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-black uppercase tracking-tight leading-tight">
                  Course Layouts &amp; Maps
                </div>
                <div className="font-mono-tabular text-[10.5px] opacity-75 truncate">
                  UDisc Maps · Tee Signs · Hole Avgs
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono-tabular text-xs sm:text-sm font-black text-[#00F0FF]">
                {courses.length}
              </span>
              <ArrowRight className="w-4 h-4 text-[#00F0FF]" />
            </div>
          </button>

          {/* STRIP 03: ROUND HISTORY & SCORECARDS */}
          <button
            type="button"
            onClick={() => {
              playChainRattleSfx('tap');
              onNavigateTab('history');
            }}
            style={{ '--strip-accent': 'var(--dg-yellow, #FACC15)' } as React.CSSProperties}
            className="hud-slant-strip pl-6 sm:pl-8 pr-4 sm:pr-6 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="font-mono-tabular text-xs font-black text-[#FACC15] shrink-0">
                03
              </span>
              <History className="w-4 h-4 text-[#FACC15] shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-black uppercase tracking-tight leading-tight">
                  Round History &amp; Cards
                </div>
                <div className="font-mono-tabular text-[10.5px] opacity-75 truncate">
                  Shot Logs · Voice Notes · Weather
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono-tabular text-xs sm:text-sm font-black text-[#FACC15]">
                {history.length}
              </span>
              <ArrowRight className="w-4 h-4 text-[#FACC15]" />
            </div>
          </button>

          {/* STRIP 04: STATS, RIVALRY & DATA SYNC */}
          <div
            style={{ '--strip-accent': 'var(--dg-lime, #39FF14)' } as React.CSSProperties}
            className="hud-slant-strip pl-6 sm:pl-8 pr-4 sm:pr-6 py-3.5 flex items-center justify-between gap-2.5"
          >
            <button
              type="button"
              onClick={() => {
                playChainRattleSfx('tap');
                onNavigateTab('rivalry');
              }}
              className="flex items-center gap-3 min-w-0 text-left flex-1"
            >
              <span className="font-mono-tabular text-xs font-black text-[#39FF14] shrink-0">
                04
              </span>
              <BarChart3 className="w-4 h-4 text-[#39FF14] shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-black uppercase tracking-tight leading-tight truncate">
                  Stats, Trends &amp; H2H Rivalry
                </div>
                <div className="font-mono-tabular text-[10.5px] opacity-75 truncate">
                  Trajectory · Radial Gauges · Skins Leaderboard
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    playChainRattleSfx('tap');
                    onNavigateTab('sync');
                  }}
                  title="Data Sync & Backup"
                  className="px-2.5 py-1 rounded-full border hud-hairline text-[11px] font-mono-tabular font-extrabold flex items-center gap-1 opacity-85 hover:opacity-100"
                >
                  <Database className="w-3 h-3 shrink-0" />
                  <span>Data</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playChainRattleSfx('tap');
                  onNavigateTab('rivalry');
                }}
                aria-label="Open Stats"
                className="p-1 text-[#39FF14]"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CANVAS-INTEGRATED HAIRLINE REPORT EXPORT FOOTER (NO BOXED CARD) */}
      <footer className="pt-4 border-t hud-hairline space-y-3 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#39FF14]">
              EXPORT DOSSIER //
            </span>
            <span className="font-display text-sm font-extrabold uppercase tracking-tight">
              Full Stats &amp; Round Report
            </span>
            <span className="text-[11px] font-mono-tabular opacity-75">
              {history.length} Rounds · {bag.length} Discs · {courses.length} Courses
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!readOnly && (
              <button
                type="button"
                onClick={handleCopyShareLink}
                title="Copy a safe Read-Only Share Link so friends can view your cards & stats without editing"
                className="min-h-[34px] px-3 py-1 rounded-full bg-[#FACC15] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 whitespace-nowrap zine-pill-btn"
              >
                {shareLinkCopied ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Share Link Copied!</span>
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
              className="min-h-[34px] px-3 py-1 rounded-full bg-[#39FF14] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 whitespace-nowrap zine-pill-btn"
            >
              {reportCopied ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Copied!</span>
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
              className="min-h-[34px] px-3 py-1 rounded-full bg-[#00F0FF] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 whitespace-nowrap zine-pill-btn"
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
              className="min-h-[34px] px-3 py-1 rounded-full border hud-hairline font-extrabold text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{showReportPreview ? 'Hide Text' : 'View Text'}</span>
            </button>
          </div>
        </div>

        {showReportPreview && (
          <div className="space-y-2 pt-2 border-t hud-hairline">
            <div className="flex items-center justify-between text-xs opacity-80">
              <span>Full Structured Report ({fullChatGptReport.length.toLocaleString()} characters):</span>
              <span className="font-bold hidden sm:inline">Click inside box and press Cmd+A / Ctrl+A</span>
            </div>
            <textarea
              readOnly
              value={fullChatGptReport}
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
              rows={14}
              className="w-full rounded-xl bg-white p-3 text-xs font-mono text-slate-900 focus:outline-none"
            />
          </div>
        )}
      </footer>
    </div>
  );
};
