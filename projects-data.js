/* Aryan™ Press — editorial layer for the live GitHub catalogue.
 *
 * GitHub is the source of truth: which public, non-fork repos exist, plus
 * their stars, languages, push dates and latest releases. This file only adds
 * the paper-catalogue voice for known repos and decides what gets pinned.
 *
 *   - Delete a repo (or make it private) and its card + counts disappear on
 *     the next load — nothing to edit here.
 *   - New public, non-fork repo with a description → automatic card, linking
 *     to the auto spec sheet at projects/repo.html?repo=<name>.
 *   - Add an entry here to give a repo a curated card + static spec sheet
 *     (projects/<slug>.html) or to pin it to the board.
 *   - Keys are GitHub repo names, matched case-insensitively.
 *   - "exclude" lists non-project repos that should never get a card.
 */
window.ARYAN_PRESS = {
  githubUser: 'ARYAN007H',
  exclude: ['portfolio', 'homebrew-tap'],
  projects: {
    Music0: {
      name: 'Music0',
      slug: 'music0',
      blurb: 'Online music streaming in Compose Multiplatform & Rust — InnerTube, JioSaavn & yt-dlp across four platforms.',
      tags: 'Kotlin · Rust',
      stamp: 'shipped',
      badge: 'downloads',
      pin: {
        img: 'assets/screenshots/music0/home.jpg', w: 1040, h: 732,
        alt: 'Music0 home screen',
        blurb: 'Compose Multiplatform & Rust — InnerTube, JioSaavn & yt-dlp on every platform you own.'
      }
    },
    Galleria: {
      name: 'Galleria',
      slug: 'galleria',
      blurb: 'A gallery, darkroom and print atelier — native on desktop and Android, zero bloat.',
      tags: 'Svelte · Rust',
      stamp: 'shipped',
      badge: 'downloads',
      pin: {
        img: 'assets/screenshots/galleria/photos.jpg', w: 1210, h: 810,
        alt: 'Galleria photos view — a two-column mosaic with floating navigation',
        blurb: 'A gallery, GPU darkroom and print atelier for desktop and Android.'
      }
    },
    chess0: {
      name: 'Chess0',
      slug: 'chess0',
      blurb: 'A chess engine written 100% from scratch in TypeScript — playing in your browser at over a million nodes per second.',
      tags: 'TypeScript',
      stamp: 'source',
      badge: 'live',
      pin: {
        img: 'assets/screenshots/chess0/poster.jpg', w: 900, h: 563,
        alt: 'Chess0 gameplay',
        blurb: 'A chess engine from scratch, at 1M+ nodes a second, in your browser.'
      }
    },
    CamDroid: {
      name: 'CamDroid',
      slug: 'camdroid',
      blurb: 'Turn your Android device into a high-performance, ultra-low-latency virtual webcam & microphone for Linux.',
      tags: 'Kotlin',
      stamp: 'shipped',
      badge: 'downloads',
      pin: {
        img: 'assets/screenshots/camdroid/viewfinder.svg', w: 1200, h: 800,
        alt: 'CamDroid viewfinder',
        blurb: 'Your Android, reborn as a 4K webcam for Linux. ~30ms latency.'
      }
    },
    Musico: {
      name: 'Musico',
      slug: 'musico',
      blurb: 'My own music player for Linux — because every player I tried got in the way of the music.',
      tags: 'Rust',
      stamp: 'shipped',
      badge: 'downloads'
    },
    cloudy: {
      name: 'Cloudy',
      slug: 'cloudy',
      blurb: 'Connect the free 15GB+ you get with each Google account into one place.',
      tags: 'Rust',
      stamp: 'shipped',
      badge: 'downloads'
    },
    Archivum: {
      name: 'Archivum',
      slug: 'archivum',
      blurb: 'A free digital library of thousands of books — Project Gutenberg + Internet Archive, displayed beautifully.',
      tags: 'HTML',
      stamp: 'source',
      badge: 'live'
    },
    info9: {
      name: 'Info9',
      slug: 'info9',
      blurb: 'A zero-key, free & open-source intelligence workbench. Five specialist modules, no paid API keys, no accounts.',
      tags: 'TypeScript',
      stamp: 'source',
      badge: null
    },
    UnI: {
      name: 'U&I',
      slug: 'uni',
      blurb: "A private, exactly-two-people app for couples — the couple app that can't betray its users.",
      tags: 'Dart',
      stamp: 'source',
      badge: 'live'
    },
    Ec0: {
      name: 'Ec0',
      slug: 'ec0',
      blurb: 'Android ↔ Linux continuity that moves like one machine — clipboard, screen mirroring & extended display over a post-quantum lane.',
      tags: 'Kotlin · Rust',
      stamp: 'shipped',
      badge: 'downloads'
    },
    'agent-skills': {
      name: 'Receipts',
      slug: 'agent-skills',
      blurb: 'Evidence-based completion receipts for coding agents — your agent says “90% done”, Receipts makes it prove it or prove otherwise.',
      tags: 'Python',
      stamp: 'source',
      badge: 'live'
    }
  }
};
