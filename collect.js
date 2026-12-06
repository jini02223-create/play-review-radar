import gplay from '@mradex77/google-play-scraper';
import { relevantApp } from './public/analysis.js';

const location = { country: 'kr', lang: 'ko' };
export const reviewLimit = 30;
const catalogs = new Map();
const cacheDuration = 5 * 60_000;
const maxCachedTopics = 10;

function appLink(id, reviewId) {
  const url = new URL('https://play.google.com/store/apps/details');
  url.searchParams.set('id', id);
  url.searchParams.set('hl', 'ko');
  url.searchParams.set('gl', 'KR');
  if (reviewId) url.searchParams.set('reviewId', reviewId);
  return url.href;
}

export async function collectCatalog(topic, store = gplay) {
  const results = await store.search({ term: topic, num: 10, ...location });
  const distinct = [...new Map(results.map(app => [app.appId, app])).values()].slice(0, 10);
  const apps = [];
  for (const [index, app] of distinct.entries()) {
    const item = {
      id: app.appId, rank: index + 1, title: app.title, url: appLink(app.appId),
      score: app.score ?? null, suggested: relevantApp(topic, app), reviews: [], error: null,
    };
    try {
      const { data } = await store.reviews({ appId: app.appId, num: reviewLimit, sort: gplay.sort.NEWEST, ...location });
      const unique = new Set();
      for (const review of data) {
        const text = typeof review.text === 'string' ? review.text.trim() : '';
        const time = Date.parse(review.date);
        if (!text || !Number.isFinite(time)) continue;
        const identity = review.id ?? text + time;
        if (unique.has(identity)) continue;
        unique.add(identity);
        item.reviews.push({
          text: text.slice(0, 2500), date: new Date(time).toISOString(), score: review.score,
          url: appLink(app.appId, review.id),
        });
      }
    } catch (error) {
      item.error = '이 앱의 리뷰를 가져오지 못했습니다.';
      if (error?.status === 429 || error?.statusCode === 429) {
        apps.push(item);
        for (const [remainingIndex, remaining] of distinct.slice(index + 1).entries()) {
          apps.push({
            id: remaining.appId, rank: index + remainingIndex + 2, title: remaining.title, url: appLink(remaining.appId),
            score: remaining.score ?? null, suggested: relevantApp(topic, remaining), reviews: [],
            error: 'Google Play 요청 제한으로 수집을 중단했습니다.',
          });
        }
        break;
      }
    }
    apps.push(item);
  }
  return { topic, now: Date.now(), reviewLimit, apps };
}

export async function lookupCatalog(topic) {
  const key = topic.normalize('NFKC').toLowerCase();
  const now = Date.now();
  for (const [existing, entry] of catalogs) if (entry.expires < now) catalogs.delete(existing);
  if (catalogs.has(key)) return catalogs.get(key).data;
  const data = await collectCatalog(topic);
  if (catalogs.size >= maxCachedTopics) catalogs.delete(catalogs.keys().next().value);
  if (!data.apps.some(app => app.error)) catalogs.set(key, { expires: now + cacheDuration, data });
  return data;
}
