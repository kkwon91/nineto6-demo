// 미리보기 전용 — 관리자 데모(localStorage 'wm.admin.v1')의 공지·문구·품절을 이 브라우저 화면에만 보여 준다. 공개판에는 싣지 않는다(공개판 품절은 products.json → 빌드).
(function () {
  var st = {};
  try { st = JSON.parse(localStorage.getItem('wm.admin.v1') || '{}'); } catch (e) {}
  var today = new Date().toISOString().slice(0, 10);
  // 공지 띠 — 기간 안에만
  var n = st.notice;
  var box = document.getElementById('notice');
  if (n && n.text && box && (!n.from || n.from <= today) && (!n.to || today <= n.to)) { box.textContent = n.text; box.hidden = false; }
  // 문구 바꾼 것
  var ed = st.edits || {};
  document.querySelectorAll('[data-p]').forEach(function (el) {
    var k = el.getAttribute('data-p'); if (ed[k] != null) el.textContent = ed[k];
  });
  // 품절(색 단위) — 관리자에서 품절을 켠 색만 글자를 새로 만들어 붙인다(HTML 에 숨긴 '품절' 글자를 미리 넣지 않음)
  var so = st.soldout || {};
  document.querySelectorAll('[data-model]').forEach(function (el) {
    var key = el.getAttribute('data-model'); var list = so[key] || [];
    var price = el.querySelector('.card-price');
    if (price && list.length) { var t = document.createElement('span'); t.className = 'soldout-tag'; t.textContent = list.join('·') + ' 품절'; price.appendChild(t); }
    el.querySelectorAll('li[data-color]').forEach(function (li) {
      if (list.indexOf(li.getAttribute('data-color')) < 0) return;
      li.classList.add('is-so'); var s = document.createElement('span'); s.className = 'so'; s.textContent = '품절'; li.appendChild(s);
    });
  });
  // JSON-LD: 품절을 켠 색의 Offer 에만 OutOfStock. 확인 안 된 재고는 'InStock' 으로 내보내지 않는다
  document.querySelectorAll('script[type="application/ld+json"]').forEach(function (sc) {
    try {
      var o = JSON.parse(sc.textContent); if (o['@type'] !== 'Product') return;
      var info = document.querySelector('.pd-info'); var key = info ? info.getAttribute('data-model') : null;
      var list = so[key] || [];
      (o.offers || []).forEach(function (of) { var c = (of.name.match(/\(([^)]+)\)$/) || [])[1]; if (list.indexOf(c) >= 0) of.availability = 'https://schema.org/OutOfStock'; else delete of.availability; });
      if (ed[key + '.line'] != null) o.description = ed[key + '.line'];
      sc.textContent = JSON.stringify(o);
    } catch (e) {}
  });
  // 구매 버튼 누름 기록(데모: 관리자에서 상품별로 셈)
  document.querySelectorAll('a[href*="walking-master.com/"]').forEach(function (a) {
    a.addEventListener('click', function () {
      try { var s = JSON.parse(localStorage.getItem('wm.admin.v1') || '{}'); s.clicks = s.clicks || {}; var k = (a.closest('[data-model]') || {}).getAttribute ? a.closest('[data-model]').getAttribute('data-model') : 'etc'; s.clicks[k] = (s.clicks[k] || 0) + 1; localStorage.setItem('wm.admin.v1', JSON.stringify(s)); } catch (e) {}
    });
  });
})();
