/**
 * BarberBook — Fast Zero-Image Navigation, Search, Shop List & Quick Rebook
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data) return;

  var escapeHTML = Data.escapeHTML;
  var loadedShopsCache = [];
  var apiAvailable = null;

  function initFooterYear() {
    var el = document.getElementById('footer-year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  function initMobileMenu() {
    var toggle = document.getElementById('nav-toggle');
    var menu = document.getElementById('mobile-menu');
    if (!toggle || !menu) return;

    toggle.addEventListener('click', function () {
      var isOpen = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });

    menu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 820 && menu.classList.contains('open')) {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function updateSourceNotice(mode, message) {
    var notice = document.getElementById('shops-source-notice');
    if (!notice) return;
    notice.classList.remove('hidden', 'notice-bar-error', 'notice-bar-success');
    if (mode === 'live') {
      notice.classList.add('hidden');
    } else if (mode === 'error') {
      notice.classList.add('notice-bar-error');
      notice.innerHTML = '<div><strong>Database Error:</strong> ' + escapeHTML(message) + '</div>';
    } else {
      notice.innerHTML = '<div><strong>Preview Mode:</strong> ' + escapeHTML(message) + '</div>';
    }
  }

  function renderRegularShopBar() {
    var bar = document.getElementById('regular-shop-bar');
    if (!bar) return;
    var regular = Data.getRegularShop();
    if (!regular) {
      bar.classList.add('hidden');
      return;
    }

    document.getElementById('regular-shop-name').textContent = regular.name;
    document.getElementById('regular-shop-meta').textContent =
      regular.area + ', ' + regular.city + ' · ' + (regular.hours || '10:00 AM – 08:00 PM');
    document.getElementById('regular-shop-book').href =
      './booking.html?shop=' + encodeURIComponent(String(regular.id));
    bar.classList.remove('hidden');

    var clearBtn = document.getElementById('clear-regular-shop');
    if (clearBtn && !clearBtn.dataset.bound) {
      clearBtn.dataset.bound = '1';
      clearBtn.addEventListener('click', function () {
        Data.clearRegularShop();
        renderRegularShopBar();
        Data.showToast('Regular shop cleared.');
        var grid = document.getElementById('featured-shops-grid') || document.getElementById('directory-shops-grid');
        if (grid && loadedShopsCache.length) {
          renderShopCards(grid, loadedShopsCache);
        }
      });
    }
  }

  function renderShopCards(container, shops, onResetFilters) {
    if (!container) return;

    if (!shops.length) {
      container.innerHTML =
        '<div class="empty-state" style="grid-column: 1 / -1;">' +
        '<h3>No Barber Shops Found</h3>' +
        '<p>Try a different name or area like Civil Lines, Ramghat Road, or Center Point.</p>' +
        '<button type="button" class="btn btn-outline btn-sm" id="empty-reset-btn">Show All Shops</button>' +
        '</div>';
      var resetBtn = document.getElementById('empty-reset-btn');
      if (resetBtn && typeof onResetFilters === 'function') {
        resetBtn.addEventListener('click', onResetFilters);
      }
      return;
    }

    var regular = Data.getRegularShop();
    var regularId = regular ? Number(regular.id) : null;

    container.innerHTML = shops
      .map(function (shop) {
        var isRegular = regularId === Number(shop.id);
        return (
          '<article class="shop-card' +
          (isRegular ? ' is-regular' : '') +
          '">' +
          '<div class="shop-card-top">' +
          '<p class="shop-meta">' +
          escapeHTML(shop.area) +
          ', ' +
          escapeHTML(shop.city) +
          '</p>' +
          (isRegular ? '<span class="shop-regular-tag">Regular Shop</span>' : '') +
          '</div>' +
          '<h3 class="shop-title">' +
          escapeHTML(shop.name) +
          '</h3>' +
          '<p class="shop-address">' +
          escapeHTML(shop.address) +
          '</p>' +
          '<p class="shop-hours-line mono">' +
          escapeHTML(shop.hours || '10:00 AM – 08:00 PM') +
          '<span class="sep" aria-hidden="true">·</span>' +
          escapeHTML(String(shop.chairs || 3)) +
          ' Chairs</p>' +
          '<p class="shop-description">' +
          escapeHTML(shop.description) +
          '</p>' +
          '<div class="shop-card-footer">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-save-regular="' +
          escapeHTML(String(shop.id)) +
          '">' +
          (isRegular ? 'Saved' : 'Save Regular') +
          '</button>' +
          '<div class="shop-card-actions">' +
          '<button type="button" class="btn btn-outline btn-sm" data-view-shop="' +
          escapeHTML(String(shop.id)) +
          '">Details</button>' +
          '<a href="./booking.html?shop=' +
          encodeURIComponent(String(shop.id)) +
          '" class="btn btn-primary btn-sm">Book</a>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    container.querySelectorAll('[data-save-regular]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var shopId = Number(btn.getAttribute('data-save-regular'));
        var shop = shops.find(function (s) { return Number(s.id) === shopId; });
        if (!shop) return;
        Data.setRegularShop(shop);
        renderRegularShopBar();
        renderShopCards(container, shops, onResetFilters);
        Data.showToast(shop.name + ' saved as your regular shop.');
      });
    });

    container.querySelectorAll('[data-view-shop]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var shopId = Number(btn.getAttribute('data-view-shop'));
        if (apiAvailable === true) {
          Data.apiRequest('./api/shop.php?id=' + encodeURIComponent(String(shopId)))
            .then(function (data) {
              if (data.shop) openShopModal(data.shop);
            })
            .catch(function (err) {
              Data.showToast(err.message || 'Could not load shop details.');
            });
          return;
        }
        var localShop =
          loadedShopsCache.find(function (s) { return Number(s.id) === shopId; }) ||
          Data.getShopById(shopId);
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

    var servicesText =
      Array.isArray(shop.services) && shop.services.length
        ? shop.services.join(' · ')
        : 'Haircut · Beard Grooming';

    bodyEl.innerHTML =
      '<p style="color: var(--text-secondary); margin-bottom: 16px;">' +
      escapeHTML(shop.description) +
      '</p>' +
      '<dl class="summary-list" style="padding-top: 14px; border-top: 1px solid var(--border);">' +
      '<div class="summary-row"><dt>Address</dt><dd>' +
      escapeHTML(shop.address + ', ' + shop.city) +
      '</dd></div>' +
      '<div class="summary-row"><dt>Hours</dt><dd class="mono">' +
      escapeHTML(shop.hours || '10:00 AM – 08:00 PM') +
      '</dd></div>' +
      '<div class="summary-row"><dt>Phone</dt><dd class="mono">' +
      escapeHTML(shop.phone || '—') +
      '</dd></div>' +
      '<div class="summary-row"><dt>Services</dt><dd>' +
      escapeHTML(servicesText) +
      '</dd></div>' +
      '</dl>';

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
      if (e.key === 'Escape' && backdrop.classList.contains('is-open')) closeModal();
    });
  }

  function filterShopsLocal(nameQuery, locationQuery) {
    var n = (nameQuery || '').trim().toLowerCase();
    var l = (locationQuery || '').trim().toLowerCase();
    return Data.SAMPLE_SHOPS.filter(function (shop) {
      var matchName = !n || shop.name.toLowerCase().indexOf(n) !== -1;
      var locText = (shop.area + ' ' + shop.address + ' ' + shop.city).toLowerCase();
      var matchLoc = !l || locText.indexOf(l) !== -1;
      return matchName && matchLoc;
    });
  }

  function loadShops(nameQuery, locationQuery) {
    var qs = new URLSearchParams();
    if (nameQuery && nameQuery.trim()) qs.set('name', nameQuery.trim());
    if (locationQuery && locationQuery.trim()) qs.set('location', locationQuery.trim());
    var url = './api/shops.php' + (qs.toString() ? '?' + qs.toString() : '');

    return Data.apiRequest(url)
      .then(function (data) {
        apiAvailable = true;
        loadedShopsCache = Array.isArray(data.shops) ? data.shops : [];
        updateSourceNotice('live', '');
        return loadedShopsCache;
      })
      .catch(function (err) {
        if (err && err.code === 'API_ERROR') {
          apiAvailable = true;
          updateSourceNotice('error', err.message || 'Could not reach database.');
          return [];
        }
        apiAvailable = false;
        loadedShopsCache = filterShopsLocal(nameQuery, locationQuery);
        updateSourceNotice(
          'preview',
          'Showing sample shops (PHP backend not running in this static preview).'
        );
        return loadedShopsCache;
      });
  }

  function initShopListPage(config) {
    var grid = document.getElementById(config.gridId);
    if (!grid) return;

    var form = document.getElementById(config.formId);
    var nameInput = document.getElementById(config.nameId);
    var locInput = document.getElementById(config.locId);
    var resultsBar = config.resultsBarId ? document.getElementById(config.resultsBarId) : null;
    var resultsCount = document.getElementById(config.countId);
    var clearBtn = document.getElementById(config.clearId);
    var timer = null;

    function applyFilter() {
      var n = nameInput ? nameInput.value : '';
      var l = locInput ? locInput.value : '';
      var hasQuery = Boolean(n.trim() || l.trim());

      loadShops(n, l).then(function (matched) {
        if (resultsBar) resultsBar.classList.toggle('hidden', !hasQuery);
        if (resultsCount) {
          resultsCount.textContent =
            'Showing ' + matched.length + ' shop' + (matched.length === 1 ? '' : 's');
        }
        if (clearBtn && !resultsBar) {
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

    applyFilter();
  }

  initFooterYear();
  initMobileMenu();
  initShopModal();
  renderRegularShopBar();

  initShopListPage({
    gridId: 'featured-shops-grid',
    formId: 'home-search-form',
    nameId: 'search-name',
    locId: 'search-location',
    resultsBarId: 'home-results-bar',
    countId: 'home-results-count',
    clearId: 'home-clear-search',
  });

  initShopListPage({
    gridId: 'directory-shops-grid',
    formId: 'shops-search-form',
    nameId: 'directory-name',
    locId: 'directory-location',
    resultsBarId: null,
    countId: 'directory-results-count',
    clearId: 'directory-clear-search',
  });
})();
