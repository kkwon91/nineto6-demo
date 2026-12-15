// 워킹마스터 관리자 데모 — 사이트와 같은 localStorage 키(wm.admin.v1)를 써서 품절·공지·문구가 사이트에 바로 보인다.
(function () {
  var KEY = 'wm.admin.v1';
  var P = window.WM_PRODUCTS, RULES = window.WM_RULES || [];
  var SHOE_KEYS = ['사이즈', '발볼', '무게', '굽 높이', '겉감(갑피)', '실리콘이 들어간 자리', '밑창', '세탁'];
  var INSOLE_KEYS = ['만든 방식', '맞는 신발', '두께', '길이 맞춰 자르기', '사이즈'];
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
    ({ home: home, products: products, soldout: soldout, notice: notice, inbox: inbox, log: logView })[h[0]] ? ({ home: home, products: products, soldout: soldout, notice: notice, inbox: inbox, log: logView })[h[0]](h[1]) : home();
    window.scrollTo(0, 0);
  }

  function tbdCount() { var n = 0; P.models.forEach(function (m) { if (!m.spec) return; Object.keys(m.spec).forEach(function (k) { if (eff(m, 'spec.' + k) === '확인 필요') n++; }); }); return n; }
  function home() {
    var s = load(); var so = s.soldout || {}; var soN = Object.keys(so).reduce(function (a, k) { return a + so[k].length; }, 0);
    var inq = inquiries().filter(function (q) { return q.status === '새 문의'; }).length;
    var todo = inq ? '새 문의 ' + inq + '건에 답해 주세요.' : tbdCount() ? '상품 쪽 ‘확인 필요’ 칸 ' + tbdCount() + '개를 채워 주세요(사이즈·무게·세탁 등).' : '할 일 없음';
    var clicks = s.clicks || {};
    V.innerHTML = '<h2>지금 하실 일</h2><p class="todo">' + esc(todo) + '</p>' +
      '<div class="nums"><div><b>' + P.models.length + '</b>모델(색 ' + P.models.reduce(function (a, m) { return a + m.colors.length; }, 0) + ')</div><div><b>' + soN + '</b>품절 색</div><div><b>' + inq + '</b>새 문의<span class="chip">예시</span></div><div><b>' + tbdCount() + '</b>‘확인 필요’ 칸</div></div>' +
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

  function logView() {
    var l = load().log || [];
    V.innerHTML = '<h2>변경 기록</h2><p class="small">누가 언제 무엇을 바꿨는지 남깁니다. 문구는 되돌릴 수 있습니다.</p>' +
      (l.length ? '<table><thead><tr><th>언제</th><th>누가</th><th>무엇</th><th>전</th><th>후</th></tr></thead><tbody>' + l.map(function (x) { return '<tr><td>' + x.t + '</td><td>' + esc(x.who) + '</td><td>' + esc(x.what) + '</td><td>' + esc(x.before) + '</td><td>' + esc(x.after) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p>아직 바뀐 것이 없습니다.</p>') +
      '<p style="margin-top:20px"><button type="button" class="ghost" id="reset">데모 처음 상태로</button></p>';
    document.getElementById('reset').onclick = function () { ask('품절·공지·문구·기록을 모두 지우고 처음 상태로 돌릴까요?').then(function (y) { if (y) { localStorage.removeItem(KEY); logView(); } }); };
  }
})();
