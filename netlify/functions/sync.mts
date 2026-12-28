import { getStore } from '@netlify/blobs';
import type { Context } from '@netlify/functions';

const ALLOWED_CHANNEL = 'jbray-dg-199x-sync';
const STORE_NAME = 'jj-disc-golf-sync';
const BLOB_KEY = 'channel-jbray-dg-199x-sync-v1';

const ALLOWED_ORIGINS = new Set<string>([
  'https://yarbffej.github.io',
  'https://jj-disc-golf.netlify.app',
  'http://localhost:3000',
  'http://localhost:4173',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:5173'
]);

interface StoredRound {
  id: number;
  courseName?: string;
  date?: string;
  players?: Array<{ id: string; name?: string; tag?: string; total?: number }>;
  holes?: Array<{
    number: number;
    par?: number;
    distance?: number;
    scores?: Record<string, number>;
    voiceTranscript?: string;
    notes?: string;
    meta?: Record<string, unknown>;
  }>;
  roundTranscript?: string;
  notes?: string;
  updatedAt?: number;
  [key: string]: unknown;
}

interface StoredBagOverride {
  id: string;
  archived?: boolean;
  archivedAt?: number;
  updatedAt?: number;
  [key: string]: unknown;
}

interface SyncPacket {
  v: number;
  channel: string;
  deviceId: string;
  updatedAt: number;
  customRounds: StoredRound[];
  allRoundIds?: number[];
  bagOverrides?: StoredBagOverride[];
  verifiedHolePicks?: Record<string, string>;
  deletedIds?: string[];
  forceOverwrite?: boolean;
  forceOverwriteAt?: number;
}

function buildCorsHeaders(req: Request): Headers {
  const headers = new Headers();
  const origin = req.headers.get('origin') || '';
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  } else {
    // Allow same-origin / server-to-server requests without breaking GitHub Pages primary origin
    headers.set('Access-Control-Allow-Origin', 'https://yarbffej.github.io');
  }
  headers.set('Vary', 'Origin');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Accept, X-DG-Sync-Key');
  headers.set('Access-Control-Max-Age', '86400');
  headers.set('Cache-Control', 'no-store');
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return headers;
}

function jsonResponse(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildCorsHeaders(req)
  });
}

function normalizeCourseSig(name?: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function roundRichness(r: StoredRound): number {
  let score = 0;
  if (typeof r.roundTranscript === 'string') score += r.roundTranscript.length;
  if (typeof r.notes === 'string') score += r.notes.length;
  for (const h of r.holes || []) {
    if (typeof h.voiceTranscript === 'string') score += h.voiceTranscript.length;
    if (h.meta && typeof h.meta === 'object') score += Object.keys(h.meta).length * 25;
  }
  return score;
}

function getRoundSig(r: StoredRound): string {
  const totals = (r.players || [])
    .map((p) => `${String(p.id || '').toLowerCase()}:${p.total ?? ''}`)
    .sort()
    .join('|');
  return `${r.date || ''}::${normalizeCourseSig(r.courseName)}::${totals}`;
}

function isDeletedRound(r: StoredRound, deletedSet: Set<string>): boolean {
  if (!r || typeof r.id !== 'number') return true;
  if (deletedSet.has(String(r.id)) || deletedSet.has(`round:${r.id}`)) return true;
  if (deletedSet.has(getRoundSig(r))) return true;
  return false;
}

function mergeTwoRounds(a: StoredRound, b: StoredRound): StoredRound {
  const aRich = roundRichness(a);
  const bRich = roundRichness(b);
  const aTs = a.updatedAt || 0;
  const bTs = b.updatedAt || 0;
  const primary =
    Math.abs(aRich - bRich) > 100
      ? aRich >= bRich
        ? a
        : b
      : bTs >= aTs
      ? b
      : a;
  const secondary = primary === b ? a : b;
  return {
    ...secondary,
    ...primary,
    roundTranscript: primary.roundTranscript || secondary.roundTranscript,
    notes: primary.notes || secondary.notes,
    updatedAt: Math.max(aTs, bTs)
  };
}

function mergePackets(existing: SyncPacket | null, incoming: SyncPacket): SyncPacket {
  const now = Date.now();
  const mergedDeletedIds = Array.from(
    new Set<string>([
      ...(existing?.deletedIds || []).map((x) => String(x).trim()).filter(Boolean),
      ...(incoming.deletedIds || []).map((x) => String(x).trim()).filter(Boolean)
    ])
  );
  const deletedSet = new Set<string>(mergedDeletedIds);

  if (incoming.forceOverwrite) {
    const cleanRounds = (incoming.customRounds || []).filter(
      (r) => !isDeletedRound(r, deletedSet)
    );
    return {
      v: 1,
      channel: ALLOWED_CHANNEL,
      deviceId: incoming.deviceId || 'dg-client',
      updatedAt: Math.max(incoming.updatedAt || now, now),
      customRounds: cleanRounds,
      ...(Array.isArray(incoming.allRoundIds) ? { allRoundIds: incoming.allRoundIds } : {}),
      ...(incoming.bagOverrides && incoming.bagOverrides.length > 0
        ? { bagOverrides: incoming.bagOverrides }
        : {}),
      ...(incoming.verifiedHolePicks && Object.keys(incoming.verifiedHolePicks).length > 0
        ? { verifiedHolePicks: incoming.verifiedHolePicks }
        : {}),
      ...(mergedDeletedIds.length > 0 ? { deletedIds: mergedDeletedIds } : {}),
      forceOverwrite: true,
      forceOverwriteAt: incoming.forceOverwriteAt || now
    };
  }

  // Non-destructive union merge of customRounds (by ID + dedupe signature)
  const roundsById = new Map<number, StoredRound>();
  const sigToId = new Map<string, number>();

  const upsert = (r: StoredRound) => {
    if (!r || typeof r.id !== 'number' || !Array.isArray(r.holes) || r.holes.length === 0) return;
    if (isDeletedRound(r, deletedSet)) return;
    if (roundsById.has(r.id)) {
      const merged = mergeTwoRounds(roundsById.get(r.id)!, r);
      roundsById.set(r.id, merged);
      sigToId.set(getRoundSig(merged), r.id);
      return;
    }
    const sig = getRoundSig(r);
    const matchedId = sigToId.get(sig);
    if (matchedId !== undefined && roundsById.has(matchedId)) {
      const merged = mergeTwoRounds(roundsById.get(matchedId)!, { ...r, id: matchedId });
      roundsById.set(matchedId, merged);
      return;
    }
    roundsById.set(r.id, r);
    sigToId.set(sig, r.id);
  };

  for (const r of existing?.customRounds || []) upsert(r);
  for (const r of incoming.customRounds || []) upsert(r);

  const mergedRounds = Array.from(roundsById.values()).sort(
    (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || b.id - a.id
  );

  // Merge bagOverrides (honoring latest explicit archivedAt over generic updatedAt)
  const bagMap = new Map<string, StoredBagOverride>();
  const upsertBag = (ov: StoredBagOverride) => {
    if (!ov || !ov.id) return;
    if (deletedSet.has(ov.id) || deletedSet.has(`disc:${ov.id}`)) return;
    const prev = bagMap.get(ov.id);
    if (!prev) {
      bagMap.set(ov.id, ov);
      return;
    }
    const prevTs = prev.updatedAt || 0;
    const nextTs = ov.updatedAt || 0;
    const winner = nextTs >= prevTs ? ov : prev;
    const loser = winner === ov ? prev : ov;

    const prevArchTs = prev.archivedAt || 0;
    const nextArchTs = ov.archivedAt || 0;
    const maxArchTs = Math.max(prevArchTs, nextArchTs);
    const resolvedArchived =
      maxArchTs > 0
        ? nextArchTs >= prevArchTs
          ? ov.archived
          : prev.archived
        : winner.archived ?? loser.archived;

    bagMap.set(ov.id, {
      ...loser,
      ...winner,
      ...(resolvedArchived !== undefined ? { archived: resolvedArchived } : {}),
      ...(maxArchTs > 0 ? { archivedAt: maxArchTs } : {}),
      updatedAt: Math.max(prevTs, nextTs)
    });
  };

  for (const ov of existing?.bagOverrides || []) upsertBag(ov);
  for (const ov of incoming.bagOverrides || []) upsertBag(ov);

  const mergedBagOverrides = Array.from(bagMap.values());
  const mergedVerifiedPicks: Record<string, string> = {
    ...(existing?.verifiedHolePicks || {}),
    ...(incoming.verifiedHolePicks || {})
  };

  const forceOverwriteAt = Math.max(
    existing?.forceOverwriteAt || 0,
    incoming.forceOverwriteAt || 0
  );

  return {
    v: 1,
    channel: ALLOWED_CHANNEL,
    deviceId: incoming.deviceId || existing?.deviceId || 'dg-client',
    updatedAt: Math.max(existing?.updatedAt || 0, incoming.updatedAt || 0, now),
    customRounds: mergedRounds,
    ...(mergedBagOverrides.length > 0 ? { bagOverrides: mergedBagOverrides } : {}),
    ...(Object.keys(mergedVerifiedPicks).length > 0
      ? { verifiedHolePicks: mergedVerifiedPicks }
      : {}),
    ...(mergedDeletedIds.length > 0 ? { deletedIds: mergedDeletedIds } : {}),
    ...(forceOverwriteAt > 0 ? { forceOverwriteAt } : {})
  };
}

export default async (req: Request, _context: Context): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(req)
    });
  }

  const url = new URL(req.url);
  const headerChannel = req.headers.get('x-dg-sync-key') || url.searchParams.get('channel') || '';

  if (req.method === 'GET') {
    if (headerChannel !== ALLOWED_CHANNEL) {
      return jsonResponse(req, { ok: false, error: 'Unauthorized channel' }, 403);
    }
    try {
      const store = getStore({ name: STORE_NAME, consistency: 'strong' });
      const stored = (await store.get(BLOB_KEY, {
        type: 'json',
        consistency: 'strong'
      })) as SyncPacket | null;
      return jsonResponse(req, {
        ok: true,
        state: stored ?? null,
        serverTime: Date.now()
      });
    } catch (err) {
      console.error('Sync GET error:', err);
      return jsonResponse(req, { ok: false, error: 'Failed to read sync store' }, 500);
    }
  }

  if (req.method === 'POST') {
    let incoming: SyncPacket;
    try {
      incoming = (await req.json()) as SyncPacket;
    } catch {
      return jsonResponse(req, { ok: false, error: 'Invalid JSON payload' }, 400);
    }

    const effectiveChannel = headerChannel || incoming?.channel || '';
    if (effectiveChannel !== ALLOWED_CHANNEL) {
      return jsonResponse(req, { ok: false, error: 'Unauthorized channel' }, 403);
    }

    try {
      const store = getStore({ name: STORE_NAME, consistency: 'strong' });
      const existing = (await store.get(BLOB_KEY, {
        type: 'json',
        consistency: 'strong'
      })) as SyncPacket | null;

      const merged = mergePackets(existing, incoming);
      await store.setJSON(BLOB_KEY, merged);

      return jsonResponse(req, {
        ok: true,
        state: merged,
        serverTime: Date.now()
      });
    } catch (err) {
      console.error('Sync POST error:', err);
      return jsonResponse(req, { ok: false, error: 'Failed to write sync store' }, 500);
    }
  }

  return jsonResponse(req, { ok: false, error: 'Method not allowed' }, 405);
};
