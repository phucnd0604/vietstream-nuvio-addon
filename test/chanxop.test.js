'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ChanxopProvider } = require('../src/providers/chanxop');

const cfg = {
  id: 'chanxop',
  name: 'Chanxop',
  prefix: 'cx_',
  apiUrl: 'https://movie.chanxop.uk',
  referer: 'https://movie.chanxop.uk/',
  proxy: false,
  sources: [{ id: 'motchilltv', label: 'Motchill' }]
};

function providerWith(payload) {
  const provider = new ChanxopProvider(cfg);
  provider.apiGet = async () => payload;
  return provider;
}

function episodes(count) {
  return Array.from({ length: count }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return {
      EpisodeNumber: n,
      Name: `Tập ${n}`,
      FullLink: `https://movie.chanxop.uk/phim/x/tap-${n}?m3u8=https://cdn.example/${n}.m3u8`
    };
  });
}

test('detail nhận phim bộ theo EpisodesTotal và sinh danh sách tập', async () => {
  const provider = providerWith({
    movie: { Name: 'Phàm Nhân Tu Tiên', Quanlity: 'FHD', EpisodesTotal: 500, Year: 2020 },
    serverGroups: [
      { ServerName: 'Vietsub', Episodes: episodes(3) },
      { ServerName: 'Thuyết Minh', Episodes: episodes(2) }
    ]
  });

  const d = await provider.detail('motchilltv__pham-nhan-tu-tien');

  assert.equal(d.type, 'series');
  assert.equal(d.videos.length, 3, 'chỉ lấy danh sách tập của server đầy đủ đầu tiên');
  assert.equal(d.videos[0].id, 'cx_motchilltv__pham-nhan-tu-tien:1:1');
  assert.equal(d.videos[1].id, 'cx_motchilltv__pham-nhan-tu-tien:1:2');
  assert.equal(d.videos[1].season, 1);
  assert.equal(d.videos[1].episode, 2);

  const meta = provider.buildMeta(d, { withVideos: true });
  assert.equal(meta.type, 'series');
  assert.equal(meta.videos.length, 3, 'meta phải kèm videos để trang chi tiết hiện danh sách tập');
});

test('detail nhận phim lẻ khi chỉ có 1 tập và không sinh videos', async () => {
  const provider = providerWith({
    movie: { Name: 'Oppenheimer', Quanlity: 'HD', EpisodesTotal: 1, Year: 2023 },
    serverGroups: [{ ServerName: 'Vietsub', Episodes: [{ EpisodeNumber: '1', Name: 'Full', FullLink: 'https://x/tap-full?m3u8=https://cdn.example/full.m3u8' }] }]
  });

  const d = await provider.detail('motchilltv__oppenheimer');

  assert.equal(d.type, 'movie');
  assert.equal(d.videos, undefined);
  const meta = provider.buildMeta(d, { withVideos: true });
  assert.equal(meta.type, 'movie');
  assert.equal(meta.videos, undefined);
});

test('detail không nhận nhầm phim lẻ nhiều server thành phim bộ', async () => {
  const provider = providerWith({
    movie: { Name: 'Phim Lẻ Nhiều Server', Quanlity: 'FHD', EpisodesTotal: 1, Year: 2024 },
    serverGroups: [
      { ServerName: 'Vietsub', Episodes: [{ EpisodeNumber: '1', Name: 'Full', FullLink: 'https://x/a?m3u8=https://cdn.example/a.m3u8' }] },
      { ServerName: 'Thuyết Minh', Episodes: [{ EpisodeNumber: '1', Name: 'Full', FullLink: 'https://x/b?m3u8=https://cdn.example/b.m3u8' }] }
    ]
  });

  const d = await provider.detail('motchilltv__phim-le-nhieu-server');

  assert.equal(d.type, 'movie');
  assert.equal(d.videos, undefined);
});

test('detail nhận phim bộ khi EpisodesTotal thiếu nhưng server có nhiều tập', async () => {
  const provider = providerWith({
    movie: { Name: 'Hoạt Hình Dài Tập', Quanlity: 'FHD', Year: 2025 },
    serverGroups: [{ ServerName: 'Vietsub', Episodes: episodes(12) }]
  });

  const d = await provider.detail('motchilltv__hoat-hinh-dai-tap');

  assert.equal(d.type, 'series');
  assert.equal(d.videos.length, 12);
});

// ---------- Yanhh3D: nguồn mp4 trực tiếp (fbcdn) ----------

const cfgYanhh = {
  ...cfg,
  sources: [
    { id: 'yanhh3d', label: 'Yanhh3D', seriesOnly: true, allowDirectVideo: true },
    { id: 'motchilltv', label: 'Motchill' }
  ]
};

test('nguồn yanhh3d: catalog luôn là series, detail lấy tên từ homepage', async () => {
  const provider = new ChanxopProvider(cfgYanhh);
  const home = [{
    Key: 'm-i-c-p-nh-t',
    Products: [{
      Link: '/phim/hoa-vuong',
      Name: 'Hỏa Vượng [Đạo Quỷ Dị Tiên]',
      Avatar: 'https://yanhh3d.you/storage/movies/hoa-vuong.png',
      Year: 2026,
      Quanlity: '01~03/18 [4K]'
    }]
  }];
  const detailPayload = {
    movie: { Name: '', OtherName: '', Quanlity: '4K', EpisodesTotal: 3, Year: 2026, Avatar: 'https://yanhh3d.you/storage/movies/hoa-vuong.png' },
    serverGroups: [{ ServerName: 'Vietsub', Episodes: episodes(3) }]
  };
  provider.apiGet = async (path) => (path.includes('/api/moviehomepage') ? home : detailPayload);

  const metas = await provider.listCatalog('yanhh3d__new');
  assert.equal(metas[0].type, 'series', 'section không có item_type nhưng nguồn seriesOnly');
  assert.equal(metas[0].id, 'cx_yanhh3d__hoa-vuong');
  assert.equal(metas[0].name, 'Hỏa Vượng [Đạo Quỷ Dị Tiên]');
  assert.equal(metas[0].releaseInfo, '2026', 'không hiện "01~03/18 [4K]" như chất lượng');

  const d = await provider.detail('yanhh3d__hoa-vuong');
  assert.equal(d.name, 'Hỏa Vượng [Đạo Quỷ Dị Tiên]');
  assert.equal(d.type, 'series');
  assert.equal(d.videos.length, 3);

  const meta = provider.buildMeta(d, { withVideos: true });
  assert.equal(meta.name, 'Hỏa Vượng [Đạo Quỷ Dị Tiên]');
  assert.equal(meta.type, 'series');
});

test('resolvePlay chỉ nhận mp4 cho nguồn được bật allowDirectVideo', async () => {
  const provider = new ChanxopProvider(cfgYanhh);
  provider.apiGet = async () => ([{ IsFrame: false, Link: 'https://scontent.xx.fbcdn.net/v/t2/x.mp4?_nc_cat=105' }]);

  assert.equal(
    await provider.resolvePlay('yanhh3d', '/hoa-vuong/tap-1'),
    'https://scontent.xx.fbcdn.net/v/t2/x.mp4?_nc_cat=105'
  );
  assert.equal(await provider.resolvePlay('motchilltv', '/pham-nhan/tap-2'), null);
});

test('streamsFromSlug trả stream mp4 cho yanhh3d', async () => {
  const provider = new ChanxopProvider(cfgYanhh);
  provider.detail = async () => ({
    sourceId: 'yanhh3d',
    name: 'Hỏa Vượng',
    type: 'series',
    servers: [{ serverName: 'Vietsub', items: [{ name: '1', slug: '1', fullLink: '/hoa-vuong/tap-1', m3u8: null, embed: null }] }]
  });
  provider.resolvePlay = async () => 'https://scontent.xx.fbcdn.net/v/t2/ep1.mp4?_nc_cat=105';

  const streams = await provider.streamsFromSlug('yanhh3d__hoa-vuong', 'series', 1, 1);
  assert.equal(streams.length, 1);
  assert.match(streams[0].url, /\.mp4/);
  assert.equal(streams[0].title, 'Tập 1 • Hỏa Vượng');
});

test('detail chấp nhận series dài tới 1200 tập', async () => {
  const provider = new ChanxopProvider(cfg);
  provider.apiGet = async () => ({
    movie: { Name: 'Võ Thần Chúa Tể', Quanlity: '4K', EpisodesTotal: 1158, Year: 2026 },
    serverGroups: [{ ServerName: 'Vietsub', Episodes: episodes(1158) }]
  });

  const d = await provider.detail('motchilltv__vo-than-chua-te');
  assert.equal(d.type, 'series');
  assert.equal(d.videos.length, 1158);
});

test('search trong catalog chỉ hỏi nguồn của hàng và gán type đúng', async () => {
  const provider = new ChanxopProvider(cfgYanhh);
  provider.apiGet = async (path, sourceId) => {
    const q = decodeURIComponent(String(path).split('q=')[1] || '');
    if (sourceId === 'yanhh3d') {
      return { Records: [{ Name: 'Hỏa Vượng [Đạo Quỷ Dị Tiên]', Link: '/phim/hoa-vuong', EpisodesTotal: 0, Year: 0, Quanlity: '01~03/18 [4K]' }] };
    }
    if (q === 'Oppenheimer') {
      return { Records: [{ Name: 'Oppenheimer', Link: '/phim/oppenheimer', EpisodesTotal: 1, Year: 2023, Quanlity: 'HD' }] };
    }
    return { Records: [{ Name: 'Phàm Nhân Tu Tiên', Link: '/phim/pham-nhan-tu-tien', EpisodesTotal: 500, Year: 2020, Quanlity: 'FHD' }] };
  };

  const yanhh = await provider.listCatalog('yanhh3d__new', { search: 'Hỏa Vượng' });
  assert.equal(yanhh.length, 1);
  assert.equal(yanhh[0].type, 'series');
  assert.equal(yanhh[0].id, 'cx_yanhh3d__hoa-vuong');

  const series = await provider.listCatalog('motchilltv__series', { search: 'Phàm Nhân' });
  assert.equal(series.length, 1);
  assert.equal(series[0].type, 'series');

  const movie = await provider.listCatalog('motchilltv__new', { search: 'Oppenheimer' });
  assert.equal(movie.length, 1);
  assert.equal(movie[0].type, 'movie');
});
