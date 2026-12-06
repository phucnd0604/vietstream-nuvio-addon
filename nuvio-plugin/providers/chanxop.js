/**
 * Chanxop — Nuvio scraper provider (QuickJS runtime)
 * Aggregator API: https://movie.chanxop.uk
 *
 * Chanxop gộp nhiều nguồn phim; chọn nguồn bằng query + header "movie-source".
 * File này là scraper ĐỘC LẬP (manifest: scrapers[].filename), không import file khác —
 * runtime QuickJS nạp thẳng từng file nên mọi helper đều nằm trong file này.
 *
 * Chỉ trả link phát trực tiếp: m3u8 (HLS) hoặc mp4 (riêng yanhh3d trả fbcdn).
 * Nguồn chỉ có embed bị bỏ hoàn toàn.
 * Nhãn stream: "Chanxop · Motchill", "Chanxop · Yanhh3D".
 */

var UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

var CHANXOP_BASE = 'https://movie.chanxop.uk';
var CHANXOP_REFERER = CHANXOP_BASE + '/';

// motchilltv: m3u8 qua proxy /api/motchilltv/hls/...
// yanhh3d: anime 3D, play trả mp4 trực tiếp (fbcdn) -> cần cờ allowDirectVideo.
// Đã bỏ kkphim/rophim và các nguồn chỉ trả embed (nguonc, cobephim).
var CHANXOP_SOURCES = [
  { id: 'motchilltv', label: 'Motchill' },
  { id: 'yanhh3d', label: 'Yanhh3D', allowDirectVideo: true }
];

// Series quá dài trả payload vài trăm KB -> dễ đốt hết budget 60s của QuickJS.
var CHANXOP_MAX_EPISODES = 1200;

/* ---------------- Helper chung ---------------- */

async function fetchJson(url, headers) {
  try {
    var res = await fetch(url, { method: 'GET', headers: headers || { 'User-Agent': UA } });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
}

function normTitle(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseEpNum(v) {
  var m = String(v == null ? '' : v).match(/\d+/);
  return m ? parseInt(m[0], 10) : null;
}

function detectAudio(text, fallback) {
  var s = String(text || '').toLowerCase();
  if (!s) return fallback || 'Vietsub';
  if (/song\s*ng[ữu]/.test(s)) return 'Song Ngữ';
  if (/thuy[ếe]t\s*minh|\btm\b/.test(s)) return 'Thuyết Minh';
  if (/l[ồo]ng\s*ti[ếe]ng/.test(s)) return 'Lồng Tiếng';
  if (/vietsub|ph[ụu]\s*[dđ][êe]|\bvs\b/.test(s)) return 'Vietsub';
  return fallback || 'Vietsub';
}

function qualityFromText(text, fallback) {
  var s = String(text || '');
  if (/2160|4k/i.test(s)) return '4K';
  var m = s.match(/(\d{3,4})p/i);
  if (m) return m[1] + 'p';
  return fallback || 'HD';
}

// Chỉ chấp nhận link HLS thật; không bao giờ trả link phải mở bằng trình duyệt.
function isHlsUrl(u) {
  return /^https?:\/\/[^\s]+\.m3u8(\?|$)/i.test(String(u || ''));
}

// yanhh3d trả mp4 trực tiếp trên CDN thay vì HLS.
function isDirectVideo(u) {
  return /^https?:\/\/[^\s]+\.(mp4|m4v|mkv)(\?|$)/i.test(String(u || ''));
}

function sourceAllowsDirect(sourceId) {
  for (var i = 0; i < CHANXOP_SOURCES.length; i++) {
    if (CHANXOP_SOURCES[i].id === sourceId) return !!CHANXOP_SOURCES[i].allowDirectVideo;
  }
  return false;
}

function seasonMarker(item) {
  var hay = String((item.name || '') + ' ' + (item.originalName || '')).toLowerCase();
  var m = hay.match(/(?:phần|season|part)\s*(\d+)/);
  if (m) return parseInt(m[1], 10);
  m = hay.match(/\bs\s*(\d{1,2})\b/);
  if (m) return parseInt(m[1], 10);
  return null;
}

function scoreItem(item, titles, year, season, isSeries) {
  var best = -Infinity;
  for (var ti = 0; ti < titles.length; ti++) {
    var q = normTitle(titles[ti]);
    if (!q) continue;
    var score = 0;
    var key = normTitle(item.originalName || item.name);
    var nameKey = normTitle(item.name);
    if (key && key === q) score += 100;
    else if (nameKey && nameKey === q) score += 90;
    else if (key && Math.min(q.length, key.length) > 6 && (q.indexOf(key) >= 0 || key.indexOf(q) >= 0)) score += 10;
    else continue;

    var yr = parseInt(year, 10);
    var itY = parseInt(item.year, 10);
    if (itY && yr) score += Math.abs(itY - yr) <= 1 ? 20 : -50;

    var sn = seasonMarker(item);
    if (sn != null) score += isSeries && sn === (parseInt(season, 10) || 1) ? 25 : -40;

    if (score > best) best = score;
  }
  return best;
}

function rankCandidates(items, titles, year, season, isSeries) {
  var cands = [];
  (items || []).forEach(function (it) {
    if (!it || !it.slug) return;
    var score = scoreItem(it, titles, year, season, isSeries);
    if (score >= 10) cands.push({ it: it, score: score });
  });
  cands.sort(function (a, b) { return b.score - a.score; });
  return cands.slice(0, 2).map(function (c) { return c.it; });
}

function pickEpisode(items, epNum, isMovie) {
  if (!items || !items.length) return null;
  if (isMovie) {
    for (var i = 0; i < items.length; i++) {
      if (/full/i.test(String(items[i].name || '') + ' ' + String(items[i].slug || ''))) return items[i];
    }
    return items[0];
  }
  var target = parseInt(epNum, 10) || 1;
  var pool = items.filter(function (e) {
    return parseEpNum(e.name) === target || parseEpNum(e.slug) === target;
  });
  if (!pool.length && target >= 1 && target <= items.length) pool = [items[target - 1]];
  return pool[0] || null;
}

function makeStream(label, movieName, epLabel, audio, quality, url) {
  return {
    name: 'Chanxop · ' + label,
    title: [epLabel, audio, quality].filter(Boolean).join(' • ') + (movieName ? ' • ' + movieName : ''),
    url: url,
    quality: quality || 'HD',
    type: isHlsUrl(url) ? 'hls' : 'mp4',
    language: 'vi',
    provider: 'Chanxop · ' + label,
    // mp4 fbcdn không cần Referer chanxop; chỉ gắn Referer cho HLS.
    headers: isHlsUrl(url) ? { 'User-Agent': UA, Referer: CHANXOP_REFERER } : { 'User-Agent': UA }
  };
}

/* ---------------- TMDB: tmdbId -> tên phim ---------------- */

async function tmdbInfo(tmdbId, type) {
  var key = globalThis.TMDB_API_KEY;
  if (!key) {
    console.warn('Chanxop: TMDB_API_KEY không có sẵn');
    return null;
  }
  var data = await fetchJson(
    'https://api.themoviedb.org/3/' + type + '/' + tmdbId + '?api_key=' + key + '&language=vi-VN'
  );
  if (!data) return null;

  var viTitle = data.title || data.name || '';
  var original = data.original_title || data.original_name || '';
  var dateStr = data.release_date || data.first_air_date || '';
  var year = parseInt(String(dateStr).slice(0, 4), 10) || null;

  var titles = [];
  [viTitle, original].forEach(function (t) {
    var n = normTitle(t);
    if (t && n && titles.indexOf(t) < 0) titles.push(t);
  });
  return { titles: titles, year: year, mediaType: type, tmdbId: String(tmdbId) };
}

/* ---------------- Chanxop API ---------------- */

function chanxopFetch(path, sourceId) {
  var sep = path.indexOf('?') >= 0 ? '&' : '?';
  var url = CHANXOP_BASE + path + sep + 'movie-source=' + encodeURIComponent(sourceId);
  return fetchJson(url, {
    'User-Agent': UA,
    Accept: 'application/json',
    'movie-source': sourceId,
    Referer: CHANXOP_REFERER
  });
}

function chanxopDecode(v) {
  try { return decodeURIComponent(v); } catch (e) { return v; }
}

// FullLink: kkphim://tap-01?m3u8=<url>&embed=<url>&server=0
function chanxopFullLink(full) {
  var out = { scheme: '', m3u8: null, embed: null };
  if (!full) return out;
  var s = String(full);
  out.scheme = s.split(':')[0];
  var q = s.indexOf('?');
  if (q < 0) return out;
  var pairs = s.slice(q + 1).split('&');
  for (var i = 0; i < pairs.length; i++) {
    var eq = pairs[i].indexOf('=');
    if (eq < 0) continue;
    var k = pairs[i].slice(0, eq);
    if (k !== 'm3u8' && k !== 'embed') continue;
    var v = chanxopDecode(pairs[i].slice(eq + 1));
    if (k === 'm3u8') out.m3u8 = v; else out.embed = v;
  }
  return out;
}

// FullLink chưa có m3u8 (rophim/motchilltv) -> hỏi /api/play/get, chỉ nhận link phát trực tiếp
async function chanxopResolvePlay(sourceId, fullLink) {
  if (!fullLink) return null;
  var data = await chanxopFetch('/api/play/get?episodeLink=' + encodeURIComponent(fullLink), sourceId);
  var arr = Object.prototype.toString.call(data) === '[object Array]' ? data : [];
  var allowDirect = sourceAllowsDirect(sourceId);
  for (var i = 0; i < arr.length; i++) {
    var s = arr[i];
    if (!s || s.IsFrame !== false) continue;
    var link = String(s.Link || '');
    if (isHlsUrl(link)) return link;
    if (allowDirect && isDirectVideo(link)) return link;
  }
  return null;
}

function chanxopSlug(link) {
  var s = String(link || '');
  var i = s.indexOf('/phim/');
  return i >= 0 ? s.slice(i + 6) : '';
}

// Search của chanxop rất nhạy dấu câu ("... Đảm Đang!" -> 0 hit).
function chanxopQueryList(titles) {
  var out = [];
  function add(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim();
    if (q && out.indexOf(q) < 0) out.push(q);
  }
  (titles || []).forEach(function (t) {
    var raw = String(t || '').trim();
    if (!raw) return;
    var clean = raw.replace(/[?!.,:;'"()\[\]{}|\/\\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    add(raw);
    add(clean);
    var words = clean.split(' ');
    if (words.length > 3) add(words.slice(0, 3).join(' '));
  });
  return out.slice(0, 4);
}

/* ---------------- Một nguồn con ---------------- */

async function chanxopSourceStreams(src, info, type, season, episode) {
  var isSeries = type === 'tv';
  var items = [];
  var cands = [];
  var queries = chanxopQueryList(info.titles);

  // Dừng khi đã có ứng viên vượt ngưỡng điểm, không dừng chỉ vì "có kết quả".
  for (var qi = 0; qi < queries.length; qi++) {
    var data = await chanxopFetch('/api/search?q=' + encodeURIComponent(queries[qi]), src.id);
    var recs = (data && data.Records) || [];
    for (var i = 0; i < recs.length; i++) {
      var slug = chanxopSlug(recs[i] && recs[i].Link);
      if (!slug) continue;
      items.push({
        slug: slug,
        name: recs[i].Name,
        originalName: recs[i].OtherName,
        year: recs[i].Year
      });
    }
    cands = rankCandidates(items, info.titles, info.year, season, isSeries);
    if (cands.length) break;
  }

  // Fallback: tên dài bị chèn chữ giữa câu -> khớp theo 3 từ đầu
  if (!cands.length && items.length) {
    var probe = normTitle(queries[0] || '').split(' ').slice(0, 3).join(' ');
    if (probe) {
      cands = items.filter(function (it) {
        var hay = normTitle(it.name) + ' ' + normTitle(it.originalName);
        return hay.indexOf(probe) >= 0;
      }).slice(0, 2);
    }
  }

  for (var c = 0; c < cands.length; c++) {
    var d = await chanxopFetch('/api/movie/' + encodeURIComponent(cands[c].slug), src.id);
    if (!d || !d.movie) continue;

    var groups = d.serverGroups || [];
    var total = 0;
    groups.forEach(function (g) { total += ((g && g.Episodes) || []).length; });
    if (total > CHANXOP_MAX_EPISODES) {
      console.warn('Chanxop ' + src.id + ': bo qua "' + d.movie.Name + '" (' + total + ' tap > ' + CHANXOP_MAX_EPISODES + ')');
      continue;
    }

    var isMovie = !isSeries;
    var epNum = isMovie ? null : (parseInt(episode, 10) || 1);
    var movieQuality = d.movie.StatusTitle || 'HD';
    var streams = [];

    // Tối đa 4 server/nguồn để không bắn quá nhiều request giải mã
    for (var gi = 0; gi < groups.length && streams.length < 4; gi++) {
      var grp = groups[gi] || {};
      var serverName = grp.ServerName || 'Vietsub';
      var epItems = (grp.Episodes || []).map(function (e) {
        var parts = chanxopFullLink(e && e.FullLink);
        return {
          name: (e && (e.EpisodeNumber || e.Name)) || '',
          slug: (e && (e.EpisodeNumber || e.Name)) || '',
          m3u8: parts.m3u8,
          embed: parts.embed,
          fullLink: e && e.FullLink
        };
      });
      var ep = pickEpisode(epItems, epNum, isMovie);
      if (!ep) continue;

      var url = isHlsUrl(ep.m3u8) ? ep.m3u8 : null;
      if (!url) url = await chanxopResolvePlay(src.id, ep.fullLink);
      if (!isHlsUrl(url) && !(src.allowDirectVideo && isDirectVideo(url))) {
        console.warn('Chanxop ' + src.id + ' [' + serverName + ']: khong co link phat truc tiep, bo qua');
        continue;
      }

      streams.push(
        makeStream(
          src.label,
          d.movie.Name,
          isMovie ? ep.name || 'Full' : 'Tập ' + epNum,
          detectAudio(serverName, detectAudio(d.movie.StatusTMText, 'Vietsub')),
          qualityFromText(ep.name, movieQuality),
          url
        )
      );
    }
    if (streams.length) return streams;
  }
  return [];
}

/* ---------------- Entry point cho runtime Nuvio ---------------- */

async function getStreams(tmdbId, mediaType, season, episode) {
  var streams = [];
  try {
    var type = mediaType === 'tv' || mediaType === 'series' || mediaType === 'show' ? 'tv' : 'movie';
    var info = await tmdbInfo(tmdbId, type);
    if (!info || !info.titles || !info.titles.length) return streams;

    var seasonNum = parseInt(season, 10) || 1;
    var episodeNum = parseInt(episode, 10) || 1;

    var disabled = {};
    try {
      var st = globalThis.SCRAPER_SETTINGS || {};
      (st.disable || []).forEach(function (d) { disabled[String(d).toLowerCase()] = true; });
    } catch (e) { /* ignore */ }

    if (disabled.chanxop) {
      console.log('Chanxop: bi tat qua SCRAPER_SETTINGS');
      return streams;
    }

    var active = CHANXOP_SOURCES.filter(function (cs) {
      return !disabled['chanxop:' + cs.id] && !disabled[cs.id];
    });
    if (!active.length) return streams;

    console.log('Chanxop: ' + type + ' ' + tmdbId + ' | titles: ' + info.titles.join(' | ') + ' | sources: ' + active.map(function (s) { return s.id; }).join(','));

    var results = await Promise.allSettled(
      active.map(function (cs) {
        return chanxopSourceStreams(cs, info, type, seasonNum, episodeNum).then(
          function (s) { console.log('Chanxop [' + cs.id + ']: ' + s.length + ' stream'); return s; },
          function (e) { console.warn('Chanxop [' + cs.id + '] loi: ' + (e && e.message)); return []; }
        );
      })
    );
    results.forEach(function (r) {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) streams = streams.concat(r.value);
    });

    // Khử trùng lặp theo URL (nhiều nguồn có thể trỏ cùng một file trên CDN)
    var seen = {};
    streams = streams.filter(function (s) {
      if (!s || !s.url || seen[s.url]) return false;
      if (!isHlsUrl(s.url) && !isDirectVideo(s.url)) return false;
      seen[s.url] = true;
      return true;
    });

    console.log('Chanxop: tong cong ' + streams.length + ' stream');
  } catch (e) {
    console.error('Chanxop getStreams error: ' + (e && e.message));
  }
  return streams;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { getStreams: getStreams };
}
if (typeof globalThis !== 'undefined') globalThis.getStreams = getStreams;
if (typeof global !== 'undefined') global.getStreams = getStreams;
if (typeof self !== 'undefined') self.getStreams = getStreams;
