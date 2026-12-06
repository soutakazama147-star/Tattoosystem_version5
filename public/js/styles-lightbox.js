// public/js/styles-lightbox.js  (BROWSER script)
// Click a .style-card -> bubukas ang malaking image (lightbox). Walang redirect.
(function () {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.style-card'));
    if (!cards.length) return;
  
    // Kunin ang data ng bawat card
    var items = cards.map(function (card) {
      var nameEl = card.querySelector('.style-name');
      var descEl = card.querySelector('.style-desc');
      return {
        src: card.getAttribute('data-src') || '',
        name: nameEl ? nameEl.textContent.trim() : '',
        desc: descEl ? descEl.textContent.trim() : ''
      };
    });
  
    // Gawin ang lightbox
    var box = document.createElement('div');
    box.className = 'lb';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Tattoo photo viewer');
    box.innerHTML =
      '<button type="button" class="lb-close" aria-label="Close">&times;</button>' +
      '<button type="button" class="lb-nav lb-prev" aria-label="Previous photo">&#10094;</button>' +
      '<figure class="lb-fig">' +
        '<img class="lb-img" alt="">' +
        '<figcaption class="lb-cap">' +
          '<strong class="lb-name"></strong>' +
          '<span class="lb-desc"></span>' +
        '</figcaption>' +
      '</figure>' +
      '<button type="button" class="lb-nav lb-next" aria-label="Next photo">&#10095;</button>';
    document.body.appendChild(box);
  
    var imgEl = box.querySelector('.lb-img');
    var nameEl = box.querySelector('.lb-name');
    var descEl = box.querySelector('.lb-desc');
    var closeBtn = box.querySelector('.lb-close');
    var prevBtn = box.querySelector('.lb-prev');
    var nextBtn = box.querySelector('.lb-next');
  
    var current = 0;
    var lastFocus = null;
  
    function show(i) {
      current = (i + items.length) % items.length;
      var it = items[current];
      imgEl.src = it.src;
      imgEl.alt = it.name + ' tattoo';
      nameEl.textContent = it.name;
      descEl.textContent = it.desc;
    }
  
    function open(i) {
      lastFocus = document.activeElement;
      show(i);
      box.hidden = false;
      document.body.classList.add('lb-lock');
      closeBtn.focus();
    }
  
    function close() {
      box.hidden = true;
      document.body.classList.remove('lb-lock');
      imgEl.removeAttribute('src');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
  
    // Click / Enter / Space sa card
    cards.forEach(function (card, i) {
      card.addEventListener('click', function () { open(i); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open(i);
        }
      });
    });
  
    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', function (e) { e.stopPropagation(); show(current - 1); });
    nextBtn.addEventListener('click', function (e) { e.stopPropagation(); show(current + 1); });
  
    // Click sa madilim na background = close (hindi kapag sa image/buttons)
    box.addEventListener('click', function (e) {
      if (e.target === box) close();
    });
  
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(current - 1);
      else if (e.key === 'ArrowRight') show(current + 1);
    });
  
    // Swipe sa mobile
    var startX = null;
    box.addEventListener('touchstart', function (e) {
      startX = e.touches[0].clientX;
    }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    }, { passive: true });
  })();