/**
 * Test harness cho plugin Nuvio trên Node.js.
 * - Shim TMDB API (trả dữ liệu cứng) vì TMDB_API_KEY thật chỉ có trong app Nuvio.
 * - Các request khác đi ra internet thật.
 * - Test CẢ 2 scraper độc lập: chanxop.js và vietstream.js.
 * Chạy: node nuvio-plugin/test/test.js
 */

const chanxop = require('../providers/chanxop.js');
const vietstream = require('../providers/vietstream.js');

const TMDB_FIXTURES = {
  '872586': { title: 'Oppenheimer', original_title: 'Oppenheimer', release_date: '2023-07-19' },
  '1399': { name: 'Game of Thrones', original_name: 'Game of Thrones', first_air_date: '2011-04-17' },
  '507089': { title: 'Mưa Đỏ', original_title: 'Red Rain', release_date: '2025-08-22' },
  // Phim có thật trên các nguồn Việt (dùng để test đường tìm thấy stream)
  '990001': { name: '100 Ngày Lừa Dối', original_name: '100 Days Of Deception', first_air_date: '2026-01-01' },
};

const realFetch = global.fetch;
global.fetch = async function (url, opts) {
  const u = String(url);
  if (u.includes('api.themoviedb.org')) {
    const m = u.match(/\/(?:movie|tv)\/(\d+)\?/);
    const body = m ? TMDB_FIXTURES[m[1]] : null;
    return {
      ok: !!body,
      status: body ? 200 : 404,
      json: async () => body || ({}),
      text: async () => JSON.stringify(body || {})
    };
  }
  return realFetch(url, opts);
};

globalThis.TMDB_API_KEY = 'test-key';

const isHls = (u) => /\.m3u8(\?|$)/i.test(String(u || ''));

async function run(label, plugin, tmdbId, mediaType, season, episode) {
  const t0 = Date.now();
  try {
    const streams = await plugin.getStreams(tmdbId, mediaType, season, episode);
    console.log(`\n=== ${label} (${((Date.now() - t0) / 1000).toFixed(1)}s) — ${streams.length} streams ===`);
    let bad = 0;
    streams.forEach((s) => {
      const hls = isHls(s.url);
      if (!hls) bad++;
      console.log(` * [${s.provider}] ${s.title}`);
      console.log(`   url: ${(s.url || '').slice(0, 85)}  hls=${hls}`);
      if (!s.url || !s.title) throw new Error('Stream thiếu url/title!');
    });
    if (bad) throw new Error(bad + ' stream không phải m3u8');
    return streams.length;
  } catch (e) {
    console.error(`${label} LỖI:`, e.message);
    process.exitCode = 1;
    return 0;
  }
}

(async () => {
  console.log('### Scraper: chanxop (KKphim · Rophim · Motchill) ###');
  await run('CHANXOP · 100 Ngày Lừa Dối S1E2 (tmdb 990001)', chanxop, '990001', 'tv', 1, 2);
  await run('CHANXOP · Oppenheimer (tmdb 872586)', chanxop, '872586', 'movie');

  console.log('\n### Scraper: vietstream (Phim4K) ###');
  await run('VIETSTREAM · Mưa Đỏ (tmdb 507089)', vietstream, '507089', 'movie');
  await run('VIETSTREAM · 100 Ngày Lừa Dối S1E2 (tmdb 990001)', vietstream, '990001', 'tv', 1, 2);
  console.log('\nDONE');
})();
