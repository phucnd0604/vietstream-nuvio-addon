'use strict';

const BaseProvider = require('./base');
const { cached, detectAudio, qualityFromText, parseEpNum, needsReadyFlag } = require('../utils');
const { PROVIDERS } = require('../config');

// Nguồn Chanxop — aggregator movie.chanxop.uk.
// Mỗi nguồn con là một namespace riêng, chọn bằng query + header "movie-source".
// Chỉ trả link phát trực tiếp (m3u8 hoặc mp4); nguồn con chỉ có embed bị bỏ qua.
//   motchilltv -> m3u8 qua proxy /api/motchilltv/hls/...
//   yanhh3d    -> mp4 trực tiếp trên fbcdn (cờ allowDirectVideo)

const MAX_EPISODES = 1200;

function normSection(key) {
  return String(key || '')
    .split('?')[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// "01~03/18 [4K]", "715/720" là tiến độ tập chứ không phải chất lượng.
function qualityLabel(v) {
  const s = String(v || '').trim();
  if (!s) return undefined;
  if (/^\d+\s*[~-]?\s*\d*\s*\/\s*\d+/.test(s)) return undefined;
  return s;
}

function parseFullLink(full) {
  const out = { scheme: '', m3u8: null, embed: null };
  if (!full) return out;
  const s = String(full);
  out.scheme = s.split(':')[0];
  const q = s.indexOf('?');
  if (q < 0) return out;
  for (const kv of s.slice(q + 1).split('&')) {
    const eq = kv.indexOf('=');
    if (eq < 0) continue;
    const k = kv.slice(0, eq);
    let v = kv.slice(eq + 1);
    try { v = decodeURIComponent(v); } catch { /* giữ nguyên */ }
    if (k === 'm3u8') out.m3u8 = v;
    else if (k === 'embed') out.embed = v;
  }
  return out;
}

function isHls(url) {
  return /^https?:\/\/[^\s]+\.m3u8(\?|$)/i.test(String(url || ''));
}

// yanhh3d trả mp4 trực tiếp trên CDN thay vì HLS.
function isDirectVideo(url) {
  return /^https?:\/\/[^\s]+\.(mp4|m4v|mkv)(\?|$)/i.test(String(url || ''));
}

class ChanxopProvider extends BaseProvider {
  get sources() {
    return this.cfg.sources || [];
  }

  get headers() {
    return {
      'User-Agent': require('../config').CONFIG.userAgent,
      Referer: this.cfg.referer,
      Accept: 'application/json, text/plain, */*'
    };
  }

  async apiGet(path, sourceId) {
    const sep = path.includes('?') ? '&' : '?';
    const url = `${this.cfg.apiUrl}${path}${sep}movie-source=${encodeURIComponent(sourceId)}`;
    return this.request(url, { headers: { ...this.headers, 'movie-source': sourceId } });
  }

  splitSlug(composite) {
    const i = String(composite || '').indexOf('__');
    if (i < 0) return { sourceId: this.sources[0] && this.sources[0].id, slug: String(composite || '') };
    return { sourceId: composite.slice(0, i), slug: composite.slice(i + 2) };
  }

  async searchSource(sourceId, q) {
    if (!q) return [];
    // Không cache kết quả rỗng: một lần lỗi mạng/cold start mà cache [] sẽ khoá 10 phút.
    return cached(`cx:search:${sourceId}:${q}`, 10 * 60 * 1000, async () => {
      const data = await this.apiGet(`/api/search?q=${encodeURIComponent(q)}`, sourceId);
      const recs = (data && data.Records) || [];
      const source = this.sources.find((s) => s.id === sourceId) || {};
      const mapped = recs.map((r) => ({
        slug: String(r.Link || '').split('/phim/')[1] || '',
        name: r.Name,
        originalName: r.OtherName,
        year: r.Year,
        poster: r.Avatar,
        background: r.Banner || r.Avatar,
        quality: r.Quanlity,
        // Record search không có item_type; EpisodesTotal > 1 là phim bộ.
        // Yanhh3D trả EpisodesTotal 0 cho mọi phim nên dựa vào seriesOnly.
        type: (parseInt(r.EpisodesTotal, 10) || 0) > 1 || source.seriesOnly ? 'series' : 'movie',
        sourceId
      })).filter((x) => x.slug);
      return mapped.length ? mapped : null; // null -> cached() không lưu
    }) || [];
  }

  async search(q) {
    if (!q) return [];
    const lists = await Promise.all(this.sources.map((s) => this.searchSource(s.id, q).catch(() => [])));
    return lists.flat();
  }

  toMeta(it) {
    return {
      id: `${this.prefix}${it.sourceId || 'kkphim'}__${it.slug}`,
      type: it.type === 'series' ? 'series' : 'movie',
      name: it.name || it.originalName,
      poster: it.poster,
      posterShape: 'poster',
      background: it.background || it.poster,
      releaseInfo: [it.quality, it.lang, it.year].filter(Boolean).join(' · ') || (it.year ? String(it.year) : undefined),
      year: it.year
    };
  }

  async listCatalog(kind, extra = {}) {
    const parts = String(kind || '').split('__');
    const sourceId = parts[0] || (this.sources[0] && this.sources[0].id);
    const wanted = parts[1] || '';
    if (extra.search) {
      // Search nằm trong 1 hàng catalog nên chỉ hỏi đúng nguồn con của hàng đó.
      const hits = sourceId
        ? await this.searchSource(sourceId, extra.search).catch(() => [])
        : await this.search(extra.search);
      return hits.map((i) => this.toMeta(i));
    }

    const home = await cached(`cx:home:${sourceId}`, 10 * 60 * 1000, () => this.apiGet('/api/moviehomepage', sourceId));
    const sections = Array.isArray(home) ? home : [];
    const section = sections.find((s) => normSection(s.Key) === normSection(wanted)) || sections[0];
    if (!section) return [];
    const products = section.Products || [];
    const skip = parseInt(extra.skip, 10) || 0;
    const source = this.sources.find((s) => s.id === sourceId) || {};
    const seriesSection = ['series', 'hoathinh'].includes(normSection(section.Key)) || !!source.seriesOnly;
    return products.slice(skip, skip + 24).map((p) => ({
      id: `${this.prefix}${sourceId}__${String(p.Link || '').split('/phim/')[1] || ''}`,
      type: p.item_type === 'series' || (p.item_type === undefined && seriesSection) ? 'series' : 'movie',
      name: p.Name,
      poster: p.Avatar,
      posterShape: 'poster',
      background: p.Banner || p.Avatar,
      releaseInfo: [qualityLabel(p.Quanlity), p.Year || undefined].filter(Boolean).join(' · ') || undefined,
      year: p.Year || undefined
    })).filter((m) => m.id && !m.id.endsWith('__'));
  }

  // yanhh3d trả movie.Name rỗng ở /api/movie/{slug}; lấy tên/poster từ section
  // trang chủ (vài chục phim mới nhất) theo slug. Phim cũ hơn thì dùng slug.
  async homeProducts(sourceId) {
    const home = await cached(`cx:home:${sourceId}`, 10 * 60 * 1000, () => this.apiGet('/api/moviehomepage', sourceId));
    const sections = Array.isArray(home) ? home : [];
    const out = [];
    for (const s of sections) for (const p of s.Products || []) out.push(p);
    return out;
  }

  slugTitle(slug) {
    return String(slug || '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  }

  async detail(compositeSlug) {
    const { sourceId, slug } = this.splitSlug(compositeSlug);
    if (!sourceId || !slug) return null;
    return cached(`cx:detail:${sourceId}:${slug}`, 60 * 60 * 1000, async () => {
      const d = await this.apiGet(`/api/movie/${encodeURIComponent(slug)}`, sourceId);
      if (!d || !d.movie) return null;
      const groups = d.serverGroups || [];
      const perServer = groups.map((g) => (g.Episodes || []).length);
      const maxPerServer = perServer.length ? Math.max(...perServer) : 0;
      const total = perServer.reduce((sum, n) => sum + n, 0);
      if (total > MAX_EPISODES) {
        console.warn(`[chanxop] bỏ qua ${slug}: ${total} tập`);
        return null;
      }

      // API không trả loại phim. Phim lẻ chỉ có 1 tập "Full"; phim bộ có nhiều tập.
      // EpisodesTotal có thể lớn hơn số tập đang có (phim đang chiếu) nên lấy max
      // giữa số khai báo và số tập của server nhiều tập nhất. Cộng dồn các server
      // thì không dùng được: phim lẻ nhiều server vẫn là 1 tập mỗi server.
      const declaredEpisodes = parseInt(d.movie.EpisodesTotal, 10) || 0;
      const isSeries = declaredEpisodes > 1 || maxPerServer > 1;
      const servers = groups.map((g) => ({
        serverName: g.ServerName || 'Vietsub',
        items: (g.Episodes || []).map((e) => {
          const parts = parseFullLink(e.FullLink);
          return {
            name: e.EpisodeNumber || e.Name || '',
            slug: e.EpisodeNumber || e.Name || '',
            fullLink: e.FullLink,
            m3u8: parts.m3u8,
            embed: parts.embed
          };
        })
      }));

      let name = d.movie.Name || d.movie.OtherName || '';
      let poster = d.movie.Avatar;
      let background = d.movie.Banner || d.movie.Avatar;
      let year = d.movie.Year;
      if (!name) {
        const product = (await this.homeProducts(sourceId).catch(() => []))
          .find((p) => String(p.Link || '').split('/phim/')[1] === slug);
        if (product) {
          name = product.Name || '';
          poster = poster || product.Avatar;
          background = background || product.Banner || product.Avatar;
          year = year || product.Year;
        }
        if (!name) name = this.slugTitle(slug);
      }

      return {
        slug: compositeSlug,
        sourceId,
        name,
        originalName: d.movie.OtherName,
        year,
        quality: d.movie.Quanlity || d.movie.StatusTitle || 'HD',
        lang: d.movie.StatusTMText || 'Vietsub',
        poster,
        background,
        description: d.movie.Description || '',
        type: isSeries ? 'series' : 'movie',
        videos: isSeries ? this.videosFromServers(servers, `${this.prefix}${compositeSlug}`) : undefined,
        servers
      };
    });
  }

  async resolvePlay(sourceId, fullLink) {
    if (!fullLink) return null;
    const source = this.sources.find((s) => s.id === sourceId) || {};
    return cached(`cx:play:${sourceId}:${fullLink}`, 30 * 60 * 1000, async () => {
      const data = await this.apiGet(`/api/play/get?episodeLink=${encodeURIComponent(fullLink)}`, sourceId);
      const arr = Array.isArray(data) ? data : [];
      for (const s of arr) {
        if (!s || s.IsFrame !== false) continue;
        const link = String(s.Link || '');
        if (isHls(link)) return link;
        // Chỉ nguồn được bật cờ mới nhận mp4 trực tiếp (yanhh3d trả fbcdn).
        if (source.allowDirectVideo && isDirectVideo(link)) return link;
      }
      return null;
    });
  }

  mkStream(label, movieName, epLabel, audio, quality, url) {
    const stream = {
      name: `Chanxop · ${label}\n${quality || 'HD'} · ${audio || 'Vietsub'}`,
      title: [epLabel, movieName].filter(Boolean).join(' • '),
      url,
      // Cùng một quy tắc với lớp nền (utils.needsReadyFlag), để hai đường ra không lệch nhau.
      behaviorHints: { notWebReady: needsReadyFlag(url, null) }
    };
    Object.defineProperty(stream, '_providerId', { value: this.id, enumerable: false });
    return stream;
  }

  async streamsFromSlug(compositeSlug, type, season, episode) {
    const d = await this.detail(compositeSlug);
    if (!d) return [];
    const source = this.sources.find((s) => s.id === d.sourceId) || {};
    const label = source.label || d.sourceId;
    const isSeries = type === 'series' || d.type === 'series';
    const epNum = isSeries ? (parseInt(episode, 10) || 1) : null;
    const streams = [];

    for (const server of d.servers.slice(0, 4)) {
      const items = server.items || [];
      const ep = this.pickEpisode(items, epNum, !isSeries);
      if (!ep) continue;
      let url = isHls(ep.m3u8) ? ep.m3u8 : null;
      if (!url) url = await this.resolvePlay(d.sourceId, ep.fullLink);
      if (!isHls(url) && !(source.allowDirectVideo && isDirectVideo(url))) continue;
      streams.push(this.mkStream(
        label,
        d.name,
        isSeries ? `Tập ${epNum}` : ep.name || 'Full',
        detectAudio(server.serverName, detectAudio(d.lang, 'Vietsub')),
        qualityFromText(ep.name, d.quality),
        url
      ));
    }
    return streams;
  }

  // Cinemeta trả tên tiếng Anh, còn search của chanxop chỉ khớp tên tiếng Việt.
  // Hỏi KKphim (nguồn có cả origin_name) để lấy tên Việt tương ứng.
  async bridgeTitle(title) {
    const api = (PROVIDERS.kkphim && PROVIDERS.kkphim.apiUrl) || 'https://phimapi.com';
    return cached(`cx:bridge:${title}`, 6 * 60 * 60 * 1000, async () => {
      const data = await this.request(
        `${api}/v1/api/tim-kiem?keyword=${encodeURIComponent(title)}&page=1&limit=5`,
        { headers: { ...this.headers, Referer: 'https://phimapi.com/' } }
      );
      const items = (data && data.data && data.data.items) || [];
      return (items[0] && items[0].name) || null;
    });
  }

  // Search chanxop rất nhạy dấu câu -> thêm biến thể bỏ dấu và rút gọn
  queryVariants(titles) {
    const out = [];
    const add = (q) => {
      const v = String(q || '').replace(/\s+/g, ' ').trim();
      if (v && !out.includes(v)) out.push(v);
    };
    for (const t of titles.filter(Boolean)) {
      add(t);
      const clean = String(t).replace(/[?!.,:;'"()\[\]{}|/\\-]+/g, ' ').replace(/\s+/g, ' ').trim();
      add(clean);
      const words = clean.split(' ');
      if (words.length > 3) add(words.slice(0, 3).join(' '));
    }
    return out.slice(0, 4);
  }

  async resolveStream({ title, year, type, season, episode }) {
    const isSeries = type === 'series' ? 'series' : 'movie';
    const viTitle = await this.bridgeTitle(title).catch(() => null);
    const titles = [viTitle, title].filter(Boolean);
    const queries = this.queryVariants(titles);

    for (const src of this.sources) {
      for (const q of queries) {
        const hits = await this.searchSource(src.id, q).catch(() => []);
        const cands = this.matchCandidates(hits, { title, year, type: isSeries, season });
        if (!cands.length) continue;
        const streams = await this.streamsFromSlug(`${src.id}__${cands[0].slug}`, type, season, episode).catch(() => []);
        if (streams.length) return streams;
      }
    }
    return [];
  }
}

module.exports = { ChanxopProvider };
