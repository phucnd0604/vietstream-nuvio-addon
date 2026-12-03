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
