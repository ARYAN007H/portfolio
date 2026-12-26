/**
 * Last-known good download totals, bundled with the Pages Function.
 *
 * Served only when GitHub is unreachable or rate-limited on a cold edge cache.
 * Keys are lowercased full repo names; totals sum asset download_count across
 * every release. Refresh from a live /api/downloads response.
 */

const DOWNLOAD_SNAPSHOT = {
  "generatedAt": "2026-12-26T23:22:00.000Z",
  "totals": {
    "aryan007h/agent-skills": 0,
    "aryan007h/archivum": 0,
    "aryan007h/camdroid": 49,
    "aryan007h/chess0": 0,
    "aryan007h/cloudy": 25,
    "aryan007h/ec0": 14,
    "aryan007h/galleria": 551,
    "aryan007h/info9": 0,
    "aryan007h/music0": 352,
    "aryan007h/uni": 0,
    "aryan007h/zipr": 56
  },
  "total": 1047
};

export default DOWNLOAD_SNAPSHOT;
