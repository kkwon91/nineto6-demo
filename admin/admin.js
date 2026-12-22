// 워킹마스터 관리자 데모 — 사이트와 같은 localStorage 키(wm.admin.v1)를 써서 품절·공지·문구가 사이트에 바로 보인다.
(function () {
  var KEY = 'wm.admin.v1';
  var P = window.WM_PRODUCTS, RULES = window.WM_RULES || [];
  var SHOE_KEYS = ['사이즈', '발볼', '무게', '굽 높이', '겉감(갑피)', '실리콘 적용 부위', '밑창', '세탁'];
  var INSOLE_KEYS = ['구조', '추천 신발', '두께', '길이 재단', '사이즈'];
  var load = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  var save = function (s) { localStorage.setItem(KEY, JSON.stringify(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
  var now = function () { var d = new Date(); return d.toISOString().slice(0, 10) + ' ' + d.toTimeString().slice(0, 5); };
  function log(what, before, after) { var s = load(); s.log = s.log || []; s.log.unshift({ t: now(), who: 'wm(데모)', what: what, before: before, after: after }); save(s); }
  function lint(text) {
    var hits = [];
    RULES.forEach(function (r) { r.patterns.forEach(function (p) { var m = String(text).match(new RegExp(p)); if (m) hits.push({ rule: r.rule, word: m[0], hint: r.hint }); }); });
    return hits;
  }
  function model(key) { return P.models.filter(function (m) { return m.key === key; })[0]; }
  function eff(m, field) { var ed = load().edits || {}; var k = m.key + '.' + field; return ed[k] != null ? ed[k] : field.indexOf('spec.') === 0 ? (m.spec || {})[field.slice(5)] || '확인 필요' : m[field]; }
  function ask(msg) { return new Promise(function (res) { var d = document.getElementById('dlg'); document.getElementById('dlgMsg').textContent = msg; d.hidden = false; document.getElementById('dlgYes').onclick = function () { d.hidden = true; res(true); }; document.getElementById('dlgNo').onclick = function () { d.hidden = true; res(false); }; }); }

  // ---- 로그인(데모) ----
  var app = document.getElementById('app'), login = document.getElementById('login');
  function enter() { login.hidden = true; app.hidden = false; route(); }
  if (sessionStorage.getItem('wm.login') === '1') setTimeout(enter, 0); // V(아래) 준비 뒤에
  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id.value === 'wm' && f.pw.value === 'demo1234') { sessionStorage.setItem('wm.login', '1'); enter(); } else document.getElementById('loginErr').hidden = false;
  });
  document.getElementById('logout').onclick = function () { sessionStorage.removeItem('wm.login'); location.reload(); };
  window.addEventListener('hashchange', route);

  var V = document.getElementById('view');
  function route() {
    var h = (location.hash || '#home').slice(1).split('/');
    document.querySelectorAll('#menu a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-v') === h[0]); });
    var R = { home: home, orders: orders, returns: returns, stock: stock, products: products, soldout: soldout, notice: notice, inbox: inbox, member: member, ready: ready, monitor: monitor, log: logView };
    R[h[0]] ? R[h[0]](h[1], h[2]) : home();
    window.scrollTo(0, 0);
  }

  function tbdCount() { var n = 0; P.models.forEach(function (m) { if (!m.spec) return; Object.keys(m.spec).forEach(function (k) { if (eff(m, 'spec.' + k) === '확인 필요') n++; }); }); return n; }
  function home() {
    var s = load(); var so = s.soldout || {}; var soN = Object.keys(so).reduce(function (a, k) { return a + so[k].length; }, 0);
    var inq = inquiries().filter(function (q) { return q.status === '새 문의'; }).length;
    var nOrd = orderList().filter(function (o) { return o.status === '결제 완료'; }).length, nRet = retList().filter(function (r) { return r.status !== '완료' && r.status !== '환불 완료'; }).length;
    var todo = nOrd ? '새 주문 ' + nOrd + '건을 발주 확인해 주세요(예시 주문 포함).' : nRet ? '교환·반품 ' + nRet + '건이 진행 중입니다.' : inq ? '새 문의 ' + inq + '건에 답해 주세요.' : tbdCount() ? '상품 쪽 ‘확인 필요’ 칸 ' + tbdCount() + '개를 채워 주세요(사이즈·무게·세탁 등).' : '할 일 없음';
    var clicks = s.clicks || {};
    V.innerHTML = '<h2>지금 하실 일</h2><p class="todo">' + esc(todo) + '</p>' +
      '<div class="nums"><div><b>' + nOrd + '</b>새 주문<span class="chip">예시</span></div><div><b>' + nRet + '</b>교환·반품 진행</div><div><b>' + P.models.length + '</b>모델(색 ' + P.models.reduce(function (a, m) { return a + m.colors.length; }, 0) + ')</div><div><b>' + soN + '</b>품절 색</div><div><b>' + inq + '</b>새 문의<span class="chip">예시</span></div><div><b>' + tbdCount() + '</b>‘확인 필요’ 칸</div></div>' +
      '<h3>상품별 ‘공식몰에서 주문’ 누름</h3><p class="small">이 브라우저에서 누른 횟수만 셉니다(데모). 운영판은 방문 기록 서버가 셉니다.</p>' +
      '<table><thead><tr><th>모델</th><th>종류</th><th class="num">누름</th></tr></thead><tbody>' +
      P.models.map(function (m) { return '<tr><td>' + esc(m.name) + '</td><td>' + m.kind + '</td><td class="num">' + (clicks[m.key] || 0) + '</td></tr>'; }).join('') + '</tbody></table>';
  }

  function products(key) {
    if (key) return editProduct(key);
    V.innerHTML = '<h2>상품</h2><p class="small">사이트의 상품 목록·상품 페이지·검색과 AI 가 읽는 상품 정보(Product)가 모두 이 표에서 나옵니다. 저장하면 다음 빌드에 반영됩니다(데모는 이 브라우저 화면에만). 가격은 자사몰 판매가와 같게 둡니다.</p>' +
      '<div class="row-act" style="margin:0 0 14px"><button type="button" id="newP">새 상품 등록</button></div>' +
      '<table><thead><tr><th>순서</th><th>이름</th><th>종류</th><th class="num">가격</th><th class="num">색</th><th>글자 상세</th><th></th></tr></thead><tbody>' +
      P.models.map(function (m) {
        var t = m.spec ? Object.keys(m.spec).filter(function (k) { return eff(m, 'spec.' + k) === '확인 필요'; }).length : null;
        return '<tr><td>' + m.order + '</td><td>' + esc(m.name) + '</td><td>' + m.kind + '</td><td class="num">' + won(m.price) + '</td><td class="num">' + m.colors.length + '</td><td>' + (m.page ? '있음 · 확인 필요 ' + t + '칸' : '아직 없음') + '</td><td><a href="#products/' + m.key + '">고치기</a></td></tr>';
      }).join('') + '</tbody></table>';
    document.getElementById('newP').onclick = function () { location.hash = '#products/new'; };
  }

  function editProduct(key) {
    var isNew = key === 'new';
    var m = isNew ? { key: 'new', name: '', kind: '신발', price: '', line: '', colors: [{ name: '', mall_url: '', soldout: false }], spec: {}, order: P.models.length + 1, old_line: '' } : model(key);
    var keys = Object.keys(m.spec || {}).length ? Object.keys(m.spec) : (m.kind === '깔창' ? INSOLE_KEYS : SHOE_KEYS); // 사이트 표 칸과 같은 이름(products.json spec)
    var so = (load().soldout || {})[m.key] || [];
    V.innerHTML = '<h2>' + (isNew ? '새 상품 등록' : esc(m.name) + ' 고치기') + '</h2><div id="msg"></div>' +
      '<form id="pf"><fieldset><legend>기본</legend><div class="form">' +
      '<label>상품 이름<input name="name" value="' + esc(m.name) + '" required></label>' +
      '<label>종류<select name="kind"><option' + (m.kind === '신발' ? ' selected' : '') + '>신발</option><option' + (m.kind === '깔창' ? ' selected' : '') + '>깔창</option></select></label>' +
      '<label>판매가(원, 자사몰과 같게)<input name="price" type="number" min="0" step="100" value="' + esc(m.price) + '" required></label>' +
      '<label>노출 순서<input name="order" type="number" min="1" value="' + esc(m.order) + '"></label>' +
      '<label class="full">한 줄 소개(상품 카드·상품 쪽 첫 문단·검색 설명에 같이 쓰임)<textarea name="line" maxlength="120">' + esc(isNew ? '' : eff(m, 'line')) + '</textarea></label>' +
      (m.old_line ? '<p class="small full">자사몰 원래 문구: ' + esc(m.old_line) + '</p>' : '') +
      '</div></fieldset>' +
      '<fieldset><legend>한눈에 표 — 칸마다 따로 입력</legend><p class="small">모르는 칸은 ‘확인 필요’으로 두면 사이트에도 그대로 보입니다. 지어 쓰지 않습니다.</p><div class="form">' +
      keys.map(function (k) { return '<label>' + k + '<input name="spec:' + k + '" value="' + esc(isNew ? '확인 필요' : eff(m, 'spec.' + k) || '확인 필요') + '"></label>'; }).join('') +
      '</div></fieldset>' +
      '<fieldset><legend>색과 카페24 상품 링크</legend><p class="small">‘공식몰에서 주문’ 버튼이 색마다 이 주소로 갑니다. walking-master.com 상품 주소만 받습니다.</p>' +
      '<table class="colors-ed"><thead><tr><th>색</th><th>카페24 상품 주소</th><th>품절</th></tr></thead><tbody id="crow">' +
      m.colors.map(function (c, i) { return colorRow(c, i, so.indexOf(c.name) >= 0); }).join('') + '</tbody></table>' +
      '<p><button type="button" class="ghost" id="addC">색 더하기</button></p></fieldset>' +
      '<fieldset><legend>사진</legend><p class="small">올린 사진은 긴 변 1600px 로 줄이고 촬영 정보(EXIF·위치)를 지운 뒤 저장합니다. 상품마다 같은 비율(정사각)로 맞춥니다.</p><input type="file" accept="image/jpeg,image/png,image/webp" id="ph"><p class="small" id="phMsg"></p></fieldset>' +
      '<div class="row-act"><button type="submit">저장</button><a href="#products">목록으로</a><span class="small">운영판: 저장하면 사이트를 다시 만들어 화면과 상품 정보(JSON-LD)가 같이 바뀝니다.</span></div></form>';
    document.getElementById('addC').onclick = function () { var tb = document.getElementById('crow'); tb.insertAdjacentHTML('beforeend', colorRow({ name: '', mall_url: '' }, tb.children.length, false)); };
    document.getElementById('ph').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return; var img = new Image(); img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.width, img.height)); var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var kb = Math.round(c.toDataURL('image/jpeg', 0.8).length * 0.75 / 1024);
        document.getElementById('phMsg').textContent = '줄인 크기 ' + c.width + '×' + c.height + ', 약 ' + kb + 'KB. ' + (Math.abs(img.width - img.height) > 4 ? '정사각이 아닙니다 — 상품 사진은 정사각으로 맞춰 주세요.' : '정사각 확인.') + ' (데모라 저장하지 않습니다)';
      }; img.src = URL.createObjectURL(f);
    };
    document.getElementById('pf').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target; var msg = document.getElementById('msg');
      var texts = [f.name.value, f.line.value].concat(keys.map(function (k) { return f['spec:' + k].value; }));
      var hits = []; texts.forEach(function (t) { hits = hits.concat(lint(t)); });
      var urls = Array.prototype.map.call(document.querySelectorAll('#crow tr'), function (tr) { return { name: tr.querySelector('[name=cname]').value.trim(), url: tr.querySelector('[name=curl]').value.trim(), so: tr.querySelector('[name=cso]').checked }; }).filter(function (c) { return c.name; });
      var badUrl = urls.filter(function (c) { return !/^https:\/\/walking-master\.com\/product\//.test(c.url); });
      if (hits.length || badUrl.length) {
        msg.innerHTML = '<div class="warn"><b>저장하지 않았습니다.</b><br>' + hits.map(function (h) { return '‘' + esc(h.word) + '’ — ' + esc(h.rule) + '. ' + esc(h.hint); }).join('<br>') + (badUrl.length ? (hits.length ? '<br>' : '') + '색 ' + badUrl.map(function (c) { return esc(c.name); }).join(', ') + ': walking-master.com 상품 주소가 아닙니다.' : '') + '</div>';
        window.scrollTo(0, 0); return;
      }
      if (isNew) { msg.innerHTML = '<div class="ok">새 상품 칸 점검을 통과했습니다. 데모에서는 사이트에 더하지 않고, 운영판에서는 저장 → 다시 빌드로 목록에 들어갑니다.</div>'; log('새 상품 등록(점검 통과): ' + f.name.value, '', f.line.value); window.scrollTo(0, 0); return; }
      var s = load(); s.edits = s.edits || {}; s.soldout = s.soldout || {}; var changed = [];
      var setE = function (field, v) { var before = eff(m, field); if (String(before) !== String(v)) { s.edits[m.key + '.' + field] = v; changed.push([field, before, v]); } };
      setE('line', f.line.value.trim()); keys.forEach(function (k) { setE('spec.' + k, f['spec:' + k].value.trim() || '확인 필요'); });
      var beforeSo = (s.soldout[m.key] || []).join(', '); s.soldout[m.key] = urls.filter(function (c) { return c.so; }).map(function (c) { return c.name; });
      if (beforeSo !== s.soldout[m.key].join(', ')) changed.push(['품절', beforeSo || '없음', s.soldout[m.key].join(', ') || '없음']);
      if (String(f.price.value) !== String(m.price)) changed.push(['가격(데모는 기록만)', won(m.price), won(f.price.value)]);
      save(s); changed.forEach(function (c) { log(m.name + ' · ' + c[0], c[1], c[2]); });
      msg.innerHTML = '<div class="ok">저장했습니다(' + changed.length + '곳). <a href="../products/' + (m.page ? m.key + '/' : '') + '" target="_blank" rel="noopener">사이트에서 보기</a></div>'; window.scrollTo(0, 0);
    });
  }
  function colorRow(c, i, so) { return '<tr><td><input name="cname" value="' + esc(c.name) + '" aria-label="색 이름"></td><td><input name="curl" type="url" value="' + esc(c.mall_url) + '" aria-label="카페24 상품 주소" placeholder="https://walking-master.com/product/..."></td><td><input name="cso" type="checkbox"' + (so ? ' checked' : '') + ' aria-label="품절"></td></tr>'; }

  function soldout() {
    var s = load(); var so = s.soldout || {};
    V.innerHTML = '<h2>품절</h2><p class="small">색 하나를 끄면 상품 목록에 ‘일부 색 품절’, 상품 페이지 색 목록에 ‘품절’이 붙고, 검색과 AI 가 읽는 재고 값(OutOfStock)도 같이 바뀝니다.</p>' +
      '<table><thead><tr><th>모델</th><th>색(누르면 품절 켜기/끄기)</th></tr></thead><tbody>' +
      P.models.map(function (m) { return '<tr><td>' + esc(m.name) + '</td><td>' + m.colors.map(function (c) { var on = (so[m.key] || []).indexOf(c.name) >= 0; return '<label style="display:inline-flex;gap:6px;margin:0 14px 6px 0;font-weight:400"><input type="checkbox" style="width:auto" data-k="' + m.key + '" data-c="' + esc(c.name) + '"' + (on ? ' checked' : '') + '>' + esc(c.name) + '</label>'; }).join('') + '</td></tr>'; }).join('') + '</tbody></table>';
    V.querySelectorAll('input[data-k]').forEach(function (cb) {
      cb.onchange = function () { var s = load(); s.soldout = s.soldout || {}; var k = cb.getAttribute('data-k'), c = cb.getAttribute('data-c'); var l = s.soldout[k] || []; l = l.filter(function (x) { return x !== c; }); if (cb.checked) l.push(c); s.soldout[k] = l; save(s); log(model(k).name + ' ' + c + ' 품절', cb.checked ? '판매 중' : '품절', cb.checked ? '품절' : '판매 중'); };
    });
  }

  function notice() {
    var n = load().notice || { text: '', from: '', to: '' };
    V.innerHTML = '<h2>공지</h2><p class="small">기간을 넣으면 그 기간에만 사이트 맨 위에 한 줄로 뜹니다(예: 연휴 배송 쉬는 날). 날짜·시각으로 담담하게 씁니다.</p><div id="msg"></div>' +
      '<form id="nf"><div class="form"><label class="full">공지 문구<input name="text" maxlength="80" value="' + esc(n.text) + '" placeholder="예: 12월 31일(목)~1월 1일(금)은 출고하지 않습니다. 1월 2일부터 차례로 보냅니다."></label>' +
      '<label>시작일<input name="from" type="date" value="' + esc(n.from) + '"></label><label>끝나는 날<input name="to" type="date" value="' + esc(n.to) + '"></label></div>' +
      '<div class="row-act"><button type="submit">저장</button><button type="button" class="ghost" id="nOff">공지 내리기</button></div></form>';
    document.getElementById('nf').onsubmit = function (e) {
      e.preventDefault(); var f = e.target; var hits = lint(f.text.value);
      if (hits.length) { document.getElementById('msg').innerHTML = '<div class="warn"><b>저장하지 않았습니다.</b><br>' + hits.map(function (h) { return '‘' + esc(h.word) + '’ — ' + esc(h.hint); }).join('<br>') + '</div>'; return; }
      var s = load(); var before = (s.notice || {}).text || '없음'; s.notice = { text: f.text.value.trim(), from: f.from.value, to: f.to.value }; save(s); log('공지', before, s.notice.text + ' (' + (s.notice.from || '오늘') + '~' + (s.notice.to || '계속') + ')');
      document.getElementById('msg').innerHTML = '<div class="ok">저장했습니다. <a href="../" target="_blank" rel="noopener">사이트에서 보기</a></div>';
    };
    document.getElementById('nOff').onclick = function () { ask('공지를 내릴까요?').then(function (y) { if (!y) return; var s = load(); var b = (s.notice || {}).text || '없음'; delete s.notice; save(s); log('공지 내림', b, '없음'); notice(); }); };
  }

  function inquiries() {
    var s = load(); if (!s.inbox) { s.inbox = [
      { id: 1, at: '2026-12-14 10:12', who: '예시 문의자 A', topic: '회사 단체 구매', body: '직원 30명 정도 근무화로 맞추려고 합니다. 사이즈별로 나눠 주문할 수 있는지 궁금합니다.', status: '새 문의', memo: '', example: true },
      { id: 2, at: '2026-12-13 16:40', who: '예시 문의자 B', topic: '사이즈 교환', body: 'Original 2.0 을 받았는데 조금 큽니다. 한 치수 작은 걸로 바꿀 수 있나요?', status: '연락함', memo: '7일 안, 교환 주소 안내함', example: true },
      { id: 3, at: '2026-12-12 09:05', who: '예시 문의자 C', topic: '해외 배송', body: '독일로 보내 주실 수 있나요?', status: '완료', memo: '자사몰 World Shipping 안내', example: true }]; save(s); }
    return load().inbox;
  }
  function inbox() {
    var list = inquiries(); var ST = ['새 문의', '연락함', '완료', '취소'];
    V.innerHTML = '<h2>문의함 <span class="chip">예시 데이터</span></h2><p class="small">단체·회사 주문 같은 문의를 모읍니다. 데모의 세 건은 예시입니다. 실제 접수는 운영 서버를 연결한 뒤 시작하고, 개인 연락처는 이 화면에서만 봅니다.</p>' +
      list.map(function (q) { return '<div class="inq"><div><b>' + esc(q.topic) + '</b> · ' + esc(q.who) + ' · <span class="small">' + q.at + '</span><p>' + esc(q.body) + '</p></div><div><label>상태<select data-id="' + q.id + '">' + ST.map(function (x) { return '<option' + (x === q.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label><label>메모<input data-memo="' + q.id + '" value="' + esc(q.memo) + '"></label></div></div>'; }).join('');
    V.querySelectorAll('select[data-id]').forEach(function (sel) { sel.onchange = function () { var s = load(); var q = s.inbox.filter(function (x) { return x.id == sel.getAttribute('data-id'); })[0]; var b = q.status; q.status = sel.value; save(s); log('문의 ' + q.id + ' 상태', b, q.status); }; });
    V.querySelectorAll('input[data-memo]').forEach(function (inp) { inp.onchange = function () { var s = load(); var q = s.inbox.filter(function (x) { return x.id == inp.getAttribute('data-memo'); })[0]; var b = q.memo; q.memo = inp.value; save(s); log('문의 ' + q.id + ' 메모', b || '없음', q.memo); }; });
  }

  // ---- 회원·로그인·주문 연결 (12-16) ----
  // 지금(길 1): 회원·적립금·주문·결제는 카페24 공식몰. 이 사이트는 로그인 화면으로 잇기만 한다.
  // 길 3(우리 몰에서 결제)로 바꿀 때 켤 로그인과, 키를 받는 사람(사용자·고객)을 한 화면에 둔다. 키 값은 이 화면에 적지 않는다.
  var LOGINS = [
    { k: 'kakao', name: '카카오', now: '공식몰 로그인 화면에 있음(카카오싱크)', own: '카카오 디벨로퍼스 앱 + 비즈 앱 전환(사업자). 이메일은 전환만으로, 이름·휴대폰은 비즈니스 정보 심사·개인정보 항목 심사', get: '회원번호, 닉네임, 이메일 / 심사 뒤 이름·휴대폰', pick: true },
    { k: 'naver', name: '네이버', now: '공식몰 로그인 화면에 있음', own: '네이버 개발자센터 애플리케이션 등록(서비스 주소) → 실제 적용 전 검수 요청', get: '회원 식별값, 이름, 이메일, 휴대폰 등 고른 항목', pick: true },
    { k: 'apple', name: '애플', now: '공식몰 로그인 화면에 없음', own: 'Apple Developer Program(연 99달러) 가입 뒤 웹용 설정', get: '식별값, 이메일(가린 주소일 수 있음), 이름', pick: false },
    { k: 'google', name: '구글', now: '공식몰 로그인 화면에 없음', own: '구글 클라우드 OAuth 동의 화면·클라이언트 등록', get: '식별값, 이메일, 이름', pick: false },
    { k: 'toss', name: '토스', now: '없음', own: '공개된 토스 로그인 문서는 토스 앱 안 미니앱(앱인토스)용. 일반 웹사이트용은 확인 필요', get: '—', pick: false }
  ];
  var PATHS = [
    { k: 'p1', name: '길 1 · 지금', d: '고르는 화면은 이 사이트, 로그인·결제·배송·적립금은 공식몰(카페24). 로그인 버튼은 공식몰 로그인 화면으로 이어짐' },
    { k: 'p2', name: '길 2', d: '이 사이트에서 사이즈까지 고르고 카페24 장바구니로 바로. 로그인·적립금은 여전히 카페24(카페24 앱 설치 필요)' },
    { k: 'p3', name: '길 3 · 준비 중(12-21)', d: '이 사이트에서 로그인·주문·결제. 카페24 회원·적립금을 옮기려면 개인정보 이전 고지·동의. 새 계약' }
  ];
  function member() {
    var s = load(); var on = s.logins || {}; LOGINS.forEach(function (l) { if (on[l.k] == null) on[l.k] = l.pick; });
    var path = s.orderPath || 'p3';
    V.innerHTML = '<h2>회원·로그인</h2><p class="small">회원 정보·적립금·주문은 지금 공식몰(카페24)에 있습니다. 이 화면은 어디서 로그인·결제하는지와, 우리 몰로 옮길 때 켤 간편 로그인을 정리합니다. 키·비밀값은 여기에 적지 않습니다.</p>' +
      memberTable() + '<h3>주문·결제를 어디서</h3><div class="paths">' + PATHS.map(function (x) { return '<label class="path"><input type="radio" name="op" value="' + x.k + '"' + (x.k === path ? ' checked' : '') + '><span><b>' + x.name + '</b><br>' + esc(x.d) + '</span></label>'; }).join('') + '</div>' +
      '<p class="small">' + (path === 'p3' ? '우리 몰에서 결제하는 쪽으로 준비합니다. 결제 계약이 끝나기 전까지 사이트의 ‘로그인’·‘주문’ 버튼은 공식몰로 갑니다. 할 일은 ‘결제 준비’ 메뉴에 있습니다.' : path === 'p1' ? '지금 사이트의 ‘로그인’ 쪽은 공식몰 로그인 화면으로 갑니다.' : '데모라 고르기만 기록합니다. 운영에서는 이 선택에 맞춰 로그인·주문 버튼이 바뀝니다.') + '</p>' +
      '<h3>간편 로그인</h3><table><thead><tr><th>켬</th><th>로그인</th><th>지금 공식몰</th><th>우리 몰에 붙이려면</th><th>받는 정보</th></tr></thead><tbody>' +
      LOGINS.map(function (l) { return '<tr><td><input type="checkbox" style="width:auto" data-l="' + l.k + '"' + (on[l.k] ? ' checked' : '') + ' aria-label="' + l.name + ' 켜기"></td><td><b>' + l.name + '</b></td><td>' + esc(l.now) + '</td><td>' + esc(l.own) + '</td><td>' + esc(l.get) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<p class="small">제안: 카카오·네이버 둘(지금 공식몰과 같음). 카카오·네이버 회원번호는 앱마다 다르게 나와, 공식몰에서 쓰던 회원을 알아보려면 같은 앱을 이어 써야 합니다(확인 필요).</p>' +
      '<h3>키를 받을 사람</h3><table><thead><tr><th>할 일</th><th>누가</th><th>상태</th></tr></thead><tbody>' +
      [['카카오 디벨로퍼스 앱·비즈 앱 전환·동의항목 심사', '고객(사업자 이름)'], ['카카오톡 채널 연결(카카오싱크·알림톡)', '고객'], ['네이버 개발자센터 애플리케이션·검수', '고객'], ['결제(PG)·네이버페이·카카오페이 가맹', '고객(길 3일 때만)'], ['카페24 앱 설치 허락', '고객(길 2일 때만)']].map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>아직</td></tr>'; }).join('') + '</tbody></table>';
    V.querySelectorAll('input[name=op]').forEach(function (r) { r.onchange = function () { var s = load(); var b = (PATHS.filter(function (x) { return x.k === (s.orderPath || 'p1'); })[0] || {}).name; s.orderPath = r.value; save(s); log('주문·결제 길', b, PATHS.filter(function (x) { return x.k === r.value; })[0].name); member(); }; });
    V.querySelectorAll('input[data-l]').forEach(function (cb) { cb.onchange = function () { var s = load(); s.logins = s.logins || {}; var k = cb.getAttribute('data-l'); s.logins[k] = cb.checked; save(s); log('간편 로그인 ' + LOGINS.filter(function (l) { return l.k === k; })[0].name, cb.checked ? '끔' : '켬', cb.checked ? '켬' : '끔'); }; });
  }

  function logView() {
    var l = load().log || [];
    V.innerHTML = '<h2>변경 기록</h2><p class="small">누가 언제 무엇을 바꿨는지 남깁니다. 문구는 되돌릴 수 있습니다.</p>' +
      (l.length ? '<table><thead><tr><th>언제</th><th>누가</th><th>무엇</th><th>전</th><th>후</th></tr></thead><tbody>' + l.map(function (x) { return '<tr><td>' + x.t + '</td><td>' + esc(x.who) + '</td><td>' + esc(x.what) + '</td><td>' + esc(x.before) + '</td><td>' + esc(x.after) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>아직 바뀐 것이 없습니다.</p>') +
      '<p style="margin-top:20px"><button type="button" class="ghost" id="reset">데모 처음 상태로</button></p>';
    document.getElementById('reset').onclick = function () { ask('품절·공지·문구·기록을 모두 지우고 처음 상태로 돌릴까요?').then(function (y) { if (y) { localStorage.removeItem(KEY); logView(); } }); };
  }

  // ==== 우리 몰 주문(길 3) 관리자 — 12-21 시작 ====
  // 결제(PG·네이버페이)가 열리기 전에 만들 수 있는 것부터: 주문 처리 흐름, 색×사이즈 재고, 교환·반품, 고객 명의 준비 목록.
  // 데모는 예시 주문으로 흐름만 보여 준다. 운영판은 결제 승인·네이버페이 주문 API 로 주문이 들어온다.
  var SITE = window.WM_SITE || {};
  var SHIP_FEE = SITE.ship_fee || 3000, FREE_OVER = SITE.ship_free_over || 60000, RET_DAYS = SITE.return_days || 7, RET_FEE = SITE.return_fee || 2500;
  var today = function () { return new Date().toISOString().slice(0, 10); };
  var CH = { card: '카드·간편결제', naverpay: '네이버페이' };
  function sizes(m) {
    var t = String(eff(m, 'spec.사이즈') || ''); var r = t.match(/(\d{3})~(\d{3})/); if (!r) return [];
    var a = +r[1], b = +r[2], out = [], x;
    if (/두 사이즈씩/.test(t)) { for (x = a; x < b; x += 10) out.push(x + '~' + (x + 5)); } else { for (x = a; x <= b; x += 5) out.push(String(x)); }
    return out;
  }
  var skey = function (k, c, z) { return k + '|' + c + '|' + z; };
  function stockGet(s, k, c, z) { var v = (s.stock || {})[skey(k, c, z)]; return v == null ? null : v; }
  function stockAdd(s, k, c, z, d, why) {
    s.stock = s.stock || {}; var id = skey(k, c, z); if (s.stock[id] == null) return false; // 재고를 넣지 않은 칸은 세지 않는다
    var b = s.stock[id]; s.stock[id] = Math.max(0, b + d);
    s.log = s.log || []; s.log.unshift({ t: now(), who: 'wm(데모)', what: '재고 ' + model(k).name + ' ' + c + ' ' + z + ' (' + why + ')', before: b, after: s.stock[id] });
    syncSoldout(s, k, c); return true;
  }
  function syncSoldout(s, k, c) { // 그 색의 넣은 칸이 모두 0 이면 품절, 하나라도 남으면 판매 중
    var m = model(k); var vals = sizes(m).map(function (z) { return stockGet(s, k, c, z); }).filter(function (v) { return v != null; });
    if (!vals.length) return; s.soldout = s.soldout || {}; var l = (s.soldout[k] || []).filter(function (x) { return x !== c; });
    if (vals.every(function (v) { return v === 0; })) l.push(c); s.soldout[k] = l;
  }
  function itemName(it) { return model(it.key).name + ' · ' + it.color + ' · ' + it.size + (/~/.test(it.size) ? '' : 'mm'); }
  function sumOrder(items) { var g = items.reduce(function (a, i) { return a + i.price * i.qty; }, 0); return { goods: g, ship: g >= FREE_OVER ? 0 : SHIP_FEE, total: g + (g >= FREE_OVER ? 0 : SHIP_FEE) }; }

  // ---- 주문 ----
  var OST = ['결제 완료', '발주 확인', '발송', '배송 완료'];
  function orderList() {
    var s = load(); if (s.orderSeed !== 1) {
      s.orderSeed = 1;
      var mk = function (no, at, ch, buyer, ship, items, status, hist) { var t = sumOrder(items); return { no: no, at: at, channel: ch, buyer: buyer, ship: ship, items: items, goods: t.goods, shipFee: t.ship, amount: t.total, status: status, hist: hist, example: true }; };
      s.orders = (s.orders || []).filter(function (o) { return !o.example; }).concat([
        mk('NTS20270105-003', '2027-01-05 10:42', 'card', { name: '김○○', phone: '010-****-3318', email: '' }, { name: '김○○', phone: '010-****-3318', zip: '*****', addr: '서울 마포구 ○○로', addr2: '', memo: '문 앞에 놓아 주세요', courier: '', invoice: '' },
          [{ key: 'original-2-0', color: 'Black', size: '250', qty: 1, price: 159000 }], '결제 완료', [{ t: '2027-01-05 10:42', what: '카드 결제 완료' }]),
        mk('NTS20270105-002', '2027-01-05 09:15', 'naverpay', { name: '이○○(네이버페이)', phone: '', email: '' }, { name: '이○○', phone: '010-****-7702', zip: '*****', addr: '경기 성남시 ○○구', addr2: '', memo: '', courier: '', invoice: '' },
          [{ key: 'honeycomb-1-0', color: 'Black', size: '240~245', qty: 2, price: 22800 }], '결제 완료', [{ t: '2027-01-05 09:15', what: '네이버페이 결제 완료' }]),
        mk('NTS20270104-007', '2027-01-04 18:03', 'card', { name: '박○○', phone: '010-****-1190', email: '' }, { name: '박○○', phone: '010-****-1190', zip: '*****', addr: '부산 해운대구 ○○로', addr2: '', memo: '', courier: '', invoice: '' },
          [{ key: 'dial-3-0', color: 'Gray', size: '265', qty: 1, price: 259000 }, { key: 'insert', color: 'Black', size: '260~265', qty: 1, price: 29800 }], '발주 확인', [{ t: '2027-01-04 18:03', what: '카드 결제 완료' }, { t: '2027-01-05 08:40', what: '발주 확인' }]),
        mk('NTS20261228-011', '2026-12-28 14:20', 'card', { name: '최○○', phone: '010-****-5521', email: '' }, { name: '최○○', phone: '010-****-5521', zip: '*****', addr: '대구 수성구 ○○로', addr2: '', memo: '', courier: '계약 택배사', invoice: '000000000000' },
          [{ key: 'original-1-0', color: 'Beige', size: '240', qty: 1, price: 109000 }], '배송 완료', [{ t: '2026-12-28 14:20', what: '카드 결제 완료' }, { t: '2026-12-29 09:00', what: '발주 확인' }, { t: '2026-12-29 16:10', what: '발송' }, { t: '2026-12-31 11:00', what: '배송 완료' }])
      ]); save(s);
    }
    return load().orders;
  }
  function orders(no) {
    var list = orderList(); if (no) return orderOne(no);
    var c = function (st) { return list.filter(function (o) { return o.status === st; }).length; };
    V.innerHTML = '<h2>주문 <span class="small">우리 몰 결제 미리보기</span></h2><p class="small">이 사이트 주문서(카드·간편결제)와 네이버페이로 들어온 주문입니다. 결제 계약(PG·네이버페이)이 끝나면 결제 승인과 네이버페이 주문 관리 API 로 주문이 들어오고, 발주 확인·발송 처리를 네이버페이에도 같이 보냅니다. <span class="chip">예시</span> 표시는 흐름을 보여 드리려고 넣은 주문입니다.</p>' +
      '<div class="kpis"><div><b>' + c('결제 완료') + '</b>새 주문(발주 확인 전)</div><div><b>' + c('발주 확인') + '</b>송장 넣을 주문</div><div><b>' + c('발송') + '</b>배송 중</div></div>' +
      '<p class="row-act"><a href="#orders/print">발주 확인한 주문 출고 목록(인쇄)</a><button type="button" class="ghost" id="ocsv">표 파일(CSV)로 받기</button></p>' +
      '<div style="overflow-x:auto"><table style="min-width:760px"><thead><tr><th>주문번호</th><th>언제</th><th>결제</th><th>주문하는 분</th><th>상품</th><th class="num">금액</th><th>상태</th></tr></thead><tbody>' +
      list.map(function (o) { return '<tr><td><a href="#orders/' + esc(o.no) + '">' + esc(o.no) + '</a>' + (o.example ? ' <span class="chip">예시</span>' : '') + '</td><td class="small">' + esc(o.at) + '</td><td>' + CH[o.channel] + '</td><td>' + esc(o.buyer.name) + '</td><td class="small">' + o.items.map(function (i) { return esc(itemName(i)) + ' ×' + i.qty; }).join('<br>') + '</td><td class="num">' + won(o.amount) + '</td><td><b>' + esc(o.status) + '</b></td></tr>'; }).join('') + '</tbody></table></div>';
    document.getElementById('ocsv').onclick = function () {
      var rows = [['주문번호', '주문 시각', '결제', '주문하는 분', '주문하는 분 휴대폰', '받는 분', '받는 분 휴대폰', '우편번호', '주소', '상세 주소', '상품(모델·색·사이즈·수량)', '상품 금액', '배송비', '결제 금액', '배송 메모', '택배사', '송장', '상태']];
      orderList().forEach(function (o) { rows.push([o.no + (o.example ? ' (예시)' : ''), o.at, CH[o.channel], o.buyer.name, o.buyer.phone, o.ship.name, o.ship.phone, o.ship.zip, o.ship.addr, o.ship.addr2, o.items.map(function (i) { return itemName(i) + ' x' + i.qty; }).join(' / '), o.goods, o.shipFee, o.amount, o.ship.memo, o.ship.courier, o.ship.invoice, o.status]); });
      var csv = '﻿' + rows.map(function (r) { return r.map(function (x) { return '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = '워킹마스터_주문_' + today() + '.csv'; a.click();
    };
  }
  function orderOne(no) {
    if (no === 'print') return printList();
    var s = load(); var o = (s.orders || []).filter(function (x) { return x.no === no; })[0];
    if (!o) { V.innerHTML = '<p>주문을 찾지 못했습니다. <a href="#orders">주문 목록</a></p>'; return; }
    var sh = o.ship;
    var act = o.status === '결제 완료' ? '<button type="button" id="oConfirm">발주 확인</button> <button type="button" class="ghost" id="oCancel">주문 취소(결제 취소)</button>' :
      o.status === '발주 확인' ? '<button type="button" id="oShip">송장 넣고 발송 처리</button> <button type="button" class="ghost" id="oCancel">주문 취소(결제 취소)</button>' :
      o.status === '발송' ? '<button type="button" id="oDone">배송 완료로</button>' :
      o.status === '배송 완료' ? '<a href="#returns/new/' + esc(o.no) + '">교환·반품 접수</a>' : '';
    V.innerHTML = '<p class="small"><a href="#orders">주문 목록</a></p><h2>주문 ' + esc(o.no) + (o.example ? ' <span class="chip">예시</span>' : '') + '</h2>' +
      '<p>' + esc(o.at) + ' · ' + CH[o.channel] + ' · 지금 <b>' + esc(o.status) + '</b></p>' +
      '<table><thead><tr><th>상품</th><th class="num">수량</th><th class="num">금액</th><th>재고(이 사이즈)</th></tr></thead><tbody>' +
      o.items.map(function (i) { var st = stockGet(s, i.key, i.color, i.size); return '<tr><td>' + esc(itemName(i)) + '</td><td class="num">' + i.qty + '</td><td class="num">' + won(i.price * i.qty) + '</td><td class="small">' + (st == null ? '재고 안 넣음' : st + '개') + '</td></tr>'; }).join('') +
      '<tr><td colspan="2">배송비' + (o.shipFee ? '' : ' (' + (FREE_OVER / 10000) + '만 원 이상 무료)') + '</td><td class="num">' + won(o.shipFee) + '</td><td></td></tr><tr><td colspan="2"><b>결제 금액</b></td><td class="num"><b>' + won(o.amount) + '</b></td><td></td></tr></tbody></table>' +
      '<div class="card" style="margin-top:16px"><p class="q">받는 분 — ' + esc(sh.name) + ' ' + esc(sh.phone) + '</p><p>(' + esc(sh.zip) + ') ' + esc(sh.addr) + ' ' + esc(sh.addr2) + '</p>' + (sh.memo ? '<p class="small">배송 메모: ' + esc(sh.memo) + '</p>' : '') +
      (o.status === '발주 확인' ? '<div class="form" style="grid-template-columns:1fr 1fr;max-width:520px"><label>택배사<input id="cour" value="' + esc(sh.courier) + '" placeholder="계약한 택배사(확인 필요)"></label><label>송장 번호<input id="inv" value="' + esc(sh.invoice) + '" inputmode="numeric"></label></div>' : sh.invoice ? '<p>송장: ' + esc(sh.courier) + ' ' + esc(sh.invoice) + '</p>' : '') + '</div>' +
      '<p class="small">주문하는 분: ' + esc(o.buyer.name) + ' ' + esc(o.buyer.phone) + '</p>' +
      '<p class="row-act" style="margin-top:14px">' + act + '</p><p class="small" id="oMsg"></p>' +
      '<h3>지난 일</h3><table><tbody>' + o.hist.map(function (h) { return '<tr><td class="small nowrap">' + esc(h.t) + '</td><td>' + esc(h.what) + '</td></tr>'; }).join('') + '</tbody></table>';
    var step = function (to, what, fn) { var s = load(); var x = s.orders.filter(function (y) { return y.no === no; })[0]; var b = x.status; if (fn) fn(s, x); x.status = to; x.hist.push({ t: now(), what: what }); save(s); log('주문 ' + no, b, to); orderOne(no); };
    var b1 = document.getElementById('oConfirm'); if (b1) b1.onclick = function () { step('발주 확인', '발주 확인' + (o.channel === 'naverpay' ? '(네이버페이에도 발주 확인 보냄)' : '')); };
    var b2 = document.getElementById('oShip'); if (b2) b2.onclick = function () {
      var cour = document.getElementById('cour').value.trim(), inv = document.getElementById('inv').value.trim();
      if (!cour || !/^\d{9,14}$/.test(inv)) { document.getElementById('oMsg').textContent = '택배사와 송장 번호(숫자 9~14자리)를 넣어 주세요.'; return; }
      step('발송', '송장 넣고 발송 처리 — 손님에게 발송 알림톡' + (o.channel === 'naverpay' ? ', 네이버페이에 발송 처리' : ''), function (s, x) { x.ship.courier = cour; x.ship.invoice = inv; });
    };
    var b3 = document.getElementById('oDone'); if (b3) b3.onclick = function () { step('배송 완료', '배송 완료'); };
    var b4 = document.getElementById('oCancel'); if (b4) b4.onclick = function () { ask('이 주문을 취소하고 결제를 취소할까요? 재고를 넣은 사이즈는 수량을 되돌립니다.').then(function (y) { if (y) step('취소', '관리자가 주문 취소(결제 취소)', function (s, x) { x.items.forEach(function (i) { stockAdd(s, i.key, i.color, i.size, i.qty, '주문 취소 ' + no); }); }); }); };
  }
  function printList() {
    var list = orderList().filter(function (o) { return o.status === '발주 확인'; });
    V.innerHTML = '<p class="small noprint"><a href="#orders">주문 목록</a> · <button type="button" id="pr">인쇄</button></p><h2>출고 목록 ' + today() + '</h2><p class="small">발주 확인한 주문마다 한 줄입니다. 모델·색·사이즈를 보고 꺼내 담습니다.</p>' +
      '<div style="overflow-x:auto"><table class="print-tbl" style="min-width:640px"><thead><tr><th>주문번호</th><th>받는 분</th><th>주소</th><th>상품(모델·색·사이즈)</th><th>배송 메모</th></tr></thead><tbody>' +
      (list.length ? list.map(function (o) { return '<tr><td>' + esc(o.no) + (o.example ? '<br>(예시)' : '') + '</td><td>' + esc(o.ship.name) + '<br>' + esc(o.ship.phone) + '</td><td>(' + esc(o.ship.zip) + ') ' + esc(o.ship.addr) + ' ' + esc(o.ship.addr2) + '</td><td>' + o.items.map(function (i) { return esc(itemName(i)) + ' ×' + i.qty; }).join('<br>') + '</td><td>' + esc(o.ship.memo || '—') + '</td></tr>'; }).join('') : '<tr><td colspan="5">발주 확인한 주문이 없습니다.</td></tr>') + '</tbody></table></div>';
    document.getElementById('pr').onclick = function () { window.print(); };
  }

  // ---- 재고(색 × 사이즈) ----
  function stock(key) {
    var s = load(); var m = key ? model(key) : P.models[0];
    var zs = sizes(m);
    V.innerHTML = '<h2>재고 <span class="small">색 × 사이즈</span></h2><p class="small">칸에 남은 수량을 넣어 두면, 운영판에서는 주문이 결제될 때 1씩 빠지고 취소·반품되면 되돌아옵니다(데모도 홈페이지 주문서로 주문하면 빠짐). 한 색의 사이즈가 모두 0 이 되면 그 색이 ‘품절’로 바뀌고 검색·AI 가 읽는 재고 값도 같이 바뀝니다. 비워 둔 칸은 세지 않습니다. 카페24 공식몰·스마트스토어와 재고를 같이 쓰면 세 곳을 맞춰야 합니다(‘결제 준비’ 메뉴의 재고 맞추기).</p>' +
      '<p class="row-act">' + P.models.map(function (x) { return x.key === m.key ? '<b>' + esc(x.name) + '</b>' : '<a href="#stock/' + x.key + '">' + esc(x.name) + '</a>'; }).join(' · ') + '</p>' +
      (zs.length ? '<div style="overflow-x:auto"><table class="stock" style="min-width:' + (120 + zs.length * 58) + 'px"><thead><tr><th>색 \\ 사이즈</th>' + zs.map(function (z) { return '<th class="num">' + z + '</th>'; }).join('') + '<th class="num">합</th></tr></thead><tbody>' +
        m.colors.map(function (c) { var sum = 0, any = false; return '<tr><th>' + esc(c.name) + ((s.soldout && (s.soldout[m.key] || []).indexOf(c.name) >= 0) ? ' <span class="chip no">품절</span>' : '') + '</th>' + zs.map(function (z) { var v = stockGet(s, m.key, c.name, z); if (v != null) { sum += v; any = true; } return '<td><input type="number" min="0" step="1" inputmode="numeric" data-c="' + esc(c.name) + '" data-z="' + z + '" value="' + (v == null ? '' : v) + '"' + (v === 0 ? ' class="zero"' : '') + ' aria-label="' + esc(c.name) + ' ' + z + ' 재고"></td>'; }).join('') + '<td class="num">' + (any ? sum : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p>이 상품의 사이즈 범위를 읽지 못했습니다. 상품 고치기에서 ‘사이즈’ 칸을 230~285mm 처럼 적어 주세요.</p>') +
      '<p class="small" style="margin-top:10px">사이즈 칸은 상품 쪽 ‘사이즈’ 값(' + esc(eff(m, 'spec.사이즈')) + ')에서 만듭니다.</p>';
    V.querySelectorAll('input[data-z]').forEach(function (inp) { inp.onchange = function () {
      var s = load(); s.stock = s.stock || {}; var c = inp.getAttribute('data-c'), z = inp.getAttribute('data-z'), id = skey(m.key, c, z);
      var b = s.stock[id]; var v = inp.value === '' ? null : Math.max(0, parseInt(inp.value, 10) || 0);
      if (v == null) delete s.stock[id]; else s.stock[id] = v; var bs = (s.soldout || {})[m.key] ? s.soldout[m.key].indexOf(c) >= 0 : false;
      syncSoldout(s, m.key, c); save(s); log('재고 ' + m.name + ' ' + c + ' ' + z, b == null ? '안 넣음' : b, v == null ? '안 넣음' : v);
      var as = (load().soldout || {})[m.key] ? load().soldout[m.key].indexOf(c) >= 0 : false; if (as !== bs) log(m.name + ' ' + c + ' 품절(재고에서)', bs ? '품절' : '판매 중', as ? '품절' : '판매 중');
      stock(m.key);
    }; });
  }

  // ---- 교환·반품 ----
  var RST = { '사이즈 교환': ['접수', '회수 중', '검수', '교환품 발송', '완료'], '반품': ['접수', '회수 중', '검수', '환불 완료'] };
  function retList() {
    var s = load(); if (s.retSeed !== 1) { s.retSeed = 1; s.returns = (s.returns || []).filter(function (r) { return !r.example; }).concat([
      { no: 'R-0001', order: 'NTS20261228-011', at: '2027-01-02 10:05', type: '사이즈 교환', reason: '단순 변심(사이즈)', item: { key: 'original-1-0', color: 'Beige', size: '240', qty: 1, price: 109000 }, toSize: '245', status: '접수', hist: [{ t: '2027-01-02 10:05', what: '손님 교환 신청' }], example: true }
    ]); save(s); }
    return load().returns;
  }
  function deliveredAt(o) { var h = (o.hist || []).filter(function (x) { return x.what === '배송 완료'; })[0]; return h ? h.t.slice(0, 10) : null; }
  function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }
  function returns(a, b) {
    if (a === 'new') return retNew(b); if (a) return retOne(a);
    var list = retList();
    V.innerHTML = '<h2>교환·반품</h2><p class="small">배송 완료 뒤 ' + RET_DAYS + '일 안에 신청을 받습니다. 단순 변심 반품은 손님이 반품 배송비 ' + won(RET_FEE) + '을 냅니다(사이트 안내와 같음). 사이즈 교환은 새 사이즈 재고를 먼저 확인합니다. 접수는 배송 완료된 주문 화면의 ‘교환·반품 접수’에서 합니다.</p>' +
      (list.length ? '<div style="overflow-x:auto"><table style="min-width:640px"><thead><tr><th>번호</th><th>주문</th><th>종류</th><th>상품</th><th>사유</th><th>상태</th></tr></thead><tbody>' + list.map(function (r) { return '<tr><td><a href="#returns/' + r.no + '">' + r.no + '</a>' + (r.example ? ' <span class="chip">예시</span>' : '') + '</td><td><a href="#orders/' + esc(r.order) + '">' + esc(r.order) + '</a></td><td>' + esc(r.type) + '</td><td class="small">' + esc(itemName(r.item)) + (r.toSize ? ' → ' + esc(r.toSize) : '') + '</td><td class="small">' + esc(r.reason) + '</td><td><b>' + esc(r.status) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' : '<p>들어온 교환·반품이 없습니다.</p>');
  }
  function retNew(no) {
    var s = load(); var o = (s.orders || []).filter(function (x) { return x.no === no; })[0]; if (!o) { V.innerHTML = '<p>주문을 찾지 못했습니다.</p>'; return; }
    var d = deliveredAt(o), late = d ? daysBetween(d, today()) > RET_DAYS : false;
    V.innerHTML = '<p class="small"><a href="#orders/' + esc(no) + '">주문 ' + esc(no) + '</a></p><h2>교환·반품 접수</h2>' + (late ? '<div class="warn">배송 완료(' + d + ') 뒤 ' + RET_DAYS + '일이 지났습니다. 받을지 먼저 정해 주세요.</div>' : '') +
      '<form id="rf"><div class="form"><label>상품<select name="it">' + o.items.map(function (i, k) { return '<option value="' + k + '">' + esc(itemName(i)) + '</option>'; }).join('') + '</select></label>' +
      '<label>종류<select name="type"><option>사이즈 교환</option><option>반품</option></select></label>' +
      '<label>사유<select name="reason"><option>단순 변심(사이즈)</option><option>단순 변심</option><option>상품 불량</option><option>다른 상품이 옴</option></select></label>' +
      '<label>바꿀 사이즈(교환일 때)<select name="to"></select></label></div><p class="small" id="rMsg"></p><div class="row-act"><button type="submit">접수</button></div></form>';
    var f = document.getElementById('rf');
    var fill = function () { var i = o.items[f.it.value]; f.to.innerHTML = sizes(model(i.key)).filter(function (z) { return z !== i.size; }).map(function (z) { var st = stockGet(load(), i.key, i.color, z); return '<option value="' + z + '">' + z + (st == null ? '' : ' (재고 ' + st + ')') + '</option>'; }).join(''); f.to.disabled = f.type.value !== '사이즈 교환'; };
    f.it.onchange = fill; f.type.onchange = fill; fill();
    f.onsubmit = function (e) {
      e.preventDefault(); var i = o.items[f.it.value]; var ex = f.type.value === '사이즈 교환';
      if (ex && stockGet(load(), i.key, i.color, f.to.value) === 0) { document.getElementById('rMsg').textContent = '바꿀 사이즈 재고가 0 입니다. 다른 사이즈나 반품으로 안내해 주세요.'; return; }
      var s = load(); s.returns = s.returns || []; var rno = 'R-' + String(s.returns.length + 1).padStart(4, '0');
      s.returns.unshift({ no: rno, order: no, at: now(), type: f.type.value, reason: f.reason.value, item: { key: i.key, color: i.color, size: i.size, qty: 1, price: i.price }, toSize: ex ? f.to.value : '', status: '접수', hist: [{ t: now(), what: '관리자 접수' }] });
      save(s); log('교환·반품 접수 ' + rno, '', f.type.value + ' · ' + itemName(i)); location.hash = '#returns/' + rno;
    };
  }
  function retOne(rno) {
    var s = load(); var r = (s.returns || []).filter(function (x) { return x.no === rno; })[0]; if (!r) { V.innerHTML = '<p>찾지 못했습니다. <a href="#returns">목록</a></p>'; return; }
    var flow = RST[r.type], at = flow.indexOf(r.status), next = flow[at + 1];
    var buyerPays = /단순 변심/.test(r.reason);
    var refund = r.item.price * r.item.qty;
    V.innerHTML = '<p class="small"><a href="#returns">교환·반품 목록</a></p><h2>' + esc(r.type) + ' ' + r.no + (r.example ? ' <span class="chip">예시</span>' : '') + '</h2>' +
      '<p>주문 <a href="#orders/' + esc(r.order) + '">' + esc(r.order) + '</a> · ' + esc(itemName(r.item)) + (r.toSize ? ' → <b>' + esc(r.toSize) + '</b>' : '') + ' · 사유 ' + esc(r.reason) + '</p>' +
      '<ol class="flow-st">' + flow.map(function (x, k) { return '<li' + (k <= at ? ' class="on"' : '') + '>' + x + '</li>'; }).join('') + '</ol>' +
      '<div class="card"><p class="q">비용</p><p>' + (buyerPays ? '단순 변심이라 손님이 반품 배송비 <b>' + won(RET_FEE) + '</b>을 냅니다(상자에 동봉, 사이트 안내 그대로).' + (r.type === '사이즈 교환' ? ' 교환품을 다시 보내는 배송비를 따로 받는지는 확인 필요.' : '') : '상품 불량·오배송은 왕복 배송비를 판매자가 냅니다.') + '</p>' +
      (r.type === '반품' ? '<p>환불할 상품 금액 <b>' + won(refund) + '</b>. 이 반품으로 주문 금액이 ' + (FREE_OVER / 10000) + '만 원 아래로 내려가면 처음 받지 않은 배송비를 빼는지는 확인 필요.</p>' : '') + '</div>' +
      (next ? '<div class="row-act"><button type="button" id="rNext">' + next + '(으)로</button>' + (r.status === '검수' ? '<label style="display:inline-flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="rBad" style="width:auto"> 검수 결과 되팔 수 없음(재고에 넣지 않음)</label>' : '') + '</div>' : '<p><b>끝난 건입니다.</b></p>') +
      '<h3>지난 일</h3><table><tbody>' + r.hist.map(function (h) { return '<tr><td class="small nowrap">' + esc(h.t) + '</td><td>' + esc(h.what) + '</td></tr>'; }).join('') + '</tbody></table>';
    var nb = document.getElementById('rNext'); if (nb) nb.onclick = function () {
      var bad = document.getElementById('rBad') && document.getElementById('rBad').checked;
      var s = load(); var x = s.returns.filter(function (y) { return y.no === rno; })[0]; var b = x.status; x.status = next; var what = next;
      var it = x.item;
      if (next === '교환품 발송') { var ok = stockAdd(s, it.key, it.color, x.toSize, -1, '교환 발송 ' + rno); what += ok ? ' — 새 사이즈 재고 1 뺌' : ''; }
      if ((next === '교환품 발송' || next === '환불 완료') && x.goodBack == null) { x.goodBack = !bad; }
      if (next === '환불 완료') what += ' — ' + won(refund) + ' 결제 취소(부분 취소)' + (x.order ? '' : '');
      if ((next === '완료' || next === '환불 완료') && x.goodBack) { var ok2 = stockAdd(s, it.key, it.color, it.size, 1, '돌아온 상품 ' + rno); if (ok2) what += ' — 돌아온 사이즈 재고 1 더함'; }
      x.hist.push({ t: now(), what: what }); save(s); log('교환·반품 ' + rno, b, next); retOne(rno);
    };
  }

  // ---- 결제 준비(나인투식스 명의로 할 일) ----
  var READY = [
    ['카페24 공식몰을 계속 같이 쓸지 정하기', '대표님', '—', '같이 쓰면 재고·회원을 두 곳에서 맞춰야 하고, 옮기면 회원·적립금 이전과 리뷰 1,221건을 어떻게 할지 정해야 합니다'],
    ['카드 결제(PG) 상점 계약', '나인투식스', '토스페이먼츠 등', '서류가 갖춰지면 약 7영업일. 실제 판매 사이트에 결제 연동이 끝나 있어야 심사하는 곳이 있어 우리 연동과 함께 진행'],
    ['네이버페이 주문형 가맹(독립몰)', '나인투식스 신청 · 우리 연동', '네이버페이 센터', '지금 공식몰 네이버페이는 카페24 연동이라 새로 신청. 가맹 승인 → 샌드박스 개발 → 네이버 검수 → 운영 키'],
    ['카카오페이', '나인투식스', 'PG 결제창 또는 따로 가맹', 'PG 결제창 안 간편결제로 받을지, 따로 가맹할지 정하기'],
    ['네이버·카카오 로그인 앱과 심사', '나인투식스 계정 · 우리는 멤버', '네이버 개발자센터 · 카카오 디벨로퍼스', '이름·휴대폰·배송지를 받으려면 사업자 확인·동의항목 심사(3~5영업일)'],
    ['택배 계약 정보(택배사·계약 코드)', '나인투식스', '—', '송장 넣기·배송 조회. 지금 공식몰과 같은 택배사면 그대로'],
    ['카카오톡 채널 + 알림톡 템플릿 검수', '나인투식스 채널 · 템플릿은 우리', '카카오 비즈니스', '주문 접수·발송·교환 알림'],
    ['도메인 www.moolkung.com 연결', '나인투식스(도메인 관리 계정)', '도메인 등록 업체', 'DNS 를 우리 서버로. 결제·로그인 연동 주소가 이 주소로 등록됩니다'],
    ['재고 맞추기(같이 팔 때)', '나인투식스 허락 · 우리 연동', '카페24 개발자센터 앱 설치 · 네이버 커머스API', '공식몰·스마트스토어와 재고를 같이 쓰면 필요. 우리 몰만 쓰면 필요 없음'],
    ['이용약관·개인정보 처리방침을 우리 몰 기준으로', '우리 초안 · 대표님 확인', '—', '결제·배송·알림톡 수탁사(PG·택배·발송 업체)와 개인정보 보호 책임자를 적어야 합니다. 홈페이지에는 자리만 만들어 둠'],
    ['반품 주소 확인', '대표님', '—', '메일 서명의 평촌 주소와 홈페이지 반품 주소(오비즈타워)가 다름']
  ];
  function ready() {
    var s = load(), st = s.ready || {}, SS = ['안 함', '신청함', '끝'];
    var done = READY.filter(function (r, i) { return st[i] === '끝'; }).length;
    V.innerHTML = '<h2>결제 준비 <span class="small">' + done + ' / ' + READY.length + ' 끝</span></h2><p class="small">이 사이트에서 바로 주문·결제를 받으려면 나인투식스 명의로 해야 하는 일입니다. 키·비밀번호는 우리 서버의 비밀값으로만 두고 이 화면에 적지 않습니다. 결제 계약이 끝나기 전에는 주문·재고·교환 화면을 예시 주문으로 미리 맞춰 둡니다.</p>' +
      '<div style="overflow-x:auto"><table style="min-width:820px"><thead><tr><th>할 일</th><th>누가</th><th>어디서</th><th>왜·막히면</th><th>상태</th></tr></thead><tbody>' +
      READY.map(function (r, i) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td class="small">' + esc(r[1]) + '</td><td class="small">' + esc(r[2]) + '</td><td class="small">' + esc(r[3]) + '</td><td class="nowrap"><select data-r="' + i + '" style="min-width:6.5em;width:auto">' + SS.map(function (x) { return '<option' + ((st[i] || '안 함') === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></td></tr>'; }).join('') + '</tbody></table></div>';
    V.querySelectorAll('select[data-r]').forEach(function (sel) { sel.onchange = function () { var s = load(); s.ready = s.ready || {}; var i = sel.getAttribute('data-r'); var b = s.ready[i] || '안 함'; s.ready[i] = sel.value; save(s); log('결제 준비 · ' + READY[i][0], b, sel.value); ready(); }; });
  }


  // ---- 모니터(12-22 필수, 규격 homepage-core/references/admin-monitor.md) ----
  // 데모: 방문·조회·문의·구매 단추는 '예시'(화면 구성만), AI 답·검색 색인은 공개 전이라 '미측정'.
  // 운영판: 집계 작업이 채운 표만 읽고, /api/growthax/v1/ping·stats 를 연다(영업 어드민이 읽음).
  var SRC = [['naver', '네이버 검색', '#1e8e3e'], ['google', '구글 검색', '#1546a0'], ['ai', 'AI 답변', '#0f766e'], ['etc', '기타(빙·다음·SNS·광고)', '#8a8f98'], ['direct', '직접·앱', '#c9ced6']];
  function demoStats() {
    var seed = 20261222; var rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    var base = { naver: 34, google: 13, ai: 3, etc: 6, direct: 18 }, days = [], t = new Date();
    for (var i = 29; i >= 0; i--) {
      var d = new Date(t.getTime() - i * 864e5), wk = d.getDay() === 0 || d.getDay() === 6 ? 0.75 : 1, grow = 0.8 + (29 - i) * 0.012, row = { day: d.toISOString().slice(0, 10) };
      SRC.forEach(function (s) { row[s[0]] = Math.round(base[s[0]] * wk * grow * (0.7 + rnd() * 0.6)); });
      row.views = Math.round((row.naver + row.google + row.ai + row.etc + row.direct) * (1.9 + rnd() * 0.5));
      row.leads = rnd() < 0.35 ? 1 : 0; row.clicks = Math.round(2 + rnd() * 6);
      days.push(row);
    }
    return days;
  }
  function sum(rows, k) { return rows.reduce(function (a, r) { return a + (k ? r[k] : SRC.reduce(function (b, s) { return b + r[s[0]]; }, 0)); }, 0); }
  function delta(a, b) { if (!b) return '—'; var p = Math.round((a - b) / b * 100); return (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + Math.abs(p) + '%'; }
  function monitor() {
    var D = demoStats(), w1 = D.slice(-7), w0 = D.slice(-14, -7);
    var max = Math.max.apply(null, D.map(function (r) { return sum([r]); })), W = 30 * 22, H = 160;
    var bars = D.map(function (r, i) { var y = H; return SRC.map(function (s) { var h = r[s[0]] / max * (H - 10); y -= h; return '<rect x="' + (i * 22 + 3) + '" y="' + y.toFixed(1) + '" width="16" height="' + h.toFixed(1) + '" fill="' + s[2] + '"><title>' + r.day + ' ' + s[1] + ' ' + r[s[0]] + '</title></rect>'; }).join(''); }).join('');
    var ticks = D.map(function (r, i) { return i % 7 === 6 ? '<text x="' + (i * 22 + 11) + '" y="' + (H + 16) + '" text-anchor="middle" font-size="11" fill="#3d424c">' + r.day.slice(5).replace('-', '.') + '</text>' : ''; }).join('');
    var row = function (name, a, b, ex) { return '<tr><td>' + name + (ex ? '<span class="chip">예시</span>' : '') + '</td><td class="num">' + a + '</td><td class="num">' + b + '</td><td class="num nowrap">' + (typeof a === 'number' ? delta(a, b) : '—') + '</td></tr>'; };
    var unm = function (name, why) { return '<tr><td>' + name + '<br><span class="small">' + why + '</span></td><td class="num">미측정</td><td class="num">미측정</td><td class="num">—</td></tr>'; };
    var pages = [['/', '첫 화면'], ['/products/original-2-0/', 'Moolkung Original 2.0'], ['/size-guide/', '사이즈 가이드'], ['/products/honeycomb-1-0/', 'Honeycomb 1.0'], ['/work-comfort/', '오래 서서 일하는 분께'], ['/faq/', '자주 묻는 질문']];
    var pv = sum(w1, 'views'), share = [0.31, 0.17, 0.12, 0.09, 0.07, 0.05];
    V.innerHTML = '<h2>모니터</h2>' +
      '<p class="small">이 홈페이지에 누가 어디서 들어와 무엇을 보고, 얼마나 문의·구매로 이어졌는지 봅니다. <b>지금은 공개 전 데모</b>라 방문·조회·문의·단추 숫자는 화면 구성을 보여 드리는 <b>예시</b>이고, AI 답·검색 색인은 아직 재지 않았습니다(미측정). moolkung.com 에 공개하면 매일 새벽 집계한 실제 숫자로 바뀝니다.</p>' +
      '<h3>최근 7일과 그 전 7일</h3><div style="overflow-x:auto"><table class="mon-t"><thead><tr><th>항목</th><th class="num">최근 7일</th><th class="num">그 전 7일</th><th class="num">변화</th></tr></thead><tbody>' +
      row('<b>방문 합계</b>', sum(w1), sum(w0), true) +
      SRC.map(function (s) { return row('· ' + s[1], sum(w1, s[0]), sum(w0, s[0]), true); }).join('') +
      row('조회수', sum(w1, 'views'), sum(w0, 'views'), true) +
      row('문의 접수', sum(w1, 'leads'), sum(w0, 'leads'), true) +
      row('구매 단추 누름(주문서·공식몰)', sum(w1, 'clicks'), sum(w0, 'clicks'), true) +
      unm('AI 답에 우리 링크(인용)', '질문 세트를 정한 뒤 매주 월요일 잼') +
      unm('AI 답에 이름(언급)', '질문 세트를 정한 뒤 매주 월요일 잼') +
      unm('검색에 색인된 쪽', '공개 뒤 첫 집계(서치콘솔·서치어드바이저 연결)') +
      '</tbody></table></div>' +
      '<h3>날짜별 방문 · 들어온 경로 <span class="chip">예시</span></h3><p class="small">최근 30일. 막대에 손을 올리면 그날 숫자가 보입니다.</p>' +
      '<div style="overflow-x:auto"><svg viewBox="0 0 ' + W + ' ' + (H + 22) + '" width="' + W + '" height="' + (H + 22) + '" role="img" aria-label="최근 30일 날짜별 방문, 경로별로 쌓은 막대">' + bars + ticks + '</svg></div>' +
      '<p class="mon-legend">' + SRC.map(function (s) { return '<span><i style="background:' + s[2] + '"></i>' + s[1] + '</span>'; }).join('') + '</p>' +
      '<h3>많이 본 쪽 <span class="chip">예시</span></h3><div style="overflow-x:auto"><table class="mon-t"><thead><tr><th>쪽</th><th class="num">최근 7일 조회</th></tr></thead><tbody>' +
      pages.map(function (p, i) { return '<tr><td>' + esc(p[1]) + ' <span class="small">' + esc(p[0]) + '</span></td><td class="num">' + Math.round(pv * share[i]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<h3>AI 답</h3><p>미측정 · 다음 측정: 질문 세트(예: “오래 서 있는 일 신발 추천”, “실리콘 인솔 운동화”, “물컹슈즈 사이즈”)를 대표님과 정한 뒤 매주 월요일 오전. ChatGPT·Gemini·Perplexity 에 물어 우리 링크가 붙은 비율(인용)과 이름이 나온 비율(언급)을 질문별·엔진별로 보여 드립니다.</p>' +
      '<h3>검색 발견</h3><p>미측정 · 다음 집계: moolkung.com 공개 다음 날. 구글 서치콘솔과 네이버 서치어드바이저에 사이트맵을 내고, 공개한 쪽 가운데 색인된 쪽 수와 검색어별 유입을 보여 드립니다.</p>' +
      '<h3>AEO 준비도 <span class="small">12-22 빌드 기준</span></h3><ul class="mon-ready">' +
      [['사이트맵(sitemap.xml)', 1], ['AI 안내 파일(llms.txt)', 1], ['상품 구조화 데이터(Product·가격·재고)', 1], ['자주 묻는 질문 = 화면 문답과 같은 구조화 데이터', 1], ['회사 정보(Organization)', 1], ['검색 봇 허용(robots.txt) — 공개 때 엶', 0], ['대표 주소(canonical) moolkung.com — DNS 연결 뒤', 0]].map(function (x) { return '<li><span class="chip mon-' + (x[1] ? 'y">갖춤' : 'n">공개 때') + '</span> ' + x[0] + '</li>'; }).join('') + '</ul>' +
      '<h3>영업 어드민 연동</h3><p class="small">공개 뒤 이 홈페이지 서버에 통계 창구(<code>/api/growthax/v1/ping</code>, <code>/api/growthax/v1/stats</code>)를 엽니다. 데이터노우즈 영업 어드민이 이 창구로 최근 7일과 그 전 7일을 읽어 갑니다. 통계 읽기 열쇠는 운영 관리자 ‘연동’ 화면에서 담당자가 직접 만들어 넣습니다(데모에는 열쇠가 없습니다).</p>';
  }

  function memberTable() {
    var s = load(), ms = s.members || [], os = s.orders || [];
    return '<h3>회원 <span class="small">우리 몰 미리보기</span></h3>' + (ms.length ? '<div style="overflow-x:auto"><table style="min-width:640px"><thead><tr><th>로그인</th><th>이름</th><th>휴대폰</th><th>가입·약관 동의</th><th class="num">주문</th><th>받은 동의</th></tr></thead><tbody>' + ms.map(function (m) { return '<tr><td>' + esc(m.providerName) + '</td><td>' + esc(m.name) + '</td><td>' + esc(String(m.phone).replace(/(\d{3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3')) + '</td><td class="small">' + esc(m.termsAt) + '</td><td class="num">' + os.filter(function (o) { return o.member === m.id; }).length + '</td><td class="small">' + esc((m.agreed || []).join(', ')) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p>아직 회원이 없습니다. 홈페이지 <a href="../shop/login/" target="_blank" rel="noopener">로그인 미리보기</a>에서 네이버·카카오 버튼을 눌러 시험해 보세요.</p>');
  }
})();
