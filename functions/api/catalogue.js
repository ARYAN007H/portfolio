/**
 * GET /api/catalogue — live project catalogue for Aryan™ Press.
 *
 * Cloudflare Pages Function. Reads public, non-fork, non-archived repos +
 * their latest release from the GitHub REST API, keeps a short edge cache and
 * serves the last good copy if GitHub is slow or rate-limited.
 *
 * Optional Pages secret: GITHUB_TOKEN (fine-grained / read-only public access)
 * raises the GitHub rate limit. Private and internal repos are always filtered
 * out before anything leaves this function. If GitHub fails on a cold cache,
 * the bundled last-known good snapshot is served instead of an error.
 */

import SNAPSHOT from './catalogue-snapshot.js';

const GITHUB_USER = 'ARYAN007H';
const EXCLUDE = new Set(['portfolio', 'homebrew-tap']);
const TTL_MS = 5 * 60 * 1000;
const CACHE_URL = 'https://aryan-press.internal/api/catalogue:v2';
const API = 'https://api.github.com';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Catalogue-Version': '3',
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

async function fetchRepos(token) {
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
  return repos;
}

function isPublicProject(repo) {
  if (!repo || !repo.name) return false;
  // Archived repos (like Musico, now Music0) belong in the archive, not the drawer.
  if (repo.fork || repo.private || repo.disabled || repo.archived) return false;
  if (repo.visibility && repo.visibility !== 'public') return false;
  return !EXCLUDE.has(repo.name.toLowerCase());
}

function pickRelease(rel) {
  if (!rel) return null;
  return {
    tag_name: rel.tag_name || '',
    published_at: rel.published_at || rel.created_at || '',
    html_url: rel.html_url || '',
    assets: (rel.assets || []).map(a => ({
      name: a.name,
      browser_download_url: a.browser_download_url,
      size: a.size || 0,
      download_count: a.download_count || 0,
    })),
  };
}

function pickRepo(repo, latest) {
  return {
    name: repo.name,
    full_name: repo.full_name,
    html_url: repo.html_url,
    description: repo.description || '',
    homepage: repo.homepage || '',
    language: repo.language || null,
    stargazers_count: repo.stargazers_count || 0,
    forks_count: repo.forks_count || 0,
    archived: !!repo.archived,
    fork: false,
    private: false,
    visibility: 'public',
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    license: repo.license
      ? { spdx_id: repo.license.spdx_id || null, name: repo.license.name || null }
      : null,
    pushed_at: repo.pushed_at || '',
    updated_at: repo.updated_at || '',
    latestRelease: pickRelease(latest),
  };
}

async function buildCatalogue(token) {
  const repos = (await fetchRepos(token)).filter(isPublicProject);
  const projects = await Promise.all(repos.map(async repo => {
    let latest = null;
    try {
      const releases = await githubFetch(
        `${API}/repos/${repo.full_name}/releases?per_page=1`,
        token
      );
      latest = Array.isArray(releases) ? releases[0] || null : null;
    } catch (err) {
      // No releases is fine; rate limits / server errors bubble up so the
      // previous good cache can be served instead of a half-empty catalogue.
      if (err.status !== 404) throw err;
    }
    return pickRepo(repo, latest);
  }));
  projects.sort((a, b) => (Date.parse(b.pushed_at) || 0) - (Date.parse(a.pushed_at) || 0));
  return { fetchedAt: Date.now(), user: GITHUB_USER, projects };
}

function snapshotCatalogue() {
  const projects = (SNAPSHOT && Array.isArray(SNAPSHOT.projects) ? SNAPSHOT.projects : [])
    .filter(project => project && !project.archived && !project.fork && !project.private);
  return {
    fetchedAt: Date.now(),
    user: (SNAPSHOT && SNAPSHOT.user) || GITHUB_USER,
    projects,
    stale: true,
    fallback: true,
  };
}

async function storeCache(cache, payload) {
  if (!cache) return;
  try {
    const stored = new Response(JSON.stringify(payload), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        // Stored for a day so a stale copy stays available if GitHub later
        // rate-limits us; fetchedAt above decides when to refresh.
        'Cache-Control': 'public, max-age=86400',
      },
    });
    await cache.put(new Request(CACHE_URL), stored);
  } catch (e) { /* cache is best-effort */ }
}

export async function onRequestGet(context) {
  const { env } = context;
  const token = env && env.GITHUB_TOKEN ? env.GITHUB_TOKEN : '';
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;

  let cached = null;
  if (cache) {
    try {
      const hit = await cache.match(new Request(CACHE_URL));
      if (hit) cached = await hit.json();
    } catch (e) { /* cache is best-effort */ }
  }

  const age = cached && cached.fetchedAt ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && age >= 0 && age < TTL_MS) return json(cached);

  try {
    const fresh = await buildCatalogue(token);
    await storeCache(cache, fresh);
    return json(fresh);
  } catch (err) {
    if (cached) return json({ ...cached, stale: true });
    // Cold cache + GitHub unreachable/rate-limited: never break the page.
    // Serve the bundled last-known catalogue and cache it for the normal TTL
    // so the next request retries GitHub once the limit has cleared.
    const fallback = snapshotCatalogue();
    if (fallback.projects.length) {
      await storeCache(cache, fallback);
      return json(fallback);
    }
    return json({ error: 'GitHub catalogue unavailable', detail: String((err && err.message) || err) }, 502);
  }
}
