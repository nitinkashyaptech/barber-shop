/**
 * BarberBook — Customer Booking Flow (Live PHP + MySQL, with honest static fallback)
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data || !document.getElementById('booking-shop-list')) return;

  var escapeHTML = Data.escapeHTML;

  var state = {
    apiLive: false,
    shops: [],
    step: 1,
    shopId: null,
    date: Data.getTodayISO(),
    slotTime24: null,
    customerName: '',
    customerPhone: '',
    savedAppointment: null,
  };

  var modeNotice = document.getElementById('booking-mode-notice');
  var errorBanner = document.getElementById('booking-error-banner');
  var dateInput = document.getElementById('booking-date');
  var dateError = document.getElementById('date-error');
  var nameInput = document.getElementById('customer-name');
  var phoneInput = document.getElementById('customer-phone');
  var nameError = document.getElementById('name-error');
  var phoneError = document.getElementById('phone-error');
  var rememberBox = document.getElementById('remember-regular-shop');
  var confirmBtn = document.getElementById('btn-confirm-booking');

  function showError(msg) {
    if (!msg) {
      errorBanner.classList.add('hidden');
      errorBanner.textContent = '';
      return;
    }
    errorBanner.textContent = msg;
    errorBanner.classList.remove('hidden');
  }

  function showModeNotice(isLive) {
    if (!modeNotice) return;
    if (isLive) {
      modeNotice.classList.add('hidden');
      return;
    }
    modeNotice.classList.remove('hidden');
    modeNotice.innerHTML =
      '<div><strong>Preview Mode:</strong> PHP/MySQL backend is not running in this static preview. Bookings here save locally in your browser only.</div>';
  }

  function getSelectedShop() {
    return (
      state.shops.find(function (s) { return Number(s.id) === Number(state.shopId); }) || null
    );
  }

  function updateSidebar() {
    var shop = getSelectedShop();
    document.getElementById('side-shop').textContent = shop ? shop.name : 'Not selected';
    document.getElementById('side-location').textContent = shop ? shop.area + ', ' + shop.city : '—';
    document.getElementById('side-date').textContent = state.date ? Data.formatDisplayDate(state.date) : '—';
    document.getElementById('side-slot').textContent = state.slotTime24 ? Data.getSlotLabel(state.slotTime24) : '—';
    document.getElementById('side-name').textContent = state.customerName || '—';
    document.getElementById('side-phone').textContent = state.customerPhone || '—';
  }

  function goToStep(stepNum) {
    showError('');
    state.step = stepNum;

    for (var i = 1; i <= 6; i++) {
      var section = document.getElementById('step-' + i);
      if (section) section.classList.toggle('hidden', i !== stepNum);
    }

    document.querySelectorAll('#booking-stepper .stepper-item').forEach(function (item) {
      var itemStep = Number(item.getAttribute('data-step'));
      item.classList.remove('is-active', 'is-done');
      if (itemStep === stepNum || (stepNum === 6 && itemStep === 5)) {
        item.classList.add('is-active');
      } else if (itemStep < stepNum) {
        item.classList.add('is-done');
      }
    });

    if (stepNum === 3) {
      loadAndRenderSlots();
    } else if (stepNum === 5) {
      renderSummaryGrid('review-summary-grid', null);
    } else if (stepNum === 6) {
      renderSummaryGrid('receipt-summary-grid', state.savedAppointment);
    }

    updateSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderShopOptions() {
    var list = document.getElementById('booking-shop-list');
    var regular = Data.getRegularShop();
    var regularId = regular ? Number(regular.id) : null;

    list.innerHTML = state.shops
      .map(function (shop) {
        var selected = Number(state.shopId) === Number(shop.id);
        var isRegular = regularId === Number(shop.id);
        return (
          '<button type="button" class="shop-select-option' +
          (selected ? ' is-selected' : '') +
          '" data-shop-id="' +
          escapeHTML(String(shop.id)) +
          '" aria-pressed="' +
          String(selected) +
          '">' +
          '<div class="shop-select-info">' +
          '<h3>' +
          escapeHTML(shop.name) +
          (isRegular ? ' <span class="shop-regular-tag">· Regular</span>' : '') +
          '</h3>' +
          '<p>' +
          escapeHTML(shop.area + ', ' + shop.city + ' · ' + (shop.hours || '10:00 AM – 08:00 PM')) +
          '</p>' +
          '</div>' +
          '<span class="shop-select-state">' +
          (selected ? 'Selected' : 'Select') +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    list.querySelectorAll('[data-shop-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var newId = Number(btn.getAttribute('data-shop-id'));
        if (state.shopId !== newId) {
          state.shopId = newId;
          state.slotTime24 = null;
        }
        renderShopOptions();
        updateSidebar();
        showError('');
      });
    });
  }

  function renderSlotButtons(slots) {
    var grid = document.getElementById('slots-grid');
    var availableCount = 0;

    grid.innerHTML = slots
      .map(function (slot) {
        var disabled = !slot.available;
        if (!disabled) availableCount++;
        var isSelected = !disabled && state.slotTime24 === slot.time24;
        var subText = slot.booked ? 'Booked' : slot.past ? 'Past' : 'Open';
        return (
          '<button type="button" class="slot-btn' +
          (isSelected ? ' is-selected' : '') +
          '" data-slot="' +
          escapeHTML(slot.time24) +
          '" role="radio" aria-checked="' +
          String(isSelected) +
          '"' +
          (disabled ? ' disabled' : '') +
          '>' +
          '<span>' +
          escapeHTML(slot.label) +
          '</span>' +
          '<span class="slot-btn-sub">' +
          subText +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    if (state.slotTime24) {
      var found = slots.find(function (s) { return s.time24 === state.slotTime24; });
      if (!found || !found.available) state.slotTime24 = null;
    }

    if (availableCount === 0) {
      showError('No open slots left for this date. Please select another date.');
    }

    grid.querySelectorAll('[data-slot]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        state.slotTime24 = btn.getAttribute('data-slot');
        showError('');
        renderSlotButtons(slots);
        updateSidebar();
      });
    });
  }

  function loadAndRenderSlots() {
    var shop = getSelectedShop();
    var grid = document.getElementById('slots-grid');
    var label = document.getElementById('slots-date-label');
    if (!shop || !grid) return;

    label.textContent = shop.name + ' · ' + Data.formatDisplayDate(state.date);
    grid.innerHTML = '<p style="color: var(--text-secondary); grid-column: 1 / -1;">Loading available slots...</p>';

    if (state.apiLive) {
      var url =
        './api/slots.php?shop_id=' +
        encodeURIComponent(String(shop.id)) +
        '&date=' +
        encodeURIComponent(state.date);

      Data.apiRequest(url)
        .then(function (data) {
          renderSlotButtons(Array.isArray(data.slots) ? data.slots : []);
        })
        .catch(function (err) {
          grid.innerHTML = '';
          showError(err.message || 'Could not load slot availability.');
        });
      return;
    }

    // Static preview fallback
    var booked = Data.loadPreviewAppointments()
      .filter(function (a) {
        return Number(a.shop_id) === Number(shop.id) && a.appointment_date === state.date && a.status !== 'CANCELLED';
      })
      .map(function (a) { return a.start_time; });

    var localSlots = Data.FIXED_SLOTS.map(function (slot) {
      var isBooked = booked.indexOf(slot.time24) !== -1;
      var isPast = Data.isPastDateTime(state.date, slot.time24);
      return {
        time24: slot.time24,
        label: slot.label,
        booked: isBooked,
        past: isPast,
        available: !isBooked && !isPast,
      };
    });
    renderSlotButtons(localSlots);
  }

  function renderSummaryGrid(targetId, savedApt) {
    var grid = document.getElementById(targetId);
    var shop = getSelectedShop();
    if (!grid || !shop) return;

    var rows = [];
    if (savedApt) {
      rows.push({ label: 'Booking Code', value: savedApt.booking_code, mono: true });
      rows.push({ label: 'Status', value: savedApt.status, mono: true });
    }
    rows.push(
      { label: 'Shop', value: shop.name },
      { label: 'Location', value: shop.area + ', ' + shop.city },
      { label: 'Name', value: state.customerName },
      { label: 'Mobile', value: state.customerPhone, mono: true },
      { label: 'Date', value: Data.formatDisplayDate(state.date), mono: true },
      { label: 'Time Slot', value: Data.getSlotLabel(state.slotTime24), mono: true }
    );

    grid.innerHTML = rows
      .map(function (row) {
        return (
          '<div class="confirmation-item"><span>' +
          escapeHTML(row.label) +
          '</span><strong' +
          (row.mono ? ' class="mono"' : '') +
          '>' +
          escapeHTML(row.value) +
          '</strong></div>'
        );
      })
      .join('');
  }

  function validateDate() {
    var val = dateInput.value;
    var today = Data.getTodayISO();
    dateInput.classList.remove('is-invalid');
    dateError.textContent = '';

    if (!val) {
      dateInput.classList.add('is-invalid');
      dateError.textContent = 'Please select a date.';
      return false;
    }
    if (val < today) {
      dateInput.classList.add('is-invalid');
      dateError.textContent = 'Past dates cannot be booked.';
      return false;
    }
    state.date = val;
    return true;
  }

  function validateCustomerDetails() {
    var nameVal = nameInput.value.trim();
    var phoneVal = phoneInput.value.replace(/\D/g, '');
    phoneInput.value = phoneVal;

    var valid = true;
    nameInput.classList.remove('is-invalid');
    phoneInput.classList.remove('is-invalid');
    nameError.textContent = '';
    phoneError.textContent = '';

    if (nameVal.length < 2 || !/^[A-Za-z\s.'-]+$/.test(nameVal)) {
      nameInput.classList.add('is-invalid');
      nameError.textContent = 'Enter a valid full name.';
      valid = false;
    }

    if (!/^[6-9]\d{9}$/.test(phoneVal)) {
      phoneInput.classList.add('is-invalid');
      phoneError.textContent = 'Enter a valid 10-digit Indian mobile number.';
      valid = false;
    }

    if (valid) {
      state.customerName = nameVal;
      state.customerPhone = phoneVal;
    }
    return valid;
  }

  function saveBooking() {
    var shop = getSelectedShop();
    if (!shop || !state.slotTime24) return;

    if (rememberBox && rememberBox.checked) {
      Data.setRegularShop(shop);
    }

    var receiptNotice = document.getElementById('receipt-notice');

    if (state.apiLive) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Booking...';

      Data.apiRequest('./api/appointments.php', {
        method: 'POST',
        body: {
          shop_id: Number(state.shopId),
          customer_name: state.customerName,
          customer_phone: state.customerPhone,
          appointment_date: state.date,
          start_time: state.slotTime24,
        },
      })
        .then(function (data) {
          state.savedAppointment = data.appointment;
          receiptNotice.innerHTML =
            '<div><strong>Appointment Saved:</strong> Your booking is confirmed in the shop owner\'s panel.</div>';
          goToStep(6);
        })
        .catch(function (err) {
          showError(err.message || 'Could not complete your booking.');
          if (err && err.status === 409) {
            state.slotTime24 = null;
          }
        })
        .finally(function () {
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Confirm Appointment';
        });
      return;
    }

    // Static preview fallback
    var list = Data.loadPreviewAppointments();
    var duplicate = list.some(function (a) {
      return (
        Number(a.shop_id) === Number(state.shopId) &&
        a.appointment_date === state.date &&
        a.start_time === state.slotTime24 &&
        a.status !== 'CANCELLED'
      );
    });
    if (duplicate) {
      showError('This time slot is already booked. Please choose another slot.');
      return;
    }

    var newApt = {
      id: Date.now(),
      booking_code: 'BB-' + String(Math.floor(1000 + Math.random() * 8999)),
      shop_id: Number(state.shopId),
      customer_name: state.customerName,
      customer_phone: state.customerPhone,
      appointment_date: state.date,
      start_time: state.slotTime24,
      status: 'PENDING',
    };
    list.unshift(newApt);
    Data.savePreviewAppointments(list);
    state.savedAppointment = newApt;
    receiptNotice.innerHTML =
      '<div><strong>Preview Mode:</strong> Saved locally in your browser (not connected to MySQL in this static preview).</div>';
    goToStep(6);
  }

  function bindEvents() {
    dateInput.setAttribute('min', Data.getTodayISO());
    dateInput.value = state.date;

    dateInput.addEventListener('change', function () {
      state.slotTime24 = null;
      validateDate();
      updateSidebar();
    });

    nameInput.addEventListener('input', function () {
      state.customerName = nameInput.value.trim();
      updateSidebar();
    });

    phoneInput.addEventListener('input', function () {
      phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10);
      state.customerPhone = phoneInput.value;
      updateSidebar();
    });

    document.getElementById('btn-to-step-2').addEventListener('click', function () {
      if (!state.shopId) {
        showError('Please select a barber shop first.');
        return;
      }
      if (rememberBox && rememberBox.checked) {
        var s = getSelectedShop();
        if (s) Data.setRegularShop(s);
      }
      goToStep(2);
    });

    document.getElementById('btn-back-to-1').addEventListener('click', function () { goToStep(1); });
    document.getElementById('btn-to-step-3').addEventListener('click', function () {
      if (!validateDate()) return;
      goToStep(3);
    });
    document.getElementById('btn-back-to-2').addEventListener('click', function () { goToStep(2); });
    document.getElementById('btn-to-step-4').addEventListener('click', function () {
      if (!state.slotTime24) {
        showError('Please pick an open time slot.');
        return;
      }
      goToStep(4);
    });
    document.getElementById('btn-back-to-3').addEventListener('click', function () { goToStep(3); });
    document.getElementById('btn-to-step-5').addEventListener('click', function () {
      if (!validateCustomerDetails()) return;
      goToStep(5);
    });
    document.getElementById('btn-back-to-4').addEventListener('click', function () { goToStep(4); });
    confirmBtn.addEventListener('click', saveBooking);
    document.getElementById('btn-book-another').addEventListener('click', function () {
      state.slotTime24 = null;
      state.customerName = '';
      state.customerPhone = '';
      state.savedAppointment = null;
      nameInput.value = '';
      phoneInput.value = '';
      goToStep(1);
    });
  }

  function init() {
    bindEvents();

    Data.apiRequest('./api/shops.php')
      .then(function (data) {
        state.apiLive = true;
        state.shops = Array.isArray(data.shops) ? data.shops : [];
        showModeNotice(true);
      })
      .catch(function (err) {
        if (err && err.code === 'API_ERROR') {
          state.apiLive = true;
          state.shops = [];
          showError(err.message || 'Could not load shops.');
          return;
        }
        state.apiLive = false;
        state.shops = Data.SAMPLE_SHOPS;
        showModeNotice(false);
      })
      .finally(function () {
        var params = new URLSearchParams(window.location.search);
        var urlShop = params.get('shop');
        var regular = Data.getRegularShop();
        var preferredId = urlShop ? Number(urlShop) : regular ? Number(regular.id) : null;

        if (
          preferredId &&
          state.shops.some(function (s) { return Number(s.id) === preferredId; })
        ) {
          state.shopId = preferredId;
        }
        renderShopOptions();
        updateSidebar();
      });
  }

  init();
})();
