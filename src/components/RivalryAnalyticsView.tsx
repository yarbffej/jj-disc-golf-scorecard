import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Compass,
  Disc,
  Swords,
  Target,
  TrendingUp,
  Trophy
} from 'lucide-react';
import {
  CourseTemplate,
  DiscItem,
  HistoricalRound,
  PlayerRosterItem,
  getDiscCardImageUrl
} from '../data/initialData';
import {
  BagGroupingFilter,
  DEFAULT_VERIFIED_HOLE_PICKS,
  buildCourseSummary,
  computeDiscBagTelemetry,
  computePlayerCareerProfile,
  filterBagByGrouping,
  formatRelativePar,
  getCoursePersonalBest,
  getVerifiedHoleKey
} from '../utils/analytics';

interface RivalryAnalyticsViewProps {
  history: HistoricalRound[];
  roster: PlayerRosterItem[];
  bag?: DiscItem[];
  courses?: CourseTemplate[];
  onOpenBagGuide?: (discId?: string, ownerFilter?: 'jeffery' | 'jack' | 'all') => void;
  onOpenCourseAtlas?: (courseName: string) => void;
}

type StatsSubTab = 'overview' | 'courses' | 'rivalry' | 'bag_form';
type LoadoutPresetKey =
  | 'all-around'
  | 'short-wooded'
  | 'open-bomber'
  | 'jack-discraft';

const JACK_DISCRAFT_SLOTS: { id: string; role: string }[] = [
  {
    id: 'discraft-roach',
    role: 'Putter & Approach · Beadless C1/C2 Chain Laser & Short Ace Runs (0–175 ft) [2|3|0|1]'
  },
  {
    id: 'discraft-buzzz-ss',
    role: 'Midrange Workhorse · Dead-Straight Woods Tunnel & Easy Glide (175–255 ft) [5|4|-2|1]'
  },
  {
    id: 'discraft-cicada',
    role: 'Fairway Bomber · High-Glide Point-and-Shoot Fairway Driver (235–330 ft) [7|6|-1|1]'
  }
];

const LOADOUT_PRESETS: Record<
  LoadoutPresetKey,
  {
    title: string;
    subtitle: string;
    reserveNote: string;
    discIds: { id: string; role: string }[];
  }
> = {
  'all-around': {
    title: '🍬 Optimal Core 9-Disc Cotton Candy + Sync / Archangel / Alien Pack (Default)',
    subtitle:
      'Covers every speed and stability slot from C1 chains to 340+ ft drives using your 21-disc Cotton Candy Main Bag (including 4 newly ordered discs en route!).',
    reserveNote:
      'Active Bench (12): Proto Glow Aviar, Yeti Pro Aviar, Star Mirage, Pink DX Alien, DX Stingray, Glow Teebird, Champion Lynx (IT), DX Archangel, Proto Glow DX Dragon, Luster Firebird, Halo Wraith, Halo Destroyer',
    discIds: [
      { id: 'innova-kc-pro-aviar', role: 'Putter 1 · Cotton Candy 2-Foil Primary C1/C2 Chain Putter (21 / -6 PB!) [2|3|0|2]' },
      { id: 'innova-halloween-sync', role: 'Putter 2 · Halloween Edition Hot Pink Star Sync (11/23 2/2 Pars · H13 Tree-Threader!) [3|3|0|1]' },
      { id: 'innova-xt-glow-nova', role: 'Approach · Sugar High Zero-Fade Scramble & Sloped-Green Stopper (11/23 11-for-11!) [2|2|0|0]' },
      { id: 'innova-sugar-star-rollo', role: 'Midrange (US) · Cotton Candy Star Rollo Right-Turn, Tunnel & Uphill Closer [5|6|-4|1]' },
      { id: 'innova-proto-glow-mako3', role: 'Midrange (Neutral) · Cotton Candy Proto Glow Dead-Straight Point & Shoot [5|5|0|0]' },
      { id: 'innova-sugar-glow-roc', role: 'Midrange (OS) · Cotton Candy DX Glow Rancho Roc Wind & Left Hyzer [4|4|0|3]' },
      { id: 'innova-glow-leopard3', role: 'Fairway (Control) · Cotton Candy Color Glow Hyzer-Flip & S-Curve Fairway [7|5|-2|1]' },
      { id: 'innova-champion-eagle', role: 'Fairway (OS) · Cotton Candy 2-Foil Torque-Resistant Left Finish & Flex [7|4|-1|3]' },
      { id: 'innova-sugar-star-roadrunner', role: 'Distance Bomber · Hot Pink Star #1 All-Around Distance & Gap Driver [9|5|-4|1]' }
    ]
  },
  'short-wooded': {
    title: '🌲 Short Technical Woods (Sar-Ko-Par / Art Nine / Black Hoof / Prairie Pass)',
    subtitle:
      'Built for 100–240 ft technical gaps, guardian trees, and sloped greens where Cotton Candy touch + Sync & Pink DX Alien shine.',
    reserveNote: 'Active Swaps: Yeti Pro Aviar, Glow Teebird, Champion Eagle & DX Archangel',
    discIds: [
      { id: 'innova-kc-pro-aviar', role: 'Main Chain Putter · Cotton Candy 2-Foil Wind & C1 Lock [2|3|0|2]' },
      { id: 'innova-proto-glow-aviar', role: 'Driving Putter · Beadless Proto Glow 130–185 ft Tee Laser [2|3|0|1]' },
      { id: 'innova-halloween-sync', role: 'Tee Putter · Halloween Hot Pink Star Sync 105ft Wooded Tunnel Laser [3|3|0|1]' },
      { id: 'innova-xt-glow-nova', role: 'Scramble Stopper · Zero-Fade Mound & Sloped-Green Anchor [2|2|0|0]' },
      { id: 'innova-dx-alien', role: 'Low-Ceiling Touch · Pink DX Alien 2-Glide Skip & Under-Branch Laser [4|2|0|1]' },
      { id: 'innova-sugar-star-rollo', role: 'Right-Turning Woods Mid · Sar-Ko H9 & Art Nine H3 Specialist [5|6|-4|1]' },
      { id: 'innova-proto-glow-mako3', role: 'Tunnel Carver · Zero-Fade Proto Glow Wooded Corridor [5|5|0|0]' },
      { id: 'innova-sugar-glow-roc', role: 'Hyzer Mid · Cotton Candy DX Glow Roc Left Finish & Wind Fighter [4|4|0|3]' },
      { id: 'innova-glow-leopard3', role: 'Control Fairway · Aqua Color Glow Tight-Gap Hyzer-Flip [7|5|-2|1]' }
    ]
  },
  'open-bomber': {
    title: '🚀 Long Bomber & Par-4 Course (Prairie Center / Cedar Ridge / Mize / SMP Wooded)',
    subtitle:
      'Maximizes 260–604+ ft Par 3/4 carry with Cotton Candy Halo Destroyer, Halo Wraith, Luster Firebird, Hot Pink Star Roadrunner & DX Archangel.',
    reserveNote: 'Full 21-Disc Cotton Candy Main Bag Power Setup (+ 4 Ordered 11/28 En Route)',
    discIds: [
      { id: 'innova-kc-pro-aviar', role: 'C1/C2 Chain Putter & Uphill Finisher [2|3|0|2]' },
      { id: 'innova-dx-alien', role: 'Low-Branch Scramble & Bullseye Stopper [4|2|0|1]' },
      { id: 'innova-proto-glow-mako3', role: '2nd-Shot Fairway Gap Threader (Prairie H7/H12) [5|5|0|0]' },
      { id: 'innova-glow-teebird', role: 'Straight-to-Fade 7-Speed Fairway Anchor (220–280 ft) [7|5|0|2]' },
      { id: 'innova-hot-pink-archangel', role: 'Hot Pink DX High-Glide Understable Fairway Keeper (11/23 Bag Return!) [8|6|-4|1]' },
      { id: 'innova-sugar-star-roadrunner', role: '#1 Workhorse Hot Pink Star Distance & S-Curve [9|5|-4|1]' },
      { id: 'innova-luster-firebird', role: 'Luster Champion Headwind Fighter & Flare-Skip Utility [9|3|0|4]' },
      { id: 'innova-halo-wraith', role: 'Two-Tone Halo 11-Speed Low-Ceiling Power Bomber [11|5|-1|3]' },
      { id: 'innova-halo-destroyer', role: 'Flagship Speed 12 Neon Chartreuse Max-Distance Bomber [12|5|-1|3]' }
    ]
  },
  'jack-discraft': {
    title: '⚡ Jack’s 3-Disc Discraft Core Lineup (1010 Order #277696)',
    subtitle:
      'Jack’s dialed-in 3-disc Discraft arsenal covering every shot from C1/C2 putts (including his 47-ft Cal Trail drain & bogey-free 24 / -3 Art Nine PB!) to 300+ ft fairways.',
    reserveNote: '3-Disc Complete Kit · Putter (Roach) + Midrange (Buzzz SS) + Driver (Cicada)',
    discIds: JACK_DISCRAFT_SLOTS
  }
};

const ScoringArcGauge: React.FC<{
  playerName: string;
  holesPlayed: number;
  birdies: number;
  pars: number;
  bogeys: number;
  doubleOrWorse: number;
  accentColor: string;
  compact?: boolean;
}> = ({
  playerName,
  holesPlayed,
  birdies,
  pars,
  bogeys,
  doubleOrWorse,
  accentColor,
  compact = false
}) => {
  const total = Math.max(1, holesPlayed);
  const birdiePct = Math.round((birdies / total) * 100);
  const parPct = Math.round((pars / total) * 100);
  const bogeyPct = Math.round((bogeys / total) * 100);
  const dblPct = Math.max(0, 100 - birdiePct - parPct - bogeyPct);
  const parOrBetterPct = birdiePct + parPct;

  const r = 52;
  const cx = 70;
  const cy = 68;
  const circ = 2 * Math.PI * r;
  const sweepDeg = 250;
  const arcLen = circ * (sweepDeg / 360);
  const startRotate = 145; // Leaves symmetric 110deg opening at bottom

  const rawSegments = [
    { key: 'birdie', value: birdies, stroke: 'var(--dg-accent-lime-text, #39FF14)' },
    { key: 'par', value: pars, stroke: 'var(--dg-accent-cyan-text, #00F0FF)' },
    { key: 'bogey', value: bogeys, stroke: 'var(--dg-accent-yellow-text, #FACC15)' },
    { key: 'dbl', value: doubleOrWorse, stroke: 'var(--dg-accent-pink-text, #FF2E93)' }
  ].filter((s) => s.value > 0);

  let cumulative = 0;
  const segments = rawSegments.map((seg) => {
    const segLen = Math.max(4, (seg.value / total) * arcLen);
    const offset = -cumulative;
    cumulative += segLen;
    return { ...seg, segLen: Math.max(2, segLen - 2), offset };
  });

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex flex-col sm:flex-row items-center gap-4 min-w-0">
        {/* SVG 250-deg Telemetry Arc Gauge */}
        <div className={`relative shrink-0 ${compact ? 'w-32 h-28' : 'w-40 h-36'}`}>
          <svg viewBox="0 0 140 128" className="w-full h-full overflow-visible">
            {/* Base Arc Track */}
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              strokeWidth={compact ? 11 : 12}
              strokeDasharray={`${arcLen} ${circ}`}
              strokeLinecap="round"
              transform={`rotate(${startRotate} ${cx} ${cy})`}
              className="hud-svg-grid"
              style={{ strokeOpacity: 0.7 }}
            />
            {/* Multi-Segment Score Arcs */}
            {segments.map((seg) => (
              <circle
                key={seg.key}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={seg.stroke}
                strokeWidth={compact ? 11 : 12}
                strokeDasharray={`${seg.segLen} ${circ}`}
                strokeDashoffset={seg.offset}
                strokeLinecap="butt"
                transform={`rotate(${startRotate} ${cx} ${cy})`}
              />
            ))}
            {/* Center Readout */}
            <text
              x={cx}
              y={cy - 2}
              textAnchor="middle"
              className="hud-svg-ink font-mono-tabular"
              fontSize={compact ? '22' : '25'}
              fontWeight="900"
            >
              {parOrBetterPct}%
            </text>
            <text
              x={cx}
              y={cy + 14}
              textAnchor="middle"
              className="hud-svg-axis font-mono-tabular"
              fontSize="8.5"
              fontWeight="800"
              letterSpacing="0.08em"
            >
              PAR OR BETTER
            </text>
            <text
              x={cx}
              y={cy + 36}
              textAnchor="middle"
              fill={accentColor}
              fontSize="10"
              fontWeight="800"
            >
              {playerName.toUpperCase()} · {holesPlayed}H
            </text>
          </svg>
        </div>

        {/* Unboxed Horizontal Telemetry Breakdown (Zero Boxed Sub-Tiles) */}
        <div className="flex-1 w-full min-w-0 grid grid-cols-2 gap-x-4 gap-y-2.5 font-mono-tabular">
          <div className="border-l-2 border-[#39FF14] pl-2.5 min-w-0">
            <div className="text-[10px] font-sans uppercase tracking-wider opacity-75">
              Birdies
            </div>
            <div className="text-sm sm:text-base font-black text-[#39FF14]">
              {birdies}{' '}
              <span className="text-[11px] font-bold opacity-80">({birdiePct}%)</span>
            </div>
          </div>

          <div className="border-l-2 border-[#00F0FF] pl-2.5 min-w-0">
            <div className="text-[10px] font-sans uppercase tracking-wider opacity-75">
              Pars
            </div>
            <div className="text-sm sm:text-base font-black text-[#00F0FF]">
              {pars}{' '}
              <span className="text-[11px] font-bold opacity-80">({parPct}%)</span>
            </div>
          </div>

          <div className="border-l-2 border-[#FACC15] pl-2.5 min-w-0">
            <div className="text-[10px] font-sans uppercase tracking-wider opacity-75">
              Bogeys
            </div>
            <div className="text-sm sm:text-base font-black text-[#FACC15]">
              {bogeys}{' '}
              <span className="text-[11px] font-bold opacity-80">({bogeyPct}%)</span>
            </div>
          </div>

          <div className="border-l-2 border-[#FF2E93] pl-2.5 min-w-0">
            <div className="text-[10px] font-sans uppercase tracking-wider opacity-75">
              Double+
            </div>
            <div className="text-sm sm:text-base font-black text-[#FF2E93]">
              {doubleOrWorse}{' '}
              <span className="text-[11px] font-bold opacity-80">({dblPct}%)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RivalryAnalyticsView: React.FC<RivalryAnalyticsViewProps> = ({
  history,
  roster,
  bag = [],
  courses = [],
  onOpenBagGuide,
  onOpenCourseAtlas
}) => {
  const [subTab, setSubTab] = useState<StatsSubTab>('overview');
  const [statsPlayerScope, setStatsPlayerScope] = useState<'jeffery' | 'jack' | 'both'>(() => {
    try {
      const saved = localStorage.getItem('jj_disc_golf_stats_player_scope');
      if (saved === 'jeffery' || saved === 'jack' || saved === 'both') return saved;
    } catch {
      // Fallback
    }
    return 'jeffery';
  });
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [selectedCourseDetail, setSelectedCourseDetail] = useState<string>(
    () => history[0]?.courseName || 'Sar-Ko-Par Trails'
  );
  const [loadoutPreset, setLoadoutPreset] = useState<LoadoutPresetKey>('all-around');
  const [discSortBy, setDiscSortBy] = useState<
    'most_used' | 'favorites' | 'birdies' | 'least_thrown'
  >('most_used');
  const [analyticsBagGroup, setAnalyticsBagGroup] = useState<BagGroupingFilter>(
    statsPlayerScope === 'jack' ? 'jack' : 'jeffery'
  );

  const handleSetPlayerScope = (scope: 'jeffery' | 'jack' | 'both') => {
    setStatsPlayerScope(scope);
    if (scope === 'jack') {
      setLoadoutPreset('jack-discraft');
      setAnalyticsBagGroup('jack');
    } else {
      if (loadoutPreset === 'jack-discraft') {
        setLoadoutPreset('all-around');
      }
      if (scope === 'both') {
        setAnalyticsBagGroup('all');
      } else if (analyticsBagGroup === 'jack' || analyticsBagGroup === 'all') {
        setAnalyticsBagGroup('jeffery');
      }
    }
    try {
      localStorage.setItem('jj_disc_golf_stats_player_scope', scope);
    } catch {
      // Ignore
    }
  };

  const isSoloJeffery = statsPlayerScope === 'jeffery';
  const isSoloJack = statsPlayerScope === 'jack';
  const showJeffery = statsPlayerScope === 'jeffery' || statsPlayerScope === 'both';
  const showJack = statsPlayerScope === 'jack' || statsPlayerScope === 'both';

  const p1 = roster[0] || { id: 'jeffery', name: 'Jeffery', tag: 'J1' };
  const p2 = roster[1] || { id: 'jack', name: 'Jack', tag: 'J2' };

  const uniqueCourseNames = useMemo(
    () => Array.from(new Set(history.map((r) => r.courseName))),
    [history]
  );

  const filteredHistory = useMemo(
    () =>
      courseFilter === 'ALL'
        ? history
        : history.filter((r) => r.courseName === courseFilter),
    [history, courseFilter]
  );

  const p1Profile = useMemo(
    () => computePlayerCareerProfile(p1.id, filteredHistory),
    [p1.id, filteredHistory]
  );
  const p2Profile = useMemo(
    () => computePlayerCareerProfile(p2.id, filteredHistory),
    [p2.id, filteredHistory]
  );
  const discTelemetry = useMemo(
    () => computeDiscBagTelemetry(filteredHistory, bag, analyticsBagGroup),
    [filteredHistory, bag, analyticsBagGroup]
  );

  // Head-to-Head & Skins Telemetry computed live from filteredHistory
  const h2hTelemetry = useMemo(() => {
    const chronological = [...filteredHistory].sort(
      (a, b) => (a.date || '').localeCompare(b.date || '') || a.id - b.id
    );

    let p1Wins = 0;
    let p2Wins = 0;
    let ties = 0;
    let p1SharedStrokes = 0;
    let p2SharedStrokes = 0;
    let p1Skins = 0;
    let p2Skins = 0;
    let pushedSkins = 0;

    const sharedMatches: Array<{
      id: number;
      date: string;
      courseName: string;
      par: number;
      holesCount: number;
      p1Total: number;
      p2Total: number;
      margin: number; // positive = Jeffery won by X, negative = Jack won by X, 0 = Tie
    }> = [];

    for (const r of chronological) {
      const p1Entry = r.players.find((p) => p.id === p1.id);
      const p2Entry = r.players.find((p) => p.id === p2.id);
      if (!p1Entry || !p2Entry || p1Entry.total <= 0 || p2Entry.total <= 0) continue;

      p1SharedStrokes += p1Entry.total;
      p2SharedStrokes += p2Entry.total;

      if (p1Entry.total < p2Entry.total) p1Wins++;
      else if (p2Entry.total < p1Entry.total) p2Wins++;
      else ties++;

      for (const h of r.holes) {
        const s1 = h.scores?.[p1.id] || 0;
        const s2 = h.scores?.[p2.id] || 0;
        if (s1 > 0 && s2 > 0) {
          if (s1 < s2) p1Skins++;
          else if (s2 < s1) p2Skins++;
          else pushedSkins++;
        }
      }

      const roundPar = r.par || r.holes.reduce((sum, h) => sum + (h.par || 3), 0);
      sharedMatches.push({
        id: r.id,
        date: r.date,
        courseName: r.courseName,
        par: roundPar,
        holesCount: r.holes.length,
        p1Total: p1Entry.total,
        p2Total: p2Entry.total,
        margin: p2Entry.total - p1Entry.total
      });
    }

    const totalSharedHoles = p1Skins + p2Skins + pushedSkins;

    return {
      p1Wins,
      p2Wins,
      ties,
      p1SharedStrokes,
      p2SharedStrokes,
      strokeDiff: p1SharedStrokes - p2SharedStrokes,
      p1Skins,
      p2Skins,
      pushedSkins,
      totalSharedHoles,
      sharedMatches
    };
  }, [filteredHistory, p1.id, p2.id]);

  // Chronological Round Trajectory (All Rounds in filteredHistory, oldest -> newest)
  const trajectoryPoints = useMemo(() => {
    const chronological = [...filteredHistory].sort(
      (a, b) => (a.date || '').localeCompare(b.date || '') || a.id - b.id
    );

    return chronological.map((r, idx) => {
      const roundPar = r.par || r.holes.reduce((sum, h) => sum + (h.par || 3), 0);
      const holesCount = Math.max(1, r.holes.length || r.totalHoles || 9);
      const scaleTo9 = 9 / holesCount;

      const p1Entry = r.players.find((p) => p.id === p1.id);
      const p2Entry = r.players.find((p) => p.id === p2.id);

      const p1RawRel =
        p1Entry && p1Entry.total > 0 ? p1Entry.total - roundPar : null;
      const p2RawRel =
        p2Entry && p2Entry.total > 0 ? p2Entry.total - roundPar : null;

      const p1Norm9 =
        p1RawRel !== null ? Number((p1RawRel * scaleTo9).toFixed(1)) : null;
      const p2Norm9 =
        p2RawRel !== null ? Number((p2RawRel * scaleTo9).toFixed(1)) : null;

      const shortCourse = r.courseName
        .replace(' Trails', '')
        .replace(' Elementary', '')
        .replace(' Flying Disc', '')
        .replace(' & Santa Fe Parks', '')
        .replace(' @ SMP', '')
        .replace(' County Park', '');

      return {
        index: idx + 1,
        id: r.id,
        date: r.date.slice(5), // MM-DD
        fullDate: r.date,
        courseName: r.courseName,
        shortCourse,
        holesCount,
        p1Total: p1Entry?.total || null,
        p2Total: p2Entry?.total || null,
        p1RawRel,
        p2RawRel,
        p1Norm9,
        p2Norm9
      };
    });
  }, [filteredHistory, p1.id, p2.id]);

  // Detailed Hole-by-Hole Telemetry for Selected Course in Tab 2
  const activeCourseDetailName = useMemo(() => {
    if (uniqueCourseNames.includes(selectedCourseDetail)) return selectedCourseDetail;
    return uniqueCourseNames[0] || 'Sar-Ko-Par Trails';
  }, [uniqueCourseNames, selectedCourseDetail]);

  const courseHoleBreakdown = useMemo(() => {
    const courseRounds = history.filter(
      (r) => r.courseName === activeCourseDetailName
    );
    const matchedTemplate = courses.find(
      (c) => c.name.toLowerCase() === activeCourseDetailName.toLowerCase()
    );
    const maxHoles = Math.max(
      matchedTemplate?.totalHoles || 0,
      ...courseRounds.map((r) => r.holes.length),
      9
    );

    const holeRows: Array<{
      holeNumber: number;
      par: number;
      distance: number;
      p1Avg: number | null;
      p1Best: number | null;
      p1BogeyRate: number;
      p2Avg: number | null;
      p2Best: number | null;
      topDisc: string;
      hint: string;
    }> = [];

    for (let hNum = 1; hNum <= maxHoles; hNum++) {
      const templateHole = matchedTemplate?.holes.find((h) => h.number === hNum);
      let par = templateHole?.par || 3;
      let distance = templateHole?.distance || 200;

      const p1Scores: number[] = [];
      const p2Scores: number[] = [];
      const discCounts = new Map<string, number>();

      for (const r of courseRounds) {
        const h = r.holes.find((item) => item.number === hNum);
        if (!h) continue;
        if (h.par) par = h.par;
        if (h.distance) distance = h.distance;

        const s1 = h.scores?.[p1.id] || 0;
        const s2 = h.scores?.[p2.id] || 0;
        if (s1 > 0) p1Scores.push(s1);
        if (s2 > 0) p2Scores.push(s2);

        const used = h.meta?.jeffery?.discUsed;
        if (used) {
          discCounts.set(used, (discCounts.get(used) || 0) + 1);
        }
      }

      const p1Avg =
        p1Scores.length > 0
          ? Number(
              (p1Scores.reduce((a, b) => a + b, 0) / p1Scores.length).toFixed(2)
            )
          : null;
      const p1Best = p1Scores.length > 0 ? Math.min(...p1Scores) : null;
      const p1BogeysOrWorse = p1Scores.filter((s) => s > par).length;
      const p1BogeyRate =
        p1Scores.length > 0
          ? Math.round((p1BogeysOrWorse / p1Scores.length) * 100)
          : 0;

      const p2Avg =
        p2Scores.length > 0
          ? Number(
              (p2Scores.reduce((a, b) => a + b, 0) / p2Scores.length).toFixed(2)
            )
          : null;
      const p2Best = p2Scores.length > 0 ? Math.min(...p2Scores) : null;

      const holeKey = getVerifiedHoleKey(
        matchedTemplate?.key || activeCourseDetailName,
        hNum
      );
      const verifiedId = DEFAULT_VERIFIED_HOLE_PICKS[holeKey];
      const verifiedDiscObj = bag.find((d) => d.id === verifiedId);

      const topLoggedDisc = Array.from(discCounts.entries()).sort(
        (a, b) => b[1] - a[1]
      )[0]?.[0];

      const topDisc =
        verifiedDiscObj?.name ||
        topLoggedDisc ||
        (distance < 185
          ? 'Star Sync / Proto Glow Aviar'
          : distance < 245
          ? 'Proto Glow Mako3 / DX Glow Roc'
          : 'Star Roadrunner / Glow Leopard3');

      holeRows.push({
        holeNumber: hNum,
        par,
        distance,
        p1Avg,
        p1Best,
        p1BogeyRate,
        p2Avg,
        p2Best,
        topDisc,
        hint: templateHole?.hint || `${distance} ft Par ${par}`
      });
    }

    return {
      roundsCount: courseRounds.length,
      p1CoursePB: getCoursePersonalBest(activeCourseDetailName, p1.id, history),
      p2CoursePB: getCoursePersonalBest(activeCourseDetailName, p2.id, history),
      totalPar: holeRows.reduce((s, h) => s + h.par, 0),
      totalDist: holeRows.reduce((s, h) => s + h.distance, 0),
      holeRows
    };
  }, [activeCourseDetailName, history, courses, bag, p1.id, p2.id]);

  // Highest-Priority Leak Holes across all courses with >= 2 rounds
  const topLeakHoles = useMemo(() => {
    const targetPlayerId = isSoloJack ? p2.id : p1.id;
    const leaks: Array<{
      courseName: string;
      holeNumber: number;
      par: number;
      distance: number;
      plays: number;
      avgScore: number;
      avgOverPar: number;
      bogeyPct: number;
      recommendedDisc: string;
    }> = [];

    for (const cName of uniqueCourseNames) {
      const cRounds = history.filter((r) => r.courseName === cName);
      if (cRounds.length === 0) continue;
      const maxH = Math.max(...cRounds.map((r) => r.holes.length), 9);

      for (let hNum = 1; hNum <= maxH; hNum++) {
        const scores: number[] = [];
        let par = 3;
        let dist = 200;

        for (const r of cRounds) {
          const h = r.holes.find((x) => x.number === hNum);
          if (!h) continue;
          if (h.par) par = h.par;
          if (h.distance) dist = h.distance;
          const sc = h.scores?.[targetPlayerId] || 0;
          if (sc > 0) scores.push(sc);
        }

        if (scores.length >= 2) {
          const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
          const avgOverPar = Number((avgScore - par).toFixed(2));
          const bogeyPct = Math.round(
            (scores.filter((s) => s > par).length / scores.length) * 100
          );
          if (avgOverPar > 0.2) {
            const holeKey = getVerifiedHoleKey(cName, hNum);
            const verifiedDisc = bag.find(
              (d) => d.id === DEFAULT_VERIFIED_HOLE_PICKS[holeKey]
            );
            leaks.push({
              courseName: cName,
              holeNumber: hNum,
              par,
              distance: dist,
              plays: scores.length,
              avgScore: Number(avgScore.toFixed(2)),
              avgOverPar,
              bogeyPct,
              recommendedDisc: isSoloJack
                ? dist < 175
                  ? '174g Discraft Roach [2|3|0|1]'
                  : dist < 245
                  ? '175g Discraft Buzzz SS [5|4|-2|1]'
                  : '170g Discraft Cicada [7|6|-1|1]'
                : verifiedDisc?.name ||
                  (dist < 185
                    ? 'Star Sync / XT Glow Nova'
                    : dist < 245
                    ? 'Glow Mako3 / Star Jay'
                    : 'GStar Leopard3 / Roadrunner')
            });
          }
        }
      }
    }

    return leaks.sort((a, b) => b.avgOverPar - a.avgOverPar).slice(0, 8);
  }, [uniqueCourseNames, history, p1.id, p2.id, isSoloJack, bag]);

  const activeDiscs = useMemo(
    () =>
      bag.filter((d) => {
        if (d.archived) return false;
        if (isSoloJeffery) return d.ownerId !== 'jack';
        if (isSoloJack) return d.ownerId === 'jack';
        return true;
      }),
    [bag, isSoloJeffery, isSoloJack]
  );

  const bagFilterCounts = useMemo(
    () => ({
      jeffery: filterBagByGrouping(bag, 'jeffery').length,
      archived: filterBagByGrouping(bag, 'archived').length,
      jeffery_all: filterBagByGrouping(bag, 'jeffery_all').length,
      jack: filterBagByGrouping(bag, 'jack').length,
      all: filterBagByGrouping(bag, 'all').length
    }),
    [bag]
  );

  const matrixDiscs = useMemo(
    () => filterBagByGrouping(bag, analyticsBagGroup),
    [bag, analyticsBagGroup]
  );

  const activeBagGroupLabel =
    analyticsBagGroup === 'jeffery'
      ? `Current Bag (${bagFilterCounts.jeffery})`
      : analyticsBagGroup === 'archived'
      ? `Archive / Vault (${bagFilterCounts.archived})`
      : analyticsBagGroup === 'jack'
      ? `Jack’s Discs (${bagFilterCounts.jack})`
      : analyticsBagGroup === 'jeffery_all'
      ? `All Jeffery Career (${bagFilterCounts.jeffery_all})`
      : `Active Both (${bagFilterCounts.all})`;

  const focusPlayer = isSoloJack ? p2 : p1;
  const focusProfile = isSoloJack ? p2Profile : p1Profile;

  return (
    <div className="space-y-7 min-w-0">
      {/* OPEN-CANVAS BROADCAST HEADER, PLAYER SCOPE, COURSE FILTER & SUB-TABS (NO HEAVY OUTER BOX) */}
      <header className="space-y-4 pb-4 border-b hud-hairline min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="hud-diagonal-ribbon text-[10px] sm:text-[11px]">
                {isSoloJeffery
                  ? `${p1.name} SOLO · ${p1Profile.roundsPlayed} RDS`
                  : isSoloJack
                  ? `${p2.name} SOLO · ${p2Profile.roundsPlayed} RDS`
                  : `DUO TELEMETRY · ${filteredHistory.length} RDS`}
              </span>
              <span className="text-[11px] font-mono-tabular text-[#00F0FF] font-extrabold uppercase tracking-wider">
                {focusProfile.holesPlayed} Holes Logged · {activeDiscs.length} Active Discs
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight leading-none pt-1 break-words">
              {isSoloJeffery ? (
                <>
                  <span className="text-[#FF2E93]">{p1.name}</span> // Telemetry &amp; Trends
                </>
              ) : isSoloJack ? (
                <>
                  <span className="text-[#00F0FF]">{p2.name}</span> // Telemetry &amp; Trends
                </>
              ) : (
                <>
                  <span className="text-[#FF2E93]">{p1.name}</span> &amp;{' '}
                  <span className="text-[#00F0FF]">{p2.name}</span> // Broadcast Stats
                </>
              )}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Player Scope Toggle: Just Jeffery vs Just Jack vs Jeffery & Jack */}
            <div className="inline-flex items-center p-0.5 rounded-full border hud-hairline">
              <button
                type="button"
                onClick={() => handleSetPlayerScope('jeffery')}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap ${
                  isSoloJeffery
                    ? 'bg-[#FF2E93] text-white'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                👤 {p1.name}
              </button>
              <button
                type="button"
                onClick={() => handleSetPlayerScope('jack')}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap ${
                  isSoloJack
                    ? 'bg-[#39FF14] text-slate-950'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                👤 {p2.name}
              </button>
              <button
                type="button"
                onClick={() => handleSetPlayerScope('both')}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap ${
                  statsPlayerScope === 'both'
                    ? 'bg-[#00F0FF] text-slate-950'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                👥 Both
              </button>
            </div>

            <div className="flex items-center gap-1.5 min-w-0 max-w-full">
              <label
                htmlFor="analytics-course-filter"
                className="text-xs font-bold text-[#00F0FF] sr-only sm:not-sr-only"
              >
                Course:
              </label>
              <select
                id="analytics-course-filter"
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="h-8 py-0 px-3 rounded-full text-xs font-bold max-w-[220px] sm:max-w-none leading-none"
              >
                <option value="ALL">All Courses ({history.length} Rounds)</option>
                {uniqueCourseNames.map((cName) => (
                  <option key={cName} value={cName}>
                    {cName} ({history.filter((r) => r.courseName === cName).length})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Open-Canvas Sub-Navigation Strip */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t hud-hairline">
          {(
            [
              {
                id: 'overview',
                label: 'Overview & Trends',
                icon: BarChart3
              },
              {
                id: 'courses',
                label: 'Holes & Leaks',
                icon: Compass
              },
              {
                id: 'rivalry',
                label: `H2H & Skins (${h2hTelemetry.sharedMatches.length})`,
                icon: Swords
              },
              {
                id: 'bag_form',
                label: 'Disc Stats & Matrix',
                icon: Disc
              }
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-[#39FF14] text-slate-950 zine-pill-btn'
                    : 'border hud-hairline opacity-80 hover:opacity-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Compact Canvas Stat Ribbon on Secondary Sub-Tabs (Overview anchors oversized floating stats directly beside the Trend Graph!) */}
      {subTab !== 'overview' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b hud-hairline font-mono-tabular">
          <div className="border-l-2 border-[#39FF14] pl-3 min-w-0">
            <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
              {focusPlayer.name} Rounds
            </div>
            <div className="text-xl sm:text-2xl font-black">
              {focusProfile.roundsPlayed}{' '}
              <span className="text-xs font-bold opacity-70">/ {focusProfile.holesPlayed}H</span>
            </div>
          </div>
          <div className="border-l-2 border-[#FF2E93] pl-3 min-w-0">
            <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
              {focusPlayer.name} 9H Avg
            </div>
            <div
              className={`text-xl sm:text-2xl font-black ${
                isSoloJack ? 'text-[#00F0FF]' : 'text-[#FF2E93]'
              }`}
            >
              {formatRelativePar(focusProfile.avgRelParPer9)}
            </div>
          </div>
          <div className="border-l-2 border-[#FACC15] pl-3 min-w-0">
            <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
              Career PB
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#FACC15] truncate">
              {focusProfile.bestRoundRelPar
                ? `${focusProfile.bestRoundRelPar.score} (${formatRelativePar(
                    focusProfile.bestRoundRelPar.diff
                  )})`
                : '—'}
            </div>
          </div>
          <div className="border-l-2 border-[#00F0FF] pl-3 min-w-0">
            <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
              H2H Record
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#39FF14]">
              {h2hTelemetry.p1Wins}-{h2hTelemetry.p2Wins}-{h2hTelemetry.ties}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 1: CANVAS-FIRST OVERVIEW & GRAPHS                           */}
      {/* =================================================================== */}
      {subTab === 'overview' && (
        <div className="space-y-9 min-w-0">
          {/* SECTION 1: UNBOXED NORMALIZED SCORE TREND + OVERSIZED FLOATING SUMMARY STATS */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pb-7 border-b hud-hairline min-w-0">
            {/* LEFT ANCHOR (4 COLS): OVERSIZED FLOATING SUMMARY STATS DIRECTLY ON CANVAS */}
            <div className="lg:col-span-4 space-y-5 min-w-0">
              {/* Primary Oversized Floating Hero Stat */}
              <div className="space-y-1">
                <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#00F0FF]">
                  {focusPlayer.name} // 9-HOLE NORMALIZED AVG
                </div>
                <div className="flex items-baseline gap-3">
                  <span
                    className={`hud-giant-score text-[3.5rem] sm:text-[4.25rem] ${
                      isSoloJack ? 'text-[#00F0FF]' : 'text-[#FF2E93]'
                    }`}
                  >
                    {formatRelativePar(focusProfile.avgRelParPer9)}
                  </span>
                  <div className="font-mono-tabular text-xs space-y-0.5">
                    <div className="font-extrabold text-[#39FF14]">
                      {focusProfile.holesPlayed > 0
                        ? `${Math.round(
                            ((focusProfile.birdies + focusProfile.pars) /
                              focusProfile.holesPlayed) *
                              100
                          )}% PAR+`
                        : '—'}
                    </div>
                    <div className="opacity-75">
                      {focusProfile.roundsPlayed} RDS · {focusProfile.holesPlayed}H
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating Secondary Telemetry Stats Separated by 1px Hairlines */}
              <div className="grid grid-cols-2 gap-x-5 gap-y-4 pt-4 border-t hud-hairline font-mono-tabular">
                <div className="min-w-0">
                  <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
                    Career PB
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-[#FACC15] leading-tight mt-0.5">
                    {focusProfile.bestRoundRelPar
                      ? `${focusProfile.bestRoundRelPar.score} (${formatRelativePar(
                          focusProfile.bestRoundRelPar.diff
                        )})`
                      : '—'}
                  </div>
                  <div className="text-[10.5px] font-sans opacity-75 truncate mt-0.5">
                    {focusProfile.bestRoundRelPar
                      ? `${focusProfile.bestRoundRelPar.courseName.replace(' Flying Disc', '')} · ${focusProfile.bestRoundRelPar.date.slice(5)}`
                      : '—'}
                  </div>
                </div>

                {isSoloJeffery || isSoloJack ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
                        Career Birdies
                      </div>
                      <div className="text-xl sm:text-2xl font-black text-[#39FF14] leading-tight mt-0.5">
                        {focusProfile.birdies} ★
                      </div>
                      <div className="text-[10.5px] opacity-75 mt-0.5">
                        {focusProfile.holesPlayed > 0
                          ? `${Math.round((focusProfile.birdies / focusProfile.holesPlayed) * 100)}% Rate`
                          : '—'}
                      </div>
                    </div>

                    <div className="min-w-0 pt-3 border-t hud-hairline">
                      <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
                        Short (&lt;185ft)
                      </div>
                      <div className="text-lg sm:text-xl font-black text-[#00F0FF] leading-tight mt-0.5">
                        {formatRelativePar(focusProfile.distanceBrackets[0]?.avgRelPar || 0)}
                      </div>
                      <div className="text-[10.5px] opacity-75 mt-0.5">
                        {focusProfile.distanceBrackets[0]?.holesCount || 0} Holes
                      </div>
                    </div>

                    <div className="min-w-0 pt-3 border-t hud-hairline">
                      <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
                        {isSoloJack ? 'Pars & Skins' : 'Career Pars'}
                      </div>
                      <div className="text-lg sm:text-xl font-black leading-tight mt-0.5">
                        {focusProfile.pars}
                        {isSoloJack && (
                          <span className="text-xs text-[#00F0FF] ml-1">
                            · {h2hTelemetry.p2Skins}S
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] opacity-75 mt-0.5">
                        {focusProfile.bogeys} Bog · {focusProfile.doubleOrWorse} Dbl+
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
                        {p2.name} 9H Avg
                      </div>
                      <div className="text-xl sm:text-2xl font-black text-[#00F0FF] leading-tight mt-0.5">
                        {formatRelativePar(p2Profile.avgRelParPer9)}
                      </div>
                      <div className="text-[10.5px] opacity-75 truncate mt-0.5">
                        {p2Profile.bestRoundRelPar
                          ? `PB ${p2Profile.bestRoundRelPar.score} (${formatRelativePar(
                              p2Profile.bestRoundRelPar.diff
                            )})`
                          : '—'}
                      </div>
                    </div>

                    <div className="min-w-0 pt-3 border-t hud-hairline">
                      <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
                        H2H Record
                      </div>
                      <div className="text-lg sm:text-xl font-black text-[#39FF14] leading-tight mt-0.5">
                        {h2hTelemetry.p1Wins}-{h2hTelemetry.p2Wins}-{h2hTelemetry.ties}
                      </div>
                      <div className="text-[10.5px] opacity-75 mt-0.5">
                        Diff {formatRelativePar(h2hTelemetry.strokeDiff)}
                      </div>
                    </div>

                    <div className="min-w-0 pt-3 border-t hud-hairline">
                      <div className="text-[10px] font-sans font-extrabold uppercase tracking-wider opacity-70">
                        Shared Skins
                      </div>
                      <div className="text-lg sm:text-xl font-black leading-tight mt-0.5">
                        <span className="text-[#39FF14]">{h2hTelemetry.p1Skins}</span>
                        <span className="text-xs opacity-60 mx-1">–</span>
                        <span className="text-[#00F0FF]">{h2hTelemetry.p2Skins}</span>
                      </div>
                      <div className="text-[10.5px] opacity-75 mt-0.5">
                        {h2hTelemetry.pushedSkins} Pushed
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* RIGHT (8 COLS): UNBOXED NORMALIZED SCORE TREND GRAPH FLOATING DIRECTLY ON CANVAS */}
            <div className="lg:col-span-8 space-y-3 min-w-0 lg:border-l lg:pl-7 hud-hairline">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#39FF14]">
                    TELEMETRY // {trajectoryPoints.length} RECORDED ROUNDS
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-2 mt-0.5">
                    <TrendingUp className="w-4 h-4 text-[#39FF14] shrink-0" />
                    <span>Normalized Score Trend (vs. Par)</span>
                  </h3>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono-tabular font-extrabold shrink-0">
                  {showJeffery && (
                    <span className="inline-flex items-center gap-1.5 text-[#39FF14]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#39FF14]" />
                      {p1.name}
                    </span>
                  )}
                  {showJack && (
                    <span className="inline-flex items-center gap-1.5 text-[#00F0FF]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#00F0FF]" />
                      {p2.name}
                    </span>
                  )}
                </div>
              </div>

              {trajectoryPoints.length > 0 && (() => {
                const svgW = Math.max(660, trajectoryPoints.length * 36);
                const svgH = 256;
                const padL = 44;
                const padR = 24;
                const padT = 34;
                const padB = 50;
                const plotW = svgW - padL - padR;
                const plotH = svgH - padT - padB;

                const minY = -8;
                const maxY = 22;
                const yRange = maxY - minY;

                const getX = (i: number) =>
                  trajectoryPoints.length <= 1
                    ? padL + plotW / 2
                    : padL + (i / (trajectoryPoints.length - 1)) * plotW;
                const getY = (val: number) => {
                  const clamped = Math.max(minY, Math.min(maxY, val));
                  return padT + ((clamped - minY) / yRange) * plotH;
                };

                const yTicks = [-6, 0, 6, 12, 18];

                const p1Coords = trajectoryPoints
                  .map((pt, idx) =>
                    pt.p1Norm9 !== null
                      ? { x: getX(idx), y: getY(pt.p1Norm9), pt }
                      : null
                  )
                  .filter(Boolean) as Array<{
                  x: number;
                  y: number;
                  pt: (typeof trajectoryPoints)[0];
                }>;

                const p2Coords = trajectoryPoints
                  .map((pt, idx) =>
                    pt.p2Norm9 !== null
                      ? { x: getX(idx), y: getY(pt.p2Norm9), pt }
                      : null
                  )
                  .filter(Boolean) as Array<{
                  x: number;
                  y: number;
                  pt: (typeof trajectoryPoints)[0];
                }>;

                const p1Path = p1Coords
                  .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
                  .join(' ');
                const p2Path = p2Coords
                  .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
                  .join(' ');

                return (
                  <div className="overflow-x-auto max-w-full pb-1">
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      style={{ width: `${svgW}px`, minWidth: '100%', height: '236px' }}
                      className="block overflow-visible"
                    >
                      {yTicks.map((tick) => {
                        const y = getY(tick);
                        const isPar = tick === 0;
                        return (
                          <g key={tick}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={svgW - padR}
                              y2={y}
                              className={isPar ? 'hud-svg-par' : 'hud-svg-grid'}
                              strokeWidth={isPar ? 1.8 : 1}
                              strokeDasharray={isPar ? '6 4' : '2 4'}
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              className={isPar ? 'hud-svg-subpar-fill' : 'hud-svg-axis'}
                              fontSize="10.5"
                              fontWeight="800"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {tick === 0 ? 'E (0)' : tick > 0 ? `+${tick}` : `${tick}`}
                            </text>
                          </g>
                        );
                      })}

                      {/* Jack Line */}
                      {showJack && p2Path && (
                        <path
                          d={p2Path}
                          fill="none"
                          className="hud-svg-p2-line"
                          strokeWidth={isSoloJack ? 3.2 : 2.4}
                          strokeDasharray={isSoloJack ? undefined : '5 3'}
                          strokeLinecap="round"
                        />
                      )}

                      {/* Jeffery Line */}
                      {showJeffery && p1Path && (
                        <path
                          d={p1Path}
                          fill="none"
                          className="hud-svg-p1-line"
                          strokeWidth={3.2}
                          strokeLinecap="round"
                        />
                      )}

                      {/* Jack Points */}
                      {showJack &&
                        p2Coords.map(({ x, y, pt }, idx) => {
                          const isSubPar = (pt.p2Norm9 || 0) < 0;
                          const prevY = p2Coords[idx - 1]?.y ?? y;
                          const nextY = p2Coords[idx + 1]?.y ?? y;
                          const isLocalLow = y > prevY + 4 && y > nextY + 4;
                          const labelY = isLocalLow && y < svgH - padB - 14 ? y + 17 : y - 13;
                          return (
                            <g key={`p2-${pt.id}`}>
                              <circle
                                cx={x}
                                cy={y}
                                r={isSoloJack ? (isSubPar ? 5.5 : 4.5) : 4}
                                className={`${
                                  isSubPar ? 'hud-svg-subpar-fill' : 'hud-svg-p2-fill'
                                } hud-svg-dot-ring`}
                                strokeWidth={1.6}
                              >
                                <title>
                                  {pt.fullDate} · {pt.courseName}: {p2.name} {pt.p2Total} (
                                  {formatRelativePar(pt.p2RawRel || 0)})
                                </title>
                              </circle>
                              {isSoloJack && (
                                <text
                                  x={x}
                                  y={labelY}
                                  textAnchor="middle"
                                  className={
                                    isSubPar ? 'hud-svg-subpar-fill' : 'hud-svg-p2-fill'
                                  }
                                  stroke="var(--dg-paper, #0F051D)"
                                  strokeWidth="4"
                                  strokeLinejoin="round"
                                  paintOrder="stroke"
                                  fontSize="9.5"
                                  fontWeight="800"
                                  fontFamily="JetBrains Mono, monospace"
                                >
                                  {formatRelativePar(pt.p2Norm9 || 0)}
                                </text>
                              )}
                            </g>
                          );
                        })}

                      {/* Jeffery Points & Labels */}
                      {showJeffery &&
                        p1Coords.map(({ x, y, pt }, idx) => {
                          const isSubPar = (pt.p1Norm9 || 0) < 0;
                          const prevY = p1Coords[idx - 1]?.y ?? y;
                          const nextY = p1Coords[idx + 1]?.y ?? y;
                          const isLocalLow = y > prevY + 4 && y > nextY + 4;
                          const labelY = isLocalLow && y < svgH - padB - 14 ? y + 17 : y - 13;
                          return (
                            <g key={`p1-${pt.id}`}>
                              <circle
                                cx={x}
                                cy={y}
                                r={isSubPar ? 5.5 : 4.5}
                                className={`${
                                  isSubPar ? 'hud-svg-subpar-fill' : 'hud-svg-p1-fill'
                                } hud-svg-dot-ring`}
                                strokeWidth={1.6}
                              >
                                <title>
                                  {pt.fullDate} · {pt.courseName}: {p1.name} {pt.p1Total} (
                                  {formatRelativePar(pt.p1RawRel || 0)})
                                </title>
                              </circle>
                              <text
                                x={x}
                                y={labelY}
                                textAnchor="middle"
                                className={
                                  isSubPar ? 'hud-svg-subpar-fill' : 'hud-svg-p1-fill'
                                }
                                stroke="var(--dg-paper, #0F051D)"
                                strokeWidth="4"
                                strokeLinejoin="round"
                                paintOrder="stroke"
                                fontSize="9.5"
                                fontWeight="800"
                                fontFamily="JetBrains Mono, monospace"
                              >
                                {formatRelativePar(pt.p1Norm9 || 0)}
                              </text>
                            </g>
                          );
                        })}

                      {/* X-Axis Date & Course Labels */}
                      {trajectoryPoints.map((pt, idx) => {
                        const x = getX(idx);
                        return (
                          <g key={`lbl-${pt.id}`} transform={`translate(${x}, ${svgH - 24})`}>
                            <text
                              x={0}
                              y={0}
                              textAnchor="middle"
                              className="hud-svg-ink"
                              fontSize="9"
                              fontWeight="700"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {pt.date}
                            </text>
                            <text
                              x={0}
                              y={12}
                              textAnchor="middle"
                              className="hud-svg-axis"
                              fontSize="8.5"
                              fontWeight="700"
                            >
                              {pt.shortCourse.slice(0, 7)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                );
              })()}
              <p className="text-[11px] font-mono-tabular opacity-75">
                Normalized to 9-hole score vs. Par · Lower is better; above dashed E (0) line is under par.
              </p>
            </div>
          </section>

          {/* SECTION 2: SLEEK HORIZONTAL TELEMETRY BARS (DISTANCE) + RADIAL ARC GAUGES (DISTRIBUTION) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pb-7 border-b hud-hairline min-w-0">
            {/* LEFT (7 COLS): SCORING EFFICIENCY BY DISTANCE — OPEN HORIZONTAL TELEMETRY BARS */}
            <div className="lg:col-span-7 space-y-4 min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#00F0FF]">
                    DISTANCE SPLITS // STROKES VS. PAR
                  </div>
                  <h3 className="font-display text-lg font-black uppercase tracking-tight mt-0.5">
                    Scoring Efficiency by Distance
                  </h3>
                </div>
                <span className="hud-angle-badge bg-[#39FF14]/15 text-[#39FF14] text-[11px] shrink-0">
                  &lt;185ft: {formatRelativePar(focusProfile.distanceBrackets[0]?.avgRelPar || 0)}/H
                </span>
              </div>

              <div className="divide-y hud-hairline">
                {p1Profile.distanceBrackets.map((b1, idx) => {
                  const b2 = p2Profile.distanceBrackets[idx];
                  const v1 = b1.avgRelPar;
                  const v2 = b2?.avgRelPar ?? 0;
                  const w1 = Math.min(100, Math.max(8, ((v1 + 0.5) / 2.5) * 100));
                  const w2 = Math.min(100, Math.max(8, ((v2 + 0.5) / 2.5) * 100));

                  return (
                    <div key={b1.label} className="py-3.5 first:pt-1 space-y-2 min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="font-display font-black uppercase tracking-tight text-sm">
                            {b1.label}
                          </span>
                          <span className="text-[#00F0FF] font-mono-tabular font-bold text-[11px]">
                            {b1.rangeText}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[11px] opacity-70 shrink-0">
                          {isSoloJeffery
                            ? `${b1.holesCount} Holes`
                            : isSoloJack
                            ? `${b2?.holesCount || 0} Holes`
                            : `${p1.name} ${b1.holesCount}H · ${p2.name} ${b2?.holesCount || 0}H`}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {showJeffery && (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-14 text-[11px] font-mono-tabular font-extrabold uppercase text-[#39FF14] shrink-0 truncate">
                              {p1.name}
                            </span>
                            <div className="flex-1 h-2.5 rounded-full hud-telemetry-track overflow-hidden min-w-0">
                              <div
                                style={{ width: `${w1}%` }}
                                className={`h-full rounded-full transition-all ${
                                  v1 <= 0 ? 'bg-[#39FF14]' : 'bg-[#FF2E93]'
                                }`}
                              />
                            </div>
                            <span
                              className={`w-14 text-right font-mono-tabular text-xs sm:text-sm font-black shrink-0 ${
                                v1 <= 0 ? 'text-[#39FF14]' : 'text-[#FF2E93]'
                              }`}
                            >
                              {v1 > 0 ? `+${v1}` : v1}
                            </span>
                          </div>
                        )}

                        {showJack && (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-14 text-[11px] font-mono-tabular font-extrabold uppercase text-[#00F0FF] shrink-0 truncate">
                              {p2.name}
                            </span>
                            <div className="flex-1 h-2.5 rounded-full hud-telemetry-track overflow-hidden min-w-0">
                              <div
                                style={{ width: `${w2}%` }}
                                className={`h-full rounded-full transition-all ${
                                  v2 <= 0 ? 'bg-[#39FF14]' : 'bg-[#00F0FF]'
                                }`}
                              />
                            </div>
                            <span className="w-14 text-right font-mono-tabular text-xs sm:text-sm font-black text-[#00F0FF] shrink-0">
                              {v2 > 0 ? `+${v2}` : v2}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT (5 COLS): CAREER SCORING DISTRIBUTION — RADIAL ARC GAUGES (NO BOXED SUB-TILES) */}
            <div className="lg:col-span-5 space-y-5 min-w-0 lg:border-l lg:pl-7 hud-hairline">
              <div>
                <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#FF2E93]">
                  HOLE BREAKDOWN // RADIAL GAUGE
                </div>
                <h3 className="font-display text-lg font-black uppercase tracking-tight flex items-center gap-2 mt-0.5">
                  <Target className="w-4 h-4 text-[#FF2E93] shrink-0" />
                  <span>Career Scoring Distribution</span>
                </h3>
              </div>

              <div className="space-y-6 divide-y hud-hairline">
                {(isSoloJeffery
                  ? [{ player: p1, profile: p1Profile, accent: 'var(--dg-accent-pink-text, #FF2E93)' }]
                  : isSoloJack
                  ? [{ player: p2, profile: p2Profile, accent: 'var(--dg-accent-cyan-text, #00F0FF)' }]
                  : [
                      { player: p1, profile: p1Profile, accent: 'var(--dg-accent-pink-text, #FF2E93)' },
                      { player: p2, profile: p2Profile, accent: 'var(--dg-accent-cyan-text, #00F0FF)' }
                    ]
                ).map(({ player, profile, accent }, idx) => (
                  <div key={player.id} className={idx > 0 ? 'pt-5' : ''}>
                    <ScoringArcGauge
                      playerName={player.name}
                      holesPlayed={profile.holesPlayed}
                      birdies={profile.birdies}
                      pars={profile.pars}
                      bogeys={profile.bogeys}
                      doubleOrWorse={profile.doubleOrWorse}
                      accentColor={accent}
                      compact={statsPlayerScope === 'both'}
                    />
                  </div>
                ))}
              </div>

              {/* Sleek Unboxed Recent 5-Round Form Strip */}
              {(isSoloJeffery || isSoloJack) && (
                <div className="pt-4 border-t hud-hairline space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <span className="font-extrabold uppercase tracking-wider text-[#39FF14]">
                      Recent 5-Round Form
                    </span>
                    <span className="opacity-70">{focusPlayer.name}</span>
                  </div>
                  <div className="grid grid-cols-5 divide-x hud-hairline text-center font-mono-tabular">
                    {trajectoryPoints
                      .filter((pt) =>
                        isSoloJack ? pt.p2Total !== null : pt.p1Total !== null
                      )
                      .slice(-5)
                      .map((pt) => {
                        const tot = isSoloJack ? pt.p2Total : pt.p1Total;
                        const rawRel = isSoloJack ? pt.p2RawRel : pt.p1RawRel;
                        return (
                          <div key={pt.id} className="px-1.5 py-0.5 min-w-0">
                            <div
                              title={pt.courseName}
                              className="text-[9.5px] opacity-70 truncate block w-full"
                            >
                              {pt.shortCourse}
                            </div>
                            <div
                              className={`text-xs sm:text-sm font-black ${
                                (rawRel || 0) <= 0 ? 'text-[#39FF14]' : ''
                              }`}
                            >
                              {tot}
                            </div>
                            <div className="text-[9.5px] font-bold text-[#00F0FF]">
                              {formatRelativePar(rawRel || 0)}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* SECTION 3: OPEN-CANVAS DISC STATS SNAPSHOT (PRESERVES ALL 5 BAG GROUPING FILTERS) */}
          <section className="space-y-4 pb-7 border-b hud-hairline min-w-0">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#39FF14]">
                    BAG TELEMETRY // {filteredHistory.length} ROUNDS
                  </div>
                  <h3 className="font-display text-lg font-black uppercase tracking-tight mt-0.5">
                    🥏 Disc Superlatives Snapshot
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('bag_form')}
                  className="px-3.5 py-1.5 rounded-full bg-[#39FF14] text-slate-950 text-xs font-extrabold zine-pill-btn self-start sm:self-auto shrink-0"
                >
                  Full Leaderboard &amp; Flight Matrix →
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'jeffery', label: `🍬 Current Bag (${bagFilterCounts.jeffery})` },
                    { id: 'archived', label: `📦 Archive / Vault (${bagFilterCounts.archived})` },
                    { id: 'jack', label: `⚡ Jack’s Discs (${bagFilterCounts.jack})` },
                    { id: 'all', label: `👥 Active Both (${bagFilterCounts.all})` },
                    { id: 'jeffery_all', label: `🏆 All Career (${bagFilterCounts.jeffery_all})` }
                  ] as const
                ).map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setAnalyticsBagGroup(grp.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition-all ${
                      analyticsBagGroup === grp.id
                        ? 'bg-[#39FF14] text-slate-950 border-[#39FF14]'
                        : 'hud-hairline opacity-80 hover:opacity-100'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 pt-1">
              {/* Favorites */}
              <div className="space-y-2 min-w-0 border-t-2 border-[#39FF14] pt-2.5">
                <div className="font-mono-tabular text-[11px] font-extrabold text-[#39FF14] uppercase tracking-wider">
                  🏆 Favorites (Best Scoring)
                </div>
                <div className="divide-y hud-hairline">
                  {discTelemetry.favorites.slice(0, 5).map((row, idx) => (
                    <button
                      key={row.disc.id}
                      type="button"
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.archived ? undefined : row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="w-full py-2 text-left flex items-center justify-between gap-2 text-xs hover:opacity-100 opacity-90 transition-opacity"
                    >
                      <span className="font-bold truncate">
                        <span className="text-[#39FF14] font-mono-tabular mr-1.5">
                          {idx + 1}.
                        </span>
                        {row.disc.name}
                      </span>
                      <span className="font-mono-tabular text-[#39FF14] font-extrabold shrink-0">
                        {row.birdies}★ ({row.birdieRate}%)
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Most Used */}
              <div className="space-y-2 min-w-0 border-t-2 border-[#00F0FF] pt-2.5">
                <div className="font-mono-tabular text-[11px] font-extrabold text-[#00F0FF] uppercase tracking-wider">
                  🔥 Most Used Workhorses
                </div>
                <div className="divide-y hud-hairline">
                  {discTelemetry.mostUsed.slice(0, 5).map((row, idx) => (
                    <button
                      key={row.disc.id}
                      type="button"
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.archived ? undefined : row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="w-full py-2 text-left flex items-center justify-between gap-2 text-xs hover:opacity-100 opacity-90 transition-opacity"
                    >
                      <span className="font-bold truncate">
                        <span className="text-[#00F0FF] font-mono-tabular mr-1.5">
                          {idx + 1}.
                        </span>
                        {row.disc.name}
                      </span>
                      <span className="font-mono-tabular text-[#00F0FF] font-extrabold shrink-0">
                        {row.totalHolesUsed}H
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Least Thrown */}
              <div className="space-y-2 min-w-0 border-t-2 border-[#FACC15] pt-2.5">
                <div className="font-mono-tabular text-[11px] font-extrabold text-[#FACC15] uppercase tracking-wider">
                  🆕 Least Thrown (Newest)
                </div>
                <div className="divide-y hud-hairline">
                  {discTelemetry.leastThrown.slice(0, 5).map((row) => (
                    <button
                      key={row.disc.id}
                      type="button"
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.archived ? undefined : row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="w-full py-2 text-left flex items-center justify-between gap-2 text-xs hover:opacity-100 opacity-90 transition-opacity"
                    >
                      <span className="font-bold truncate">{row.disc.name}</span>
                      <span className="font-mono-tabular text-[#FACC15] font-extrabold shrink-0">
                        {row.totalHolesUsed}H
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Toughest */}
              <div className="space-y-2 min-w-0 border-t-2 border-[#FF2E93] pt-2.5">
                <div className="font-mono-tabular text-[11px] font-extrabold text-[#FF2E93] uppercase tracking-wider">
                  ⚠️ Toughest Averages
                </div>
                <div className="divide-y hud-hairline">
                  {discTelemetry.leastFavorite.slice(0, 5).map((row) => (
                    <button
                      key={row.disc.id}
                      type="button"
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.archived ? undefined : row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="w-full py-2 text-left flex items-center justify-between gap-2 text-xs hover:opacity-100 opacity-90 transition-opacity"
                    >
                      <span className="font-bold truncate">
                        {row.disc.name}
                        {row.disc.archived ? ' (Vault)' : ''}
                      </span>
                      <span className="font-mono-tabular text-[#FF2E93] font-extrabold shrink-0">
                        {row.avgRelPar !== null
                          ? row.avgRelPar > 0
                            ? `+${row.avgRelPar}`
                            : row.avgRelPar
                          : '—'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 4: SLANTED HIGH-CONTRAST SPORTS LEADERBOARD — COURSE PERSONAL BESTS */}
          <section className="space-y-3.5 min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#00F0FF]">
                  STANDINGS // {uniqueCourseNames.length} PLAYED COURSES
                </div>
                <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-tight mt-0.5">
                  Course Personal Bests Leaderboard
                </h3>
              </div>
              <span className="font-mono-tabular text-[11px] opacity-75">
                Tap any strip for Hole-by-Hole Graph →
              </span>
            </div>

            <div className="space-y-1.5 min-w-0">
              {uniqueCourseNames.map((courseName, idx) => {
                const p1Stat = getCoursePersonalBest(courseName, p1.id, history);
                const p2Stat = getCoursePersonalBest(courseName, p2.id, history);
                const roundsHere = history.filter(
                  (r) => r.courseName === courseName
                ).length;
                const rowAccent =
                  (p1Stat.bestRelPar ?? 99) < 0
                    ? 'var(--dg-lime, #39FF14)'
                    : idx % 2 === 0
                    ? 'var(--dg-cyan, #00F0FF)'
                    : 'var(--dg-pink, #FF2E93)';

                return (
                  <button
                    key={courseName}
                    type="button"
                    onClick={() => {
                      setSelectedCourseDetail(courseName);
                      setSubTab('courses');
                    }}
                    style={{ '--row-accent': rowAccent } as React.CSSProperties}
                    className="hud-leaderboard-row pl-5 sm:pl-6 pr-3.5 sm:pr-5 py-3 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                      <span className="font-mono-tabular text-[11px] font-black opacity-65 w-6 shrink-0">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-sm sm:text-base font-extrabold uppercase tracking-tight truncate">
                          {courseName.replace(' Flying Disc', '')}
                        </div>
                        <div className="font-mono-tabular text-[10.5px] opacity-70">
                          {roundsHere} {roundsHere === 1 ? 'Round' : 'Rounds'} Logged
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:gap-5 font-mono-tabular text-xs pl-8 sm:pl-0 shrink-0">
                      {showJeffery && (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[10px] font-sans font-extrabold uppercase text-[#FF2E93]">
                            {p1.name}
                          </span>
                          <span className="font-black text-[#39FF14]">
                            {p1Stat.bestTotal !== null
                              ? `${p1Stat.bestTotal} (${formatRelativePar(
                                  p1Stat.bestRelPar || 0
                                )})`
                              : '—'}
                          </span>
                          <span className="text-[10.5px] opacity-70">
                            Avg {p1Stat.avgTotal ?? '—'}
                          </span>
                        </div>
                      )}

                      {showJack && (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[10px] font-sans font-extrabold uppercase text-[#00F0FF]">
                            {p2.name}
                          </span>
                          <span className="font-black text-[#00F0FF]">
                            {p2Stat.bestTotal !== null
                              ? `${p2Stat.bestTotal} (${formatRelativePar(
                                  p2Stat.bestRelPar || 0
                                )})`
                              : '—'}
                          </span>
                          <span className="text-[10.5px] opacity-70">
                            Avg {p2Stat.avgTotal ?? '—'}
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 2: COURSE HOLE-BY-HOLE GRAPHS & STROKE-SAVING LEAKS         */}
      {/* =================================================================== */}
      {subTab === 'courses' && (
        <div className="space-y-6">
          {/* Interactive Course Selector & Hole-by-Hole Comparison Graph */}
          <div className="neon-card border-2 border-[#00F0FF]/50 rounded-2xl p-5 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-white">
                  Course Hole-by-Hole Graph &amp; Caddie Sheet
                </h3>
                <p className="text-xs text-slate-400">
                  Select any played course to inspect hole-by-hole average scores, personal
                  bests, and verified disc picks.
                </p>
                {onOpenCourseAtlas && (
                  <button
                    type="button"
                    onClick={() => onOpenCourseAtlas(activeCourseDetailName)}
                    className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00F0FF] text-slate-950 text-xs font-extrabold zine-pill-btn"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Open Visual Course Layout &amp; Hole History ({activeCourseDetailName}) →</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {uniqueCourseNames.map((cName) => {
                  const isSelected = cName === activeCourseDetailName;
                  const count = history.filter((r) => r.courseName === cName).length;
                  return (
                    <button
                      key={cName}
                      type="button"
                      onClick={() => setSelectedCourseDetail(cName)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                        isSelected
                          ? 'bg-[#00F0FF] text-slate-950 shadow-sm'
                          : 'bg-[#080B14] text-slate-300 border border-slate-800 hover:border-[#00F0FF]'
                      }`}
                    >
                      {cName.replace(' Flying Disc', '')} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Course Summary Strip */}
            <div
              className={`grid grid-cols-2 ${
                isSoloJeffery || isSoloJack ? 'sm:grid-cols-3' : 'sm:grid-cols-4'
              } gap-3 font-mono-tabular`}
            >
              <div className="p-3 rounded-xl bg-[#080B14] border border-slate-800">
                <div className="text-[11px] font-sans font-bold text-slate-400">
                  Course Par / Distance
                </div>
                <div className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                  Par {courseHoleBreakdown.totalPar} ·{' '}
                  {courseHoleBreakdown.totalDist.toLocaleString()} ft
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#080B14] border border-slate-800">
                <div className="text-[11px] font-sans font-bold text-slate-400">
                  Rounds Logged Here
                </div>
                <div className="text-base sm:text-lg font-extrabold text-[#39FF14] mt-0.5">
                  {courseHoleBreakdown.roundsCount}{' '}
                  {courseHoleBreakdown.roundsCount === 1 ? 'Round' : 'Rounds'}
                </div>
              </div>
              {showJeffery && (
                <div className="p-3 rounded-xl bg-[#080B14] border border-slate-800">
                  <div className="text-[11px] font-sans font-bold text-slate-400">
                    {p1.name} PB / Avg
                  </div>
                  <div className="text-base sm:text-lg font-extrabold text-[#FF2E93] mt-0.5">
                    {courseHoleBreakdown.p1CoursePB.bestTotal !== null
                      ? `${courseHoleBreakdown.p1CoursePB.bestTotal} (${formatRelativePar(
                          courseHoleBreakdown.p1CoursePB.bestRelPar || 0
                        )}) · Avg ${courseHoleBreakdown.p1CoursePB.avgTotal}`
                      : '—'}
                  </div>
                </div>
              )}
              {showJack && (
                <div className="p-3 rounded-xl bg-[#080B14] border border-slate-800">
                  <div className="text-[11px] font-sans font-bold text-slate-400">
                    {p2.name} PB / Avg
                  </div>
                  <div className="text-base sm:text-lg font-extrabold text-[#00F0FF] mt-0.5">
                    {courseHoleBreakdown.p2CoursePB.bestTotal !== null
                      ? `${courseHoleBreakdown.p2CoursePB.bestTotal} (${formatRelativePar(
                          courseHoleBreakdown.p2CoursePB.bestRelPar || 0
                        )}) · Avg ${courseHoleBreakdown.p2CoursePB.avgTotal}`
                      : 'Solo Only'}
                  </div>
                </div>
              )}
            </div>

            {/* Course Summary, Commentary Takeaways & Conditions/Wind Recap */}
            {(() => {
              const summary = buildCourseSummary(activeCourseDetailName, history, bag);
              return (
                <div className="p-4 rounded-xl bg-[#080B14] border border-[#39FF14]/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-[#39FF14]">
                      📋 Course Summary &amp; Commentary Recap — {activeCourseDetailName}
                    </div>
                    {summary.topGoToDiscs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular">
                        <span className="text-slate-400 font-bold">Go-To Discs:</span>
                        {summary.topGoToDiscs.map((d) => (
                          <span
                            key={d.name}
                            className="px-2 py-0.5 rounded bg-[#111629] border border-[#00F0FF]/40 text-[#00F0FF] font-bold"
                          >
                            {d.name} ({d.count}×)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {summary.courseVibe}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[#111629] border border-slate-800 space-y-1.5">
                      <div className="font-extrabold text-[#00F0FF]">
                        🎙️ Key Commentary Takeaways &amp; Course Highlights
                      </div>
                      <ul className="space-y-1 text-slate-200 list-disc list-inside">
                        {summary.commentaryHighlights.map((item, i) => (
                          <li key={i} className="leading-snug">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-xl bg-[#111629] border border-slate-800 space-y-2">
                      <div>
                        <div className="font-extrabold text-[#FACC15]">
                          🌤️ Weather, Wind &amp; Round Conditions Recap
                        </div>
                        <p className="text-slate-200 leading-snug mt-0.5">
                          {summary.conditionsAndWindRecap}
                        </p>
                      </div>
                      {summary.bestScoringHoles.length > 0 && (
                        <div className="pt-1 border-t border-slate-800/80 flex flex-wrap gap-2 font-mono-tabular text-[11px]">
                          <span className="text-[#39FF14] font-bold">
                            ★ Best Scoring Holes:{' '}
                            {summary.bestScoringHoles
                              .map((h) => `H${h.holeNumber} (Avg ${h.avgScore})`)
                              .join(', ')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Visual Hole-by-Hole Bar Chart */}
            <div className="p-4 rounded-xl bg-[#080B14] border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-white">
                  Hole-by-Hole Average Score — {activeCourseDetailName}
                </span>
                <div className="flex items-center gap-4 font-bold">
                  {showJeffery && (
                    <span className="inline-flex items-center gap-1.5 text-[#39FF14]">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#39FF14]" />
                      {p1.name} Avg
                    </span>
                  )}
                  {showJack && (
                    <span className="inline-flex items-center gap-1.5 text-[#00F0FF]">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#00F0FF]" />
                      {p2.name} Avg
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-[#FACC15]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#FACC15]" />
                    Hole Par
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-9 sm:grid-cols-9 md:grid-cols-18 gap-2 pt-2 items-end">
                {courseHoleBreakdown.holeRows.map((h) => {
                  const maxScale = 7;
                  const p1H = h.p1Avg ? Math.min(100, (h.p1Avg / maxScale) * 100) : 0;
                  const p2H = h.p2Avg ? Math.min(100, (h.p2Avg / maxScale) * 100) : 0;
                  const parH = Math.min(100, (h.par / maxScale) * 100);

                  return (
                    <div
                      key={h.holeNumber}
                      className="flex flex-col items-center space-y-1 p-1.5 rounded-lg bg-[#111629] border border-slate-800/80"
                    >
                      <div className="h-28 w-full flex items-end justify-center gap-1 px-0.5">
                        {showJeffery && (
                          <div
                            style={{ height: `${p1H}%` }}
                            title={`${p1.name} Avg: ${h.p1Avg ?? '—'}`}
                            className={`w-2.5 rounded-t ${
                              h.p1Avg !== null && h.p1Avg < h.par
                                ? 'bg-[#39FF14]'
                                : h.p1Avg !== null && h.p1Avg <= h.par + 0.3
                                ? 'bg-[#00F0FF]'
                                : 'bg-[#FF2E93]'
                            }`}
                          />
                        )}
                        {showJack && h.p2Avg !== null && (
                          <div
                            style={{ height: `${p2H}%` }}
                            title={`${p2.name} Avg: ${h.p2Avg}`}
                            className="w-2.5 rounded-t bg-[#00F0FF]/85"
                          />
                        )}
                        <div
                          style={{ height: `${parH}%` }}
                          title={`Par ${h.par}`}
                          className="w-1.5 rounded-t bg-[#FACC15]/80"
                        />
                      </div>
                      <div className="text-[10px] font-mono-tabular font-extrabold text-white">
                        H{h.holeNumber}
                      </div>
                      <div
                        className={`text-[9px] font-mono-tabular font-bold ${
                          isSoloJack ? 'text-[#00F0FF]' : 'text-[#39FF14]'
                        }`}
                      >
                        {(isSoloJack ? h.p2Avg : h.p1Avg) ?? '—'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Detailed Hole-by-Hole Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                <thead>
                  <tr className="border-b border-slate-800 text-[#00F0FF] font-sans">
                    <th className="py-2.5 px-3">Hole</th>
                    <th className="py-2.5 px-3">Par / Dist</th>
                    {showJeffery && (
                      <th className="py-2.5 px-3 text-right">{p1.name} Avg / Best</th>
                    )}
                    {showJack && (
                      <th className="py-2.5 px-3 text-right">{p2.name} Avg / Best</th>
                    )}
                    <th className="py-2.5 px-3">★ Verified Tee Disc</th>
                    <th className="py-2.5 px-3">Hole Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {courseHoleBreakdown.holeRows.map((h) => (
                    <tr key={h.holeNumber} className="hover:bg-white/5">
                      <td className="py-2.5 px-3 font-extrabold text-white">
                        #{h.holeNumber}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        Par {h.par} · <span className="text-[#00F0FF]">{h.distance}ft</span>
                      </td>
                      {showJeffery && (
                        <td className="py-2.5 px-3 text-right font-bold">
                          {h.p1Avg !== null ? (
                            <span
                              className={
                                h.p1Avg <= h.par ? 'text-[#39FF14]' : 'text-[#FF9E00]'
                              }
                            >
                              {h.p1Avg} (Best: {h.p1Best})
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}
                      {showJack && (
                        <td className="py-2.5 px-3 text-right text-[#00F0FF] font-bold">
                          {h.p2Avg !== null ? `${h.p2Avg} (Best: ${h.p2Best})` : '—'}
                        </td>
                      )}
                      <td className="py-2.5 px-3 font-sans font-extrabold text-[#39FF14]">
                        {isSoloJack
                          ? h.distance < 175
                            ? '174g Discraft Roach'
                            : h.distance < 245
                            ? '175g Discraft Buzzz SS'
                            : '170g Discraft Cicada'
                          : h.topDisc}
                      </td>
                      <td className="py-2.5 px-3 font-sans text-slate-300">
                        {h.hint}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Highest-Priority Stroke-Saving Leak Holes Table */}
          {topLeakHoles.length > 0 && (
            <div className="neon-card border border-[#FF2E93]/50 rounded-2xl p-5 space-y-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-white">
                  Highest-ROI Stroke-Saving Holes Across Active Courses ({focusPlayer.name})
                </h3>
                <p className="text-xs text-slate-400">
                  Holes with 2+ logged plays where {focusPlayer.name} averages the most strokes over
                  par, paired with the verified disc fix.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                  <thead>
                    <tr className="border-b border-slate-800 text-[#00F0FF] font-sans">
                      <th className="py-2.5 px-3">Course &amp; Hole</th>
                      <th className="py-2.5 px-3">Par / Distance</th>
                      <th className="py-2.5 px-3 text-right">Avg (vs Par)</th>
                      <th className="py-2.5 px-3 text-right">Bogey+ Rate</th>
                      <th className="py-2.5 px-3">Verified Disc Gameplan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {topLeakHoles.map((lk) => (
                      <tr key={`${lk.courseName}-${lk.holeNumber}`} className="hover:bg-white/5">
                        <td className="py-2.5 px-3 font-sans font-bold text-[#FACC15]">
                          {lk.courseName} #{lk.holeNumber}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">
                          Par {lk.par} · {lk.distance} ft
                        </td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-[#FF2E93]">
                          {lk.avgScore} (+{lk.avgOverPar})
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300">
                          {lk.bogeyPct}% ({lk.plays} plays)
                        </td>
                        <td className="py-2.5 px-3 font-sans font-bold text-[#39FF14]">
                          {lk.recommendedDisc}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 3: HEAD-TO-HEAD RIVALRY & SKINS (CANVAS HUD + LEADERBOARD)  */}
      {/* =================================================================== */}
      {subTab === 'rivalry' && (
        <div className="space-y-8 min-w-0">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pb-7 border-b hud-hairline min-w-0">
            {/* LEFT (5 COLS): OVERSIZED H2H MATCH RECORD + UNBOXED SKINS TELEMETRY */}
            <div className="lg:col-span-5 space-y-5 min-w-0">
              <div className="space-y-1.5">
                <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#00F0FF]">
                  DUO RIVALRY // {h2hTelemetry.sharedMatches.length} MATCHES ({h2hTelemetry.totalSharedHoles}H)
                </div>
                <div className="hud-giant-score text-[3rem] sm:text-[3.75rem] text-[#39FF14]">
                  {h2hTelemetry.p1Wins}–{h2hTelemetry.p2Wins}–{h2hTelemetry.ties}
                </div>
                <p className="text-xs opacity-80 leading-relaxed">
                  {p1.name} vs {p2.name} career head-to-head ({formatRelativePar(h2hTelemetry.strokeDiff)} stroke differential across {h2hTelemetry.totalSharedHoles} shared holes).
                </p>
              </div>

              {/* Sleek Unboxed Split Skins Telemetry Bar */}
              {h2hTelemetry.totalSharedHoles > 0 && (() => {
                const p1Pct = Math.round(
                  (h2hTelemetry.p1Skins / h2hTelemetry.totalSharedHoles) * 100
                );
                const pushPct = Math.round(
                  (h2hTelemetry.pushedSkins / h2hTelemetry.totalSharedHoles) * 100
                );
                const p2Pct = Math.max(0, 100 - p1Pct - pushPct);

                return (
                  <div className="space-y-3 pt-4 border-t hud-hairline">
                    <div className="font-mono-tabular text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                      Hole-by-Hole Skins Share
                    </div>
                    <div className="w-full h-3 rounded-full overflow-hidden flex hud-telemetry-track">
                      <div
                        style={{ width: `${p1Pct}%` }}
                        className="bg-[#39FF14] h-full"
                        title={`${p1.name}: ${h2hTelemetry.p1Skins}`}
                      />
                      <div
                        style={{ width: `${pushPct}%` }}
                        className="bg-slate-500/70 h-full"
                        title={`Pushed: ${h2hTelemetry.pushedSkins}`}
                      />
                      <div
                        style={{ width: `${p2Pct}%` }}
                        className="bg-[#00F0FF] h-full"
                        title={`${p2.name}: ${h2hTelemetry.p2Skins}`}
                      />
                    </div>

                    <div className="grid grid-cols-3 divide-x hud-hairline font-mono-tabular pt-1">
                      <div className="pr-2 min-w-0">
                        <div className="text-[10px] font-sans font-extrabold uppercase text-[#39FF14]">
                          {p1.name}
                        </div>
                        <div className="text-base sm:text-lg font-black">
                          {h2hTelemetry.p1Skins}{' '}
                          <span className="text-[10.5px] opacity-75">({p1Pct}%)</span>
                        </div>
                      </div>
                      <div className="px-2 min-w-0">
                        <div className="text-[10px] font-sans font-extrabold uppercase opacity-70">
                          Pushed
                        </div>
                        <div className="text-base sm:text-lg font-black">
                          {h2hTelemetry.pushedSkins}{' '}
                          <span className="text-[10.5px] opacity-75">({pushPct}%)</span>
                        </div>
                      </div>
                      <div className="pl-2 min-w-0">
                        <div className="text-[10px] font-sans font-extrabold uppercase text-[#00F0FF]">
                          {p2.name}
                        </div>
                        <div className="text-base sm:text-lg font-black text-[#00F0FF]">
                          {h2hTelemetry.p2Skins}{' '}
                          <span className="text-[10.5px] opacity-75">({p2Pct}%)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* RIGHT (7 COLS): UNBOXED MATCH DIFFERENTIAL GRAPH ON CANVAS */}
            <div className="lg:col-span-7 space-y-3 min-w-0 lg:border-l lg:pl-7 hud-hairline">
              <div>
                <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#39FF14]">
                  MARGIN TELEMETRY // {h2hTelemetry.sharedMatches.length} MATCHES
                </div>
                <h3 className="font-display text-lg font-black uppercase tracking-tight mt-0.5">
                  Shared Duo Match Differential
                </h3>
                <p className="text-xs opacity-75">
                  Green = {p1.name} win · Cyan = {p2.name} win · Gold = Tied match.
                </p>
              </div>

              <div className="overflow-x-auto max-w-full border-b hud-hairline pb-2">
                <div
                  style={{
                    minWidth: `${Math.max(520, h2hTelemetry.sharedMatches.length * 36)}px`
                  }}
                  className="flex items-end gap-2 h-48 pt-6 pb-1"
                >
                  {h2hTelemetry.sharedMatches.map((m) => {
                    const absMargin = Math.abs(m.margin);
                    const barH = Math.max(12, Math.min(100, (absMargin / 14) * 100));
                    const isP1Win = m.margin > 0;
                    const isTie = m.margin === 0;

                    return (
                      <div
                        key={m.id}
                        className="flex-1 flex flex-col items-center justify-end h-full min-w-[28px]"
                      >
                        <span
                          className={`text-[10px] font-mono-tabular font-extrabold mb-1 whitespace-nowrap ${
                            isTie
                              ? 'text-[#FACC15]'
                              : isP1Win
                              ? 'text-[#39FF14]'
                              : 'text-[#00F0FF]'
                          }`}
                        >
                          {isTie ? 'TIE' : isP1Win ? `+${m.margin}` : m.margin}
                        </span>
                        <div
                          style={{ height: `${barH}%` }}
                          title={`${m.date} · ${m.courseName}: ${p1.name} ${m.p1Total} vs ${p2.name} ${m.p2Total}`}
                          className={`w-full max-w-[24px] rounded-t-sm ${
                            isTie
                              ? 'bg-[#FACC15]'
                              : isP1Win
                              ? 'bg-[#39FF14]'
                              : 'bg-[#00F0FF]'
                          }`}
                        />
                        <span className="text-[9px] font-mono-tabular opacity-70 mt-1.5 whitespace-nowrap">
                          {m.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* SLANTED HIGH-CONTRAST SPORTS LEADERBOARD — ALL SHARED HEAD-TO-HEAD ROUNDS */}
          <section className="space-y-3.5 min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="font-mono-tabular text-[10.5px] font-extrabold uppercase tracking-widest text-[#FF2E93]">
                  MATCH LOG // HEAD-TO-HEAD
                </div>
                <h3 className="font-display text-lg sm:text-xl font-black uppercase tracking-tight mt-0.5">
                  All Shared Rivalry Matches ({h2hTelemetry.sharedMatches.length})
                </h3>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              {[...h2hTelemetry.sharedMatches].reverse().map((m) => {
                const isTie = m.margin === 0;
                const isP1Win = m.margin > 0;
                const accent = isTie
                  ? 'var(--dg-yellow, #FACC15)'
                  : isP1Win
                  ? 'var(--dg-lime, #39FF14)'
                  : 'var(--dg-cyan, #00F0FF)';

                return (
                  <div
                    key={m.id}
                    style={{ '--row-accent': accent } as React.CSSProperties}
                    className="hud-leaderboard-row pl-5 sm:pl-6 pr-3.5 sm:pr-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-tabular text-[11px] font-bold opacity-70 shrink-0">
                        {m.date}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-sm sm:text-base font-extrabold uppercase tracking-tight truncate">
                          {m.courseName.replace(' Flying Disc', '')}{' '}
                          <span className="font-mono-tabular text-[11px] opacity-70">
                            ({m.holesCount}H)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-4 font-mono-tabular text-xs shrink-0">
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold text-[#39FF14]">
                          {p1.name.slice(0, 4).toUpperCase()} {m.p1Total}{' '}
                          <span className="opacity-80 text-[10.5px]">
                            ({formatRelativePar(m.p1Total - m.par)})
                          </span>
                        </span>
                        <span className="opacity-45">vs</span>
                        <span className="font-extrabold text-[#00F0FF]">
                          {p2.name.toUpperCase()} {m.p2Total}{' '}
                          <span className="opacity-80 text-[10.5px]">
                            ({formatRelativePar(m.p2Total - m.par)})
                          </span>
                        </span>
                      </div>

                      {isTie ? (
                        <span className="hud-angle-badge bg-[#FACC15] text-slate-950 text-[11px]">
                          TIED {m.p1Total}–{m.p2Total}
                        </span>
                      ) : isP1Win ? (
                        <span className="hud-angle-badge bg-[#39FF14] text-slate-950 text-[11px]">
                          {p1.name.toUpperCase()} +{m.margin}
                        </span>
                      ) : (
                        <span className="hud-angle-badge bg-[#00F0FF] text-slate-950 text-[11px]">
                          {p2.name.toUpperCase()} +{Math.abs(m.margin)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 4: DISC STATS, FAVORITES, LOADOUT BUILDER & FLIGHT MATRIX    */}
      {/* =================================================================== */}
      {subTab === 'bag_form' && (
        <div className="space-y-6">
          {/* Complete Disc Stats: Favorites, Most Used, Least Thrown, Least Favorite & Sortable Leaderboard */}
          <div className="neon-card border-2 border-[#00F0FF]/60 rounded-2xl p-5 space-y-5">
            <div className="flex flex-col gap-3 pb-3 border-b border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono-tabular uppercase text-[#00F0FF] font-extrabold">
                    Scoped to Collector Card Grouping · {filteredHistory.length} Logged Rounds
                  </span>
                  <h3 className="text-lg font-extrabold text-white mt-0.5">
                    🥏 Complete Disc Stats: My Favorites, Most Used, Least Thrown &amp; Worst Favorites
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'most_used', label: '🔥 Most Used' },
                      { id: 'favorites', label: '🏆 Best Avg vs Par' },
                      { id: 'birdies', label: '★ Most Birdies' },
                      { id: 'least_thrown', label: '🆕 Least Thrown' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDiscSortBy(opt.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                        discSortBy === opt.id
                          ? 'bg-[#39FF14] text-slate-950'
                          : 'bg-[#080B14] text-slate-300 border border-slate-800 hover:border-[#00F0FF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'jeffery', label: `🍬 Current Bag (${bagFilterCounts.jeffery})` },
                    { id: 'archived', label: `📦 Archive / Vault (${bagFilterCounts.archived})` },
                    { id: 'jack', label: `⚡ Jack’s Discs (${bagFilterCounts.jack})` },
                    { id: 'all', label: `👥 Active Both (${bagFilterCounts.all})` },
                    { id: 'jeffery_all', label: `🏆 All Career (${bagFilterCounts.jeffery_all})` }
                  ] as const
                ).map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setAnalyticsBagGroup(grp.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-all ${
                      analyticsBagGroup === grp.id
                        ? 'bg-[#00F0FF] text-slate-950 border-[#00F0FF]'
                        : 'bg-[#080B14] text-slate-300 border-slate-700 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4-Column Detailed Superlative Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {/* Favorites */}
              <div className="p-3.5 rounded-xl bg-[#080B14] border border-[#39FF14]/50 space-y-2">
                <div className="text-xs font-extrabold text-[#39FF14] uppercase">
                  🏆 My Favorites (Best Scoring)
                </div>
                <div className="space-y-2">
                  {discTelemetry.favorites.slice(0, 6).map((row, idx) => (
                    <div
                      key={row.disc.id}
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="p-2 rounded-lg bg-[#111629] border border-slate-800 hover:border-[#39FF14] cursor-pointer space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-white truncate">
                          <span className="text-[#39FF14] font-mono-tabular mr-1">
                            #{idx + 1}
                          </span>
                          {row.disc.weightGrams ? `${row.disc.weightGrams}g ` : ''}
                          {row.disc.name}
                        </span>
                        <span className="font-mono-tabular font-extrabold text-[#39FF14] shrink-0">
                          {row.birdies}★ ({row.birdieRate}%)
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
                        <span>{row.topCourse}</span>
                        <span>
                          {row.totalHolesUsed}H · Avg{' '}
                          {row.avgRelPar !== null
                            ? row.avgRelPar > 0
                              ? `+${row.avgRelPar}`
                              : row.avgRelPar
                            : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Most Used */}
              <div className="p-3.5 rounded-xl bg-[#080B14] border border-[#00F0FF]/50 space-y-2">
                <div className="text-xs font-extrabold text-[#00F0FF] uppercase">
                  🔥 Most Used Workhorses
                </div>
                <div className="space-y-2">
                  {discTelemetry.mostUsed.map((row, idx) => (
                    <div
                      key={row.disc.id}
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="p-2 rounded-lg bg-[#111629] border border-slate-800 hover:border-[#00F0FF] cursor-pointer space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-white truncate">
                          <span className="text-[#00F0FF] font-mono-tabular mr-1">
                            #{idx + 1}
                          </span>
                          {row.disc.weightGrams ? `${row.disc.weightGrams}g ` : ''}
                          {row.disc.name}
                        </span>
                        <span className="font-mono-tabular font-extrabold text-[#00F0FF] shrink-0">
                          {row.totalHolesUsed} Holes
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
                        <span>
                          {row.teeAndFairwayThrows} Tee · {row.puttAndApproachThrows}{' '}
                          Putt/App
                        </span>
                        <span className="text-[#39FF14] font-bold">
                          {row.birdies} Birdies
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Least Thrown */}
              <div className="p-3.5 rounded-xl bg-[#080B14] border border-[#FACC15]/50 space-y-2">
                <div className="text-xs font-extrabold text-[#FACC15] uppercase">
                  🆕 Least Thrown (Newest / Specialty)
                </div>
                <div className="space-y-2">
                  {discTelemetry.leastThrown.map((row) => (
                    <div
                      key={row.disc.id}
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="p-2 rounded-lg bg-[#111629] border border-slate-800 hover:border-[#FACC15] cursor-pointer flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-white truncate">
                          {row.disc.weightGrams ? `${row.disc.weightGrams}g ` : ''}
                          {row.disc.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          [{row.disc.speed}|{row.disc.glide}|{row.disc.turn}|{row.disc.fade}] ·{' '}
                          {row.topCourse}
                        </div>
                      </div>
                      <span className="font-mono-tabular font-extrabold text-[#FACC15] shrink-0">
                        {row.totalHolesUsed}{' '}
                        {row.totalHolesUsed === 1 ? 'Hole' : 'Holes'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Least Favorite / Toughest */}
              <div className="p-3.5 rounded-xl bg-[#080B14] border border-[#FF2E93]/50 space-y-2">
                <div className="text-xs font-extrabold text-[#FF2E93] uppercase">
                  ⚠️ Least Favorite / Toughest
                </div>
                <div className="space-y-2">
                  {discTelemetry.leastFavorite.map((row) => (
                    <div
                      key={row.disc.id}
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          row.disc.id,
                          row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="p-2 rounded-lg bg-[#111629] border border-slate-800 hover:border-[#FF2E93] cursor-pointer space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-white truncate">
                          {row.disc.weightGrams ? `${row.disc.weightGrams}g ` : ''}
                          {row.disc.name}
                          {row.disc.archived ? ' (Vault)' : ''}
                        </span>
                        <span className="font-mono-tabular font-extrabold text-[#FF2E93] shrink-0">
                          Avg{' '}
                          {row.avgRelPar !== null
                            ? row.avgRelPar > 0
                              ? `+${row.avgRelPar}`
                              : row.avgRelPar
                            : '—'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-300 leading-snug line-clamp-2">
                        {row.commentaryVerdict}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Full All-Discs Leaderboard Table */}
            <div className="overflow-x-auto pt-2 border-t border-slate-800">
              <table className="w-full text-left border-collapse text-xs font-mono-tabular">
                <thead>
                  <tr className="border-b border-slate-700 text-[#00F0FF] bg-[#080B14]">
                    <th className="py-2.5 px-3 font-sans">Disc</th>
                    <th className="py-2.5 px-2 text-center">Flight</th>
                    <th className="py-2.5 px-2 text-right">Holes Used</th>
                    <th className="py-2.5 px-2 text-right">Tee / Fairway</th>
                    <th className="py-2.5 px-2 text-right">Birdies</th>
                    <th className="py-2.5 px-2 text-right">Par+ %</th>
                    <th className="py-2.5 px-2 text-right">Avg vs Par</th>
                    <th className="py-2.5 px-3 font-sans">Commentary &amp; Flight Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {[...discTelemetry.allRows]
                    .sort((a, b) => {
                      if (discSortBy === 'most_used') {
                        return b.totalHolesUsed - a.totalHolesUsed;
                      }
                      if (discSortBy === 'birdies') {
                        return b.birdies - a.birdies || b.birdieRate - a.birdieRate;
                      }
                      if (discSortBy === 'least_thrown') {
                        return a.totalHolesUsed - b.totalHolesUsed;
                      }
                      return (a.avgRelPar ?? 99) - (b.avgRelPar ?? 99);
                    })
                    .map((row) => (
                      <tr
                        key={row.disc.id}
                        onClick={() =>
                          onOpenBagGuide &&
                          onOpenBagGuide(
                            row.disc.id,
                            row.disc.ownerId === 'jack' ? 'jack' : 'jeffery'
                          )
                        }
                        className="hover:bg-white/5 cursor-pointer"
                      >
                        <td className="py-2 px-3 font-sans font-extrabold text-white whitespace-nowrap">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5"
                            style={{ backgroundColor: row.disc.colorHex }}
                          />
                          {row.disc.weightGrams ? `${row.disc.weightGrams}g ` : ''}
                          {row.disc.name}
                          {row.disc.archived && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">
                              Vault
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-center text-slate-300 whitespace-nowrap">
                          [{row.disc.speed}|{row.disc.glide}|{row.disc.turn}|{row.disc.fade}]
                        </td>
                        <td className="py-2 px-2 text-right font-extrabold text-[#00F0FF]">
                          {row.totalHolesUsed}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">
                          {row.teeAndFairwayThrows}
                        </td>
                        <td className="py-2 px-2 text-right font-bold text-[#39FF14]">
                          {row.birdies} ({row.birdieRate}%)
                        </td>
                        <td className="py-2 px-2 text-right text-slate-200">
                          {row.parOrBetterRate}%
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-extrabold ${
                            (row.avgRelPar ?? 1) <= 0.25
                              ? 'text-[#39FF14]'
                              : (row.avgRelPar ?? 1) <= 0.55
                              ? 'text-[#00F0FF]'
                              : 'text-[#FF2E93]'
                          }`}
                        >
                          {row.avgRelPar !== null
                            ? row.avgRelPar > 0
                              ? `+${row.avgRelPar}`
                              : row.avgRelPar
                            : '—'}
                        </td>
                        <td className="py-2 px-3 font-sans text-slate-300">
                          {row.commentaryVerdict}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive 9-Disc Adventure Pack & Jack Discraft Loadout Simulator */}
          <div className="neon-card border-2 border-[#39FF14]/60 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div>
                <span className="text-[11px] font-mono-tabular uppercase text-[#39FF14] font-extrabold">
                  {isSoloJack || loadoutPreset === 'jack-discraft'
                    ? 'Jack’s 3-Disc Discraft Lineup (1010 Order #277696)'
                    : '9-Disc Adventure Pack & Jack Discraft Loadout Builder'}
                </span>
                <h3 className="text-lg font-extrabold text-white mt-0.5">
                  {isSoloJack || loadoutPreset === 'jack-discraft'
                    ? 'Jack’s Active 3-Disc Discraft Arsenal'
                    : 'Course-Specific Active Loadout Presets'}
                </h3>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all-around', label: '⭐ Optimal Core 9' },
                    { id: 'short-wooded', label: '🌲 Short Technical' },
                    { id: 'open-bomber', label: '🚀 Long Bomber (Prairie/Cedar/Mize)' },
                    { id: 'jack-discraft', label: '⚡ Jack’s Discraft Trio' }
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLoadoutPreset(p.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                      loadoutPreset === p.id
                        ? p.id === 'jack-discraft'
                          ? 'bg-[#00F0FF] text-slate-950 shadow-sm'
                          : 'bg-[#39FF14] text-slate-950 shadow-sm'
                        : 'bg-[#080B14] text-slate-300 border border-slate-800 hover:border-[#39FF14]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const activePresetKey: LoadoutPresetKey = isSoloJack
                ? 'jack-discraft'
                : loadoutPreset;
              const preset = LOADOUT_PRESETS[activePresetKey];
              return (
                <>
                  <div className="p-3.5 rounded-xl bg-[#080B14] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div
                        className={`text-sm font-extrabold ${
                          activePresetKey === 'jack-discraft'
                            ? 'text-[#00F0FF]'
                            : 'text-[#39FF14]'
                        }`}
                      >
                        {preset.title}
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">{preset.subtitle}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#FACC15]/15 border border-[#FACC15]/40 text-[#FACC15] text-xs font-mono-tabular font-bold shrink-0">
                      {preset.reserveNote}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {preset.discIds.map((slot, idx) => {
                      const d = bag.find((item) => item.id === slot.id);
                      if (!d) return null;
                      const cardImg = getDiscCardImageUrl(d);

                      return (
                        <div
                          key={slot.id}
                          onClick={() =>
                            onOpenBagGuide &&
                            onOpenBagGuide(
                              d.id,
                              d.ownerId === 'jack' ? 'jack' : 'jeffery'
                            )
                          }
                          className="p-3 rounded-xl bg-[#080B14] border border-slate-800 hover:border-[#00F0FF] cursor-pointer transition-all flex items-center gap-3"
                        >
                          {cardImg && (
                            <img
                              src={cardImg}
                              alt={d.name}
                              className="w-12 h-16 object-cover rounded-lg border border-slate-700 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-mono-tabular font-bold text-[#00F0FF]">
                              Slot #{idx + 1} · [{d.speed}|{d.glide}|{d.turn}|{d.fade}]
                            </div>
                            <div className="text-sm font-extrabold text-white truncate">
                              {d.weightGrams ? `${d.weightGrams}g ` : ''}
                              {d.name}
                            </div>
                            <div className="text-[11px] text-slate-300 leading-tight mt-0.5">
                              {slot.role}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* When in Duo mode and viewing one of Jeffery's 9-disc presets, also show Jack's 3-Disc Discraft Lineup right below! */}
                  {statsPlayerScope === 'both' && activePresetKey !== 'jack-discraft' && (
                    <div className="pt-4 border-t border-slate-800 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-extrabold text-[#00F0FF]">
                            ⚡ {p2.name}’s 3-Disc Discraft Active Lineup (Order #277696)
                          </div>
                          <p className="text-xs text-slate-400">
                            {p2.name}’s core Putter, Midrange, and Fairway Driver trio (click any card to inspect or flip).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSetPlayerScope('jack')}
                          className="px-3 py-1 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF] text-[#00F0FF] text-xs font-extrabold hover:bg-[#00F0FF]/25 transition-colors self-start sm:self-auto"
                        >
                          👤 Focus on Just {p2.name} →
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {JACK_DISCRAFT_SLOTS.map((slot, idx) => {
                          const d = bag.find((item) => item.id === slot.id);
                          if (!d) return null;
                          const cardImg = getDiscCardImageUrl(d);

                          return (
                            <div
                              key={slot.id}
                              onClick={() =>
                                onOpenBagGuide && onOpenBagGuide(d.id, 'jack')
                              }
                              className="p-3 rounded-xl bg-[#080B14] border border-[#00F0FF]/50 hover:border-[#39FF14] cursor-pointer transition-all flex items-center gap-3"
                            >
                              {cardImg && (
                                <img
                                  src={cardImg}
                                  alt={d.name}
                                  className="w-12 h-16 object-cover rounded-lg border border-slate-700 shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-mono-tabular font-bold text-[#00F0FF]">
                                  Jack Slot #{idx + 1} · [{d.speed}|{d.glide}|{d.turn}|{d.fade}]
                                </div>
                                <div className="text-sm font-extrabold text-white truncate">
                                  {d.weightGrams ? `${d.weightGrams}g ` : ''}
                                  {d.name}
                                </div>
                                <div className="text-[11px] text-slate-300 leading-tight mt-0.5">
                                  {slot.role}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* 2D Flight Matrix Scatter Plot (Speed Y vs Net Stability X) */}
          <div className="neon-card border border-[#00F0FF]/50 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-white">
                  🧭 2D Flight Matrix Graph: Speed (Y) vs. Net Stability Turn+Fade (X)
                </h3>
                <p className="text-xs text-slate-400">
                  Showing <span className="text-[#00F0FF] font-bold">{activeBagGroupLabel}</span> —{' '}
                  {matrixDiscs.length} {matrixDiscs.length === 1 ? 'disc' : 'discs'}. Left = Overstable (+Fade),
                  Center = Neutral (0), Right = Understable (-Turn). Tap any disc to inspect its card.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono-tabular font-bold uppercase tracking-wider text-slate-400 mr-1">
                  Plot Bag:
                </span>
                {(
                  [
                    { id: 'jeffery', label: `🍬 Current Bag (${bagFilterCounts.jeffery})` },
                    { id: 'archived', label: `📦 Archive / Vault (${bagFilterCounts.archived})` },
                    { id: 'jack', label: `⚡ Jack’s Discs (${bagFilterCounts.jack})` },
                    { id: 'all', label: `👥 Active Both (${bagFilterCounts.all})` },
                    { id: 'jeffery_all', label: `🏆 All Career (${bagFilterCounts.jeffery_all})` }
                  ] as const
                ).map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setAnalyticsBagGroup(grp.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-all ${
                      analyticsBagGroup === grp.id
                        ? 'bg-[#00F0FF] text-slate-950 border-[#00F0FF]'
                        : 'bg-[#080B14] text-slate-300 border-slate-700 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#080B14] border border-slate-800 overflow-x-auto">
              <svg viewBox="0 0 700 320" className="w-full min-w-[580px] h-72 overflow-visible">
                {/* Horizontal Speed Grid Lines (Speed 2 to 11) */}
                {[11, 9, 7, 5, 3].map((spd) => {
                  const y = 30 + ((12 - spd) / 10) * 240;
                  return (
                    <g key={spd}>
                      <line
                        x1={60}
                        y1={y}
                        x2={660}
                        y2={y}
                        stroke="#1E293B"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={50}
                        y={y + 4}
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        SPD {spd}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical Stability Grid Lines (+3 Overstable on Left -> -4 Understable on Right) */}
                {[
                  { net: 3, label: '+3 OS (Left Fade)' },
                  { net: 1, label: '+1 Stable' },
                  { net: 0, label: '0 Neutral' },
                  { net: -2, label: '-2 Turn' },
                  { net: -4, label: '-4 US (Right Turn)' }
                ].map((col) => {
                  const x = 60 + ((3.5 - col.net) / 8) * 600;
                  return (
                    <g key={col.net}>
                      <line
                        x1={x}
                        y1={20}
                        x2={x}
                        y2={280}
                        stroke={col.net === 0 ? '#00F0FF' : '#1E293B'}
                        strokeDasharray={col.net === 0 ? '6 4' : '3 3'}
                      />
                      <text
                        x={x}
                        y={302}
                        textAnchor="middle"
                        fill={col.net === 0 ? '#00F0FF' : '#94A3B8'}
                        fontSize="10.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {col.label}
                      </text>
                    </g>
                  );
                })}

                {/* Disc Nodes */}
                {matrixDiscs.map((d, i) => {
                  const net = d.turn + d.fade;
                  const baseX = 60 + ((3.5 - net) / 8) * 600;
                  const baseY = 30 + ((12 - d.speed) / 10) * 240;
                  const jitterX = ((i % 3) - 1) * 12;
                  const cx = Math.max(70, Math.min(650, baseX + jitterX));
                  const cy = Math.max(28, Math.min(272, baseY));
                  const bagTag = d.archived
                    ? ' · Vault'
                    : d.ownerId === 'jack'
                    ? ' · Jack'
                    : '';

                  return (
                    <g
                      key={d.id}
                      onClick={() =>
                        onOpenBagGuide &&
                        onOpenBagGuide(
                          d.id,
                          d.archived ? undefined : d.ownerId === 'jack' ? 'jack' : 'jeffery'
                        )
                      }
                      className="cursor-pointer"
                    >
                      {d.archived && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={10.5}
                          fill="none"
                          stroke="#FACC15"
                          strokeWidth={1.5}
                          strokeDasharray="3 2"
                        />
                      )}
                      {d.ownerId === 'jack' && !d.archived && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={10.5}
                          fill="none"
                          stroke="#00F0FF"
                          strokeWidth={1.5}
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={7}
                        fill={d.colorHex}
                        stroke={d.archived ? '#FACC15' : '#FFFFFF'}
                        strokeWidth={2}
                        opacity={d.archived ? 0.85 : 1}
                      >
                        <title>
                          {d.name} [{d.speed}|{d.glide}|{d.turn}|{d.fade}] (Net:{' '}
                          {net > 0 ? `+${net}` : net}
                          {bagTag})
                        </title>
                      </circle>
                      <text
                        x={cx}
                        y={cy - 11}
                        textAnchor="middle"
                        fill={d.archived ? '#FDE68A' : d.ownerId === 'jack' ? '#67E8F9' : '#FFFFFF'}
                        fontSize="10"
                        fontWeight="800"
                      >
                        {d.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* 3 Tailored RHBH Form & Release Cues */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="neon-card border border-[#39FF14]/50 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-mono-tabular font-extrabold text-[#39FF14] uppercase">
                Cue #1 · Swing Plane &amp; Weight Shift
              </div>
              <h4 className="text-sm font-extrabold text-white">
                Back-Left to Front-Right 90° Level Chest Pull
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Start 70% weight on your back left foot, pull flat across a 90° chest line
                without dipping your shoulder, and walk straight through to your braced
                front right foot. Eliminates nose-up driver stalls.
              </p>
            </div>

            <div className="neon-card border border-[#00F0FF]/50 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-mono-tabular font-extrabold text-[#00F0FF] uppercase">
                Cue #2 · Angle &amp; Aim Geometry
              </div>
              <h4 className="text-sm font-extrabold text-white">
                Natural RHBH Hyzer Tilt Aim Matrix
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Aim Understable (-3 to -5 Turn: Rollo, Roadrunner, Mamba) dead straight so
                your natural hyzer tilt pops them flat. Aim Overstable (+2 to +3 Fade:
                Toro, Roc3, Eagle, Wraith) 15–25 ft right of the pin.
              </p>
            </div>

            <div className="neon-card border border-[#FF2E93]/50 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-mono-tabular font-extrabold text-[#FF2E93] uppercase">
                Cue #3 · Putting &amp; Sloped Greens
              </div>
              <h4 className="text-sm font-extrabold text-white">
                Index Finger Under Rim + XT Glow Nova Slope Brake
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Keep your index finger comfortably under the rim on Star Sync/Aviar and step
                up with the J.Milly 3-second no-think routine. On sloped greens (Sar-Ko H9),
                putt with grippy XT Glow Nova so misses brake dead.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
