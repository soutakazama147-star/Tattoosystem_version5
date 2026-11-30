// public/js/landingpage.js  (BROWSER script)
(function () {
  var MOBILE = window.matchMedia('(max-width: 768px)');
  var topbar = document.querySelector('.topbar');
  var links = document.querySelector('.top-links');
  if (!topbar || !links) return;

  Array.prototype.forEach.call(links.children, function (el) {
    if (el.querySelector('.txt')) return;
    var span = document.createElement('span');
    span.className = 'txt';
    while (el.firstChild) span.appendChild(el.firstChild);
    el.appendChild(span);
  });

  var burger = topbar.querySelector('.hamburger');
  if (!burger) {
    burger = document.createElement('button');
    burger.type = 'button';
    burger.className = 'hamburger';
    burger.hidden = true;
    burger.setAttribute('aria-label', 'Menu');
    burger.innerHTML = '<span class="bar"></span><span class="bar"></span><span class="bar"></span>';
    topbar.appendChild(burger);
  }
  if (!links.id) links.id = 'top-links';
  burger.setAttribute('aria-controls', links.id);
  burger.setAttribute('aria-expanded', 'false');

  function setTop() {
    topbar.style.setProperty('--menu-top', topbar.getBoundingClientRect().bottom + 'px');
  }
  function close() {
    links.classList.remove('open');
    burger.classList.remove('active');
    burger.setAttribute('aria-expanded', 'false');
  }
  function open() {
    setTop();
    links.classList.add('open');
    burger.classList.add('active');
    burger.setAttribute('aria-expanded', 'true');
  }
  function sync() {
    if (MOBILE.matches) {
      topbar.classList.add('menu-ready');
      burger.hidden = false;
      setTop();
    } else {
      topbar.classList.remove('menu-ready');
      burger.hidden = true;
      close();
    }
  }

  burger.addEventListener('click', function (e) {
    e.stopPropagation();
    if (links.classList.contains('open')) close(); else open();
  });
  links.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('a, button')) close();
  });
  document.addEventListener('click', function (e) {
    if (!links.classList.contains('open')) return;
    if (links.contains(e.target) || burger.contains(e.target)) return;
    close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      close();
      burger.focus();
    }
  });
  window.addEventListener('resize', function () {
    if (MOBILE.matches) setTop();
  });

  if (MOBILE.addEventListener) MOBILE.addEventListener('change', sync);
  else MOBILE.addListener(sync);

  sync();
})();