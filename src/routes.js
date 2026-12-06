'use strict';

const express = require('express');
const { CONFIG, PROVIDERS } = require('./config');
const cinemeta = require('./cinemeta');
const { cached, getJson } = require('./utils');
const { router: hlsRouter, getBaseUrl, b64e } = require('./hls-proxy');
const { buildManifest, enabledProviders } = require('./manifest');
const proxyPolicy = require('./proxy-policy');

// ---------- Khởi tạo provider ----------
// Bảng tĩnh: Workers không hỗ trợ require động, nên nguồn mới phải khai báo ở đây.
// Mỗi mục gộp module và tên lớp — trước đây là hai map song song, thêm nguồn phải sửa cả hai.
// Giữ tham chiếu lớp thật: nếu để tên lớp dưới dạng chuỗi, gõ sai một ký tự là nguồn
// biến mất im lặng (catalog vẫn niêm yết, meta trả rỗng) mà không test nào bắt.
const PROVIDER_MODULES = {
  kkphim: { provider: require('./providers/kkphim').KKphimProvider },
  ophim: { provider: require('./providers/ophim').OphimProvider },
  nguonc: { provider: require('./providers/nguonc').NguoncProvider },
  vnstream: { provider: require('./providers/vnstream').VnstreamProvider },
  phim4k: { provider: require('./providers/phim4k').Phim4kProvider },
  chanxop: { provider: require('./providers/chanxop').ChanxopProvider }
};

const providers = {};
for (const cfg of enabledProviders()) {
  const entry = PROVIDER_MODULES[cfg.id];
  if (!entry) {
    console.warn(`[init] Nguồn ${cfg.id} chưa khai báo trong PROVIDER_MODULES`);
    continue;
  }
  try {
    providers[cfg.id] = new entry.provider(cfg);
  } catch (e) {
    console.warn(`[init] Không tải được nguồn ${cfg.id}:`, e.message);
  }
}

const router = express.Router();

// Chỉ mount /hls khi có ít nhất một nguồn THỰC SỰ đi qua proxy. Mặc định danh sách rỗng thì route
// không tồn tại — nếu không, bất kỳ ai biết đường dẫn cũng dùng addon làm relay video, đúng thứ
// spec nói phải tránh để video không đi qua hạ tầng (và qua Cloudflare trên Workers).
const anyProxyEnabled = enabledProviders().some((p) =>
  proxyPolicy.shouldProxy(p.id, PROVIDERS, CONFIG.proxyProviders)
);
if (anyProxyEnabled) router.use(hlsRouter);

// ---------- Helpers ----------

function parseId(id) {
  const parts = String(id).split(':').filter(Boolean);
  const head = parts[0] || '';
  if (/^tt\d+/.test(head)) {
    return { imdbId: head, season: parseInt(parts[1], 10) || 1, episode: parseInt(parts[2], 10) || 1 };
  }
  for (const p of Object.values(providers)) {
    if (head.startsWith(p.prefix)) {
      return { provider: p, slug: head.slice(p.prefix.length), season: parseInt(parts[1], 10) || 1, episode: parseInt(parts[2], 10) || 1 };
    }
  }
  return null;
}

// extra dạng "genre=Hành Động&skip=20" (phần path, có thể đuôi .json)
function parseExtra(str) {
  const extra = {};
  String(str || '')
    .replace(/\.json$/i, '')
    .split('&')
    .filter(Boolean)
    .forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx < 0) return;
      const k = decodeURIComponent(pair.slice(0, idx));
      const v = decodeURIComponent(pair.slice(idx + 1));
      if (['search', 'genre', 'skip'].includes(k)) extra[k] = v;
    });
  return extra;
}

function shouldProxy(providerId) {
  return proxyPolicy.shouldProxy(providerId, PROVIDERS, CONFIG.proxyProviders);
}

function wrapProxy(stream, baseUrl) {
  const pid = stream._providerId;
  // Chỉ wrap HLS thật; mp4 trực tiếp (yanhh3d) đi thẳng, không qua HLS proxy.
  if (stream.url && shouldProxy(pid) && /^https?:\/\/[^\s]+\.m3u8(\?|$)/i.test(stream.url)) {
    const h = (stream.behaviorHints && stream.behaviorHints.proxyHeaders && stream.behaviorHints.proxyHeaders.request) || {};
    stream.url = `${baseUrl}/hls/manifest.m3u8?url=${b64e(stream.url)}&ref=${b64e(h.Referer || '')}&origin=${b64e(h.Origin || '')}`;
  }
  return stream;
}

function dedupe(streams) {
  // Khử trùng trong CÙNG một provider; giữ nguyên khi hai provider trỏ cùng URL
  // (vd Chanxop · KKPhim và KKphim cùng một file CDN) — trùng lặp giữa các nguồn là chủ ý.
  const seen = new Set();
  return streams.filter((s) => {
    const url = s.url || s.externalUrl;
    if (!url) return false;
    const k = `${s._providerId || '?'}|${url}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------- Routes ----------

router.get('/manifest.json', (req, res) => {
  res.json(buildManifest(getBaseUrl(req)));
});

router.get('/logo.svg', (req, res) => {
  res.type('image/svg+xml').send(
    `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ff4d4d"/><stop offset="1" stop-color="#ffb347"/>
      </linearGradient></defs>
      <rect width="256" height="256" rx="52" fill="#12141c"/>
      <circle cx="128" cy="128" r="74" fill="url(#g)"/>
      <path d="M108 92 L172 128 L108 164 Z" fill="#12141c"/>
    </svg>`
  );
});

// ---------- Host plugin Nuvio trên chính server này ----------
// (tránh phụ thuộc raw.githubusercontent.com — hay bị chặn ở Việt Nam)
// Manifest và logo được đóng gói cùng bundle: Workers không có hệ thống tệp.
const PLUGIN_ASSETS = require('./plugin-assets.generated');
const PLUGIN_MANIFEST = PLUGIN_ASSETS.manifest;
const PLUGIN_LOGO = PLUGIN_ASSETS.logo;

router.get('/nuvio-plugin/logo.svg', (req, res) => {
  res.type('image/svg+xml').send(PLUGIN_LOGO);
});

// Plugin Nuvio tải từng file scraper theo manifest; thiếu route này là cài plugin hỏng.
router.get('/nuvio-plugin/providers/:file', (req, res) => {
  if (!Object.hasOwn(PLUGIN_ASSETS.providers, req.params.file)) return res.status(404).type('text/plain').send('not found');
  const source = PLUGIN_ASSETS.providers[req.params.file];
  if (!source) return res.status(404).type('text/plain').send('not found');
  res.type('application/javascript').send(source);
});

router.get('/nuvio-plugin/manifest.json', (req, res) => {
  const base = getBaseUrl(req);
  const m = JSON.parse(JSON.stringify(PLUGIN_MANIFEST));
  (m.scrapers || []).forEach((s) => {
    if (s.logo) s.logo = `${base}/nuvio-plugin/logo.svg`;
  });
  res.json(m);
});

router.get('/', (req, res) => {
  const base = getBaseUrl(req);
  const rows = Object.values(providers)
    .map((p) => `<li><b>${p.name}</b> <code>${p.cfg.apiUrl}</code>${proxyPolicy.shouldProxy(p.id, PROVIDERS, CONFIG.proxyProviders) ? ' (qua proxy)' : ''}</li>`)
    .join('');
  res.type('html').send(
    `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>VietStream Addon</title>
     <style>body{font-family:system-ui;background:#12141c;color:#eee;max-width:680px;margin:48px auto;padding:0 16px}
     a{color:#ffb347}code{background:#1e2230;padding:2px 6px;border-radius:6px}</style></head><body>
     <h1>🎬 VietStream — Addon phim Việt cho Nuvio / Stremio</h1>
     <p>Cài addon bằng manifest URL:</p>
     <p><code>${base}/manifest.json</code></p>
     <h3>Nguồn đang bật</h3><ul>${rows}</ul>
     <p>Nguồn khác (đã tắt hoặc chết sẽ tự bỏ qua, không ảnh hưởng addon).</p>
     </body></html>`
  );
});

// /stream/movie/tt123.json hoặc /stream/series/tt123:1:2.json
router.get('/stream/:type/:id.json', async (req, res) => {
  const type = req.params.type === 'series' ? 'series' : 'movie';
  const parsed = parseId(req.params.id);
  const base = getBaseUrl(req);
  let streams = [];
  try {
    if (parsed && parsed.provider) {
      // ID có prefix nguồn (kk_..., nc_...) -> lấy trực tiếp, không cần Cinemeta
      streams = await parsed.provider.streamsFromSlug(parsed.slug, type, parsed.season, parsed.episode);
    } else if (parsed) {
      // IMDb ID -> tra tên phim từ Cinemeta rồi hỏi từng nguồn
      const meta = await cinemeta.getMeta(type, parsed.imdbId);
      if (meta) {
        const results = await Promise.allSettled(
          Object.values(providers).map((p) =>
            p.resolveStream({
              imdbId: parsed.imdbId,
              title: meta.name,
              year: meta.year,
              type,
              season: parsed.season,
              episode: parsed.episode
            })
          )
        );
        for (const r of results) {
          if (r.status === 'fulfilled' && Array.isArray(r.value)) streams.push(...r.value);
        }
      }
    }
  } catch (e) {
    console.warn('[stream] lỗi:', e.message);
  }
  streams = dedupe(streams.map((s) => wrapProxy(s, base)));
  res.json({ streams, cacheMaxAge: 600 });
});

// /catalog/movie/kkphim-phim-le.json và /catalog/movie/kkphim-phim-le/genre=X&skip=20.json
router.get('/catalog/:type/:id.json', (req, res, next) => {
  req._catalogId = req.params.id;
  req._extra = { ...req.query };
  next();
}, catalogSend);

router.get('/catalog/:type/:id/:extra', (req, res) => {
  req._catalogId = req.params.id;
  const fromPath = parseExtra(req.params.extra);
  req._extra = { ...req.query, ...fromPath };
  catalogSend(req, res);
});

async function catalogSend(req, res) {
  const type = req.params.type === 'series' ? 'series' : 'movie';
  const catalogId = String(req._catalogId || '').replace(/\.json$/i, '');
  const dash = catalogId.indexOf('-');
  const providerId = dash > 0 ? catalogId.slice(0, dash) : catalogId;
  const kind = dash > 0 ? catalogId.slice(dash + 1) : '';
  const p = providers[providerId];
  if (!p) return res.json({ metas: [] });

  const extra = req._extra || {};
  if (process.env.DEBUG) console.log('[catalog]', providerId, kind, JSON.stringify(extra));
  const key = `cat:${providerId}:${kind}:${type}:${extra.search || ''}|${extra.genre || ''}|${extra.skip || 0}`;
  const metas = await cached(key, 10 * 60 * 1000, () => p.listCatalog(kind, extra));
  const filtered = (metas || [])
    .filter((m) => m && m.id)
    .filter((m) => !m.type || m.type === type);
  if (process.env.DEBUG) console.log('[catalog] raw:', (metas || []).length, '-> filtered:', filtered.length);
  res.json({ metas: filtered, cacheMaxAge: 600 });
}

// /meta/series/kk_slug.json
router.get('/meta/:type/:id.json', async (req, res) => {
  const type = req.params.type === 'series' ? 'series' : 'movie';
  const parsed = parseId(req.params.id);
  if (!parsed) return res.status(404).json({ err: 'not found' });

  if (parsed.provider) {
    const d = await cached(`meta:${parsed.provider.id}:${parsed.slug}`, 30 * 60 * 1000, () =>
      parsed.provider.detail(parsed.slug)
    );
    if (!d) return res.status(404).json({ err: 'not found' });
    const meta = parsed.provider.buildMeta(d, { withVideos: true });
    if (meta) meta.type = type === 'series' || d.type === 'series' ? 'series' : 'movie';
    return res.json({ meta, cacheMaxAge: 1800 });
  }

  // IMDb ID -> trả nguyên meta Cinemeta (dùng khi app chưa có Cinemeta)
  const raw = await cached(`cinemetaRaw:${type}:${parsed.imdbId}`, 6 * 3600 * 1000, () =>
    getJson(`${CONFIG.cinemetaUrl}/meta/${type}/${parsed.imdbId}.json`)
  );
  if (raw && raw.meta) return res.json({ meta: raw.meta, cacheMaxAge: 1800 });
  res.status(404).json({ err: 'not found' });
});

module.exports = router;
module.exports.PROVIDER_MODULES = PROVIDER_MODULES;
module.exports.PLUGIN_ASSETS = PLUGIN_ASSETS;
