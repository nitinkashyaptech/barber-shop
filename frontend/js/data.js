/**
 * BarberBook — Phase 1 Sample Data & Local Preview Store
 * Note: In Phase 2-4 these records will be served exclusively from MySQL 8
 * via the Express.js REST API. For Phase 1, localStorage enables interactive
 * UI testing without a fake backend connection.
 */
(function (global) {
  'use strict';

  var STORAGE_KEYS = {
    appointments: 'barberbook_phase1_appointments_v1',
    ownerSession: 'barberbook_phase1_owner_session_v1',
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
      image_url: './assets/royal-hair-studio.jpg',
      description:
        'Refined haircuts, hot-towel straight-razor shaves, and beard sculpting in a calm walnut-and-brass grooming lounge.',
      services: ['Precision Haircut', 'Skin Fade', 'Hot-Towel Shave', 'Beard Sculpting'],
      owner_email: 'owner.royal@barberbook.local',
      owner_name: 'Arjun Verma',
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
      image_url: './assets/classic-cuts.jpg',
      description:
        'Traditional scissor cuts and clean modern tapers delivered by experienced neighborhood barbers with punctual slot timing.',
      services: ['Classic Scissor Cut', 'Buzz & Taper', 'Clean Shave', 'Head Massage'],
      owner_email: 'owner.classic@barberbook.local',
      owner_name: 'Imran Siddiqui',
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
      image_url: './assets/style-hub.jpg',
      description:
        'Minimalist contemporary studio focused on structured fades, texture styling, and crisp beard line-ups without waiting room delays.',
      services: ['Textured Crop', 'Mid & Low Fade', 'Beard Line-Up', 'Wash & Style'],
      owner_email: 'owner.stylehub@barberbook.local',
      owner_name: 'Rohan Malhotra',
    },
  ];

  // Phase 1 UI preview credentials ONLY (not real authentication; Phase 4 replaces this with bcrypt + Express session)
  var PREVIEW_OWNERS = [
    {
      user_id: 101,
      shop_id: 1,
      name: 'Arjun Verma',
      email: 'owner.royal@barberbook.local',
      preview_pass: 'royal123',
      shop_name: 'Royal Hair Studio',
    },
    {
      user_id: 102,
      shop_id: 2,
      name: 'Imran Siddiqui',
      email: 'owner.classic@barberbook.local',
      preview_pass: 'classic123',
      shop_name: 'Classic Cuts',
    },
    {
      user_id: 103,
      shop_id: 3,
      name: 'Rohan Malhotra',
      email: 'owner.stylehub@barberbook.local',
      preview_pass: 'style123',
      shop_name: 'Style Hub',
    },
  ];

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function formatLocalDateISO(date) {
    return (
      date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    );
  }

  function getTodayISO() {
    return formatLocalDateISO(new Date());
  }

  function getOffsetDateISO(daysFromToday) {
    var d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    return formatLocalDateISO(d);
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '—';
    var parts = isoDate.split('-');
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
    var match = FIXED_SLOTS.find(function (slot) {
      return slot.time24 === time24;
    });
    return match ? match.label : time24;
  }

  function isPastDateTime(dateISO, time24) {
    var today = getTodayISO();
    if (dateISO < today) return true;
    if (dateISO > today) return false;
    var now = new Date();
    var parts = time24.split(':');
    var slotDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      Number(parts[0]),
      Number(parts[1]),
      0
    );
    return slotDate.getTime() <= now.getTime();
  }

  function createInitialAppointments() {
    var today = getTodayISO();
    var tomorrow = getOffsetDateISO(1);
    var dayAfter = getOffsetDateISO(2);
    return [
      {
        id: 'BB-1001',
        shop_id: 1,
        customer_name: 'Siddharth Tiwari',
        customer_phone: '9876543210',
        appointment_date: today,
        start_time: '12:00:00',
        status: 'CONFIRMED',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-1002',
        shop_id: 1,
        customer_name: 'Faizan Khan',
        customer_phone: '9811223344',
        appointment_date: today,
        start_time: '16:00:00',
        status: 'PENDING',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-1003',
        shop_id: 1,
        customer_name: 'Ankit Sharma',
        customer_phone: '9897012345',
        appointment_date: tomorrow,
        start_time: '11:00:00',
        status: 'CONFIRMED',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-1004',
        shop_id: 1,
        customer_name: 'Mohit Garg',
        customer_phone: '9756443322',
        appointment_date: tomorrow,
        start_time: '15:00:00',
        status: 'PENDING',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-1005',
        shop_id: 1,
        customer_name: 'Deepak Yadav',
        customer_phone: '9927112299',
        appointment_date: dayAfter,
        start_time: '17:00:00',
        status: 'CANCELLED',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-2001',
        shop_id: 2,
        customer_name: 'Zeeshan Ali',
        customer_phone: '9837001122',
        appointment_date: today,
        start_time: '14:00:00',
        status: 'CONFIRMED',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-2002',
        shop_id: 2,
        customer_name: 'Harsh Chauhan',
        customer_phone: '9719223311',
        appointment_date: tomorrow,
        start_time: '10:00:00',
        status: 'PENDING',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-3001',
        shop_id: 3,
        customer_name: 'Kabir Mehta',
        customer_phone: '9897887766',
        appointment_date: today,
        start_time: '18:00:00',
        status: 'CONFIRMED',
        created_at: new Date().toISOString(),
      },
      {
        id: 'BB-3002',
        shop_id: 3,
        customer_name: 'Tarun Bansal',
        customer_phone: '9917334455',
        appointment_date: tomorrow,
        start_time: '13:00:00',
        status: 'PENDING',
        created_at: new Date().toISOString(),
      },
    ];
  }

  function loadAppointments() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEYS.appointments);
      if (!raw) {
        var seeded = createInitialAppointments();
        saveAppointments(seeded);
        return seeded;
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return createInitialAppointments();
    }
  }

  function saveAppointments(list) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.appointments, JSON.stringify(list));
    } catch (err) {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }

  function getShopById(id) {
    var numId = Number(id);
    return (
      SAMPLE_SHOPS.find(function (s) {
        return s.id === numId;
      }) || null
    );
  }

  function getBookedTimesForShopDate(shopId, dateISO) {
    var numId = Number(shopId);
    return loadAppointments()
      .filter(function (apt) {
        return (
          Number(apt.shop_id) === numId &&
          apt.appointment_date === dateISO &&
          apt.status !== 'CANCELLED'
        );
      })
      .map(function (apt) {
        return apt.start_time;
      });
  }

  function generateAppointmentId() {
    var list = loadAppointments();
    var maxNum = 3000;
    list.forEach(function (apt) {
      var m = String(apt.id).match(/(\d+)$/);
      if (m) {
        var n = Number(m[1]);
        if (n > maxNum) maxNum = n;
      }
    });
    return 'BB-' + String(maxNum + 1);
  }

  function getOwnerSession() {
    try {
      var raw = global.sessionStorage.getItem(STORAGE_KEYS.ownerSession);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function setOwnerSession(owner) {
    try {
      global.sessionStorage.setItem(STORAGE_KEYS.ownerSession, JSON.stringify(owner));
    } catch (err) {
      // Ignore storage errors
    }
  }

  function clearOwnerSession() {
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
    }, 3200);
  }

  global.BarberBookData = {
    FIXED_SLOTS: FIXED_SLOTS,
    SAMPLE_SHOPS: SAMPLE_SHOPS,
    PREVIEW_OWNERS: PREVIEW_OWNERS,
    getTodayISO: getTodayISO,
    formatDisplayDate: formatDisplayDate,
    getSlotLabel: getSlotLabel,
    isPastDateTime: isPastDateTime,
    getShopById: getShopById,
    loadAppointments: loadAppointments,
    saveAppointments: saveAppointments,
    getBookedTimesForShopDate: getBookedTimesForShopDate,
    generateAppointmentId: generateAppointmentId,
    getOwnerSession: getOwnerSession,
    setOwnerSession: setOwnerSession,
    clearOwnerSession: clearOwnerSession,
    escapeHTML: escapeHTML,
    showToast: showToast,
  };
})(window);
