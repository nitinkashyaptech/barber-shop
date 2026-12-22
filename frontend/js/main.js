/**
 * BarberBook — Shared Navigation, Search & Shop Listing Logic (Phase 1)
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data) return;

  var escapeHTML = Data.escapeHTML;

  function initFooterYear() {
    var el = document.getElementById('footer-year');
    if (el) {
      el.textContent = String(new Date().getFullYear());
    }
  }

  function initMobileMenu() {
    var toggle = document.getElementById('nav-toggle');
    var menu = document.getElementById('mobile-menu');
    if (!toggle || !menu) return;

    toggle.addEventListener('click', function () {
      var isOpen = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    });

    menu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open menu');
      });
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && menu.classList.contains('open')) {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function initImageFallbacks(scope) {
    var root = scope || document;
    root.querySelectorAll('.media-frame img').forEach(function (img) {
      if (img.dataset.fallbackBound === '1') return;
      img.dataset.fallbackBound = '1';
      img.addEventListener('error', function () {
        var frame = img.closest('.media-frame');
        if (frame) frame.classList.add('is-broken');
      });
      if (img.complete && img.naturalWidth === 0) {
        var frame = img.closest('.media-frame');
        if (frame) frame.classList.add('is-broken');
      }
    });
  }

  var loadedShopsCache = [];
  var apiAvailable = null;

  function fetchJSON(url) {
    return fetch(url, {
      headers: { Accept: 'application/json' },
    }).then(function (res) {
      var contentType = res.headers.get('content-type') || '';
      if (contentType.indexOf('application/json') === -1) {
        var err = new Error('PHP_NOT_RUNNING');
        err.code = 'PHP_NOT_RUNNING';
        throw err;
      }
      return res.json().then(function (data) {
        if (!res.ok || !data || data.success === false) {
          var apiErr = new Error((data && data.error) || 'Failed to load data from server.');
          apiErr.code = 'API_ERROR';
          apiErr.status = res.status;
          throw apiErr;
        }
        return data;
      });
    });
  }

  function updateSourceNotice(mode, message) {
    var notice = document.getElementById('shops-source-notice');
    if (!notice) return;
    notice.classList.remove('notice-bar-error', 'notice-bar-success');
    if (mode === 'live') {
      notice.classList.add('notice-bar-success');
      notice.innerHTML = '<div><strong>Connected to MySQL 8:</strong> ' + escapeHTML(message) + '</div>';
    } else if (mode === 'error') {
      notice.classList.add('notice-bar-error');
      notice.innerHTML = '<div><strong>Database Error:</strong> ' + escapeHTML(message) + '</div>';
    } else {
      notice.innerHTML =
        '<div><strong>Preview Mode (No PHP Server Detected):</strong> ' +
        escapeHTML(message) +
        '</div>';
    }
  }

  function safeImageUrl(url) {
    var s = String(url || '').trim();
    if (
      s.indexOf('./') === 0 ||
      s.indexOf('/') === 0 ||
      s.indexOf('https://') === 0 ||
      s.indexOf('http://') === 0
    ) {
      return s;
    }
    return '';
  }

  function renderShopCards(container, shops, onResetFilters) {
    if (!container) return;

    if (!shops.length) {
      container.innerHTML =
        '<div class="empty-state" style="grid-column: 1 / -1;">' +
        '<h3>No Barber Shops Found</h3>' +
        '<p>Try searching with a different shop name or neighborhood such as Civil Lines, Ramghat Road, or Center Point.</p>' +
        '<button type="button" class="btn btn-outline btn-sm" id="empty-reset-btn">Show All Shops</button>' +
        '</div>';
      var resetBtn = document.getElementById('empty-reset-btn');
      if (resetBtn && typeof onResetFilters === 'function') {
        resetBtn.addEventListener('click', onResetFilters);
      }
      return;
    }

    container.innerHTML = shops
      .map(function (shop) {
        return (
          '<article class="shop-card">' +
          '<div class="media-frame">' +
          '<img src="' +
          escapeHTML(safeImageUrl(shop.image_url)) +
          '" alt="' +
          escapeHTML(shop.name) +
          ' interior" referrerpolicy="no-referrer" loading="lazy" />' +
          '<span class="media-fallback-label">' +
          escapeHTML(shop.name) +
          '</span>' +
          '</div>' +
          '<div class="shop-card-body">' +
          '<p class="shop-meta">' +
          escapeHTML(shop.area) +
          ', ' +
          escapeHTML(shop.city) +
          '<span class="sep" aria-hidden="true">·</span>' +
          escapeHTML(String(shop.chairs)) +
          ' Chairs</p>' +
          '<h3 class="shop-title">' +
          escapeHTML(shop.name) +
          '</h3>' +
          '<p class="shop-address">' +
          escapeHTML(shop.address) +
          '</p>' +
          '<p class="shop-description">' +
          escapeHTML(shop.description) +
          '</p>' +
          '<div class="shop-card-footer">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-view-shop="' +
          escapeHTML(String(shop.id)) +
          '">View Details</button>' +
          '<a href="./booking.html?shop=' +
          encodeURIComponent(String(shop.id)) +
          '" class="btn btn-primary btn-sm">Book Now</a>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    initImageFallbacks(container);

    container.querySelectorAll('[data-view-shop]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var shopId = Number(btn.getAttribute('data-view-shop'));
        if (apiAvailable === true) {
          fetchJSON('./api/shop.php?id=' + encodeURIComponent(String(shopId)))
            .then(function (data) {
              if (data.shop) openShopModal(data.shop);
            })
            .catch(function (err) {
              Data.showToast(err.message || 'Could not load shop details.');
            });
          return;
        }
        var localShop =
          loadedShopsCache.find(function (s) {
            return Number(s.id) === shopId;
          }) || Data.getShopById(shopId);
        if (localShop) openShopModal(localShop);
      });
    });
  }

  function openShopModal(shop) {
    var backdrop = document.getElementById('shop-detail-modal');
    var titleEl = document.getElementById('modal-shop-title');
    var bodyEl = document.getElementById('modal-shop-body');
    var bookLink = document.getElementById('modal-book-link');
    if (!backdrop || !titleEl || !bodyEl || !bookLink) return;

    titleEl.textContent = shop.name;
    bookLink.href = './booking.html?shop=' + encodeURIComponent(String(shop.id));

    var servicesText = Array.isArray(shop.services) && shop.services.length
      ? shop.services.join(' · ')
      : 'Haircut · Beard Grooming';

    bodyEl.innerHTML =
      '<div class="modal-media media-frame">' +
      '<img src="' +
      escapeHTML(safeImageUrl(shop.image_url)) +
      '" alt="' +
      escapeHTML(shop.name) +
      '" referrerpolicy="no-referrer" />' +
      '<span class="media-fallback-label">' +
      escapeHTML(shop.name) +
      '</span>' +
      '</div>' +
      '<p style="color: var(--text-secondary); margin-bottom: 18px; line-height: 1.6;">' +
      escapeHTML(shop.description) +
      '</p>' +
      '<dl class="summary-list" style="padding-top: 16px; border-top: 1px solid var(--border);">' +
      '<div class="summary-row"><dt>Address</dt><dd>' +
      escapeHTML(shop.address + ', ' + shop.city) +
      '</dd></div>' +
      '<div class="summary-row"><dt>Opening Hours</dt><dd class="mono">' +
      escapeHTML(shop.hours || '10:00 AM – 08:00 PM') +
      '</dd></div>' +
      '<div class="summary-row"><dt>Phone</dt><dd class="mono">' +
      escapeHTML(shop.phone || '—') +
      '</dd></div>' +
      '<div class="summary-row"><dt>Services</dt><dd>' +
      escapeHTML(servicesText) +
      '</dd></div>' +
      '</dl>';

    initImageFallbacks(bodyEl);
    backdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function initShopModal() {
    var backdrop = document.getElementById('shop-detail-modal');
    if (!backdrop) return;

    function closeModal() {
      backdrop.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    var closeBtn = document.getElementById('modal-close-btn');
    var dismissBtn = document.getElementById('modal-dismiss-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (dismissBtn) dismissBtn.addEventListener('click', closeModal);

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
        closeModal();
      }
    });
  }

  function filterShopsLocal(nameQuery, locationQuery) {
    var nameNorm = (nameQuery || '').trim().toLowerCase();
    var locNorm = (locationQuery || '').trim().toLowerCase();
    return Data.SAMPLE_SHOPS.filter(function (shop) {
      var matchesName = !nameNorm || shop.name.toLowerCase().indexOf(nameNorm) !== -1;
      var fullLoc = (shop.area + ' ' + shop.address + ' ' + shop.city).toLowerCase();
      var matchesLoc = !locNorm || fullLoc.indexOf(locNorm) !== -1;
      return matchesName && matchesLoc;
    });
  }

  function loadShops(nameQuery, locationQuery) {
    var qs = new URLSearchParams();
    if (nameQuery && nameQuery.trim()) qs.set('name', nameQuery.trim());
    if (locationQuery && locationQuery.trim()) qs.set('location', locationQuery.trim());
    var url = './api/shops.php' + (qs.toString() ? '?' + qs.toString() : '');

    return fetchJSON(url)
      .then(function (data) {
        apiAvailable = true;
        loadedShopsCache = Array.isArray(data.shops) ? data.shops : [];
        updateSourceNotice(
          'live',
          'Showing ' + loadedShopsCache.length + ' active shop' + (loadedShopsCache.length === 1 ? '' : 's') + ' loaded from MySQL via /api/shops.php.'
        );
        return loadedShopsCache;
      })
      .catch(function (err) {
        if (err && err.code === 'API_ERROR') {
          apiAvailable = true;
          updateSourceNotice('error', err.message || 'Could not reach MySQL database.');
          return [];
        }
        // Static preview fallback (e.g. Vite preview without Apache2/PHP)
        apiAvailable = false;
        loadedShopsCache = filterShopsLocal(nameQuery, locationQuery);
        updateSourceNotice(
          'preview',
          'Showing sample seed data locally. Deploy on Apache2 + PHP 8 + MySQL 8 to load live database records.'
        );
        return loadedShopsCache;
      });
  }

  function initHomePage() {
    var grid = document.getElementById('featured-shops-grid');
    if (!grid) return;

    var form = document.getElementById('home-search-form');
    var nameInput = document.getElementById('search-name');
    var locInput = document.getElementById('search-location');
    var resultsBar = document.getElementById('home-results-bar');
    var resultsCount = document.getElementById('home-results-count');
    var clearBtn = document.getElementById('home-clear-search');
    var timer = null;

    function applyFilter() {
      var n = nameInput ? nameInput.value : '';
      var l = locInput ? locInput.value : '';
      var hasQuery = Boolean(n.trim() || l.trim());

      loadShops(n, l).then(function (matched) {
        if (resultsBar && resultsCount) {
          if (hasQuery) {
            resultsBar.classList.remove('hidden');
            resultsCount.textContent =
              'Showing ' + matched.length + ' matching shop' + (matched.length === 1 ? '' : 's');
          } else {
            resultsBar.classList.add('hidden');
          }
        }
        renderShopCards(grid, matched, resetFilters);
      });
    }

    function scheduleFilter() {
      clearTimeout(timer);
      timer = setTimeout(applyFilter, 180);
    }

    function resetFilters() {
      if (nameInput) nameInput.value = '';
      if (locInput) locInput.value = '';
      applyFilter();
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        applyFilter();
        var section = document.getElementById('shops');
        if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    if (nameInput) nameInput.addEventListener('input', scheduleFilter);
    if (locInput) locInput.addEventListener('input', scheduleFilter);
    if (clearBtn) clearBtn.addEventListener('click', resetFilters);

    applyFilter();
  }

  function initDirectoryPage() {
    var grid = document.getElementById('directory-shops-grid');
    if (!grid) return;

    var form = document.getElementById('shops-search-form');
    var nameInput = document.getElementById('directory-name');
    var locInput = document.getElementById('directory-location');
    var resultsCount = document.getElementById('directory-results-count');
    var clearBtn = document.getElementById('directory-clear-search');
    var timer = null;

    function applyFilter() {
      var n = nameInput ? nameInput.value : '';
      var l = locInput ? locInput.value : '';
      var hasQuery = Boolean(n.trim() || l.trim());

      loadShops(n, l).then(function (matched) {
        if (resultsCount) {
          resultsCount.textContent =
            'Showing ' + matched.length + ' shop' + (matched.length === 1 ? '' : 's');
        }
        if (clearBtn) {
          clearBtn.classList.toggle('hidden', !hasQuery);
        }
        renderShopCards(grid, matched, resetFilters);
      });
    }

    function scheduleFilter() {
      clearTimeout(timer);
      timer = setTimeout(applyFilter, 180);
    }

    function resetFilters() {
      if (nameInput) nameInput.value = '';
      if (locInput) locInput.value = '';
      applyFilter();
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        applyFilter();
      });
    }

    if (nameInput) nameInput.addEventListener('input', scheduleFilter);
    if (locInput) locInput.addEventListener('input', scheduleFilter);
    if (clearBtn) clearBtn.addEventListener('click', resetFilters);

    // Honor optional query params
    var params = new URLSearchParams(window.location.search);
    if (params.get('name') && nameInput) nameInput.value = params.get('name');
    if (params.get('location') && locInput) locInput.value = params.get('location');

    applyFilter();
  }

  initFooterYear();
  initMobileMenu();
  initImageFallbacks(document);
  initShopModal();
  initHomePage();
  initDirectoryPage();
})();
