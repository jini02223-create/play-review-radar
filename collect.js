import gplay from '@mradex77/google-play-scraper';
import { relevantApp } from './public/analysis.js';

const location = { country: 'kr', lang: 'ko' };
const pageSize = 150;
const catalogs = new Map();
const cacheDuration = 5 * 60_000;
const maxCachedTopics = 3;

function appLink(id, reviewId) {
  const url = new URL('https://play.google.com/store/apps/details');
  url.searchParams.set('id', id);
  url.searchParams.set('hl', 'ko');
  url.searchParams.set('gl', 'KR');
  if (reviewId) url.searchParams.set('reviewId', reviewId);
  return url.href;
}

async function readReviews(item, cutoff, now, store, signal) {
  const seenReviews = new Set();
  const seenTokens = new Set();
  let nextPaginationToken;
  do {
    signal?.throwIfAborted();
    const { data, nextPaginationToken: next } = await store.reviews({
      appId: item.id, sort: gplay.sort.NEWEST, paginate: true, pageSize,
      nextPaginationToken, ...location, requestOptions: { signal, retries: 0 },
    });
    let crossedCutoff = false;
    item.pages++;
    for (const review of data) {
      const time = Date.parse(review.date);
      if (time < cutoff) crossedCutoff = true;
      const text = typeof review.text === 'string' ? review.text.trim() : '';
      if (!text || !(time >= cutoff && time <= now)) continue;
      const identity = review.id ?? text + time;
      if (seenReviews.has(identity)) continue;
      seenReviews.add(identity);
      item.reviews.push({
        text, date: new Date(time).toISOString(), score: review.score, url: appLink(item.id, review.id),
      });
    }
    if (crossedCutoff || !next) return;
    if (seenTokens.has(next)) {
      item.error = 'Google Play가 같은 페이지를 반환해 수집을 중단했습니다.';
      return;
    }
    seenTokens.add(next);
    nextPaginationToken = next;
  } while (nextPaginationToken);
}

export async function collectCatalog(topic, days = 90, store = gplay, { now = Date.now(), signal } = {}) {
  const results = await store.search({ term: topic, num: 10, ...location, requestOptions: { signal, retries: 0 } });
  const distinct = [...new Map(results.map(app => [app.appId, app])).values()].slice(0, 10);
  const apps = distinct.map((app, index) => ({
    id: app.appId, rank: index + 1, title: app.title, url: appLink(app.appId), score: app.score ?? null,
    suggested: relevantApp(topic, app), reviews: [], pages: 0, error: null,
  }));
  const cutoff = now - days * 86_400_000;
  for (const [index, item] of apps.entries()) {
    try {
      await readReviews(item, cutoff, now, store, signal);
    } catch (error) {
      signal?.throwIfAborted();
      if (error?.status === 429) {
        for (const pending of apps.slice(index)) {
          pending.error = 'Google Play 요청 제한으로 이 앱의 수집을 완료하지 못했습니다.';
        }
        break;
      }
      item.error = '이 앱의 리뷰를 끝까지 가져오지 못했습니다.';
    }
  }
  return { topic, now, days, apps };
}

export async function lookupCatalog(topic, days, signal) {
  const key = topic.normalize('NFKC').toLowerCase();
  const now = Date.now();
  for (const [existing, entry] of catalogs) if (entry.expires < now) catalogs.delete(existing);
  const cached = catalogs.get(key);
  if (cached && cached.data.days >= days) return cached.data;
  const data = await collectCatalog(topic, days, gplay, { now, signal });
  if (!data.apps.some(app => app.error)) {
    if (!catalogs.has(key) && catalogs.size >= maxCachedTopics) catalogs.delete(catalogs.keys().next().value);
    catalogs.set(key, { expires: Date.now() + cacheDuration, data });
  }
  return data;
}
