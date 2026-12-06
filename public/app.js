import { analyze } from './analysis.js';

const byId = id => document.getElementById(id);
const form = byId('search');
const report = byId('report');
const status = byId('status');
const daysBox = byId('days');
const stats = byId('stats');
const appList = byId('apps');
const issueList = byId('issues');
const extraList = byId('extra-issues');
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeZone: 'Asia/Seoul' });
const numberFormat = new Intl.NumberFormat('ko-KR');
const formatCount = value => numberFormat.format(value);
let current = null;
let excluded = new Set();

function node(tag, content, className) {
  const result = document.createElement(tag);
  if (content !== undefined) result.textContent = content;
  if (className) result.className = className;
  return result;
}

function link(label, href) {
  const anchor = node('a', label);
  anchor.href = href;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  return anchor;
}

function renderIssues(list, container, totalReviews) {
  container.replaceChildren();
  for (const issue of list) {
    const card = node('article', undefined, 'issue');
    const evidence = node('details', undefined, 'evidence');
    evidence.append(node('summary', '앱별 언급 횟수와 근거 리뷰'));
    for (const group of issue.byApp) {
      const breakdown = node('section', undefined, 'breakdown');
      breakdown.append(node('h4', group.app + ' · ' + formatCount(group.mentions) + '회 / 리뷰 ' + formatCount(group.reviews) + '건'));
      for (const sample of group.evidence) {
        const row = node('div', undefined, 'quote');
        const source = node('p', undefined, 'quote-meta');
        source.append(link('원문 ↗', sample.url), ' · ' + sample.score + '점 · ' + dateFormat.format(new Date(sample.date)));
        row.append(source, node('blockquote', sample.text));
        breakdown.append(row);
      }
      evidence.append(breakdown);
    }
    card.append(
      node('p', formatCount(issue.mentions) + '회 언급 · ' + issue.appCount + '개 앱 · 전체 리뷰 ' + formatCount(totalReviews) + '건 중', 'issue-count'),
      node('h3', issue.title),
      node('p', issue.feature, 'idea'),
      node('p', '완료 기준  ' + issue.acceptance, 'criterion'),
      evidence,
    );
    container.append(card);
  }
}

function render() {
  const days = Number(daysBox.value);
  const result = analyze(current.apps, excluded, days, current.now);
  stats.replaceChildren();
  for (const [label, value] of [
    ['검색된 앱', current.apps.length],
    ['분석에 포함한 앱', result.selected],
    ['기간 내 리뷰가 있는 앱', result.reviewedApps],
    ['기간 내 전체 리뷰', result.reviewCount],
    ['여러 앱에서 반복된 문제', result.repeated.length],
  ]) {
    const item = node('div');
    item.append(node('dt', label), node('dd', formatCount(value)));
    stats.append(item);
  }
  for (const entry of appList.querySelectorAll('li')) {
    const appId = entry.dataset.appId;
    const app = current.apps.find(item => item.id === appId);
    const count = result.appCounts.get(appId);
    const reviewLabel = count === undefined ? '분석 제외' : '기간 내 리뷰 ' + formatCount(count) + '건';
    entry.querySelector('.app-count').textContent = app.error ? reviewLabel + ' · ' + app.error : reviewLabel;
    entry.classList.toggle('excluded', excluded.has(appId));
  }
  renderIssues(result.repeated.slice(0, 3), issueList, result.reviewCount);
  if (!result.repeated.length) {
    issueList.append(node('p', '이 표본에서는 두 앱 이상에서 반복된 문제를 찾지 못했습니다. 경쟁 앱 선택이나 기간을 확인하세요.', 'empty'));
  }
  const others = [...result.repeated.slice(3), ...result.single];
  byId('extras').hidden = !others.length;
  renderIssues(others, extraList, result.reviewCount);
}

function setupApps() {
  appList.replaceChildren();
  for (const app of current.apps) {
    const entry = node('li');
    entry.dataset.appId = app.id;
    const label = node('label', undefined, 'app-check');
    const box = node('input');
    box.type = 'checkbox';
    box.checked = !excluded.has(app.id);
    box.setAttribute('aria-label', app.title + ' 분석에 포함');
    box.addEventListener('change', () => {
      if (box.checked) excluded.delete(app.id);
      else excluded.add(app.id);
      render();
    });
    label.append(box, node('span', '#' + app.rank, 'rank'));
    const item = node('div', undefined, 'app-label');
    item.append(link(app.title + ' ↗', app.url), node('p', undefined, 'app-count'));
    entry.append(label, item);
    appList.append(entry);
  }
}

async function search(event, keepSelection = false) {
  event.preventDefault();
  const button = form.querySelector('button');
  if (button.disabled) return;
  const topic = byId('topic').value.trim();
  const days = Number(daysBox.value);
  if (!topic) return;
  button.disabled = true;
  daysBox.disabled = true;
  report.hidden = true;
  report.setAttribute('aria-busy', 'true');
  status.textContent = '최근 ' + days + '일 리뷰를 페이지별로 읽는 중입니다. 리뷰가 많으면 더 오래 걸릴 수 있습니다.';
  try {
    const response = await fetch('/api/search', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, days }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    const sameTopic = current?.topic === data.topic;
    current = data;
    if (!keepSelection || !sameTopic) excluded = new Set(data.apps.filter(app => !app.suggested).map(app => app.id));
    byId('report-title').textContent = data.topic + ' · 최근 ' + days + '일';
    const errors = data.apps.filter(app => app.error).length;
    status.textContent = data.apps.length
      ? (errors ? '일부 결과 · ' + errors + '개 앱은 수집을 완료하지 못했습니다. 횟수는 확보한 리뷰 기준입니다.' : '선택 기간에 Google Play가 반환한 공개 리뷰를 집계했습니다.')
      : '이 검색어로 찾은 앱이 없습니다. 다른 기능 키워드를 입력하세요.';
    setupApps();
    render();
    report.hidden = !data.apps.length;
  } catch (error) {
    status.textContent = error.message || '분석 중 오류가 발생했습니다.';
  } finally {
    button.disabled = false;
    daysBox.disabled = false;
    report.setAttribute('aria-busy', 'false');
  }
}
form.addEventListener('submit', search);
daysBox.addEventListener('change', event => { if (current) search(event, true); });
