/**
 * BarberBook — Step-by-Step Customer Booking Workflow (Phase 1 Preview)
 * Manages selection of shop, date, fixed time slot, customer details,
 * validation, duplicate-slot check, and local browser preview persistence.
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data || !document.getElementById('booking-shop-list')) return;

  var escapeHTML = Data.escapeHTML;

  var state = {
    step: 1,
    shopId: null,
    date: Data.getTodayISO(),
    slotTime24: null,
    customerName: '',
    customerPhone: '',
    savedAppointment: null,
  };

  var errorBanner = document.getElementById('booking-error-banner');
  var dateInput = document.getElementById('booking-date');
  var dateError = document.getElementById('date-error');
  var nameInput = document.getElementById('customer-name');
  var phoneInput = document.getElementById('customer-phone');
  var nameError = document.getElementById('name-error');
  var phoneError = document.getElementById('phone-error');

  function showError(msg) {
    if (!errorBanner) return;
    if (!msg) {
      errorBanner.classList.add('hidden');
      errorBanner.textContent = '';
      return;
    }
    errorBanner.textContent = msg;
    errorBanner.classList.remove('hidden');
  }

  function updateSidebar() {
    var shop = state.shopId ? Data.getShopById(state.shopId) : null;
    document.getElementById('side-shop').textContent = shop ? shop.name : 'Not selected';
    document.getElementById('side-location').textContent = shop
      ? shop.area + ', ' + shop.city
      : '—';
    document.getElementById('side-date').textContent = state.date
      ? Data.formatDisplayDate(state.date)
      : '—';
    document.getElementById('side-slot').textContent = state.slotTime24
      ? Data.getSlotLabel(state.slotTime24)
      : '—';
    document.getElementById('side-name').textContent = state.customerName || '—';
    document.getElementById('side-phone').textContent = state.customerPhone || '—';
  }

  function goToStep(stepNum) {
    showError('');
    state.step = stepNum;

    for (var i = 1; i <= 6; i++) {
      var section = document.getElementById('step-' + i);
      if (section) {
        section.classList.toggle('hidden', i !== stepNum);
      }
    }

    var stepperItems = document.querySelectorAll('#booking-stepper .stepper-item');
    stepperItems.forEach(function (item) {
      var itemStep = Number(item.getAttribute('data-step'));
      item.classList.remove('is-active', 'is-done');
      if (itemStep === stepNum || (stepNum === 6 && itemStep === 5)) {
        item.classList.add('is-active');
      } else if (itemStep < stepNum) {
        item.classList.add('is-done');
      }
    });

    if (stepNum === 3) {
      renderSlots();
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
    list.innerHTML = Data.SAMPLE_SHOPS.map(function (shop) {
      var selected = Number(state.shopId) === shop.id;
      return (
        '<button type="button" class="shop-select-option' +
        (selected ? ' is-selected' : '') +
        '" data-shop-id="' +
        escapeHTML(String(shop.id)) +
        '" aria-pressed="' +
        String(selected) +
        '">' +
        '<div class="shop-select-thumb">' +
        '<img src="' +
        escapeHTML(shop.image_url) +
        '" alt="' +
        escapeHTML(shop.name) +
        '" referrerpolicy="no-referrer" />' +
        '</div>' +
        '<div class="shop-select-info">' +
        '<h3>' +
        escapeHTML(shop.name) +
        '</h3>' +
        '<p>' +
        escapeHTML(shop.area + ', ' + shop.city + ' · ' + shop.hours) +
        '</p>' +
        '</div>' +
        '<span class="shop-select-state">' +
        (selected ? 'Selected' : 'Select') +
        '</span>' +
        '</button>'
      );
    }).join('');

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

  function renderSlots() {
    var grid = document.getElementById('slots-grid');
    var label = document.getElementById('slots-date-label');
    var shop = Data.getShopById(state.shopId);
    if (!grid || !shop) return;

    var bookedTimes = Data.getBookedTimesForShopDate(shop.id, state.date);
    if (label) {
      label.textContent =
        shop.name + ' · ' + Data.formatDisplayDate(state.date) + ' · One-hour fixed slots.';
    }

    var availableCount = 0;

    grid.innerHTML = Data.FIXED_SLOTS.map(function (slot) {
      var isBooked = bookedTimes.indexOf(slot.time24) !== -1;
      var isPast = Data.isPastDateTime(state.date, slot.time24);
      var disabled = isBooked || isPast;
      if (!disabled) availableCount++;

      var isSelected = !disabled && state.slotTime24 === slot.time24;
      var subText = isBooked ? 'Booked' : isPast ? 'Past' : 'Available';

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
    }).join('');

    if (state.slotTime24) {
      var stillBlocked =
        bookedTimes.indexOf(state.slotTime24) !== -1 ||
        Data.isPastDateTime(state.date, state.slotTime24);
      if (stillBlocked) {
        state.slotTime24 = null;
      }
    }

    if (availableCount === 0) {
      showError(
        'No time slots remain available for this date. Please go back and select another date.'
      );
    }

    grid.querySelectorAll('[data-slot]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        state.slotTime24 = btn.getAttribute('data-slot');
        showError('');
        renderSlots();
        updateSidebar();
      });
    });
  }

  function renderSummaryGrid(targetId, savedApt) {
    var grid = document.getElementById(targetId);
    var shop = Data.getShopById(state.shopId);
    if (!grid || !shop) return;

    var rows = [];
    if (savedApt) {
      rows.push({ label: 'Preview Reference ID', value: savedApt.id, mono: true });
      rows.push({ label: 'Status', value: savedApt.status + ' (Local Preview)', mono: true });
    }
    rows.push(
      { label: 'Barber Shop', value: shop.name },
      { label: 'Location', value: shop.area + ', ' + shop.city },
      { label: 'Customer Name', value: state.customerName },
      { label: 'Mobile Number', value: state.customerPhone, mono: true },
      { label: 'Appointment Date', value: Data.formatDisplayDate(state.date), mono: true },
      { label: 'Appointment Time', value: Data.getSlotLabel(state.slotTime24), mono: true }
    );

    grid.innerHTML = rows
      .map(function (row) {
        return (
          '<div class="confirmation-item">' +
          '<span>' +
          escapeHTML(row.label) +
          '</span>' +
          '<strong' +
          (row.mono ? ' class="mono"' : '') +
          '>' +
          escapeHTML(row.value) +
          '</strong>' +
          '</div>'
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
      dateError.textContent = 'Please select an appointment date.';
      return false;
    }
    if (val < today) {
      dateInput.classList.add('is-invalid');
      dateError.textContent = 'Past dates cannot be booked. Choose today or a future date.';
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

    if (nameVal.length < 2) {
      nameInput.classList.add('is-invalid');
      nameError.textContent = 'Please enter your full name (at least 2 characters).';
      valid = false;
    } else if (!/^[A-Za-z\s.'-]+$/.test(nameVal)) {
      nameInput.classList.add('is-invalid');
      nameError.textContent = 'Please use letters and spaces only.';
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
        showError('Please select a barber shop to continue.');
        return;
      }
      goToStep(2);
    });

    document.getElementById('btn-back-to-1').addEventListener('click', function () {
      goToStep(1);
    });

    document.getElementById('btn-to-step-3').addEventListener('click', function () {
      if (!validateDate()) return;
      goToStep(3);
    });

    document.getElementById('btn-back-to-2').addEventListener('click', function () {
      goToStep(2);
    });

    document.getElementById('btn-to-step-4').addEventListener('click', function () {
      if (!state.slotTime24) {
        showError('Please choose an available time slot before continuing.');
        return;
      }
      goToStep(4);
    });

    document.getElementById('btn-back-to-3').addEventListener('click', function () {
      goToStep(3);
    });

    document.getElementById('btn-to-step-5').addEventListener('click', function () {
      if (!validateCustomerDetails()) return;
      goToStep(5);
    });

    document.getElementById('btn-back-to-4').addEventListener('click', function () {
      goToStep(4);
    });

    document.getElementById('btn-confirm-booking').addEventListener('click', function () {
      // Re-verify slot is not already taken or in the past before saving
      var booked = Data.getBookedTimesForShopDate(state.shopId, state.date);
      if (Data.isPastDateTime(state.date, state.slotTime24)) {
        showError('That time slot has passed. Please pick a new time slot.');
        return;
      }
      if (booked.indexOf(state.slotTime24) !== -1) {
        showError(
          'This time slot was already booked. Please choose a different available slot.'
        );
        return;
      }

      var appointments = Data.loadAppointments();
      var newApt = {
        id: Data.generateAppointmentId(),
        shop_id: Number(state.shopId),
        customer_name: state.customerName,
        customer_phone: state.customerPhone,
        appointment_date: state.date,
        start_time: state.slotTime24,
        status: 'PENDING',
        created_at: new Date().toISOString(),
      };
      appointments.unshift(newApt);
      Data.saveAppointments(appointments);

      state.savedAppointment = newApt;
      Data.showToast('Preview booking saved locally (' + newApt.id + ').');
      goToStep(6);
    });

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

  // Pre-select shop from URL query param (?shop=1)
  var params = new URLSearchParams(window.location.search);
  var preselected = params.get('shop');
  if (preselected && Data.getShopById(preselected)) {
    state.shopId = Number(preselected);
  }

  renderShopOptions();
  bindEvents();
  updateSidebar();
})();
