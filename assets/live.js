// 사이트 공통(공개판에도): 상품 사진 바꾸기, 목록 거르기.
(function () {
  // 상품 사진 바꾸기
  var main = document.getElementById('galMain') || {};
  document.querySelectorAll('.gal-th button').forEach(function (b) {
    b.addEventListener('click', function () {
      main.src = b.getAttribute('data-src'); main.alt = b.getAttribute('data-alt');
      document.querySelectorAll('.gal-th button').forEach(function (x) { x.removeAttribute('aria-current'); });
      b.setAttribute('aria-current', 'true');
    });
  });
  // 컬러를 가리키면 큰 사진을 그 컬러로
  document.querySelectorAll('.colors a[data-img]').forEach(function (a) {
    var show = function () {
      main.src = a.getAttribute('data-img'); main.alt = a.getAttribute('data-alt');
      document.querySelectorAll('.colors a[data-img]').forEach(function (x) { x.removeAttribute('aria-current'); });
      a.setAttribute('aria-current', 'true');
    };
    a.addEventListener('mouseenter', show); a.addEventListener('focus', show);
  });
  // 목록 거르기
  document.querySelectorAll('.filter button').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-f');
      document.querySelectorAll('.filter button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      document.querySelectorAll('section[data-kind]').forEach(function (s) { s.hidden = f !== 'all' && s.getAttribute('data-kind') !== f; });
    });
  });
})();
