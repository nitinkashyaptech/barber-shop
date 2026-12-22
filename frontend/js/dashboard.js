/**
 * BarberBook — Shop Owner Dashboard UI Logic (Phase 1 Preview Only)
 * Displays appointments belonging only to the currently signed-in preview owner's shop.
 * In Phase 4, Express authorization middleware enforces this isolation server-side.
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data || !document.getElementById('appointments-tbody')) return;

  var escapeHTML = Data.escapeHTML;
  var session = Data.getOwnerSession();

  if (!session) {
    window.location.href = './login.html';
    return;
  }

  var activeStatus = 'ALL';
  var searchQuery = '';

  var shopNameEl = document.getElementById('dashboard-shop-name');
  var ownerMetaEl = document.getElementById('dashboard-owner-meta');
  var tbody = document.getElementById('appointments-tbody');
  var emptyState = document.getElementById('dashboard-empty-state');
  var searchInput = document.getElementById('apt-search');

  var modal = document.getElementById('apt-detail-modal');
  var modalBody = document.getElementById('apt-modal-body');
  var modalFooter = document.getElementById('apt-modal-footer');
  var modalClose = document.getElementById('apt-modal-close');

  var shop = Data.getShopById(session.shop_id);
  if (shopNameEl) shopNameEl.textContent = shop ? shop.name : session.shop_name;
  if (ownerMetaEl) {
    ownerMetaEl.textContent =
      'Signed in as ' +
      session.name +
      ' · ' +
      (shop ? shop.area + ', ' + shop.city : '') +
      ' · ' +
      session.email;
  }

  function getOwnerAppointments() {
    // Strictly scoped to this owner's shop_id in preview state
    return Data.loadAppointments()
      .filter(function (apt) {
        return Number(apt.shop_id) === Number(session.shop_id);
      })
      .sort(function (a, b) {
        var keyA = a.appointment_date + ' ' + a.start_time;
        var keyB = b.appointment_date + ' ' + b.start_time;
        return keyA.localeCompare(keyB);
      });
  }

  function updateKPIs(ownerApts) {
    var todayISO = Data.getTodayISO();
    var total = ownerApts.length;
    var todayCount = ownerApts.filter(function (a) {
      return a.appointment_date === todayISO && a.status !== 'CANCELLED';
    }).length;
    var pending = ownerApts.filter(function (a) {
      return a.status === 'PENDING';
    }).length;
    var confirmed = ownerApts.filter(function (a) {
      return a.status === 'CONFIRMED';
    }).length;

    document.getElementById('kpi-total').textContent = String(total);
    document.getElementById('kpi-today').textContent = String(todayCount);
    document.getElementById('kpi-pending').textContent = String(pending);
    document.getElementById('kpi-confirmed').textContent = String(confirmed);
  }

  function updateAppointmentStatus(aptId, nextStatus) {
    var all = Data.loadAppointments();
    var updated = false;

    for (var i = 0; i < all.length; i++) {
      if (
        String(all[i].id) === String(aptId) &&
        Number(all[i].shop_id) === Number(session.shop_id)
      ) {
        all[i].status = nextStatus;
        updated = true;
        break;
      }
    }

    if (updated) {
      Data.saveAppointments(all);
      var msg =
        nextStatus === 'CONFIRMED'
          ? 'Appointment ' + aptId + ' confirmed.'
          : 'Appointment ' + aptId + ' cancelled. Time slot is now available again.';
      Data.showToast(msg);
      render();
      closeModal();
    }
  }

  function statusClass(status) {
    if (status === 'CONFIRMED') return 'status-confirmed';
    if (status === 'CANCELLED') return 'status-cancelled';
    return 'status-pending';
  }

  function openDetailModal(apt) {
    if (!modal || !modalBody || !modalFooter) return;

    modalBody.innerHTML =
      '<dl class="summary-list">' +
      '<div class="summary-row"><dt>Appointment ID</dt><dd class="mono">' +
      escapeHTML(apt.id) +
      '</dd></div>' +
      '<div class="summary-row"><dt>Customer Name</dt><dd>' +
      escapeHTML(apt.customer_name) +
      '</dd></div>' +
      '<div class="summary-row"><dt>Mobile Number</dt><dd class="mono">' +
      escapeHTML(apt.customer_phone) +
      '</dd></div>' +
      '<div class="summary-row"><dt>Date</dt><dd class="mono">' +
      escapeHTML(Data.formatDisplayDate(apt.appointment_date)) +
      '</dd></div>' +
      '<div class="summary-row"><dt>Time Slot</dt><dd class="mono">' +
      escapeHTML(Data.getSlotLabel(apt.start_time)) +
      '</dd></div>' +
      '<div class="summary-row"><dt>Booking Status</dt><dd><span class="status-text ' +
      statusClass(apt.status) +
      '">' +
      escapeHTML(apt.status) +
      '</span></dd></div>' +
      '</dl>';

    var footerHTML =
      '<button type="button" class="btn btn-outline btn-sm" id="modal-apt-close-btn">Close</button>';
    if (apt.status === 'PENDING') {
      footerHTML =
        '<button type="button" class="btn btn-confirm-outline btn-sm" data-modal-action="CONFIRMED">Confirm</button>' +
        '<button type="button" class="btn btn-danger-outline btn-sm" data-modal-action="CANCELLED">Cancel Appointment</button>' +
        footerHTML;
    } else if (apt.status === 'CONFIRMED') {
      footerHTML =
        '<button type="button" class="btn btn-danger-outline btn-sm" data-modal-action="CANCELLED">Cancel Appointment</button>' +
        footerHTML;
    }

    modalFooter.innerHTML = footerHTML;

    var innerClose = document.getElementById('modal-apt-close-btn');
    if (innerClose) innerClose.addEventListener('click', closeModal);

    modalFooter.querySelectorAll('[data-modal-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        updateAppointmentStatus(apt.id, btn.getAttribute('data-modal-action'));
      });
    });

    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  function render() {
    var ownerApts = getOwnerAppointments();
    updateKPIs(ownerApts);

    var q = searchQuery.trim().toLowerCase();
    var filtered = ownerApts.filter(function (apt) {
      var matchesStatus = activeStatus === 'ALL' || apt.status === activeStatus;
      var matchesQuery =
        !q ||
        String(apt.id).toLowerCase().indexOf(q) !== -1 ||
        apt.customer_name.toLowerCase().indexOf(q) !== -1 ||
        apt.customer_phone.toLowerCase().indexOf(q) !== -1;
      return matchesStatus && matchesQuery;
    });

    if (!filtered.length) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    tbody.innerHTML = filtered
      .map(function (apt) {
        var actions =
          '<button type="button" class="btn btn-ghost btn-sm" data-view-id="' +
          escapeHTML(apt.id) +
          '">View</button>';
        if (apt.status === 'PENDING') {
          actions +=
            '<button type="button" class="btn btn-confirm-outline btn-sm" data-confirm-id="' +
            escapeHTML(apt.id) +
            '">Confirm</button>' +
            '<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-id="' +
            escapeHTML(apt.id) +
            '">Cancel</button>';
        } else if (apt.status === 'CONFIRMED') {
          actions +=
            '<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-id="' +
            escapeHTML(apt.id) +
            '">Cancel</button>';
        }

        return (
          '<tr>' +
          '<td class="mono">' +
          escapeHTML(apt.id) +
          '</td>' +
          '<td>' +
          escapeHTML(apt.customer_name) +
          '</td>' +
          '<td class="mono">' +
          escapeHTML(apt.customer_phone) +
          '</td>' +
          '<td class="mono">' +
          escapeHTML(Data.formatDisplayDate(apt.appointment_date)) +
          '</td>' +
          '<td class="mono">' +
          escapeHTML(Data.getSlotLabel(apt.start_time)) +
          '</td>' +
          '<td><span class="status-text ' +
          statusClass(apt.status) +
          '">' +
          escapeHTML(apt.status) +
          '</span></td>' +
          '<td><div class="row-actions">' +
          actions +
          '</div></td>' +
          '</tr>'
        );
      })
      .join('');

    tbody.querySelectorAll('[data-view-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-view-id');
        var apt = ownerApts.find(function (a) {
          return String(a.id) === String(id);
        });
        if (apt) openDetailModal(apt);
      });
    });

    tbody.querySelectorAll('[data-confirm-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        updateAppointmentStatus(btn.getAttribute('data-confirm-id'), 'CONFIRMED');
      });
    });

    tbody.querySelectorAll('[data-cancel-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        updateAppointmentStatus(btn.getAttribute('data-cancel-id'), 'CANCELLED');
      });
    });
  }

  // Filter tabs
  document.querySelectorAll('.filter-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeStatus = tab.getAttribute('data-status');
      document.querySelectorAll('.filter-tab').forEach(function (t) {
        var isActive = t === tab;
        t.classList.toggle('is-active', isActive);
        t.setAttribute('aria-selected', String(isActive));
      });
      render();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      searchQuery = searchInput.value;
      render();
    });
  }

  var clearBtn = document.getElementById('clear-dashboard-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      activeStatus = 'ALL';
      searchQuery = '';
      if (searchInput) searchInput.value = '';
      document.querySelectorAll('.filter-tab').forEach(function (t) {
        var isAll = t.getAttribute('data-status') === 'ALL';
        t.classList.toggle('is-active', isAll);
        t.setAttribute('aria-selected', String(isAll));
      });
      render();
    });
  }

  function handleLogout() {
    Data.clearOwnerSession();
    window.location.href = './login.html';
  }

  var logoutBtn = document.getElementById('logout-btn');
  var mobileLogoutBtn = document.getElementById('mobile-logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener('click', handleLogout);

  var resetBtn = document.getElementById('reset-demo-data-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      try {
        window.localStorage.removeItem('barberbook_phase1_appointments_v1');
      } catch (err) {
        // Ignore storage errors
      }
      Data.showToast('Sample preview appointments restored.');
      render();
    });
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) {
      closeModal();
    }
  });

  render();
})();
