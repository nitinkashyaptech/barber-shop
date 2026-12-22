/**
 * BarberBook — Super Admin Control Panel
 * Live LAMP: uses /api/admin/*.php secured by ADMIN PHP session.
 * Static preview fallback uses localStorage so UI is testable offline.
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data || !document.getElementById('admin-shops-tbody')) return;

  var escapeHTML = Data.escapeHTML;

  var state = {
    apiLive: null,
    admin: null,
    shops: [],
    appointments: [],
    stats: { total_shops: 0, pending_shops: 0, approved_shops: 0, today_bookings: 0 },
    activeTab: 'PENDING',
    searchQuery: '',
    aptShopFilter: '',
  };

  var modeNotice = document.getElementById('admin-mode-notice');
  var adminMeta = document.getElementById('admin-meta');
  var searchWrap = document.getElementById('admin-search-wrap');
  var searchInput = document.getElementById('admin-search');

  var shopsSection = document.getElementById('admin-shops-section');
  var addSection = document.getElementById('admin-add-section');
  var aptsSection = document.getElementById('admin-apts-section');

  var shopsHeading = document.getElementById('admin-shops-heading');
  var shopsTbody = document.getElementById('admin-shops-tbody');
  var shopsCards = document.getElementById('admin-shops-cards');
  var shopsTableWrap = document.getElementById('admin-shops-table-wrap');
  var shopsEmpty = document.getElementById('admin-shops-empty');
  var shopsEmptyCopy = document.getElementById('admin-shops-empty-copy');

  var aptsHeading = document.getElementById('admin-apts-heading');
  var aptsFilter = document.getElementById('admin-apt-shop-filter');
  var aptsTbody = document.getElementById('admin-apts-tbody');
  var aptsCards = document.getElementById('admin-apts-cards');
  var aptsTableWrap = document.getElementById('admin-apts-table-wrap');
  var aptsEmpty = document.getElementById('admin-apts-empty');

  var addForm = document.getElementById('admin-add-shop-form');
  var addError = document.getElementById('admin-add-error');
  var addSubmit = document.getElementById('admin-add-submit');

  var editModal = document.getElementById('edit-shop-modal');
  var editForm = document.getElementById('edit-shop-form');
  var passModal = document.getElementById('reset-pass-modal');
  var passForm = document.getElementById('reset-pass-form');

  function safePhoneHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
  }

  function statusClass(status) {
    if (status === 'APPROVED' || status === 'CONFIRMED') return 'status-confirmed';
    if (status === 'SUSPENDED' || status === 'CANCELLED') return 'status-cancelled';
    return 'status-pending';
  }

  function updateKPIs() {
    document.getElementById('adm-kpi-total').textContent = String(state.stats.total_shops || 0);
    document.getElementById('adm-kpi-pending').textContent = String(state.stats.pending_shops || 0);
    document.getElementById('adm-kpi-approved').textContent = String(state.stats.approved_shops || 0);
    document.getElementById('adm-kpi-today').textContent = String(state.stats.today_bookings || 0);
  }

  function populateShopFilterDropdown() {
    if (!aptsFilter) return;
    var current = aptsFilter.value;
    aptsFilter.innerHTML =
      '<option value="">All Shops</option>' +
      state.shops
        .map(function (s) {
          return '<option value="' + escapeHTML(String(s.id)) + '">' + escapeHTML(s.name) + ' (' + escapeHTML(s.area) + ')</option>';
        })
        .join('');
    aptsFilter.value = current;
  }

  function setTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
      var active = btn.getAttribute('data-admin-tab') === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    shopsSection.classList.toggle('hidden', tab !== 'PENDING' && tab !== 'SHOPS' && tab !== 'APPROVED');
    addSection.classList.toggle('hidden', tab !== 'ADD');
    aptsSection.classList.toggle('hidden', tab !== 'APPOINTMENTS');
    if (searchWrap) searchWrap.classList.toggle('hidden', tab === 'ADD');

    if (tab === 'APPOINTMENTS') {
      renderAppointments();
    } else if (tab === 'PENDING' || tab === 'SHOPS' || tab === 'APPROVED') {
      renderShops();
    }
  }

  function getFilteredShops() {
    var q = state.searchQuery.trim().toLowerCase();
    return state.shops.filter(function (s) {
      var matchTab = true;
      if (state.activeTab === 'PENDING') matchTab = s.approval_status === 'PENDING';
      if (state.activeTab === 'APPROVED') matchTab = s.approval_status === 'APPROVED';

      var matchSearch =
        !q ||
        String(s.name).toLowerCase().indexOf(q) !== -1 ||
        String(s.area).toLowerCase().indexOf(q) !== -1 ||
        String(s.city).toLowerCase().indexOf(q) !== -1 ||
        String(s.owner_name || '').toLowerCase().indexOf(q) !== -1 ||
        String(s.owner_email || '').toLowerCase().indexOf(q) !== -1;

      return matchTab && matchSearch;
    });
  }

  function renderShops() {
    updateKPIs();
    var list = getFilteredShops();
    var labelMap = {
      PENDING: 'Pending Approval',
      APPROVED: 'Live Shops',
      SHOPS: 'All Registered Shops',
    };
    shopsHeading.textContent = (labelMap[state.activeTab] || 'Shops') + ' (' + list.length + ')';

    if (!list.length) {
      shopsTbody.innerHTML = '';
      shopsCards.innerHTML = '';
      shopsTableWrap.classList.add('hidden');
      shopsEmptyCopy.textContent =
        state.activeTab === 'PENDING'
          ? 'No new shop registrations waiting for approval right now.'
          : 'No shops match your search.';
      shopsEmpty.classList.remove('hidden');
      return;
    }

    shopsEmpty.classList.add('hidden');
    shopsTableWrap.classList.remove('hidden');

    function actionButtons(shop) {
      var html = '';
      if (shop.approval_status === 'PENDING') {
        html += '<button type="button" class="btn btn-confirm-outline btn-sm" data-approve-id="' + escapeHTML(String(shop.id)) + '">Approve</button>';
        html += '<button type="button" class="btn btn-danger-outline btn-sm" data-suspend-id="' + escapeHTML(String(shop.id)) + '">Reject</button>';
      } else if (shop.approval_status === 'APPROVED') {
        html += '<button type="button" class="btn btn-danger-outline btn-sm" data-suspend-id="' + escapeHTML(String(shop.id)) + '">Suspend</button>';
      } else {
        html += '<button type="button" class="btn btn-confirm-outline btn-sm" data-approve-id="' + escapeHTML(String(shop.id)) + '">Activate</button>';
      }
      html += '<button type="button" class="btn btn-outline btn-sm" data-edit-id="' + escapeHTML(String(shop.id)) + '">Edit</button>';
      html += '<button type="button" class="btn btn-ghost btn-sm" data-pass-user="' + escapeHTML(String(shop.owner_user_id)) + '" data-pass-email="' + escapeHTML(shop.owner_email || '') + '">Password</button>';
      return html;
    }

    shopsTbody.innerHTML = list
      .map(function (shop) {
        return (
          '<tr>' +
          '<td><strong>' + escapeHTML(shop.name) + '</strong><br><span class="row-subtext">' + escapeHTML(shop.area) + ', ' + escapeHTML(shop.city) + ' · ' + escapeHTML(shop.hours || '') + '</span></td>' +
          '<td>' + escapeHTML(shop.owner_name || '—') + '<br><span class="row-subtext mono">' + escapeHTML(shop.owner_email || '') + '</span></td>' +
          '<td><span class="status-text ' + statusClass(shop.approval_status) + '">' + escapeHTML(shop.approval_status) + '</span></td>' +
          '<td class="mono">' + escapeHTML(String(shop.today_bookings || 0)) + ' / ' + escapeHTML(String(shop.total_bookings || 0)) + '</td>' +
          '<td><div class="row-actions">' + actionButtons(shop) + '</div></td>' +
          '</tr>'
        );
      })
      .join('');

    shopsCards.innerHTML = list
      .map(function (shop) {
        return (
          '<article class="apt-card">' +
          '<div class="apt-card-top">' +
          '<strong class="apt-card-time">' + escapeHTML(shop.name) + '</strong>' +
          '<span class="status-text ' + statusClass(shop.approval_status) + '">' + escapeHTML(shop.approval_status) + '</span>' +
          '</div>' +
          '<p class="apt-card-name">' + escapeHTML(shop.owner_name || '—') + '</p>' +
          '<p class="apt-card-meta mono">' +
          escapeHTML(shop.area) + ', ' + escapeHTML(shop.city) +
          '<span class="sep" aria-hidden="true">·</span>' +
          escapeHTML(shop.owner_email || '') +
          '<span class="sep" aria-hidden="true">·</span>' +
          'Today ' + escapeHTML(String(shop.today_bookings || 0)) + ' / Total ' + escapeHTML(String(shop.total_bookings || 0)) +
          '</p>' +
          '<div class="apt-card-actions">' + actionButtons(shop) + '</div>' +
          '</article>'
        );
      })
      .join('');

    function bindShopBtns(root) {
      root.querySelectorAll('[data-approve-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          changeShopStatus(btn.getAttribute('data-approve-id'), 'APPROVED');
        });
      });
      root.querySelectorAll('[data-suspend-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          changeShopStatus(btn.getAttribute('data-suspend-id'), 'SUSPENDED');
        });
      });
      root.querySelectorAll('[data-edit-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-edit-id');
          var shop = state.shops.find(function (s) { return String(s.id) === String(id); });
          if (shop) openEditModal(shop);
        });
      });
      root.querySelectorAll('[data-pass-user]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          openPassModal(btn.getAttribute('data-pass-user'), btn.getAttribute('data-pass-email'));
        });
      });
    }

    bindShopBtns(shopsTbody);
    bindShopBtns(shopsCards);
  }

  function renderAppointments() {
    var q = state.searchQuery.trim().toLowerCase();
    var shopIdFilter = aptsFilter ? aptsFilter.value : '';

    var list = state.appointments.filter(function (apt) {
      var matchShop = !shopIdFilter || String(apt.shop_id) === String(shopIdFilter);
      var matchQ =
        !q ||
        String(apt.customer_name).toLowerCase().indexOf(q) !== -1 ||
        String(apt.customer_phone).toLowerCase().indexOf(q) !== -1 ||
        String(apt.shop_name || '').toLowerCase().indexOf(q) !== -1 ||
        String(apt.booking_code || '').toLowerCase().indexOf(q) !== -1;
      return matchShop && matchQ;
    });

    aptsHeading.textContent = 'All Bookings (' + list.length + ')';

    if (!list.length) {
      aptsTbody.innerHTML = '';
      aptsCards.innerHTML = '';
      aptsTableWrap.classList.add('hidden');
      aptsEmpty.classList.remove('hidden');
      return;
    }

    aptsEmpty.classList.add('hidden');
    aptsTableWrap.classList.remove('hidden');

    function aptBtns(apt) {
      var html = '<a href="' + escapeHTML(safePhoneHref(apt.customer_phone)) + '" class="btn btn-outline btn-sm">Call</a>';
      if (apt.status === 'PENDING') {
        html += '<button type="button" class="btn btn-confirm-outline btn-sm" data-apt-confirm="' + escapeHTML(String(apt.id)) + '">Confirm</button>';
        html += '<button type="button" class="btn btn-danger-outline btn-sm" data-apt-cancel="' + escapeHTML(String(apt.id)) + '">Cancel</button>';
      } else if (apt.status === 'CONFIRMED') {
        html += '<button type="button" class="btn btn-danger-outline btn-sm" data-apt-cancel="' + escapeHTML(String(apt.id)) + '">Cancel</button>';
      }
      return html;
    }

    aptsTbody.innerHTML = list
      .map(function (apt) {
        return (
          '<tr>' +
          '<td class="mono"><strong>' + escapeHTML(Data.getSlotLabel(apt.start_time)) + '</strong><br><span class="row-subtext">' + escapeHTML(Data.formatDisplayDate(apt.appointment_date)) + '</span></td>' +
          '<td>' + escapeHTML(apt.shop_name || ('Shop #' + apt.shop_id)) + '<br><span class="row-subtext">' + escapeHTML(apt.booking_code || '') + '</span></td>' +
          '<td>' + escapeHTML(apt.customer_name) + '</td>' +
          '<td class="mono"><a class="phone-link" href="' + escapeHTML(safePhoneHref(apt.customer_phone)) + '">' + escapeHTML(apt.customer_phone) + '</a></td>' +
          '<td><span class="status-text ' + statusClass(apt.status) + '">' + escapeHTML(apt.status) + '</span></td>' +
          '<td><div class="row-actions">' + aptBtns(apt) + '</div></td>' +
          '</tr>'
        );
      })
      .join('');

    aptsCards.innerHTML = list
      .map(function (apt) {
        return (
          '<article class="apt-card">' +
          '<div class="apt-card-top">' +
          '<strong class="apt-card-time mono">' + escapeHTML(Data.getSlotLabel(apt.start_time)) + '</strong>' +
          '<span class="status-text ' + statusClass(apt.status) + '">' + escapeHTML(apt.status) + '</span>' +
          '</div>' +
          '<p class="apt-card-name">' + escapeHTML(apt.customer_name) + ' — ' + escapeHTML(apt.shop_name || '') + '</p>' +
          '<p class="apt-card-meta mono">' +
          escapeHTML(apt.customer_phone) +
          '<span class="sep" aria-hidden="true">·</span>' +
          escapeHTML(Data.formatDisplayDate(apt.appointment_date)) +
          '<span class="sep" aria-hidden="true">·</span>' +
          escapeHTML(apt.booking_code || '') +
          '</p>' +
          '<div class="apt-card-actions">' + aptBtns(apt) + '</div>' +
          '</article>'
        );
      })
      .join('');

    function bindAptBtns(root) {
      root.querySelectorAll('[data-apt-confirm]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          changeAptStatus(btn.getAttribute('data-apt-confirm'), 'CONFIRMED');
        });
      });
      root.querySelectorAll('[data-apt-cancel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          changeAptStatus(btn.getAttribute('data-apt-cancel'), 'CANCELLED');
        });
      });
    }
    bindAptBtns(aptsTbody);
    bindAptBtns(aptsCards);
  }

  function recomputePreviewStats() {
    var today = Data.getTodayISO();
    state.shops.forEach(function (s) {
      var shopApts = state.appointments.filter(function (a) { return Number(a.shop_id) === Number(s.id); });
      s.total_bookings = shopApts.length;
      s.today_bookings = shopApts.filter(function (a) { return a.appointment_date === today && a.status !== 'CANCELLED'; }).length;
    });
    state.stats = {
      total_shops: state.shops.length,
      pending_shops: state.shops.filter(function (s) { return s.approval_status === 'PENDING'; }).length,
      approved_shops: state.shops.filter(function (s) { return s.approval_status === 'APPROVED'; }).length,
      today_bookings: state.appointments.filter(function (a) { return a.appointment_date === today && a.status !== 'CANCELLED'; }).length,
    };
  }

  function loadAll() {
    Data.apiRequest('./api/admin/shops.php')
      .then(function (data) {
        state.apiLive = true;
        state.admin = data.admin;
        state.shops = Array.isArray(data.shops) ? data.shops : [];
        state.stats = data.stats || state.stats;
        adminMeta.textContent = (state.admin && state.admin.email) || 'Super Admin';
        modeNotice.classList.add('hidden');
        populateShopFilterDropdown();
        renderShops();
        return Data.apiRequest('./api/admin/appointments.php');
      })
      .then(function (aptData) {
        if (!aptData) return;
        state.appointments = Array.isArray(aptData.appointments) ? aptData.appointments : [];
        if (state.activeTab === 'APPOINTMENTS') renderAppointments();
      })
      .catch(function (err) {
        if (err && err.code === 'API_ERROR' && (err.status === 401 || err.status === 403)) {
          window.location.href = './login.html';
          return;
        }
        if (err && err.code === 'API_ERROR') {
          modeNotice.classList.remove('hidden');
          modeNotice.classList.add('notice-bar-error');
          modeNotice.innerHTML = '<div><strong>Error:</strong> ' + escapeHTML(err.message) + '</div>';
          return;
        }
        // Static preview fallback
        var session = Data.getPreviewOwnerSession();
        if (!session || session.role !== 'ADMIN') {
          window.location.href = './login.html';
          return;
        }
        state.apiLive = false;
        state.admin = session;
        adminMeta.textContent = session.email + ' (Preview)';
        modeNotice.classList.remove('hidden');
        modeNotice.innerHTML = '<div><strong>Preview Mode:</strong> Changes save in browser storage only. Live EC2 persists to MySQL.</div>';
        state.shops = Data.loadPreviewShops();
        var rawApts = Data.loadPreviewAppointments();
        state.appointments = rawApts.map(function (a) {
          var shop = state.shops.find(function (s) { return Number(s.id) === Number(a.shop_id); });
          return Object.assign({}, a, { shop_name: shop ? shop.name : 'Shop #' + a.shop_id });
        });
        recomputePreviewStats();
        populateShopFilterDropdown();
        renderShops();
        if (state.activeTab === 'APPOINTMENTS') renderAppointments();
      });
  }

  function changeShopStatus(shopId, nextStatus) {
    if (state.apiLive) {
      Data.apiRequest('./api/admin/shop-status.php', {
        method: 'PATCH',
        body: { shop_id: Number(shopId), approval_status: nextStatus },
      })
        .then(function (data) {
          Data.showToast(data.message || 'Shop status updated.');
          loadAll();
        })
        .catch(function (err) {
          Data.showToast(err.message || 'Could not update shop.');
        });
      return;
    }

    var shops = Data.loadPreviewShops();
    shops.forEach(function (s) {
      if (String(s.id) === String(shopId)) {
        s.approval_status = nextStatus;
        s.is_active = nextStatus === 'APPROVED';
      }
    });
    Data.savePreviewShops(shops);
    Data.showToast(nextStatus === 'APPROVED' ? 'Shop approved (preview).' : 'Shop suspended (preview).');
    loadAll();
  }

  function changeAptStatus(aptId, nextStatus) {
    if (state.apiLive) {
      Data.apiRequest('./api/admin/appointment-status.php', {
        method: 'PATCH',
        body: { id: Number(aptId), status: nextStatus },
      })
        .then(function (data) {
          Data.showToast(data.message || 'Booking updated.');
          loadAll();
        })
        .catch(function (err) {
          Data.showToast(err.message || 'Could not update booking.');
        });
      return;
    }

    var all = Data.loadPreviewAppointments();
    all.forEach(function (a) {
      if (String(a.id) === String(aptId)) a.status = nextStatus;
    });
    Data.savePreviewAppointments(all);
    Data.showToast(nextStatus === 'CONFIRMED' ? 'Booking confirmed.' : 'Booking cancelled.');
    loadAll();
  }

  function openEditModal(shop) {
    document.getElementById('edit-shop-id').value = String(shop.id);
    document.getElementById('edit-name').value = shop.name || '';
    document.getElementById('edit-area').value = shop.area || '';
    document.getElementById('edit-city').value = shop.city || '';
    document.getElementById('edit-address').value = shop.address || '';
    document.getElementById('edit-hours').value = shop.hours || '';
    document.getElementById('edit-chairs').value = String(shop.chairs || 3);
    document.getElementById('edit-phone').value = shop.phone || '';
    document.getElementById('edit-services').value = Array.isArray(shop.services) ? shop.services.join(', ') : '';
    document.getElementById('edit-description').value = shop.description || '';
    editModal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeEditModal() {
    editModal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  function openPassModal(userId, email) {
    document.getElementById('reset-owner-user-id').value = String(userId);
    document.getElementById('reset-owner-label').textContent = 'Set a new login password for: ' + email;
    document.getElementById('reset-new-password').value = '';
    passModal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closePassModal() {
    passModal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  editForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var payload = {
      shop_id: Number(document.getElementById('edit-shop-id').value),
      name: document.getElementById('edit-name').value.trim(),
      area: document.getElementById('edit-area').value.trim(),
      city: document.getElementById('edit-city').value.trim(),
      address: document.getElementById('edit-address').value.trim(),
      hours: document.getElementById('edit-hours').value.trim(),
      chairs: Number(document.getElementById('edit-chairs').value) || 3,
      phone: document.getElementById('edit-phone').value.trim(),
      services: document.getElementById('edit-services').value.trim(),
      description: document.getElementById('edit-description').value.trim(),
    };

    if (state.apiLive) {
      Data.apiRequest('./api/admin/shop-update.php', { method: 'PATCH', body: payload })
        .then(function (data) {
          Data.showToast(data.message || 'Shop updated.');
          closeEditModal();
          loadAll();
        })
        .catch(function (err) {
          Data.showToast(err.message || 'Could not update shop.');
        });
      return;
    }

    var shops = Data.loadPreviewShops();
    shops.forEach(function (s) {
      if (Number(s.id) === payload.shop_id) {
        s.name = payload.name;
        s.area = payload.area;
        s.city = payload.city;
        s.address = payload.address;
        s.hours = payload.hours;
        s.chairs = payload.chairs;
        s.phone = payload.phone;
        s.services = payload.services ? payload.services.split(',').map(function (v) { return v.trim(); }).filter(Boolean) : [];
        s.description = payload.description;
      }
    });
    Data.savePreviewShops(shops);
    Data.showToast('Shop updated (preview).');
    closeEditModal();
    loadAll();
  });

  passForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var userId = Number(document.getElementById('reset-owner-user-id').value);
    var newPassword = document.getElementById('reset-new-password').value;
    if (newPassword.length < 8) {
      Data.showToast('Password must be at least 8 characters.');
      return;
    }

    if (state.apiLive) {
      Data.apiRequest('./api/admin/owner-password.php', {
        method: 'PATCH',
        body: { owner_user_id: userId, new_password: newPassword },
      })
        .then(function (data) {
          Data.showToast(data.message || 'Password updated.');
          closePassModal();
        })
        .catch(function (err) {
          Data.showToast(err.message || 'Could not reset password.');
        });
      return;
    }

    var shops = Data.loadPreviewShops();
    shops.forEach(function (s) {
      if (Number(s.owner_user_id) === userId) s.preview_pass = newPassword;
    });
    Data.savePreviewShops(shops);
    Data.showToast('Password updated (preview).');
    closePassModal();
  });

  addForm.addEventListener('submit', function (e) {
    e.preventDefault();
    addError.classList.add('hidden');
    var payload = {
      owner_name: document.getElementById('add-owner-name').value.trim(),
      owner_phone: document.getElementById('add-owner-phone').value.replace(/\D+/g, ''),
      owner_email: document.getElementById('add-owner-email').value.trim().toLowerCase(),
      owner_password: document.getElementById('add-owner-password').value,
      shop_name: document.getElementById('add-shop-name').value.trim(),
      area: document.getElementById('add-area').value.trim(),
      address: document.getElementById('add-address').value.trim(),
      city: document.getElementById('add-city').value.trim() || 'Aligarh',
      hours: document.getElementById('add-hours').value.trim() || '10:00 AM – 08:00 PM',
      chairs: Number(document.getElementById('add-chairs').value) || 3,
      services: document.getElementById('add-services').value.trim(),
      description: document.getElementById('add-description').value.trim(),
    };

    if (!payload.owner_name || !/^[6-9]\d{9}$/.test(payload.owner_phone) || !payload.owner_email || payload.owner_password.length < 8 || !payload.shop_name || !payload.area || !payload.address) {
      addError.textContent = 'Please fill all required fields (10-digit mobile, min 8 char password).';
      addError.classList.remove('hidden');
      return;
    }

    if (state.apiLive) {
      addSubmit.disabled = true;
      addSubmit.textContent = 'Creating...';
      Data.apiRequest('./api/admin/shops.php', { method: 'POST', body: payload })
        .then(function (data) {
          Data.showToast(data.message || 'Shop created.');
          addForm.reset();
          document.getElementById('add-city').value = 'Aligarh';
          document.getElementById('add-hours').value = '10:00 AM – 08:00 PM';
          document.getElementById('add-chairs').value = '3';
          setTab('SHOPS');
          loadAll();
        })
        .catch(function (err) {
          addError.textContent = err.message || 'Could not create shop.';
          addError.classList.remove('hidden');
        })
        .finally(function () {
          addSubmit.disabled = false;
          addSubmit.textContent = 'Create & Approve Shop';
        });
      return;
    }

    var shops = Data.loadPreviewShops();
    var nextId = shops.reduce(function (m, s) { return Math.max(m, Number(s.id) || 0); }, 3) + 1;
    shops.push({
      id: nextId,
      owner_user_id: 200 + nextId,
      owner_name: payload.owner_name,
      owner_email: payload.owner_email,
      owner_phone: payload.owner_phone,
      preview_pass: payload.owner_password,
      name: payload.shop_name,
      area: payload.area,
      address: payload.address,
      city: payload.city,
      hours: payload.hours,
      chairs: payload.chairs,
      phone: '+91 ' + payload.owner_phone,
      description: payload.description || 'Haircuts, fades, shaves, and beard grooming.',
      services: payload.services ? payload.services.split(',').map(function (v) { return v.trim(); }).filter(Boolean) : ['Haircut', 'Beard Trim'],
      approval_status: 'APPROVED',
      is_active: true,
      total_bookings: 0,
      today_bookings: 0,
    });
    Data.savePreviewShops(shops);
    addForm.reset();
    Data.showToast('Shop created and approved (preview).');
    setTab('SHOPS');
    loadAll();
  });

  function handleLogout() {
    if (state.apiLive) {
      Data.apiRequest('./api/auth/logout.php', { method: 'POST' })
        .finally(function () { window.location.href = './login.html'; });
      return;
    }
    Data.clearPreviewOwnerSession();
    window.location.href = './login.html';
  }

  document.querySelectorAll('[data-admin-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () { setTab(btn.getAttribute('data-admin-tab')); });
  });
  document.querySelectorAll('[data-admin-kpi]').forEach(function (btn) {
    btn.addEventListener('click', function () { setTab(btn.getAttribute('data-admin-kpi')); });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.searchQuery = searchInput.value;
      if (state.activeTab === 'APPOINTMENTS') renderAppointments();
      else renderShops();
    });
  }
  if (aptsFilter) aptsFilter.addEventListener('change', renderAppointments);

  document.getElementById('admin-open-add-tab').addEventListener('click', function () { setTab('ADD'); });
  document.getElementById('admin-cancel-add').addEventListener('click', function () { setTab('SHOPS'); });
  document.getElementById('admin-show-all-shops').addEventListener('click', function () { setTab('SHOPS'); });
  document.getElementById('admin-refresh-btn').addEventListener('click', loadAll);
  document.getElementById('admin-logout-btn').addEventListener('click', handleLogout);
  document.getElementById('admin-mobile-logout-btn').addEventListener('click', handleLogout);

  document.getElementById('edit-shop-close').addEventListener('click', closeEditModal);
  document.getElementById('edit-shop-cancel').addEventListener('click', closeEditModal);
  editModal.addEventListener('click', function (e) { if (e.target === editModal) closeEditModal(); });

  document.getElementById('reset-pass-close').addEventListener('click', closePassModal);
  document.getElementById('reset-pass-cancel').addEventListener('click', closePassModal);
  passModal.addEventListener('click', function (e) { if (e.target === passModal) closePassModal(); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeEditModal();
      closePassModal();
    }
  });

  loadAll();
})();
