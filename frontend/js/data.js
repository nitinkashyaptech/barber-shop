/**
 * BarberBook — Shared Helpers, Regular Shop Preference & API Client
 * Live LAMP deployment uses MySQL 8 via /api/*.php endpoints.
 * Static preview fallback (when PHP is absent) keeps the UI testable locally.
 */
(function (global) {
  'use strict';

  var STORAGE_KEYS = {
    appointments: 'barberbook_preview_appointments_v2',
    ownerSession: 'barberbook_preview_owner_session_v2',
    regularShop: 'barberbook_regular_shop_v1',
    previewShops: 'barberbook_preview_shops_v1',
  };

  var FIXED_SLOTS = [
    { time24: '10:00:00', label: '10:00 AM' },
    { time24: '11:00:00', label: '11:00 AM' },
    { time24: '12:00:00', label: '12:00 PM' },
    { time24: '13:00:00', label: '01:00 PM' },
    { time24: '14:00:00', label: '02:00 PM' },
    { time24: '15:00:00', label: '03:00 PM' },
    { time24: '16:00:00', label: '04:00 PM' },
    { time24: '17:00:00', label: '05:00 PM' },
    { time24: '18:00:00', label: '06:00 PM' },
    { time24: '19:00:00', label: '07:00 PM' },
  ];

  var SAMPLE_SHOPS = [
    {
      id: 1,
      name: 'Royal Hair Studio',
      area: 'Civil Lines',
      address: 'Opposite Abdullah College Road, Civil Lines',
      city: 'Aligarh',
      hours: '10:00 AM – 08:00 PM',
      chairs: 4,
      phone: '+91 98000 11201',
      description: 'Haircuts, skin fades, hot-towel shaves, and beard sculpting.',
      services: ['Haircut', 'Skin Fade', 'Hot-Towel Shave', 'Beard Trim'],
    },
    {
      id: 2,
      name: 'Classic Cuts',
      area: 'Ramghat Road',
      address: 'Near Kishanpur Tiraha, Ramghat Road',
      city: 'Aligarh',
      hours: '10:00 AM – 08:00 PM',
      chairs: 3,
      phone: '+91 98000 11202',
      description: 'Traditional scissor cuts, tapers, and punctual hourly slots.',
      services: ['Scissor Cut', 'Taper', 'Clean Shave', 'Head Massage'],
    },
    {
      id: 3,
      name: 'Style Hub',
      area: 'Center Point',
      address: 'First Floor, Marris Road Crossing, Center Point',
      city: 'Aligarh',
      hours: '10:00 AM – 08:00 PM',
      chairs: 5,
      phone: '+91 98000 11203',
      description: 'Modern fades, texture styling, and crisp beard line-ups.',
      services: ['Textured Crop', 'Mid/Low Fade', 'Beard Line-Up', 'Wash & Style'],
    },
  ];

  // Static preview fallback ONLY (never used when PHP backend is available)
  var PREVIEW_ADMIN = {
    user_id: 900,
    name: 'Platform Admin',
    email: 'admin@barberbook.local',
    preview_pass: 'admin123',
    role: 'ADMIN',
  };

  var PREVIEW_OWNERS = [
    { user_id: 101, shop_id: 1, name: 'Arjun Verma', email: 'owner.royal@barberbook.local', preview_pass: 'royal123', shop_name: 'Royal Hair Studio', area: 'Civil Lines', city: 'Aligarh' },
    { user_id: 102, shop_id: 2, name: 'Imran Siddiqui', email: 'owner.classic@barberbook.local', preview_pass: 'classic123', shop_name: 'Classic Cuts', area: 'Ramghat Road', city: 'Aligarh' },
    { user_id: 103, shop_id: 3, name: 'Rohan Malhotra', email: 'owner.stylehub@barberbook.local', preview_pass: 'style123', shop_name: 'Style Hub', area: 'Center Point', city: 'Aligarh' },
  ];

  function apiRequest(url, options) {
    var opts = options || {};
    var headers = Object.assign(
      {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      opts.headers || {}
    );
    if (opts.body && typeof opts.body === 'object') {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }

    return fetch(url, {
      method: opts.method || 'GET',
      credentials: 'same-origin',
      headers: headers,
      body: opts.body,
    }).then(function (res) {
      var contentType = res.headers.get('content-type') || '';
      if (contentType.indexOf('application/json') === -1) {
        var noPhpErr = new Error('PHP_NOT_RUNNING');
        noPhpErr.code = 'PHP_NOT_RUNNING';
        throw noPhpErr;
      }
      return res.json().then(function (data) {
        if (!res.ok || !data || data.success === false) {
          var apiErr = new Error((data && data.error) || 'Request failed.');
          apiErr.code = 'API_ERROR';
          apiErr.status = res.status;
          throw apiErr;
        }
        return data;
      });
    });
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function getLocalDateISO(dateObj) {
    return dateObj.getFullYear() + '-' + pad(dateObj.getMonth() + 1) + '-' + pad(dateObj.getDate());
  }

  function getTodayISO() {
    return getLocalDateISO(new Date());
  }

  function getOffsetDateISO(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return getLocalDateISO(d);
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '—';
    var parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function getSlotLabel(time24) {
    var found = FIXED_SLOTS.find(function (s) {
      return s.time24 === time24;
    });
    return found ? found.label : time24;
  }

  function isPastDateTime(dateISO, time24) {
    var today = getTodayISO();
    if (dateISO < today) return true;
    if (dateISO > today) return false;
    var now = new Date();
    var p = time24.split(':');
    var slotDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(p[0]), Number(p[1]), 0);
    return slotDate.getTime() <= now.getTime();
  }

  // Regular Shop quick-rebook preference
  function getRegularShop() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEYS.regularShop);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function setRegularShop(shop) {
    if (!shop) return;
    try {
      global.localStorage.setItem(
        STORAGE_KEYS.regularShop,
        JSON.stringify({
          id: Number(shop.id),
          name: shop.name,
          area: shop.area,
          city: shop.city,
          hours: shop.hours || '10:00 AM – 08:00 PM',
        })
      );
    } catch (err) {
      // Ignore storage errors
    }
  }

  function clearRegularShop() {
    try {
      global.localStorage.removeItem(STORAGE_KEYS.regularShop);
    } catch (err) {
      // Ignore storage errors
    }
  }

  // Static preview appointments (used ONLY when PHP backend is absent)
  function createInitialAppointments() {
    var today = getTodayISO();
    var tomorrow = getOffsetDateISO(1);
    return [
      { id: 1, booking_code: 'BB-1001', shop_id: 1, customer_name: 'Siddharth Tiwari', customer_phone: '9876543210', appointment_date: today, start_time: '12:00:00', status: 'CONFIRMED' },
      { id: 2, booking_code: 'BB-1002', shop_id: 1, customer_name: 'Faizan Khan', customer_phone: '9811223344', appointment_date: today, start_time: '16:00:00', status: 'PENDING' },
      { id: 3, booking_code: 'BB-1003', shop_id: 1, customer_name: 'Ankit Sharma', customer_phone: '9897012345', appointment_date: tomorrow, start_time: '11:00:00', status: 'CONFIRMED' },
      { id: 4, booking_code: 'BB-2001', shop_id: 2, customer_name: 'Zeeshan Ali', customer_phone: '9837001122', appointment_date: today, start_time: '14:00:00', status: 'CONFIRMED' },
      { id: 5, booking_code: 'BB-3001', shop_id: 3, customer_name: 'Kabir Mehta', customer_phone: '9897887766', appointment_date: today, start_time: '18:00:00', status: 'PENDING' },
    ];
  }

  function loadPreviewAppointments() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEYS.appointments);
      if (!raw) {
        var seeded = createInitialAppointments();
        savePreviewAppointments(seeded);
        return seeded;
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return createInitialAppointments();
    }
  }

  function savePreviewAppointments(list) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.appointments, JSON.stringify(list));
    } catch (err) {
      // Ignore storage errors
    }
  }

  function createInitialPreviewShops() {
    return SAMPLE_SHOPS.map(function (shop, idx) {
      var owner = PREVIEW_OWNERS[idx] || {};
      return Object.assign({}, shop, {
        owner_user_id: owner.user_id || 100 + idx,
        owner_name: owner.name || 'Owner',
        owner_email: owner.email || '',
        owner_phone: String(shop.phone || '').replace(/\D+/g, '').slice(-10),
        preview_pass: owner.preview_pass || 'owner123',
        approval_status: 'APPROVED',
        is_active: true,
        total_bookings: 0,
        today_bookings: 0,
      });
    });
  }

  function loadPreviewShops() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEYS.previewShops);
      if (!raw) {
        var seeded = createInitialPreviewShops();
        savePreviewShops(seeded);
        return seeded;
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : createInitialPreviewShops();
    } catch (err) {
      return createInitialPreviewShops();
    }
  }

  function savePreviewShops(list) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.previewShops, JSON.stringify(list));
    } catch (err) {
      // Ignore storage errors
    }
  }

  function getShopById(id) {
    var numId = Number(id);
    return SAMPLE_SHOPS.find(function (s) { return s.id === numId; }) || null;
  }

  function getPreviewOwnerSession() {
    try {
      var raw = global.sessionStorage.getItem(STORAGE_KEYS.ownerSession);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function setPreviewOwnerSession(owner) {
    try {
      global.sessionStorage.setItem(STORAGE_KEYS.ownerSession, JSON.stringify(owner));
    } catch (err) {
      // Ignore storage errors
    }
  }

  function clearPreviewOwnerSession() {
    try {
      global.sessionStorage.removeItem(STORAGE_KEYS.ownerSession);
    } catch (err) {
      // Ignore storage errors
    }
  }

  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    var toast = document.getElementById('bb-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'bb-toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 3000);
  }

  global.BarberBookData = {
    STORAGE_KEYS: STORAGE_KEYS,
    FIXED_SLOTS: FIXED_SLOTS,
    SAMPLE_SHOPS: SAMPLE_SHOPS,
    PREVIEW_ADMIN: PREVIEW_ADMIN,
    PREVIEW_OWNERS: PREVIEW_OWNERS,
    apiRequest: apiRequest,
    getTodayISO: getTodayISO,
    formatDisplayDate: formatDisplayDate,
    getSlotLabel: getSlotLabel,
    isPastDateTime: isPastDateTime,
    getRegularShop: getRegularShop,
    setRegularShop: setRegularShop,
    clearRegularShop: clearRegularShop,
    getShopById: getShopById,
    loadPreviewShops: loadPreviewShops,
    savePreviewShops: savePreviewShops,
    loadPreviewAppointments: loadPreviewAppointments,
    savePreviewAppointments: savePreviewAppointments,
    getPreviewOwnerSession: getPreviewOwnerSession,
    setPreviewOwnerSession: setPreviewOwnerSession,
    clearPreviewOwnerSession: clearPreviewOwnerSession,
    escapeHTML: escapeHTML,
    showToast: showToast,
  };
})(window);
