import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze, relevantApp } from './public/analysis.js';
import { collectCatalog } from './collect.js';

const now = Date.parse('2026-12-06T10:00:00Z');
const recent = '2026-12-01T12:00:00Z';
function review(text, score = 2, date = recent) {
  return { text, score, date, url: 'https://play.google.com/store/apps/details?id=app.test' };
}

test('relevance hints exclude reward apps and allow scan synonyms', () => {
  assert.equal(relevantApp('영수증 스캔', { title: '영수증 캐시백', summary: '스캔' }), false);
  assert.equal(relevantApp('영수증 캐시백', { title: '영수증 캐시백', summary: '스캔' }), true);
  assert.equal(relevantApp('영수증 스캔', { title: 'Receipt Scanner', summary: '' }), true);
  assert.equal(relevantApp('constructor', { title: 'Constructor', summary: '' }), true);
});

test('repeat issues use different apps, distinct reviews, and all star ratings', () => {
  const apps = [
    { id: 'a', title: 'A', rank: 1, reviews: [
      review('좋아요. 다만 광고가 너무 많아서 불편해요. 광고가 계속 나와요.', 4),
      review('로그인이 안돼요'), review('로그인이 안 됩니다'), review('로그인 오류'),
      review('광고 없이 편하게 잘 쓰고 있어요.', 5),
    ] },
    { id: 'b', title: 'B', rank: 2, reviews: [review('광고가 계속 나와서 작업이 불편합니다.', 3)] },
    { id: 'c', title: 'C', rank: 3, reviews: [review('광고가 너무 많아요', 1, '2026-08-01T12:00:00Z')] },
  ];
  const result = analyze(apps, new Set(), 90, now);
  assert.equal(result.reviewCount, 6);
  assert.deepEqual(result.repeated.map(item => [item.id, item.appCount, item.mentions]), [['ads', 2, 2]]);
  assert.equal(result.repeated[0].byApp[0].evidence[0].score, 4);
  assert.deepEqual(result.repeated[0].byApp.map(entry => entry.mentions), [1, 1]);
  assert.equal(result.single[0].id, 'account');
  const narrowed = analyze(apps, new Set(['b']), 90, now);
  assert.equal(narrowed.repeated.length, 0);
  assert.equal(narrowed.reviewedApps, 1);
});

test('period filtering includes its exact boundary and excludes future timestamps', () => {
  const boundary = new Date(now - 30 * 86_400_000).toISOString();
  const apps = [{ id: 'a', title: 'A', reviews: [
    review('광고 불편', 1, boundary), review('광고 불편', 1, '2026-12-07T00:00:00Z'),
  ] }];
  assert.equal(analyze(apps, new Set(), 30, now).reviewCount, 1);
});

test('collector skips duplicate reviews and preserves results when another app fails', async () => {
  const source = { appId: 'com.one', title: 'PDF 스캐너', summary: '' };
  const response = await collectCatalog('PDF 스캔', 90, {
    async search(options) {
      assert.equal(options.country, 'kr');
      return [source, source, { appId: 'com.two', title: 'PDF 스캔', summary: '' }];
    },
    async reviews({ appId }) {
      if (appId === 'com.two') throw new Error('temporary');
      const item = { id: 'abc', text: '카메라 오류', date: recent, score: 2 };
      return { data: [item, item] };
    },
  }, { now });
  assert.equal(response.apps.length, 2);
  assert.equal(response.apps[0].reviews.length, 1);
  assert.match(response.apps[0].reviews[0].url, /reviewId=abc/);
  assert.ok(response.apps[1].error);
});

test('collection follows extra pages beyond 30 and stops at the selected period', async () => {
  const source = { appId: 'com.test', title: 'PDF 스캐너', summary: '' };
  const first = Array.from({ length: 150 }, (_, id) => ({ id, date: recent, text: '광고가 너무 많아요', score: 2 }));
  const calls = [];
  const output = await collectCatalog('PDF 스캔', 90, {
    async search() { return [source]; },
    async reviews(options) {
      assert.equal(options.paginate, true);
      calls.push(options.nextPaginationToken);
      return options.nextPaginationToken
        ? { data: [first[149], { ...first[0], id: 151 }, review('광고 문제', 1, '2026-08-01T01:00:00Z')], nextPaginationToken: 'unused' }
        : { data: first, nextPaginationToken: 'second' };
    },
  }, { now });
  assert.deepEqual(calls, [undefined, 'second']);
  assert.equal(output.apps[0].reviews.length, 151);
  assert.equal(analyze(output.apps, new Set(), 90, now).single[0].mentions, 151);
});

test('repeated pagination tokens are marked as incomplete', async () => {
  const response = await collectCatalog('PDF 스캔', 90, {
    async search() { return [{ appId: 'com.test', title: 'PDF 스캔', summary: '' }]; },
    async reviews() { return { data: [], nextPaginationToken: 'same-token' }; },
  }, { now });
  assert.equal(response.apps[0].pages, 2);
  assert.ok(response.apps[0].error);
});
