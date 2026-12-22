/**
 * BarberBook — Shop Owner Dashboard (Live PHP + MySQL with strict shop isolation)
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data || !document.getElementById('appointments-tbody')) return;

  var escapeHTML = Data.escapeHTML;

  var state = {
    apiLive: null,
    owner: null,
    appointments: [],
    stats: { total: 0, today: 0, pending: 0, confirmed: 0 },
    activeFilter: 'TODAY',
    searchQuery: '',
  };

  var modeNotice = document.getElementById('dashboard-mode-notice');
  var shopNameEl = document.getElementById('dashboard-shop-name');
  var ownerMetaEl = document.getElementById('dashboard-owner-meta');
  var tbody = document.getElementById('appointments-tbody');
  var emptyState = document.getElementById('dashboard-empty-state');
  var searchInput = document.getElementById('apt-search');
  var resetDemoBtn = document.getElementById('reset-demo-data-btn');
  var refreshBtn = document.getElementById('refresh-btn');

  var todayLabelEl = document.getElementById('dashboard-today-label');
  var listHeadingEl = document.getElementById('list-heading');
  var emptyCopyEl = document.getElementById('empty-state-copy');
  var nextUpBar = document.getElementById('next-up-bar');
  var nextUpTitle = document.getElementById('next-up-title');
  var nextUpMeta = document.getElementById('next-up-meta');
  var nextUpActions = document.getElementById('next-up-actions');
  var cardsContainer = document.getElementById('appointments-cards');
  var desktopWrap = document.querySelector('.desktop-table-wrap');

  var modal = document.getElementById('apt-detail-modal');
  var modalBody = document.getElementById('apt-modal-body');
  var modalFooter = document.getElementById('apt-modal-footer');
  var modalClose = document.getElementById('apt-modal-close');

  function safePhoneHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
  }

  function updateHeader() {
    if (!state.owner) return;
    if (todayLabelEl) {
      todayLabelEl.textContent = 'Today · ' + Data.formatDisplayDate(Data.getTodayISO());
    }
    shopNameEl.textContent = state.owner.shop_name || 'My Barber Shop';
    ownerMetaEl.textContent =
      state.owner.name +
      (state.owner.area ? ' · ' + state.owner.area + ', ' + state.owner.city : '');
  }

  function renderNextUp() {
    if (!nextUpBar) return;
    var today = Data.getTodayISO();
    var todayActive = state.appointments
      .filter(function (a) {
        return a.appointment_date === today && a.status !== 'CANCELLED';
      })
      .sort(function (a, b) {
        return a.start_time.localeCompare(b.start_time);
      });

    var upcomingToday = todayActive.find(function (a) {
      return !Data.isPastDateTime(a.appointment_date, a.start_time);
    }) || todayActive[0];

    if (!upcomingToday) {
      nextUpBar.classList.add('hidden');
      return;
    }

    nextUpTitle.textContent =
      Data.getSlotLabel(upcomingToday.start_time) + ' — ' + upcomingToday.customer_name;
    nextUpMeta.textContent =
      upcomingToday.status + ' · ' + upcomingToday.customer_phone + ' · ' + (upcomingToday.booking_code || upcomingToday.id);

    var btns =
      '<a href="' + escapeHTML(safePhoneHref(upcomingToday.customer_phone)) + '" class="btn btn-outline btn-sm">Call</a>';
    if (upcomingToday.status === 'PENDING') {
      btns +=
        '<button type="button" class="btn btn-primary btn-sm" id="next-up-confirm">Confirm</button>';
    }
    nextUpActions.innerHTML = btns;

    var confirmNext = document.getElementById('next-up-confirm');
    if (confirmNext) {
      confirmNext.addEventListener('click', function () {
        updateStatus(upcomingToday.id, 'CONFIRMED');
      });
    }

    nextUpBar.classList.remove('hidden');
  }

  function updateKPIs() {
    document.getElementById('kpi-total').textContent = String(state.stats.total || 0);
    document.getElementById('kpi-today').textContent = String(state.stats.today || 0);
    document.getElementById('kpi-pending').textContent = String(state.stats.pending || 0);
    document.getElementById('kpi-confirmed').textContent = String(state.stats.confirmed || 0);
  }

  function statusClass(status) {
    if (status === 'CONFIRMED') return 'status-confirmed';
    if (status === 'CANCELLED') return 'status-cancelled';
    return 'status-pending';
  }

  function getFilteredAppointments() {
    var today = Data.getTodayISO();
    var q = state.searchQuery.trim().toLowerCase();

    return state.appointments.filter(function (apt) {
      var matchTab = true;
      if (state.activeFilter === 'TODAY') {
        matchTab = apt.appointment_date === today && apt.status !== 'CANCELLED';
      } else if (state.activeFilter === 'UPCOMING') {
        matchTab = apt.appointment_date >= today && apt.status !== 'CANCELLED';
      } else if (state.activeFilter !== 'ALL') {
        matchTab = apt.status === state.activeFilter;
      }

      var matchSearch =
        !q ||
        String(apt.booking_code || apt.id).toLowerCase().indexOf(q) !== -1 ||
        String(apt.customer_name).toLowerCase().indexOf(q) !== -1 ||
        String(apt.customer_phone).toLowerCase().indexOf(q) !== -1;

      return matchTab && matchSearch;
    });
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  function openDetailModal(apt) {
    modalBody.innerHTML =
      '<dl class="summary-list">' +
      '<div class="summary-row"><dt>Booking Code</dt><dd class="mono">' + escapeHTML(apt.booking_code || apt.id) + '</dd></div>' +
      '<div class="summary-row"><dt>Customer</dt><dd>' + escapeHTML(apt.customer_name) + '</dd></div>' +
      '<div class="summary-row"><dt>Mobile</dt><dd class="mono">' + escapeHTML(apt.customer_phone) + '</dd></div>' +
      '<div class="summary-row"><dt>Date</dt><dd class="mono">' + escapeHTML(Data.formatDisplayDate(apt.appointment_date)) + '</dd></div>' +
      '<div class="summary-row"><dt>Time</dt><dd class="mono">' + escapeHTML(Data.getSlotLabel(apt.start_time)) + '</dd></div>' +
      '<div class="summary-row"><dt>Status</dt><dd><span class="status-text ' + statusClass(apt.status) + '">' + escapeHTML(apt.status) + '</span></dd></div>' +
      '</dl>';

    var footer = '<button type="button" class="btn btn-outline btn-sm" id="modal-apt-close-btn">Close</button>';
    if (apt.status === 'PENDING') {
      footer =
        '<button type="button" class="btn btn-confirm-outline btn-sm" data-modal-status="CONFIRMED">Confirm</button>' +
        '<button type="button" class="btn btn-danger-outline btn-sm" data-modal-status="CANCELLED">Cancel</button>' +
        footer;
    } else if (apt.status === 'CONFIRMED') {
      footer =
        '<button type="button" class="btn btn-danger-outline btn-sm" data-modal-status="CANCELLED">Cancel</button>' +
        footer;
    }
    modalFooter.innerHTML = footer;

    document.getElementById('modal-apt-close-btn').addEventListener('click', closeModal);
    modalFooter.querySelectorAll('[data-modal-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        updateStatus(apt.id, btn.getAttribute('data-modal-status'));
      });
    });

    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function getListHeading(count) {
    var labels = {
      TODAY: "Today's Appointments",
      UPCOMING: 'Upcoming Appointments',
      PENDING: 'Pending Appointments',
      CONFIRMED: 'Confirmed Appointments',
      CANCELLED: 'Cancelled Appointments',
      ALL: 'All Appointments',
    };
    return (labels[state.activeFilter] || 'Appointments') + ' (' + count + ')';
  }

  function renderTable() {
    updateKPIs();
    renderNextUp();
    var filtered = getFilteredAppointments();

    if (listHeadingEl) {
      listHeadingEl.textContent = getListHeading(filtered.length);
    }

    if (!filtered.length) {
      tbody.innerHTML = '';
      if (cardsContainer) cardsContainer.innerHTML = '';
      if (desktopWrap) desktopWrap.classList.add('hidden');
      if (emptyCopyEl) {
        emptyCopyEl.textContent =
          state.activeFilter === 'TODAY'
            ? 'No appointments scheduled for today yet.'
            : 'No bookings match this filter yet.';
      }
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    if (desktopWrap) desktopWrap.classList.remove('hidden');

    // Desktop table rows
    tbody.innerHTML = filtered
      .map(function (apt) {
        var actions = '<button type="button" class="btn btn-ghost btn-sm" data-view-id="' + escapeHTML(String(apt.id)) + '">View</button>';
        if (apt.status === 'PENDING') {
          actions +=
            '<button type="button" class="btn btn-confirm-outline btn-sm" data-confirm-id="' + escapeHTML(String(apt.id)) + '">Confirm</button>' +
            '<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-id="' + escapeHTML(String(apt.id)) + '">Cancel</button>';
        } else if (apt.status === 'CONFIRMED') {
          actions +=
            '<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-id="' + escapeHTML(String(apt.id)) + '">Cancel</button>';
        }

        return (
          '<tr>' +
          '<td class="mono"><strong>' + escapeHTML(Data.getSlotLabel(apt.start_time)) + '</strong></td>' +
          '<td>' + escapeHTML(apt.customer_name) + '</td>' +
          '<td class="mono"><a class="phone-link" href="' + escapeHTML(safePhoneHref(apt.customer_phone)) + '">' + escapeHTML(apt.customer_phone) + '</a></td>' +
          '<td class="mono">' + escapeHTML(Data.formatDisplayDate(apt.appointment_date)) + '</td>' +
          '<td class="mono">' + escapeHTML(apt.booking_code || apt.id) + '</td>' +
          '<td><span class="status-text ' + statusClass(apt.status) + '">' + escapeHTML(apt.status) + '</span></td>' +
          '<td><div class="row-actions">' + actions + '</div></td>' +
          '</tr>'
        );
      })
      .join('');

    // Mobile stacked cards (zero horizontal scroll)
    if (cardsContainer) {
      cardsContainer.innerHTML = filtered
        .map(function (apt) {
          var cardActions =
            '<a href="' + escapeHTML(safePhoneHref(apt.customer_phone)) + '" class="btn btn-outline btn-sm">Call</a>';
          if (apt.status === 'PENDING') {
            cardActions +=
              '<button type="button" class="btn btn-confirm-outline btn-sm" data-confirm-id="' + escapeHTML(String(apt.id)) + '">Confirm</button>' +
              '<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-id="' + escapeHTML(String(apt.id)) + '">Cancel</button>';
          } else if (apt.status === 'CONFIRMED') {
            cardActions +=
              '<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-id="' + escapeHTML(String(apt.id)) + '">Cancel</button>';
          } else {
            cardActions +=
              '<button type="button" class="btn btn-ghost btn-sm" data-view-id="' + escapeHTML(String(apt.id)) + '">Details</button>';
          }

          return (
            '<article class="apt-card">' +
            '<div class="apt-card-top">' +
            '<strong class="apt-card-time mono">' + escapeHTML(Data.getSlotLabel(apt.start_time)) + '</strong>' +
            '<span class="status-text ' + statusClass(apt.status) + '">' + escapeHTML(apt.status) + '</span>' +
            '</div>' +
            '<p class="apt-card-name">' + escapeHTML(apt.customer_name) + '</p>' +
            '<p class="apt-card-meta mono">' +
            escapeHTML(apt.customer_phone) +
            '<span class="sep" aria-hidden="true">·</span>' +
            escapeHTML(Data.formatDisplayDate(apt.appointment_date)) +
            '<span class="sep" aria-hidden="true">·</span>' +
            escapeHTML(apt.booking_code || apt.id) +
            '</p>' +
            '<div class="apt-card-actions">' + cardActions + '</div>' +
            '</article>'
          );
        })
        .join('');
    }

    function bindRowButtons(root) {
      if (!root) return;
      root.querySelectorAll('[data-view-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-view-id');
          var apt = state.appointments.find(function (a) { return String(a.id) === String(id); });
          if (apt) openDetailModal(apt);
        });
      });
      root.querySelectorAll('[data-confirm-id]').forEach(function (btn) {
        btn.addEventListener('click', function () { updateStatus(btn.getAttribute('data-confirm-id'), 'CONFIRMED'); });
      });
      root.querySelectorAll('[data-cancel-id]').forEach(function (btn) {
        btn.addEventListener('click', function () { updateStatus(btn.getAttribute('data-cancel-id'), 'CANCELLED'); });
      });
    }

    bindRowButtons(tbody);
    bindRowButtons(cardsContainer);
  }

  function recomputeLocalStats() {
    var today = Data.getTodayISO();
    state.stats = {
      total: state.appointments.length,
      today: state.appointments.filter(function (a) { return a.appointment_date === today && a.status !== 'CANCELLED'; }).length,
      pending: state.appointments.filter(function (a) { return a.status === 'PENDING'; }).length,
      confirmed: state.appointments.filter(function (a) { return a.status === 'CONFIRMED'; }).length,
    };
  }

  function loadData() {
    Data.apiRequest('./api/owner/appointments.php')
      .then(function (data) {
        state.apiLive = true;
        state.owner = data.owner;
        state.appointments = Array.isArray(data.appointments) ? data.appointments : [];
        state.stats = data.stats || { total: 0, today: 0, pending: 0, confirmed: 0 };
        modeNotice.classList.add('hidden');
        if (resetDemoBtn) resetDemoBtn.classList.add('hidden');
        updateHeader();
        renderTable();
      })
      .catch(function (err) {
        if (err && err.code === 'API_ERROR' && err.status === 401) {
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
        if (!session) {
          window.location.href = './login.html';
          return;
        }
        if (session.role === 'ADMIN') {
          window.location.href = './admin.html';
          return;
        }
        state.apiLive = false;
        state.owner = session;
        state.appointments = Data.loadPreviewAppointments()
          .filter(function (a) { return Number(a.shop_id) === Number(session.shop_id); })
          .sort(function (a, b) {
            return (a.appointment_date + ' ' + a.start_time).localeCompare(b.appointment_date + ' ' + b.start_time);
          });
        recomputeLocalStats();
        modeNotice.classList.remove('hidden');
        modeNotice.innerHTML = '<div><strong>Preview Mode:</strong> Showing browser-only sample bookings (PHP/MySQL not running here).</div>';
        if (resetDemoBtn) resetDemoBtn.classList.remove('hidden');
        updateHeader();
        renderTable();
      });
  }

  function updateStatus(aptId, nextStatus) {
    if (state.apiLive) {
      Data.apiRequest('./api/owner/appointment-status.php', {
        method: 'PATCH',
        body: { id: Number(aptId), status: nextStatus },
      })
        .then(function (data) {
          Data.showToast(data.message || 'Status updated.');
          closeModal();
          loadData();
        })
        .catch(function (err) {
          Data.showToast(err.message || 'Could not update status.');
        });
      return;
    }

    var all = Data.loadPreviewAppointments();
    for (var i = 0; i < all.length; i++) {
      if (String(all[i].id) === String(aptId) && Number(all[i].shop_id) === Number(state.owner.shop_id)) {
        all[i].status = nextStatus;
        break;
      }
    }
    Data.savePreviewAppointments(all);
    Data.showToast(nextStatus === 'CONFIRMED' ? 'Appointment confirmed.' : 'Appointment cancelled. Slot freed.');
    closeModal();
    loadData();
  }

  function handleLogout() {
    if (state.apiLive) {
      Data.apiRequest('./api/auth/logout.php', { method: 'POST' })
        .finally(function () {
          window.location.href = './login.html';
        });
      return;
    }
    Data.clearPreviewOwnerSession();
    window.location.href = './login.html';
  }

  function setActiveFilter(nextFilter) {
    state.activeFilter = nextFilter;
    document.querySelectorAll('.filter-tab').forEach(function (t) {
      var active = t.getAttribute('data-status') === nextFilter;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderTable();
  }

  document.querySelectorAll('.filter-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      setActiveFilter(tab.getAttribute('data-status'));
    });
  });

  document.querySelectorAll('[data-kpi-tab]').forEach(function (card) {
    card.addEventListener('click', function () {
      setActiveFilter(card.getAttribute('data-kpi-tab'));
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.searchQuery = searchInput.value;
      renderTable();
    });
  }

  var clearBtn = document.getElementById('clear-dashboard-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      state.activeFilter = 'ALL';
      state.searchQuery = '';
      if (searchInput) searchInput.value = '';
      document.querySelectorAll('.filter-tab').forEach(function (t) {
        var isAll = t.getAttribute('data-status') === 'ALL';
        t.classList.toggle('is-active', isAll);
        t.setAttribute('aria-selected', String(isAll));
      });
      renderTable();
    });
  }

  if (refreshBtn) refreshBtn.addEventListener('click', loadData);
  if (resetDemoBtn) {
    resetDemoBtn.addEventListener('click', function () {
      try { window.localStorage.removeItem(Data.STORAGE_KEYS.appointments); } catch (e) {}
      loadData();
      Data.showToast('Sample bookings reset.');
    });
  }

  var logoutBtn = document.getElementById('logout-btn');
  var mobileLogoutBtn = document.getElementById('mobile-logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener('click', handleLogout);

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) closeModal();
  });

  loadData();
})();
