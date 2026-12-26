/* ARYAN™ Press — interactions + live GitHub catalogue (quiet, paper-like) */
(function(){
  "use strict";

  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* editorial layer: repo → paper-catalogue voice. GitHub remains the source of truth. */
  const PRESS = window.ARYAN_PRESS || {};
  const GH_USER = PRESS.githubUser || 'ARYAN007H';
  const EXCLUDE = new Set((PRESS.exclude || []).map(n => String(n).toLowerCase()));
  const META = PRESS.projects || {};
  const META_BY_LOWER = {};
  Object.keys(META).forEach(k => { META_BY_LOWER[k.toLowerCase()] = META[k]; });

  const pad2 = n => String(n).padStart(2, '0');
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const safeUrl = (value, guess) => {
    if(!value) return '';
    let v = String(value).trim();
    if(guess && !/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v;
    try{
      const u = new URL(v);
      return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : '';
    }catch(e){ return ''; }
  };
  const formatMonth = iso => {
    const d = new Date(iso);
    if(isNaN(d)) return '—';
    return d.toLocaleDateString('en-GB', {month: 'short', year: 'numeric', timeZone: 'UTC'});
  };
  const prettifyName = name => String(name).replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase());

  /* ---------- theme: paper by default, ink on request ---------- */
  const KEY = 'aryan-v2-theme';
  const btn = document.getElementById('themeBtn');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const stored = () => { try{ return localStorage.getItem(KEY); }catch(e){ return null; } };
  function apply(t, persist){
    root.dataset.theme = t;
    if(persist){ try{ localStorage.setItem(KEY, t); }catch(e){} }
    if(themeMeta) themeMeta.setAttribute('content', t === 'dark' ? '#1E1F33' : '#FBF7ED');
    if(btn){
      btn.setAttribute('aria-pressed', String(t === 'dark'));
      btn.textContent = t === 'dark' ? '☀ paper day' : '☾ lights off';
      btn.title = t === 'dark' ? 'Back to paper' : 'Lights off (ink mode)';
    }
  }
  apply(stored() === 'dark' ? 'dark' : 'light', false);
  if(btn) btn.addEventListener('click', () => apply(root.dataset.theme === 'dark' ? 'light' : 'dark', true));

  /* ---------- one-shot class toggles when elements scroll into view ---------- */
  function watchEls(els, cls, threshold){
    if(!els.length) return;
    if(!('IntersectionObserver' in window)){ els.forEach(el => el.classList.add(cls)); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if(e.isIntersecting){ e.target.classList.add(cls); io.unobserve(e.target); }
    }), {threshold});
    els.forEach(el => io.observe(el));
  }
  function observeReveals(scope){
    watchEls([...(scope || document).querySelectorAll('.reveal:not(.in)')], 'in', .1);
  }
  function observeStamps(scope){
    watchEls([...(scope || document).querySelectorAll('.stamp:not(.slam)')], 'slam', .6);
  }
  observeReveals();
  observeStamps();

  /* ---------- paper tilt on pins + card-rows (desktop pointer only) ---------- */
  function bindTilt(scope){
    if(!matchMedia('(hover:hover) and (pointer:fine)').matches || reduceMotion) return;
    (scope || document).querySelectorAll('.pin, .card-row').forEach(card => {
      let raf = 0;
      card.addEventListener('mousemove', e => {
        if(raf) return;
        const cx = e.clientX, cy = e.clientY;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = card.getBoundingClientRect();
          const x = ((cx - r.left) / r.width - .5) * 4;
          const y = ((cy - r.top) / r.height - .5) * -4;
          card.style.transform = 'perspective(900px) rotateX(' + y + 'deg) rotateY(' + x + 'deg) translateY(-3px)';
        });
      });
      card.addEventListener('mouseleave', () => {
        if(raf){ cancelAnimationFrame(raf); raf = 0; }
        card.style.transform = '';
      });
    });
  }

  /* ---------- nav: mark where you are ---------- */
  const links = [...document.querySelectorAll('.navbar a')];
  const linkFor = href => links.find(a => a.getAttribute('href') === href);
  if(document.querySelector('.hero') && document.getElementById('shelf') && 'IntersectionObserver' in window){
    const map = [['top', 'index.html'], ['shelf', 'index.html#shelf'], ['journal', 'index.html#journal'], ['on-shelf', 'index.html#on-shelf']];
    const spy = new IntersectionObserver(entries => entries.forEach(e => {
      if(!e.isIntersecting) return;
      links.forEach(a => a.removeAttribute('aria-current'));
      const hit = map.find(m => m[0] === e.target.id);
      const a = hit && linkFor(hit[1]);
      if(a) a.setAttribute('aria-current', 'true');
    }), {rootMargin: '-45% 0px -50% 0px'});
    map.forEach(m => { const el = document.getElementById(m[0]); if(el) spy.observe(el); });
  } else if(document.querySelector('.spec-hero')){
    const a = linkFor('../index.html#shelf');
    if(a) a.setAttribute('aria-current', 'page');
  }

  /* ---------- IST clock in masthead ---------- */
  const clock = document.getElementById('clock');
  const fmt = new Intl.DateTimeFormat('en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short'});
  const tickClock = () => { if(clock) clock.textContent = fmt.format(new Date()).toUpperCase() + ' IST'; };
  tickClock(); setInterval(tickClock, 30000);

  /* ---------- lightbox for prints ---------- */
  function initLightbox(){
    const lb = document.getElementById('lightbox');
    if(!lb) return;
    const img = lb.querySelector('img');
    const cap = lb.querySelector('.lightbox-cap');
    const close = lb.querySelector('.lightbox-x');
    const prev = lb.querySelector('.prev');
    const next = lb.querySelector('.next');
    const items = [...document.querySelectorAll('.print button')].map(b => {
      const fig = b.closest('.print');
      const label = fig && fig.querySelector('figcaption span');
      return {trigger: b, label: label ? label.textContent : '', src: b.dataset.full || (b.querySelector('img') || {}).src};
    }).filter(it => it.src);
    let cur = 0, opener = null;

    const show = i => {
      cur = (i + items.length) % items.length;
      const it = items[cur];
      img.src = it.src;
      img.alt = it.label || 'Print enlarged';
      cap.textContent = items.length > 1 ? it.label + ' — ' + (cur + 1) + ' of ' + items.length : it.label;
    };
    const open = i => {
      lb.classList.toggle('single', items.length < 2);
      show(i);
      lb.classList.add('open');
      document.body.classList.add('lb-open');
      opener = document.activeElement;
      close.focus();
    };
    const shut = () => {
      lb.classList.remove('open');
      document.body.classList.remove('lb-open');
      img.removeAttribute('src');
      if(opener && opener.focus) opener.focus();
    };

    items.forEach((it, i) => it.trigger.addEventListener('click', () => open(i)));
    close.addEventListener('click', shut);
    if(prev) prev.addEventListener('click', () => show(cur - 1));
    if(next) next.addEventListener('click', () => show(cur + 1));
    lb.addEventListener('click', e => { if(e.target === lb) shut(); });

    let x0 = null;
    lb.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, {passive: true});
    lb.addEventListener('touchend', e => {
      if(x0 === null || items.length < 2) return;
      const dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if(Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
    });

    addEventListener('keydown', e => {
      if(!lb.classList.contains('open')) return;
      if(e.key === 'Escape') shut();
      else if(e.key === 'Enter' && e.target === next) show(cur + 1);
      else if(e.key === 'Enter' && e.target === prev) show(cur - 1);
      else if(e.key === 'ArrowLeft' && items.length > 1) show(cur - 1);
      else if(e.key === 'ArrowRight' && items.length > 1) show(cur + 1);
      else if(e.key === 'Tab'){
        const f = [...lb.querySelectorAll('button')].filter(b => b.offsetParent !== null);
        if(!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
        else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
      }
    });
  }
  initLightbox();

  /* ---------- release slips: hydrate from GitHub so new builds appear on their own ---------- */
  const releaseFmtDate = iso => {
    const d = new Date(iso);
    return isNaN(d) ? '—' : d.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
  };
  /* release asset name → platform label; null means "not a user download" */
  const releaseLabel = name => {
    const n = name.toLowerCase();
    if(n === 'sha256sums.txt' || /\.(idsig|sig|sha256)$/.test(n)) return null;
    if(/\.app\.tar(\.(gz|bz2|xz))?$/.test(n)) return null;
    if(n.endsWith('.apk')){
      if(n.includes('native')) return 'Android · APK (native)';
      return n.includes('aarch64') ? 'Android · APK (aarch64)' : 'Android · APK';
    }
    if(n.endsWith('.appimage')) return 'Linux · AppImage';
    if(n.endsWith('.deb')) return 'Linux · Debian .deb';
    if(n.endsWith('.rpm')) return 'Linux · Fedora .rpm';
    if(n.endsWith('.flatpak')) return 'Linux · Flatpak';
    if(n.endsWith('.msi')) return 'Windows · MSI';
    if(n.endsWith('.exe')) return n.includes('setup') ? 'Windows · Installer .exe' : 'Windows · Portable .exe';
    if(n.endsWith('.dmg')){
      if(n.includes('universal')) return 'macOS · Universal .dmg';
      if(n.includes('aarch64') || n.includes('arm64')) return 'macOS · Apple Silicon .dmg';
      if(/(x64|x86_64|amd64|intel)/.test(n)) return 'macOS · Intel .dmg';
      return 'macOS · .dmg';
    }
    if(/\.(tar\.gz|tgz)$/.test(n)) return 'Linux · Portable .tar.gz';
    if(!n.includes('.')) return 'Linux · Standalone binary';
    return null;
  };
  const releaseRank = name => {
    const n = name.toLowerCase();
    if(n.endsWith('.appimage')) return 10;
    if(n.endsWith('.deb')) return 20;
    if(n.endsWith('.rpm')) return 30;
    if(n.endsWith('.flatpak')) return 40;
    if(/\.(tar\.gz|tgz)$/.test(n) || !n.includes('.')) return 50;
    if(n.endsWith('.exe')) return 60;
    if(n.endsWith('.msi')) return 70;
    if(n.endsWith('.dmg')) return 80;
    if(n.endsWith('.apk')) return 90;
    return 100;
  };

  function initDownloadBlock(download){
    if(!download || !download.dataset.repo) return;
    const repo = download.dataset.repo;
    const api = 'https://api.github.com/repos/' + repo + '/releases?per_page=100';
    const cacheKey = 'aryan-releases:v1:' + repo;

    /* show the last known release immediately, then refresh it in the background */
    const cached = (() => {
      try{
        const raw = JSON.parse(localStorage.getItem(cacheKey));
        if(raw && raw.latest) return raw;
      }catch(e){}
      return null;
    })();

    const render = state => {
      const fine = download.querySelector('.fine');
      const sub = download.querySelector('.sub');
      const latest = state.latest;
      const spec = [...document.querySelectorAll('.spec')].find(item => {
        const key = item.querySelector('.k');
        return key && key.textContent.trim() === 'Latest release';
      });
      const setSpec = tag => {
        const value = spec && spec.querySelector('.v');
        if(value) value.textContent = tag;
      };

      if(!latest){
        setSpec('—');
        if(sub) sub.textContent = 'No releases yet — grab the source.';
        if(!download.querySelector('.slip.empty')){
          download.querySelectorAll('.slip:not(.all)').forEach(el => el.remove());
          const empty = document.createElement('div');
          empty.className = 'slip empty';
          empty.textContent = 'No releases yet. ';
          const link = document.createElement('a');
          link.href = 'https://github.com/' + repo;
          link.target = '_blank';
          link.rel = 'noopener';
          link.style.cssText = 'text-decoration:underline;font-weight:700';
          link.textContent = 'Browse the source ↗';
          empty.append(link);
          download.insertBefore(empty, fine || null);
        }
        if(fine){
          fine.textContent = '0 release(s) · latest — (—)';
          fine.append(document.createElement('br'), 'Source: https://github.com/' + repo);
        }
        return;
      }
      setSpec(latest.tag_name);

      const date = releaseFmtDate(latest.published_at);
      const assets = (latest.assets || []).slice()
        .map(asset => ({asset, name: releaseLabel(asset.name)}))
        .filter(x => x.name)
        .sort((a, b) => releaseRank(a.asset.name) - releaseRank(b.asset.name) || a.asset.name.localeCompare(b.asset.name));

      if(sub){
        sub.textContent = assets.length
          ? 'Latest: ' + latest.tag_name + ' · ' + date + '. Tear off what you need.'
          : 'Latest: ' + latest.tag_name + ' · ' + date + '. No packaged build — grab the source.';
      }

      let all = download.querySelector('.slip.all');
      if(!all){
        all = document.createElement('a');
        all.className = 'slip all';
        all.href = 'https://github.com/' + repo + '/releases';
        all.target = '_blank';
        all.rel = 'noopener';
        const title = document.createElement('span');
        title.textContent = 'All releases & notes';
        const dl = document.createElement('span');
        dl.className = 'dl';
        dl.textContent = '↗ GitHub';
        all.append(title, dl);
        download.insertBefore(all, fine);
      }

      if(assets.length){
        download.querySelectorAll('.slip:not(.all)').forEach(el => el.remove());
        assets.forEach(({asset, name}) => {
          const a = document.createElement('a');
          a.className = 'slip';
          a.href = asset.browser_download_url;
          a.setAttribute('download', '');
          const platform = document.createElement('span');
          platform.textContent = name;
          const take = document.createElement('span');
          take.className = 'dl';
          take.textContent = '↓ take';
          a.append(platform, take);
          download.insertBefore(a, all);
        });
      } else if(!download.querySelector('.slip.empty')){
        download.querySelectorAll('.slip:not(.all)').forEach(el => el.remove());
        const empty = document.createElement('div');
        empty.className = 'slip empty';
        empty.textContent = 'No packaged build for this release yet. ';
        const link = document.createElement('a');
        link.href = 'https://github.com/' + repo + '/releases';
        link.target = '_blank';
        link.rel = 'noopener';
        link.style.cssText = 'text-decoration:underline;font-weight:700';
        link.textContent = 'Check the release notes ↗';
        empty.append(link);
        download.insertBefore(empty, all);
      }

      if(fine){
        fine.textContent = state.count + ' release(s) · latest ' + latest.tag_name + ' (' + date + ')';
        fine.append(document.createElement('br'), 'Source: https://github.com/' + repo);
      }
    };

    if(cached) render(cached);

    fetch(api, {headers: {'Accept': 'application/vnd.github+json'}})
      .then(res => res.ok ? res.json() : Promise.reject(res.status))
      .then(data => {
        if(!Array.isArray(data)) return;
        const state = {t: Date.now(), count: data.length, latest: data[0] || null};
        try{ localStorage.setItem(cacheKey, JSON.stringify(state)); }catch(e){}
        render(state);
      })
      .catch(() => {});
  }
  initDownloadBlock(document.querySelector('#download[data-repo]'));

  /* ============================================================
     DOWNLOADS — totals across every release (sum of download_count).
     Served by /api/downloads (edge-cached Pages Function) with an
     instant bundled snapshot + localStorage, so counters never sit
     on “—” just because GitHub rate-limits a visitor's browser.
     ============================================================ */
  const DL_STORE = 'aryan-downloads:v2';
  const DL_SNAPSHOT_URL = '/assets/downloads.json';
  const DL_API_URL = '/api/downloads';
  let dlState = null;
  let dlBootPromise = null;
  const dlRequested = new Set();

  function normalizeDownloads(data){
    if(!data || typeof data !== 'object' || !data.totals || typeof data.totals !== 'object') return null;
    const totals = {};
    Object.keys(data.totals).forEach(k => {
      const n = Number(data.totals[k]);
      if(isFinite(n)) totals[String(k).toLowerCase()] = n;
    });
    let total = Number(data.total);
    if(!isFinite(total)) total = Object.values(totals).reduce((s, n) => s + n, 0);
    return {totals, total, fetchedAt: data.fetchedAt || Date.now(), stale: !!data.stale};
  }
  function readDlCache(){
    try{
      const raw = JSON.parse(localStorage.getItem(DL_STORE));
      if(raw && raw.data) return normalizeDownloads(raw.data);
    }catch(e){}
    return null;
  }
  function saveDlCache(state){
    try{ localStorage.setItem(DL_STORE, JSON.stringify({t: Date.now(), data: state})); }catch(e){}
  }
  function applyDownloadCount(el){
    if(!dlState || !el) return false;
    const repo = String(el.dataset.repo || '').toLowerCase();
    if(typeof dlState.totals[repo] !== 'number') return false;
    el.textContent = dlState.totals[repo].toLocaleString('en-GB');
    return true;
  }
  function emitDownloads(){
    if(!dlState) return;
    document.querySelectorAll('[data-downloads][data-repo]').forEach(el => {
      if(applyDownloadCount(el)) return;
      ensureRepoDownload(el.dataset.repo, el);
    });
    document.querySelectorAll('[data-stat="totalUsers"]').forEach(el => {
      el.textContent = dlState.total.toLocaleString('en-GB');
    });
  }
  function setDownloadsState(state, persist){
    if(!state) return;
    dlState = state;
    if(persist) saveDlCache(state);
    emitDownloads();
  }
  async function fetchRepoDownload(repo){
    const key = String(repo).toLowerCase();
    /* 1 — Pages Function: single repo, server-side GitHub + snapshot fallback */
    try{
      const data = normalizeDownloads(await fetchJson(DL_API_URL + '?repo=' + encodeURIComponent(repo), 9000));
      if(data && typeof data.totals[key] === 'number') return data.totals[key];
    }catch(e){}
    /* 2 — public GitHub API straight from the browser */
    const res = await fetch('https://api.github.com/repos/' + repo + '/releases?per_page=100', {
      headers: {'Accept': 'application/vnd.github+json'}, cache: 'no-store'
    });
    if(!res.ok) throw new Error('GitHub ' + res.status);
    const data = await res.json();
    if(!Array.isArray(data)) throw new Error('Unexpected GitHub payload');
    return data.reduce((sum, rel) => sum + ((rel.assets || []).reduce((s, a) => s + (Number(a.download_count) || 0), 0)), 0);
  }
  function ensureRepoDownload(repo, el){
    if(!repo) return;
    const key = String(repo).toLowerCase();
    if(applyDownloadCount(el)) return;
    if(dlRequested.has(key)) return;
    dlRequested.add(key);
    fetchRepoDownload(repo).then(total => {
      if(!dlState) dlState = {totals: {}, total: 0, fetchedAt: Date.now()};
      const known = dlState.totals[key];
      dlState.totals[key] = total;
      if(typeof known !== 'number') dlState.total += total;
      saveDlCache(dlState);
      emitDownloads();
    }).catch(() => { dlRequested.delete(key); });
  }
  function bootDownloads(){
    if(dlBootPromise) return dlBootPromise;
    const cached = readDlCache();
    if(cached) setDownloadsState(cached, false);
    dlBootPromise = (async () => {
      /* First visit: paint from the tiny static snapshot straight away */
      if(!dlState){
        try{
          const snap = normalizeDownloads(await fetchJson(DL_SNAPSHOT_URL, 5000));
          if(snap && !dlState) setDownloadsState(snap, true);
        }catch(e){}
      }
      /* Then refresh with live totals from the edge-cached Pages Function */
      try{
        const live = normalizeDownloads(await fetchJson(DL_API_URL, 9000));
        if(live) setDownloadsState(live, true);
      }catch(e){}
      return dlState;
    })();
    return dlBootPromise;
  }
  function loadDownloadCount(el){
    if(!el || !el.dataset.repo) return;
    bootDownloads().then(() => {
      if(!applyDownloadCount(el)) ensureRepoDownload(el.dataset.repo, el);
    });
  }
  document.querySelectorAll('[data-downloads][data-repo]').forEach(loadDownloadCount);
  if(document.querySelector('[data-stat="totalUsers"]')) bootDownloads();

  document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());

  /* ============================================================
     LIVE CATALOGUE — GitHub is the source of truth
     ============================================================ */
  const GH_API = 'https://api.github.com';
  const STORE_KEY = 'aryan-catalogue:v1';
  const state = {items: [], filter: 'All'};

  function readCache(){
    try{
      const raw = JSON.parse(localStorage.getItem(STORE_KEY));
      if(raw && raw.data && Array.isArray(raw.data.projects)) return raw.data;
    }catch(e){}
    return null;
  }
  function saveCache(data){
    try{ localStorage.setItem(STORE_KEY, JSON.stringify({t: Date.now(), data})); }catch(e){}
  }
  async function fetchJson(url, timeoutMs){
    const opts = {cache: 'no-store', headers: {'Accept': 'application/json'}};
    if(typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opts.signal = AbortSignal.timeout(timeoutMs || 8000);
    const res = await fetch(url, opts);
    if(!res.ok) throw new Error('HTTP ' + res.status);
    const type = res.headers.get('content-type') || '';
    if(!type.includes('json')) throw new Error('Not JSON');
    return res.json();
  }

  /* direct public GitHub fallback (local preview / non-Pages hosts) */
  async function fetchDirectCatalogue(){
    const headers = {'Accept': 'application/vnd.github+json'};
    const get = async url => {
      const opts = {headers, cache: 'no-store'};
      if(typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opts.signal = AbortSignal.timeout(10000);
      const res = await fetch(url, opts);
      if(!res.ok) throw new Error('GitHub ' + res.status);
      return res.json();
    };
    let repos = [];
    for(let page = 1; page <= 5; page++){
      const batch = await get(`${GH_API}/users/${encodeURIComponent(GH_USER)}/repos?per_page=100&type=owner&sort=pushed&page=${page}`);
      if(!Array.isArray(batch)) throw new Error('Unexpected GitHub payload');
      repos.push(...batch);
      if(batch.length < 100) break;
    }
    repos = repos.filter(r => r && !r.fork && !r.private && !r.disabled && (!r.visibility || r.visibility === 'public'));
    const projects = await Promise.all(repos.map(async repo => {
      let latestRelease = null;
      try{
        const arr = await get(`${GH_API}/repos/${repo.full_name}/releases?per_page=1`);
        const rel = Array.isArray(arr) ? arr[0] : null;
        if(rel){
          latestRelease = {
            tag_name: rel.tag_name || '',
            published_at: rel.published_at || rel.created_at || '',
            html_url: rel.html_url || '',
            assets: (rel.assets || []).map(a => ({
              name: a.name,
              browser_download_url: a.browser_download_url,
              size: a.size || 0,
              download_count: a.download_count || 0
            }))
          };
        }
      }catch(e){ /* release info is optional */ }
      return {...repo, latestRelease};
    }));
    return {fetchedAt: Date.now(), user: GH_USER, projects};
  }

  async function loadCatalogueData(){
    /* 1 — Cloudflare Pages Function: edge-cached, optional GITHUB_TOKEN */
    try{
      const data = await fetchJson('/api/catalogue', 8000);
      if(data && Array.isArray(data.projects)){ saveCache(data); return data; }
    }catch(e){}
    /* 2 — public GitHub API straight from the browser */
    try{
      const data = await fetchDirectCatalogue();
      saveCache(data);
      return data;
    }catch(e){}
    /* 3 — last good copy, only if GitHub can't be reached */
    const cached = readCache();
    if(cached) return cached;
    throw new Error('Catalogue unavailable');
  }

  function normalizeCatalogue(data){
    const rawList = data && Array.isArray(data.projects) ? data.projects : [];
    const seen = new Set();
    const items = [];
    rawList.forEach(raw => {
      if(!raw || !raw.name) return;
      if(raw.fork || raw.private || raw.disabled || raw.archived) return;
      if(raw.visibility && raw.visibility !== 'public') return;
      const key = String(raw.name).toLowerCase();
      if(EXCLUDE.has(key) || seen.has(key)) return;
      const meta = META_BY_LOWER[key] || null;
      if(!meta && !raw.description) return; /* quality gate for uncurated repos */
      seen.add(key);
      items.push(buildItem(raw, meta));
    });
    items.sort((a, b) => (Date.parse(b.pushedAt) || 0) - (Date.parse(a.pushedAt) || 0) || a.name.localeCompare(b.name));
    return items;
  }

  function buildItem(raw, meta){
    const relRaw = raw.latestRelease || null;
    const rel = relRaw ? {
      tag: relRaw.tag_name || '',
      publishedAt: relRaw.published_at || '',
      url: relRaw.html_url || '',
      assets: (relRaw.assets || []).map(a => ({
        name: a.name,
        url: a.browser_download_url || a.url || '',
        size: a.size || 0,
        downloads: a.download_count != null ? a.download_count : (a.downloads || 0)
      }))
    } : null;
    const hasAssets = !!(rel && rel.assets.length);
    const homepage = safeUrl(raw.homepage || '', true);
    const slug = meta && meta.slug ? meta.slug : null;
    const autoHref = 'repo.html?repo=' + encodeURIComponent(raw.name);
    const stamp = meta && meta.stamp ? meta.stamp : (hasAssets ? 'shipped' : 'source');
    let badge;
    if(meta && Object.prototype.hasOwnProperty.call(meta, 'badge')) badge = meta.badge;
    else badge = hasAssets ? 'downloads' : (homepage ? 'live' : null);
    return {
      name: raw.name,
      fullName: raw.full_name || (GH_USER + '/' + raw.name),
      url: safeUrl(raw.html_url) || ('https://github.com/' + encodeURIComponent(GH_USER) + '/' + encodeURIComponent(raw.name)),
      title: (meta && meta.name) || prettifyName(raw.name),
      blurb: (meta && meta.blurb) || raw.description || 'An original project — see the source on GitHub.',
      tags: (meta && meta.tags) || raw.language || 'Code',
      language: raw.language || 'Other',
      stars: Number(raw.stargazers_count || 0),
      archived: !!raw.archived,
      pushedAt: raw.pushed_at || raw.updated_at || '',
      pushedLabel: formatMonth(raw.pushed_at || raw.updated_at),
      homepage,
      description: raw.description || '',
      topics: Array.isArray(raw.topics) ? raw.topics : [],
      license: raw.license ? ((raw.license.spdx_id && raw.license.spdx_id !== 'NOASSERTION') ? raw.license.spdx_id : (raw.license.name || '')) : '',
      latestRelease: rel,
      hasAssets,
      badge, stamp, slug,
      href: slug ? 'projects/' + slug + '.html' : 'projects/' + autoHref,
      hrefFromProject: slug ? slug + '.html' : autoHref,
      meta: meta || null
    };
  }

  function applyFilter(lang, items){
    const tabsEl = document.getElementById('tabs');
    const deck = document.getElementById('deck');
    const board = document.getElementById('board');
    const boardTitle = document.getElementById('boardTitle');
    const status = document.getElementById('filter-status');
    if(!deck || !tabsEl) return;
    state.filter = lang;
    tabsEl.querySelectorAll('.tab').forEach(t => {
      const on = t.dataset.filter === lang;
      t.classList.toggle('active', on);
      t.setAttribute('aria-pressed', String(on));
    });
    let shown = 0, pinned = 0;
    deck.querySelectorAll('.card-row').forEach(row => {
      const on = lang === 'All' || row.dataset.lang === lang;
      row.style.display = on ? '' : 'none';
      if(on) shown++;
    });
    if(board){
      board.querySelectorAll('.pin').forEach(pin => {
        const on = lang === 'All' || pin.dataset.lang === lang;
        pin.style.display = on ? '' : 'none';
        if(on) pinned++;
      });
      const hasPins = board.querySelectorAll('.pin').length > 0;
      const showBoard = hasPins && pinned > 0;
      board.hidden = !showBoard;
      if(boardTitle) boardTitle.hidden = !showBoard;
    }
    if(status) status.textContent = 'Showing ' + shown + ' of ' + items.length + ' projects';
  }

  function injectItemList(items){
    try{
      const ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Projects',
        numberOfItems: items.length,
        itemListElement: items.map((it, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: it.title,
          url: it.slug ? 'https://humon.is-a.dev/projects/' + it.slug : it.url
        }))
      });
      document.head.appendChild(ld);
    }catch(e){}
  }

  function renderCataloguePage(items){
    const deck = document.getElementById('deck');
    const board = document.getElementById('board');
    const boardTitle = document.getElementById('boardTitle');
    const tabsEl = document.getElementById('tabs');
    const shelfEl = document.getElementById('shelfRows');
    if(!deck) return;

    const total = items.length;
    const live = items.filter(it => it.homepage).length;
    const langCounts = new Map();
    items.forEach(it => langCounts.set(it.language, (langCounts.get(it.language) || 0) + 1));
    const langs = [...langCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    const setText = (sel, text) => document.querySelectorAll(sel).forEach(el => { el.textContent = text; });
    const heroCount = document.getElementById('heroCountLine');
    if(heroCount) heroCount.textContent = total + ' original project' + (total === 1 ? '' : 's');
    const title = document.getElementById('catalogueTitle');
    if(title) title.innerHTML = total + ' <em>card' + (total === 1 ? '' : 's') + '</em> in the drawer';
    const footerCount = document.getElementById('footerCount');
    if(footerCount) footerCount.textContent = total + ' card' + (total === 1 ? '' : 's');
    setText('[data-stat="projects"]', pad2(total));
    setText('[data-stat="live"]', pad2(live));
    setText('[data-stat="languages"]', pad2(langs.length));
    /* Total users = downloads across every release of every project */
    bootDownloads();
    if(dlState) emitDownloads();

    if(!items.length){
      deck.innerHTML = '<p class="catalogue-state">No public projects on GitHub right now — the drawer is empty.</p>';
      if(tabsEl) tabsEl.innerHTML = '';
      if(board) board.hidden = true;
      if(boardTitle) boardTitle.hidden = true;
      if(shelfEl){ shelfEl.innerHTML = ''; shelfEl.hidden = true; }
      return;
    }

    /* filter tabs, generated from the languages GitHub reports */
    if(tabsEl){
      const tabLangs = ['All'].concat(langs.map(l => l[0]));
      tabsEl.innerHTML = tabLangs.map((lang, i) =>
        '<button class="tab' + (i === 0 ? ' active' : '') + '" aria-pressed="' + (i === 0) + '" data-filter="' + esc(lang) + '">' +
        (lang === 'All' ? 'All · ' + total : esc(lang)) + '</button>'
      ).join('');
      tabsEl.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => applyFilter(tab.dataset.filter, items)));
    }

    /* index cards */
    deck.innerHTML = items.map((it, i) => {
      const stampClass = it.stamp === 'source' ? ' cobalt' : '';
      const stampText = it.stamp === 'shipped' ? 'shipped ✓' : esc(it.stamp === 'source' ? 'source' : it.stamp);
      const badge = it.badge === 'downloads'
        ? '<span class="tag shipped">↓ downloads</span>'
        : it.badge === 'live' ? '<span class="tag live">▶ live</span>' : '';
      return '<a class="card-row reveal" href="' + esc(it.href) + '" data-lang="' + esc(it.language) + '">' +
        '<span class="stamp-mini' + stampClass + '">' + stampText + '</span>' +
        '<span class="idx">' + pad2(i + 1) + '</span>' +
        '<div><h3>' + esc(it.title) + ' <span class="arrow">↗</span></h3><p>' + esc(it.blurb) + '</p></div>' +
        '<span class="meta"><span class="tag">' + esc(it.tags) + '</span> ' + badge +
        '<span style="font-size:11px;color:var(--mute)">★ ' + it.stars + ' · ' + esc(it.pushedLabel) + '</span></span>' +
      '</a>';
    }).join('');

    /* pinned board: only pins whose repo still exists on GitHub show up */
    const byLower = new Map(items.map(it => [it.name.toLowerCase(), it]));
    const pins = [];
    Object.keys(META).forEach(key => {
      const meta = META[key];
      if(!meta || !meta.pin) return;
      const it = byLower.get(key.toLowerCase());
      if(it) pins.push({it, pin: meta.pin});
    });
    if(board && boardTitle){
      if(pins.length){
        boardTitle.hidden = false;
        board.hidden = false;
        board.innerHTML = pins.map(({it, pin}) => {
          let footBadge = '';
          if(it.latestRelease && it.latestRelease.tag && it.hasAssets){
            footBadge = '<span class="tag shipped">↓ ' + esc(it.latestRelease.tag) + '</span>';
          } else if(it.badge === 'live'){
            footBadge = '<span class="tag live">▶ live</span>';
          } else if(it.latestRelease && it.latestRelease.tag){
            footBadge = '<span class="tag shipped">↓ ' + esc(it.latestRelease.tag) + '</span>';
          } else if(it.badge === 'downloads'){
            footBadge = '<span class="tag shipped">↓ releases</span>';
          }
          return '<a class="pin reveal" href="' + esc(it.href) + '" data-lang="' + esc(it.language) + '">' +
            '<span class="tape"></span>' +
            '<img src="' + esc(pin.img) + '" width="' + (Number(pin.w) || 1200) + '" height="' + (Number(pin.h) || 800) + '" alt="' + esc(pin.alt || it.title) + '" loading="lazy" decoding="async">' +
            '<div class="pin-body"><h3>' + esc(it.title) + '</h3><p>' + esc(pin.blurb || it.blurb) + '</p></div>' +
            '<div class="pin-foot">' + footBadge + '<span class="tag">' + esc(it.tags) + '</span></div>' +
          '</a>';
        }).join('');
      } else {
        boardTitle.hidden = true;
        board.hidden = true;
        board.innerHTML = '';
      }
    }

    /* language shelf */
    if(shelfEl){
      shelfEl.hidden = false;
      const max = Math.max(...langs.map(l => l[1]), 1);
      const colors = ['', 'tomato', 'mustard'];
      shelfEl.innerHTML = langs.map(([lang, count], i) =>
        '<div class="row"><span class="lang">' + esc(lang) + '</span>' +
        '<span class="count">' + count + ' project' + (count === 1 ? '' : 's') + '</span>' +
        '<span class="bar"><i class="' + colors[i % colors.length] + '" style="width:' + Math.round(count / max * 100) + '%"></i></span></div>'
      ).join('');
    }

    applyFilter('All', items);
    observeReveals(deck);
    observeReveals(board);
    bindTilt(deck);
    bindTilt(board);
    injectItemList(items);
  }

  function initCataloguePage(){
    const deck = document.getElementById('deck');
    if(!deck) return;
    loadCatalogueData()
      .then(data => {
        const items = normalizeCatalogue(data);
        state.items = items;
        renderCataloguePage(items);
      })
      .catch(() => {
        const el = document.getElementById('catalogueState');
        if(el) el.innerHTML = 'Couldn\'t reach GitHub just now. Browse the projects directly at <a href="https://github.com/' + esc(GH_USER) + '" target="_blank" rel="noopener">github.com/' + esc(GH_USER) + ' ↗</a>';
      });
  }

  /* ============================================================
     SPEC SHEETS — live position, next card, stars, removal guard
     ============================================================ */
  function updateNextCard(item, items, idx){
    const nextCard = document.querySelector('.next-card');
    if(!nextCard) return;
    if(items.length < 2){ nextCard.style.display = 'none'; return; }
    const next = items[(idx + 1) % items.length];
    nextCard.href = next.hrefFromProject;
    const nameEl = nextCard.querySelector('.n span:first-child');
    if(nameEl) nameEl.textContent = next.title;
  }

  function setSpec(label, value){
    document.querySelectorAll('.spec').forEach(spec => {
      const k = spec.querySelector('.k');
      if(k && k.textContent.trim() === label){
        const v = spec.querySelector('.v');
        if(v) v.textContent = value;
      }
    });
  }

  function enhanceStaticProject(item, items, idx){
    const kicker = document.querySelector('.spec-hero .spec-kicker');
    if(kicker){
      let cat = kicker.dataset.kicker;
      if(cat == null){
        const txt = kicker.textContent || '';
        const i = txt.indexOf('·');
        cat = i >= 0 ? txt.slice(i + 1).trim() : '';
      }
      kicker.textContent = 'Spec sheet № ' + pad2(idx + 1) + ' / ' + pad2(items.length) + (cat ? ' · ' + cat : '');
    }
    setSpec('Stars', '★ ' + item.stars);
    setSpec('Updated', item.pushedLabel);
    setSpec('Latest release', item.latestRelease && item.latestRelease.tag ? item.latestRelease.tag : '—');
    updateNextCard(item, items, idx);
  }

  function renderAutoProject(item, items, idx){
    const $ = id => document.getElementById(id);
    document.title = item.title + ' — Spec Sheet · Aryan™ Press';
    const autoUrl = 'https://humon.is-a.dev/projects/repo?repo=' + encodeURIComponent(item.name);
    const canon = document.querySelector('link[rel="canonical"]');
    if(canon) canon.setAttribute('href', autoUrl);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if(ogUrl) ogUrl.setAttribute('content', autoUrl);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if(ogTitle) ogTitle.setAttribute('content', item.title + ' — Spec Sheet · Aryan™ Press');
    document.querySelectorAll('meta[name="description"], meta[property="og:description"]').forEach(meta => meta.setAttribute('content', item.blurb));
    const kicker = $('autoKicker');
    if(kicker) kicker.textContent = 'Spec sheet № ' + pad2(idx + 1) + ' / ' + pad2(items.length) + ' · ' + (item.language || 'Code') + ' · Open source';
    const title = $('autoTitle'); if(title) title.textContent = item.title;
    const tagline = $('autoTagline'); if(tagline) tagline.textContent = item.blurb;
    const actions = $('autoActions');
    if(actions){
      actions.innerHTML = '<a class="btn primary" href="' + esc(item.url) + '" target="_blank" rel="noopener">GitHub ↗</a>' +
        (item.homepage ? '<a class="btn cobalt" href="' + esc(item.homepage) + '" target="_blank" rel="noopener">▶ Project site ↗</a>' : '');
    }
    const stamp = $('autoStamp');
    if(stamp){
      stamp.textContent = item.stamp === 'shipped' ? 'shipped ✓' : 'source';
      stamp.classList.toggle('cobalt', item.stamp !== 'shipped');
    }
    const set = (id, text) => { const el = $(id); if(el) el.textContent = text; };
    set('autoLanguage', item.language || '—');
    set('autoStars', '★ ' + item.stars);
    set('autoRelease', item.latestRelease && item.latestRelease.tag ? item.latestRelease.tag : '—');
    set('autoUpdated', item.pushedLabel);
    set('autoFooterName', item.title);
    const body = $('autoBody');
    if(body){
      const extra = [];
      if(item.license) extra.push('Licensed under ' + esc(item.license) + '.');
      body.innerHTML = '<h2>About <em>this one</em></h2>' +
        '<p class="reveal">' + esc(item.blurb) + '</p>' +
        '<p class="reveal">Live details come straight from <a href="' + esc(item.url) + '" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700">' + esc(item.fullName) + ' ↗</a>' + (extra.length ? ' ' + extra.join(' ') : '') + '</p>' +
        '<h2 style="margin-top:40px">Made <em>with</em></h2>' +
        '<div class="chips"><span class="chip">' + esc(item.language || 'Code') + '</span>' +
        item.topics.slice(0, 6).map(t => '<span class="chip">' + esc(t) + '</span>').join('') +
        '</div>' +
        '<p style="margin-top:28px"><a class="btn" href="' + esc(item.url) + '" target="_blank" rel="noopener">Read the full README ↗</a></p>';
    }
    const download = $('download');
    if(download){
      download.dataset.repo = item.fullName;
      const sub = download.querySelector('.sub');
      if(sub) sub.textContent = 'Reading releases from GitHub…';
      initDownloadBlock(download);
    }
    const autoDl = $('autoDownloads');
    if(autoDl){ autoDl.dataset.repo = item.fullName; loadDownloadCount(autoDl); }
    const hero = document.querySelector('.spec-hero');
    const fig = $('autoFigure');
    const figImg = $('autoFigureImg');
    if(fig && figImg){
      fig.hidden = true;
      if(hero) hero.classList.remove('has-art');
      figImg.onload = () => { fig.hidden = false; if(hero) hero.classList.add('has-art'); };
      figImg.onerror = () => { fig.hidden = true; if(hero) hero.classList.remove('has-art'); };
      figImg.alt = item.title + ' — GitHub repository card';
      figImg.src = 'https://opengraph.githubassets.com/1/' + item.fullName.split('/').map(encodeURIComponent).join('/');
    }
    observeReveals(hero);
    observeReveals(body);
    observeStamps(hero);
    updateNextCard(item, items, idx);
  }

  function renderRemovedProject(){
    const hero = document.querySelector('.spec-hero');
    if(hero){
      hero.innerHTML = '<a class="back" href="../index.html#shelf">← Back to the drawer</a>' +
        '<p class="spec-kicker">Spec sheet · out of print</p>' +
        '<h1 class="spec-title">Taken off the shelf.</h1>' +
        '<p class="spec-tagline">This project isn\'t public on GitHub anymore, so its card has been pulled from the catalogue.</p>' +
        '<div class="spec-actions">' +
          '<a class="btn primary" href="../index.html#shelf">Back to the catalogue ↑</a>' +
          '<a class="btn" href="https://github.com/' + esc(GH_USER) + '" target="_blank" rel="noopener">GitHub ↗</a>' +
        '</div>';
    }
    document.querySelectorAll('.spec-body, .prints, .next-card').forEach(el => { el.style.display = 'none'; });
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    document.title = 'Taken off the shelf — Aryan™ Press';
  }

  function initProjectPage(){
    const body = document.body;
    const auto = body.hasAttribute('data-auto-project');
    let projectName = body.dataset.project || null;
    if(auto) projectName = new URLSearchParams(location.search).get('repo') || '';
    if(!auto && !projectName) return;

    loadCatalogueData().then(data => {
      const items = normalizeCatalogue(data);
      const idx = projectName ? items.findIndex(it => it.name.toLowerCase() === String(projectName).toLowerCase()) : -1;
      if(idx === -1){ renderRemovedProject(); return; }
      const item = items[idx];
      if(auto) renderAutoProject(item, items, idx);
      else enhanceStaticProject(item, items, idx);
    }).catch(() => {
      if(auto){
        const tagline = document.getElementById('autoTagline');
        if(tagline) tagline.textContent = 'Couldn\'t reach GitHub just now. Try again in a moment, or open the project on GitHub.';
      }
      /* Static sheets keep their paper fallback if the API can't be reached. */
    });
  }

  if(document.getElementById('deck')) initCataloguePage();
  if(document.body.dataset.project || document.body.hasAttribute('data-auto-project')) initProjectPage();
})();
