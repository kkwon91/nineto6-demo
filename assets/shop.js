// 우리 몰 주문 미리보기(공개판에는 넣지 않음) — 관리자 데모와 같은 저장소 wm.admin.v1 을 쓴다.
// 주문: s.orders(관리자 '주문'), 재고: s.stock['모델|색|사이즈'], 품절: s.soldout, 회원: s.members, 교환 신청: s.returns, 장바구니: s.cart
(function () {
  var KEY = 'wm.admin.v1', D = window.WM_SHOP; if (!D) return;
  var BASE = D.base;
  var load = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  var save = function (s) { localStorage.setItem(KEY, JSON.stringify(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var now = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var M = {}; D.models.forEach(function (m) { M[m.key] = m; });
  var sk = function (k, c, z) { return k + '|' + c + '|' + z; };
  var stockOf = function (s, k, c, z) { var v = (s.stock || {})[sk(k, c, z)]; if (v != null) return v; var on = ((D.on || {})[k] || {})[c]; return on && on.indexOf(z) < 0 ? 0 : null; }; // 관리자 재고가 없으면 공식몰 판매 옵션(on)을 따름
  var isSoldColor = function (s, k, c) { var on = ((D.on || {})[k] || {})[c]; if (on && !on.length) return true; return ((s.soldout || {})[k] || []).indexOf(c) >= 0; };
  var sum = function (items) { var g = items.reduce(function (a, i) { return a + i.price * i.qty; }, 0); var sh = g >= D.free_over || !g ? 0 : D.ship_fee; return { goods: g, ship: sh, total: g + sh }; };
  var label = function (i) { return M[i.key].name + ' · ' + i.color + ' · ' + i.size + (/~/.test(i.size) ? '' : 'mm'); };
  var me = function () { var s = load(); var id = sessionStorage.getItem('wm.me'); return id ? (s.members || []).filter(function (x) { return x.id === id; })[0] || null : null; };
  var phoneOk = function (v) { return /^01[016789]-?\d{3,4}-?\d{4}$/.test(String(v).trim()); };
  var normPhone = function (v) { var d = String(v).replace(/\D/g, ''); return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : v; };
  function badge() { var n = (load().cart || []).reduce(function (a, i) { return a + i.qty; }, 0); document.querySelectorAll('[data-cart-n]').forEach(function (e) { e.textContent = n ? '(' + n + ')' : ''; }); }
  badge();

  // ---- 상품 쪽: 컬러·사이즈 고르고 담기 ----
  var add = document.getElementById('addCart');
  if (add) {
    var key = add.getAttribute('data-model'), m = M[key];
    var fc = add.querySelector('[name=color]'), fz = add.querySelector('[name=size]'), fq = add.querySelector('[name=qty]'), msg = add.querySelector('.form-msg');
    var paint = function () {
      var s = load();
      Array.prototype.forEach.call(fc.options, function (o) { if (!o.value) return; var so = isSoldColor(s, key, o.value); o.disabled = so; o.textContent = o.value + (so ? ' (품절)' : ''); });
      Array.prototype.forEach.call(fz.options, function (o) { if (!o.value) return; var st = fc.value ? stockOf(s, key, fc.value, o.value) : null; o.disabled = st === 0; o.textContent = o.value + (/~/.test(o.value) ? '' : 'mm') + (st === 0 ? ' (품절)' : st != null && st <= 2 ? ' (남은 ' + st + '개)' : ''); });
    };
    var chips = document.querySelectorAll('.colors [data-pick]');
    var pressed = function () { chips.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-pick') === fc.value ? 'true' : 'false'); }); };
    fc.addEventListener('change', function () { paint(); pressed(); var a = document.querySelector('.colors [data-pick="' + fc.value + '"][data-img]'); if (a) a.dispatchEvent(new Event('mouseenter')); });
    chips.forEach(function (b) { b.addEventListener('click', function () { var o = Array.prototype.filter.call(fc.options, function (x) { return x.value === b.getAttribute('data-pick'); })[0]; if (!o || o.disabled) { msg.classList.remove('ok'); msg.textContent = b.getAttribute('data-pick') + ' 컬러는 지금 품절입니다.'; return; } fc.value = o.value; fc.dispatchEvent(new Event('change')); fz.focus(); }); });
    paint();
    var put = function (go) {
      msg.textContent = ''; msg.classList.remove('ok');
      if (!fc.value) { msg.textContent = '컬러를 골라 주세요.'; fc.focus(); return; }
      if (!fz.value) { msg.textContent = '사이즈를 골라 주세요.'; fz.focus(); return; }
      var s = load(); var st = stockOf(s, key, fc.value, fz.value); var q = Math.max(1, Math.min(9, parseInt(fq.value, 10) || 1));
      s.cart = s.cart || []; var ex = s.cart.filter(function (i) { return i.key === key && i.color === fc.value && i.size === fz.value; })[0];
      var want = q + (ex ? ex.qty : 0); if (st != null && want > st) { msg.textContent = '이 사이즈는 ' + st + '개까지 담으실 수 있습니다.'; return; }
      if (ex) ex.qty = want; else s.cart.push({ key: key, color: fc.value, size: fz.value, qty: q, price: m.price });
      save(s); badge();
      if (go) { location.href = BASE + 'shop/checkout/'; return; }
      msg.classList.add('ok'); msg.innerHTML = '장바구니에 담았습니다. <a href="' + BASE + 'shop/cart/">장바구니 보기</a>';
    };
    add.addEventListener('submit', function (e) { e.preventDefault(); put(false); });
    add.querySelector('[data-go]').addEventListener('click', function () { put(true); });
  }

  // ---- 장바구니 ----
  var cart = document.getElementById('cart');
  function drawCart() {
    var s = load(), items = s.cart || [];
    if (!items.length) { cart.innerHTML = '<p>장바구니가 비어 있습니다. <a href="' + BASE + 'products/">신발·인솔 보기</a></p>'; document.getElementById('cartSum').hidden = true; return; }
    cart.innerHTML = '<table class="cart-tbl"><thead><tr><th>상품</th><th class="num">수량</th><th class="num">금액</th><th><span class="sr">빼기</span></th></tr></thead><tbody>' + items.map(function (i, n) {
      return '<tr><td><a href="' + BASE + 'products/' + i.key + '/">' + esc(M[i.key].name) + '</a><br><span class="small">' + esc(i.color) + ' · ' + esc(i.size) + (/~/.test(i.size) ? '' : 'mm') + '</span></td><td class="num"><input type="number" min="1" max="9" value="' + i.qty + '" data-q="' + n + '" aria-label="' + esc(M[i.key].name + ' ' + i.color + ' ' + i.size) + ' 수량"></td><td class="num">' + won(i.price * i.qty) + '</td><td><button type="button" class="btn-line btn-s" data-rm="' + n + '">빼기<span class="sr"> ' + esc(M[i.key].name + ' ' + i.color + ' ' + i.size) + '</span></button></td></tr>';
    }).join('') + '</tbody></table>';
    var t = sum(items); document.getElementById('cartSum').hidden = false;
    document.getElementById('sGoods').textContent = won(t.goods); document.getElementById('sShip').textContent = t.ship ? won(t.ship) + ' (' + won(D.free_over - t.goods) + ' 더 사시면 무료)' : '무료';
    document.getElementById('sTotal').textContent = won(t.total);
    cart.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { var s = load(); s.cart.splice(+b.getAttribute('data-rm'), 1); save(s); badge(); drawCart(); }; });
    cart.querySelectorAll('[data-q]').forEach(function (inp) { inp.onchange = function () { var s = load(); var i = s.cart[+inp.getAttribute('data-q')]; var st = stockOf(s, i.key, i.color, i.size); var q = Math.max(1, Math.min(9, parseInt(inp.value, 10) || 1)); if (st != null && q > st) q = st; i.qty = q; save(s); badge(); drawCart(); }; });
  }
  if (cart) drawCart();

  // ---- 주문서 ----
  var co = document.getElementById('co');
  if (co) (function () {
    var s = load(), items = s.cart || [];
    if (!items.length) { co.parentNode.innerHTML = '<p>주문할 상품이 없습니다. <a href="' + BASE + 'products/">신발·인솔 보기</a></p>'; return; }
    var t = sum(items);
    document.getElementById('coItems').innerHTML = '<ul class="co-items">' + items.map(function (i) { return '<li>' + esc(label(i)) + ' <span class="nw">×' + i.qty + '</span> <b class="nw">' + won(i.price * i.qty) + '</b></li>'; }).join('') + '</ul>';
    document.getElementById('cGoods').textContent = won(t.goods); document.getElementById('cShip').textContent = t.ship ? won(t.ship) : '무료'; document.getElementById('cTotal').textContent = won(t.total);
    document.getElementById('coPay').textContent = won(t.total) + ' 결제하기';
    var who = me(); var f = co;
    if (who) { f.bname.value = who.name; f.bphone.value = who.phone; document.getElementById('coWho').textContent = who.providerName + ' 로그인 회원으로 주문합니다.'; document.getElementById('ag2wrap').hidden = true; var a = (who.addrs || [])[0]; if (a) { f.same.checked = false; f.rname.value = a.name; f.rphone.value = a.phone; f.zip.value = a.zip; f.addr.value = a.addr; f.addr2.value = a.addr2; } }
    else document.getElementById('coWho').innerHTML = '로그인 없이 주문합니다. <a href="' + BASE + 'shop/login/">로그인하고 주문</a>';
    var syncSame = function () { if (f.same.checked) { f.rname.value = f.bname.value; f.rphone.value = f.bphone.value; } };
    f.same.onchange = syncSame; f.bname.oninput = syncSame; f.bphone.oninput = syncSame;
    f.addEventListener('submit', function (e) {
      e.preventDefault(); syncSame(); var m = document.getElementById('coMsg'), miss = [];
      var bad = []; var need = function (el, ok) { el.setAttribute('aria-invalid', ok ? 'false' : 'true'); if (!ok) bad.push(el); };
      need(f.bname, !!f.bname.value.trim()); need(f.bphone, phoneOk(f.bphone.value)); need(f.rname, !!f.rname.value.trim()); need(f.rphone, phoneOk(f.rphone.value)); need(f.zip, /^\d{5}$/.test(f.zip.value.trim())); need(f.addr, !!f.addr.value.trim()); need(document.getElementById('ag1'), document.getElementById('ag1').checked);
      if (!f.bname.value.trim()) miss.push('주문하시는 분 이름'); if (!phoneOk(f.bphone.value)) miss.push('주문하시는 분 휴대폰 번호');
      if (!f.rname.value.trim()) miss.push('받으시는 분 이름'); if (!phoneOk(f.rphone.value)) miss.push('받으시는 분 휴대폰 번호');
      if (!/^\d{5}$/.test(f.zip.value.trim())) miss.push('우편번호(숫자 5자리)'); if (!f.addr.value.trim()) miss.push('주소');
      if (!document.getElementById('ag1').checked) miss.push('주문·결제 동의');
      if (miss.length) { m.textContent = '확인해 주세요: ' + miss.join(', '); if (bad[0]) bad[0].focus(); return; }
      var s = load(); var items = s.cart || []; var lack = items.filter(function (i) { var st = stockOf(s, i.key, i.color, i.size); return st != null && st < i.qty; });
      if (lack.length) { m.textContent = '그 사이 재고가 줄었습니다: ' + lack.map(label).join(', ') + '. 장바구니에서 수량을 줄여 주세요.'; return; }
      var d = new Date(), day = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); s.orders = s.orders || [];
      var seq = s.orders.filter(function (o) { return o.no.indexOf('NTS' + day) === 0 && !o.example; }).length + 1;
      var no = 'NTS' + day + '-' + String(100 + seq).slice(1).padStart(3, '0'); var t = sum(items); var pay = f.pay.value;
      var o = { no: no, at: now(), channel: pay, member: who ? who.id : null, buyer: { name: f.bname.value.trim(), phone: normPhone(f.bphone.value), email: f.bmail.value.trim() }, ship: { name: f.rname.value.trim(), phone: normPhone(f.rphone.value), zip: f.zip.value.trim(), addr: f.addr.value.trim(), addr2: f.addr2.value.trim(), memo: f.memo.value, courier: '', invoice: '' }, items: items.map(function (i) { return { key: i.key, color: i.color, size: i.size, qty: i.qty, price: i.price }; }), goods: t.goods, shipFee: t.ship, amount: t.total, status: '결제 완료', hist: [{ t: now(), what: (pay === 'naverpay' ? '네이버페이' : '카드·간편결제') + ' 결제 완료(미리보기)' }] };
      s.orders.unshift(o);
      o.items.forEach(function (i) { var id = sk(i.key, i.color, i.size); if (s.stock && s.stock[id] != null) { s.stock[id] = Math.max(0, s.stock[id] - i.qty); var zs = D.sizes[i.key] || []; var vals = zs.map(function (z) { return stockOf(s, i.key, i.color, z); }); if (vals.length && vals.every(function (v) { return v === 0; })) { s.soldout = s.soldout || {}; s.soldout[i.key] = (s.soldout[i.key] || []).filter(function (c) { return c !== i.color; }).concat([i.color]); } } });
      if (who) { var mm = (s.members || []).filter(function (x) { return x.id === who.id; })[0]; if (mm && !(mm.addrs || []).length) mm.addrs = [{ name: o.ship.name, phone: o.ship.phone, zip: o.ship.zip, addr: o.ship.addr, addr2: o.ship.addr2 }]; }
      s.cart = []; s.log = s.log || []; s.log.unshift({ t: now(), who: '손님(미리보기)', what: '새 주문 ' + no, before: '', after: won(t.total) });
      save(s); sessionStorage.setItem('wm.last', no + '|' + o.buyer.phone); location.href = BASE + 'shop/done/';
    });
  })();

  // ---- 주문 완료 ----
  var done = document.getElementById('done');
  if (done) { var l = (sessionStorage.getItem('wm.last') || '').split('|'); var o = (load().orders || []).filter(function (x) { return x.no === l[0]; })[0];
    done.innerHTML = o ? '<table class="spec"><tbody><tr><th scope="row">주문번호</th><td><b>' + esc(o.no) + '</b></td></tr><tr><th scope="row">상품</th><td>' + o.items.map(function (i) { return esc(label(i)) + ' ×' + i.qty; }).join('<br>') + '</td></tr><tr><th scope="row">결제 금액</th><td>' + won(o.amount) + ' (' + (o.channel === 'naverpay' ? '네이버페이' : '카드·간편결제') + ')</td></tr><tr><th scope="row">받으시는 분</th><td>' + esc(o.ship.name) + ' · ' + esc(o.ship.addr) + ' ' + esc(o.ship.addr2) + '</td></tr></tbody></table><p class="btns"><a class="btn" href="' + BASE + 'shop/my/">주문 조회</a><a class="btn-line" href="' + BASE + 'products/">계속 둘러보기</a></p>' : '<p>방금 한 주문을 찾지 못했습니다. <a href="' + BASE + 'shop/my/">주문 조회</a>에서 찾아 주세요.</p>'; }

  // ---- 로그인 ----
  var row = document.getElementById('ssoRow');
  if (row) (function () {
    var sheet = document.getElementById('sheet'), prov = null, NAMES = { naver: '네이버', kakao: '카카오' };
    var draw = function () { var w = me(); document.getElementById('me').innerHTML = w ? '<p><b>' + esc(w.name) + '</b>님, ' + esc(w.providerName) + ' 계정으로 로그인되어 있습니다. <a href="' + BASE + 'shop/my/">내 주문</a> · <button type="button" class="btn-line btn-s" id="out">로그아웃</button></p>' : ''; row.hidden = !!w; var b = document.getElementById('out'); if (b) b.onclick = function () { sessionStorage.removeItem('wm.me'); draw(); }; };
    draw();
    row.querySelectorAll('[data-sso]').forEach(function (b) { b.onclick = function () { prov = b.getAttribute('data-sso'); var s = load(); var ex = (s.members || []).filter(function (x) { return x.provider === prov; })[0]; if (ex) { sessionStorage.setItem('wm.me', ex.id); draw(); return; } document.getElementById('sheetTitle').textContent = NAMES[prov] + ' 계정으로 처음 로그인'; sheet.hidden = false; document.getElementById('sheetTitle').focus(); }; });
    document.getElementById('jNo').onclick = function () { sheet.hidden = true; };
    document.getElementById('jOk').onclick = function () {
      var n = document.getElementById('jName').value.trim(), p = document.getElementById('jPhone').value.trim(), msg = document.getElementById('jMsg');
      if (!n || !phoneOk(p)) { msg.textContent = '이름과 휴대폰 번호를 확인해 주세요.'; return; }
      if (!['j1', 'j2', 'j3'].every(function (id) { return document.getElementById(id).checked; })) { msg.textContent = '필수 동의 세 가지에 모두 체크해 주세요.'; return; }
      var s = load(); s.members = s.members || []; var id = prov + '-' + Date.now().toString(36);
      s.members.push({ id: id, provider: prov, providerName: NAMES[prov], name: n, phone: normPhone(p), joined: now(), termsAt: now(), agreed: ['이용약관', '개인정보 수집·이용', '만 14세 이상'], addrs: [] });
      s.log = s.log || []; s.log.unshift({ t: now(), who: '손님(미리보기)', what: NAMES[prov] + ' 로그인 가입', before: '', after: n }); save(s);
      sessionStorage.setItem('wm.me', id); sheet.hidden = true; draw();
    };
  })();

  // ---- 주문 조회 + 교환·반품 신청 ----
  var list = document.getElementById('myList');
  if (list) (function () {
    var found = null;
    var mine = function () { var s = load(), w = me(); if (w) return (s.orders || []).filter(function (o) { return o.member === w.id; }); if (found) return (s.orders || []).filter(function (o) { return o.no === found[0] && o.buyer.phone.replace(/\D/g, '') === found[1]; }); return []; };
    var delivered = function (o) { var h = (o.hist || []).filter(function (x) { return x.what === '배송 완료'; })[0]; return h ? h.t.slice(0, 10) : null; };
    var draw = function () {
      var s = load(), os = mine(), w = me();
      document.getElementById('find').hidden = !!w;
      if (!os.length) { list.innerHTML = w ? '<p>' + esc(w.name) + '님 주문이 아직 없습니다.</p>' : found ? '<p>주문을 찾지 못했습니다. 주문번호와 휴대폰 번호를 확인해 주세요.</p>' : ''; return; }
      list.innerHTML = os.map(function (o) {
        var d = delivered(o), left = d ? D.return_days - Math.round((new Date(now().slice(0, 10)) - new Date(d)) / 86400000) : null;
        var rs = (s.returns || []).filter(function (r) { return r.order === o.no; });
        return '<div class="my-o"><p class="my-h"><b>' + esc(o.no) + '</b> <span class="small">' + esc(o.at) + '</span> <b class="st">' + esc(o.status) + '</b></p><p>' + o.items.map(function (i) { return esc(label(i)) + ' ×' + i.qty; }).join('<br>') + '</p><p class="small">결제 ' + won(o.amount) + (o.ship.invoice ? ' · 송장 ' + esc(o.ship.courier) + ' ' + esc(o.ship.invoice) : '') + '</p>' +
          (rs.length ? '<p class="small">' + rs.map(function (r) { return esc(r.type) + ' ' + esc(r.no) + ': <b>' + esc(r.status) + '</b>'; }).join('<br>') + '</p>' :
            o.status === '배송 완료' && left >= 0 ? '<details class="ret"><summary>교환·반품 신청 (' + left + '일 남음)</summary><form class="form" data-ret="' + esc(o.no) + '"><label><span>상품</span><select name="it">' + o.items.map(function (i, k) { return '<option value="' + k + '">' + esc(label(i)) + '</option>'; }).join('') + '</select></label><label><span>신청</span><select name="type"><option>사이즈 교환</option><option>반품</option></select></label><label><span>사유</span><select name="reason"><option>단순 변심(사이즈)</option><option>단순 변심</option><option>상품 불량</option><option>다른 상품이 옴</option></select></label><label><span>바꿀 사이즈</span><select name="to"></select></label><p class="small full" data-fee></p><p class="btns full"><button type="submit" class="btn">신청하기</button></p></form></details>' :
            o.status === '배송 완료' ? '<p class="small">받으신 날부터 ' + D.return_days + '일이 지나 여기서는 신청하실 수 없습니다. 고객센터로 연락해 주세요.</p>' : '') + '</div>';
      }).join('');
      list.querySelectorAll('form[data-ret]').forEach(function (f) {
        var o = mine().filter(function (x) { return x.no === f.getAttribute('data-ret'); })[0];
        var fill = function () { var i = o.items[f.it.value]; var s = load(); f.to.innerHTML = '<option value="">고르기</option>' + (D.sizes[i.key] || []).filter(function (z) { return z !== i.size; }).map(function (z) { var st = stockOf(s, i.key, i.color, z); return '<option value="' + z + '"' + (st === 0 ? ' disabled' : '') + '>' + z + (st === 0 ? ' (품절)' : '') + '</option>'; }).join(''); f.to.disabled = f.type.value !== '사이즈 교환'; var ch = /단순 변심/.test(f.reason.value); f.querySelector('[data-fee]').textContent = (ch ? (f.type.value === '반품' ? '단순 변심 반품은 반품 배송비 ' + won(D.return_fee) + '을 상자에 넣어 보내 주세요.' : '단순 변심 교환은 반품 배송비 ' + won(D.return_fee) + '을 상자에 넣어 보내 주세요. 교환품을 다시 보내는 배송비는 고객센터에서 안내해 드립니다.') : '상품 문제나 오배송은 배송비를 워킹마스터가 냅니다.') + ' 보낼 곳: ' + D.return_addr; };
        f.it.onchange = fill; f.type.onchange = fill; f.reason.onchange = fill; fill();
        f.onsubmit = function (e) { e.preventDefault(); var i = o.items[f.it.value], ex = f.type.value === '사이즈 교환'; if (ex && !f.to.value) { f.to.setAttribute('aria-invalid', 'true'); f.to.focus(); return; } var s = load(); s.returns = s.returns || []; var rno = 'R-' + String(s.returns.length + 1).padStart(4, '0');
          s.returns.unshift({ no: rno, order: o.no, at: now(), type: f.type.value, reason: f.reason.value, item: { key: i.key, color: i.color, size: i.size, qty: 1, price: i.price }, toSize: ex ? f.to.value : '', status: '접수', hist: [{ t: now(), what: '손님 신청(홈페이지)' }] });
          s.log = s.log || []; s.log.unshift({ t: now(), who: '손님(미리보기)', what: f.type.value + ' 신청 ' + rno, before: '', after: o.no }); save(s); draw(); };
      });
    };
    document.getElementById('find').addEventListener('submit', function (e) { e.preventDefault(); found = [e.target.no.value.trim(), e.target.phone.value.replace(/\D/g, '')]; draw(); });
    var l = (sessionStorage.getItem('wm.last') || '').split('|'); if (!me() && l[0]) found = [l[0], (l[1] || '').replace(/\D/g, '')];
    draw();
  })();
})();
