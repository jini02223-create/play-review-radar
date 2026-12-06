const themes = [
  {
    id: 'ads', title: '광고가 작업을 가로막음',
    terms: /광고|워터마크|\bads?\b|advert|watermark/i,
    feature: '핵심 작업을 광고 없이 완료하는 흐름',
    acceptance: '새 사용자가 첫 작업을 끝내고 결과를 저장할 때까지 전면 광고를 보지 않는다.',
  },
  {
    id: 'billing', title: '구독·결제 과정이 불편함',
    terms: /구독|결제|환불|자동.?갱신|무료.?체험|유료|요금|가격|청구|subscription|charg(?:e|ed)|refund|paywall|billing|expensive/i,
    feature: '무료 범위와 갱신 조건을 결제 전에 공개',
    acceptance: '결제 시작 전 요금, 무료 범위, 자동 갱신일과 취소 경로를 한 화면에서 확인할 수 있다.',
  },
  {
    id: 'export', title: '저장·공유·내보내기 실패',
    terms: /저장|공유|내보내|다운로드|첨부|이메일|export|sav(?:e|ing)|shar(?:e|ing)|download/i,
    feature: '저장·공유 상태와 재시도',
    acceptance: '전송에 실패해도 편집 중인 결과가 남고, 성공 여부를 확인하거나 같은 결과를 다시 내보낼 수 있다.',
  },
  {
    id: 'recognition', title: '스캔·인식 결과나 촬영이 불안정함',
    terms: /스캔|촬영|카메라|\bocr\b|인식|초점|잘[려림]|보정|scan|camera|recognition/i,
    feature: '인식 결과 검토 및 수동 보정',
    acceptance: '자동 인식이나 촬영이 실패하면 수동 조작으로 전환하고, 결과를 확인·수정한 뒤 원본을 덮어쓰지 않고 저장할 수 있다.',
  },
  {
    id: 'editing', title: '편집·정리 기능이 부족함',
    terms: /편집|수정|폴더|정리|검색|정렬|페이지|회전|자르|복사|삭제|edit|folder|sort|crop|delet/i,
    feature: '결과를 저장한 뒤에도 편집·정리',
    acceptance: '저장한 항목을 다시 열어 수정하고 변경 사항을 미리 본 뒤 저장하거나 취소할 수 있다.',
  },
  {
    id: 'account', title: '로그인·가입 단계에서 막힘',
    terms: /로그인|로그아웃|회원.?가입|회원.?등록|회원.?탈퇴|계정|가입|인증|비밀번호|sign.?in|sign.?up|log.?in|password/i,
    feature: '가입 전 체험과 계정 복구',
    acceptance: '가입 없이 핵심 기능을 시도할 수 있고, 인증 실패 화면에서 원인과 다음 단계를 확인할 수 있다.',
  },
  {
    id: 'sync', title: '동기화·백업 중 데이터 문제가 생김',
    terms: /동기화|백업|복구|연동|데이터.{0,5}(사라|날아)|sync|backup|restore|data loss/i,
    feature: '동기화 상태와 복구 기능',
    acceptance: '네트워크가 끊긴 뒤에도 변경 사항이 유지되고, 동기화 실패를 확인해 재시도할 수 있다.',
  },
  {
    id: 'stability', title: '멈춤·종료·지연이 발생함',
    terms: /튕[기겨김겼]|멈[추춰춤췄]|갑자기.?종료|강제.?종료|느려|느림|느리|렉|로딩|crash|freez|froze|slow|lagg|loading/i,
    feature: '작업 자동 복구와 진행 상태',
    acceptance: '작업 도중 앱이 종료돼도 다시 열었을 때 마지막으로 저장된 단계에서 이어갈 수 있다.',
    selfSignals: true,
  },
  {
    id: 'language', title: '언어·번역·접근성 지원이 부족함',
    terms: /번역|한국어|한글|영어|언어|글[자씨].?크기|접근성|스크린.?리더|language|translation|accessibility|font size/i,
    feature: '현지 언어와 읽기 설정',
    acceptance: '한국어로 핵심 흐름을 완료하고 큰 글씨에서도 주요 조작과 문구가 잘리지 않는다.',
  },
  {
    id: 'navigation', title: '조작 흐름이나 설정이 불편함',
    terms: /설정|메뉴|버튼|화면|단계|조작|사용성|알림|위젯|위치|settings|menu|button|screen|notification|widget|user interface/i,
    feature: '자주 쓰는 조작을 찾기 쉽게 배치',
    acceptance: '처음 쓰는 사용자가 도움말 없이 핵심 작업 위치를 찾고 마칠 수 있다.',
  },
];

const complaint = /안[돼됨되됌뜸]|안\s*(먹|되|뜨|되나|나오|보이|올라|열리|받|찍히|잡히|넘어)|못\s*(하|찾|받|찍|쓰|열)|없[어음습네었다]|오류|버그|실패|불편|어렵|복잡|최악|너무.{0,10}(많|느|오래|비싸|심)|제발|계속|짜증|엉망|비싸|돈.{0,8}빠져|문제|불만|빼주세요|줄여주세요|바꿔주세요|고쳐|개선|추가|지원.{0,8}(되면|해주)|있으면|있었으면|으면 좋|부탁|환불|강제|걱정|(?:not|doesn.t|can.t|won.t)\s+(?:work|allow|sav|find|open|scan|export)|fail|error|annoy|too many|too expensive|cannot|please add|wish|missing|problem|terrible|intrusive/i;
const praise = /광고\s*(없이|없어서|없고|도 없어)|문제\s*(없이|없어서|없고|없습)|오류\s*없이|\bno ads\b|\bno issues\b/i;
const concept = /[\p{L}\p{N}]+/gu;
const aliases = { 스캔: ['스캔', '스캐너', 'scan'], 스캐너: ['스캔', '스캐너', 'scan'], 영수증: ['영수증', 'receipt'], 가계부: ['가계부', '지출', 'budget', 'expense'] };

export function relevantApp(topic, app) {
  const haystack = (app.title + ' ' + app.summary).normalize('NFKC').toLowerCase();
  const words = (topic.normalize('NFKC').toLowerCase().match(concept) ?? []).filter(word => word.length > 1);
  const rewardApp = /캐시백|앱테크|cashback|리워드/.test(app.title.toLowerCase());
  const wantsRewards = /캐시|적립|앱테크|보상|리워드|reward|cashback/.test(topic.toLowerCase());
  if (rewardApp && !wantsRewards) return false;
  return words.every(word => (Object.hasOwn(aliases, word) ? aliases[word] : [word]).some(term => haystack.includes(term)));
}

function issueSentences(text) {
  return text.split(/(?<=[.!?。！？])\s+|\r?\n|\s+하지만\s+/).map(sentence => sentence.trim()).filter(Boolean);
}

export function analyze(apps, excluded, days, now) {
  const since = now - days * 86_400_000;
  const selected = apps.filter(app => !excluded.has(app.id));
  const groups = new Map();
  const appCounts = new Map();
  let reviewCount = 0;

  for (const app of selected) {
    const reviews = app.reviews.filter(review => {
      const date = Date.parse(review.date);
      return review.text && date >= since && date <= now;
    });
    appCounts.set(app.id, reviews.length);
    reviewCount += reviews.length;
    for (const review of reviews) {
      const sentences = issueSentences(review.text);
      for (const theme of themes) {
        const evidence = sentences.find(sentence => {
          const withoutPraise = sentence.replace(praise, '');
          return theme.terms.test(withoutPraise) && (theme.selfSignals || complaint.test(withoutPraise));
        });
        if (!evidence) continue;
        if (!groups.has(theme.id)) groups.set(theme.id, { ...theme, items: new Map(), mentions: 0 });
        const group = groups.get(theme.id);
        group.mentions++;
        if (!group.items.has(app.id)) group.items.set(app.id, []);
        group.items.get(app.id).push({
          app: app.title, rank: app.rank, score: review.score, text: evidence.slice(0, 220),
          date: review.date, url: review.url,
        });
      }
    }
  }

  const issues = [...groups.values()].map(({ id, title, feature, acceptance, items, mentions }) => ({
    id, title, feature, acceptance, appCount: items.size, mentions,
    evidence: [...items.values()].map(list => list.sort((a, b) => b.date.localeCompare(a.date))[0])
      .sort((a, b) => b.date.localeCompare(a.date)),
  })).sort((a, b) => b.appCount - a.appCount || b.mentions - a.mentions || a.title.localeCompare(b.title, 'ko'));
  return {
    selected: selected.length, reviewedApps: [...appCounts.values()].filter(Boolean).length, reviewCount, appCounts,
    repeated: issues.filter(issue => issue.appCount >= 2),
    single: issues.filter(issue => issue.appCount === 1),
  };
}
