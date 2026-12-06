import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { lookupCatalog } from './collect.js';

const port = Number(process.env.PORT || 4174);
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/analysis.js', ['analysis.js', 'text/javascript']],
  ['/styles.css', ['styles.css', 'text/css']],
]);
let busy = false;
const supportedDays = new Set([30, 90, 180, 365]);

function json(res, code, data) {
  res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  res.end(JSON.stringify(data));
}

async function readInput(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) return null;
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); } catch { return null; }
}

createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  const path = req.url.split('?')[0];
  if (req.method === 'GET' && assets.has(path)) {
    const [file, mime] = assets.get(path);
    try {
      const content = await readFile(new URL('./public/' + file, import.meta.url));
      res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' });
      return res.end(content);
    } catch {
      return json(res, 500, { error: '화면 파일을 읽을 수 없습니다.' });
    }
  }
  if (req.method !== 'POST' || path !== '/api/search') return json(res, 404, { error: '경로를 찾을 수 없습니다.' });
  const localHosts = ['127.0.0.1:' + port, 'localhost:' + port];
  if (!localHosts.includes(req.headers.host) || (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) {
    return json(res, 403, { error: '로컬 주소에서 직접 접속하세요.' });
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return json(res, 415, { error: 'JSON 요청이 필요합니다.' });
  const input = await readInput(req);
  const topic = typeof input?.topic === 'string' ? input.topic.trim().replace(/\s+/g, ' ') : '';
  if (!topic || topic.length > 100) return json(res, 400, { error: '검색어를 1~100자로 입력하세요.' });
  const days = input?.days ?? 90;
  if (!supportedDays.has(days)) return json(res, 400, { error: '지원하는 리뷰 기간을 선택하세요.' });
  if (busy) return json(res, 429, { error: '이전 검색이 진행 중입니다.' });
  const controller = new AbortController();
  res.once('close', () => { if (!res.writableEnded) controller.abort(); });
  busy = true;
  try {
    const catalog = await lookupCatalog(topic, days, controller.signal);
    return json(res, 200, catalog);
  } catch {
    if (controller.signal.aborted) return;
    return json(res, 502, { error: 'Google Play 검색에 실패했습니다. 잠시 후 다시 시도하세요.' });
  } finally {
    busy = false;
  }
}).listen(port, '127.0.0.1', () => console.log('Play Review Radar · http://127.0.0.1:' + port));
