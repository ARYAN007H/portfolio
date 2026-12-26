/**
 * GET /api/downloads — total GitHub release downloads across Aryan™ Press.
 *
 * Cloudflare Pages Function. Sums asset download_count across every release
 * of every public project, keeps a 15-minute edge cache, and serves the
 * bundled last-known-good snapshot if GitHub is slow or rate-limited, so the
 * counters on the site never fall back to a dash for visitors.
 *
 * GET /api/downloads?repo=<name|owner/name> totals a single repo instead
 * (used by auto-generated spec sheets for repos outside the catalogue list).
 *
 * Optional Pages secret: GITHUB_TOKEN (read-only public access) raises the
 * GitHub rate limit.
 */

import CATALOGUE from './catalogue-snapshot.js';
import SNAPSHOT from './downloads-snapshot.js';

const GITHUB_USER = 'ARYAN007H';
const EXCLUDE = new Set(['portfolio', 'homebrew-tap']);
/* Curated projects are always counted, even if their repo has no description. */
const CURATED = new Set(['music0', 'galleria', 'chess0', 'camdroid', 'cloudy', 'archivum', 'info9', 'uni', 'ec0', 'agent-skills']);
const TTL_MS = 15 * 60 * 1000;
const FALLBACK_TTL_MS = 5 * 60 * 1000;
const CACHE_BASE = 'https://aryan-press.internal/api/downloads:v1';
const API = 'https://api.github.com';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Downloads-Version': '1',
  },
});

async function githubFetch(url, token) {
  const headers = {
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'aryan-press-portfolio',
  };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const err = new Error('GitHub ' + res.status + ' for ' + url);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/* Full names of every public project we count: the catalogue snapshot plus
   anything already present in the downloads snapshot (used when the live
   repo list below can't be fetched). */
function projectRepos() {
  const seen = new Set();
  const repos = [];
  const add = name => {
    if (!name) return;
    const full = String(name).includes('/') ? String(name) : `${GITHUB_USER}/${name}`;
    const key = full.toLowerCase();
    const short = full.split('/')[1] || '';
    if (seen.has(key) || EXCLUDE.has(short.toLowerCase())) return;
    seen.add(key);
    repos.push(full);
  };
  const list = CATALOGUE && Array.isArray(CATALOGUE.projects) ? CATALOGUE.projects : [];
  list.forEach(p => {
    if (!p || p.archived || p.fork || p.private) return;
    if (p.visibility && p.visibility !== 'public') return;
    add(p.full_name || p.name);
  });
  Object.keys((SNAPSHOT && SNAPSHOT.totals) || {}).forEach(add);
  return repos;
}

/* Live list of every public project the catalogue would show — including
   freshly published repos that aren't in any bundled snapshot yet. */
async function fetchProjectRepos(token) {
  const repos = [];
  for (let page = 1; page <= 5; page++) {
    const batch = await githubFetch(
      `${API}/users/${GITHUB_USER}/repos?per_page=100&type=owner&sort=pushed&page=${page}`,
      token
    );
    if (!Array.isArray(batch)) throw new Error('Unexpected GitHub repos payload');
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const out = [];
  repos.forEach(r => {
    if (!r || !r.name) return;
    if (r.fork || r.private || r.disabled || r.archived) return;
    if (r.visibility && r.visibility !== 'public') return;
    const lower = String(r.name).toLowerCase();
    if (EXCLUDE.has(lower)) return;
    if (!r.description && !CURATED.has(lower)) return; /* same quality gate as the catalogue */
    out.push(r.full_name || `${GITHUB_USER}/${r.name}`);
  });
  return out;
}

function snapshotFor(keys) {
  const snap = (SNAPSHOT && SNAPSHOT.totals) || {};
  const totals = {};
  let total = 0;
  keys.forEach(name => {
    const key = String(name).toLowerCase();
    const value = typeof snap[key] === 'number' ? snap[key] : 0;
    totals[key] = value;
    total += value;
  });
  return { totals, total };
}

function snapshotFallback() {
  const keys = Object.keys((SNAPSHOT && SNAPSHOT.totals) || {});
  return {
    fetchedAt: Date.now(),
    snapshotAt: (SNAPSHOT && SNAPSHOT.generatedAt) || null,
    stale: true,
    fallback: true,
    ...snapshotFor(keys),
  };
}

async function fetchRepoTotal(fullName, token) {
  let total = 0;
  for (let page = 1; page <= 5; page++) {
    const releases = await githubFetch(
      `${API}/repos/${fullName}/releases?per_page=100&page=${page}`,
      token
    );
    if (!Array.isArray(releases)) throw new Error('Unexpected releases payload for ' + fullName);
    releases.forEach(rel => {
      (rel.assets || []).forEach(asset => {
        total += Number(asset.download_count) || 0;
      });
    });
    if (releases.length < 100) break;
  }
  return total;
}

async function buildTotals(repos, token) {
  const entries = await Promise.all(repos.map(async repo => {
    try {
      return [repo.toLowerCase(), await fetchRepoTotal(repo, token)];
    } catch (err) {
      if (err.status === 404) return [repo.toLowerCase(), 0];
      throw err;
    }
  }));
  const totals = Object.fromEntries(entries);
  const total = Object.values(totals).reduce((sum, n) => sum + n, 0);
  return { fetchedAt: Date.now(), totals, total };
}

async function readCache(cache, key) {
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(key));
    if (!hit) return null;
    const entry = await hit.json();
    return entry && entry.data ? entry : null;
  } catch (e) {
    return null;
  }
}

async function storeCache(cache, key, data, ttl) {
  if (!cache) return;
  try {
    const stored = new Response(JSON.stringify({ cachedAt: Date.now(), ttl, data }), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      },
    });
    await cache.put(new Request(key), stored);
  } catch (e) { /* cache is best-effort */ }
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const token = env && env.GITHUB_TOKEN ? env.GITHUB_TOKEN : '';
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;

  const url = new URL(request.url);
  const rawRepo = (url.searchParams.get('repo') || '').trim();
  let repos;
  let cacheUrl = CACHE_BASE;
  let cached = null;

  if (rawRepo) {
    const full = rawRepo.includes('/') ? rawRepo : `${GITHUB_USER}/${rawRepo}`;
    const [owner, name] = full.split('/');
    if (owner.toLowerCase() !== GITHUB_USER.toLowerCase() || !name || !/^[A-Za-z0-9_.-]+$/.test(name)) {
      return json({ error: 'Unknown repo' }, 400);
    }
    repos = [`${GITHUB_USER}/${name}`];
    cacheUrl = CACHE_BASE + ':repo:' + encodeURIComponent(name.toLowerCase());
    cached = await readCache(cache, cacheUrl);
    if (cached && Date.now() - cached.cachedAt < cached.ttl) return json(cached.data);
  } else {
    cached = await readCache(cache, cacheUrl);
    if (cached && Date.now() - cached.cachedAt < cached.ttl) return json(cached.data);
    try {
      repos = await fetchProjectRepos(token);
      if (!repos.length) repos = projectRepos();
    } catch (err) {
      if (cached) return json({ ...cached.data, stale: true });
      /* Cold cache + GitHub unreachable/rate-limited: serve the bundled
         last-known-good totals and cache them briefly so the next request
         retries GitHub without hammering it. */
      const fallback = snapshotFallback();
      await storeCache(cache, cacheUrl, fallback, FALLBACK_TTL_MS);
      return json(fallback);
    }
  }

  try {
    const fresh = await buildTotals(repos, token);
    await storeCache(cache, cacheUrl, fresh, TTL_MS);
    return json(fresh);
  } catch (err) {
    if (cached) return json({ ...cached.data, stale: true });
    if (!rawRepo) {
      const fallback = snapshotFallback();
      await storeCache(cache, cacheUrl, fallback, FALLBACK_TTL_MS);
      return json(fallback);
    }
    /* Single repo while GitHub is unreachable: use the snapshot if we know
       it, otherwise let the browser try GitHub directly. */
    const key = repos[0].toLowerCase();
    const snap = (SNAPSHOT && SNAPSHOT.totals) || {};
    if (typeof snap[key] === 'number') {
      const value = snap[key];
      return json({ fetchedAt: Date.now(), totals: { [key]: value }, total: value, stale: true, fallback: true });
    }
    return json({ error: 'Downloads unavailable', detail: String((err && err.message) || err) }, 502);
  }
}
