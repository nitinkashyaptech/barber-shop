/**
 * BarberBook — New Shop Owner & Shop Registration
 * Live LAMP: POST ./api/auth/register.php (creates PENDING shop for admin approval).
 * Static preview fallback saves into localStorage so flow is testable offline.
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  var form = document.getElementById('register-shop-form');
  if (!Data || !form) return;

  var errorBox = document.getElementById('register-error');
  var modeNotice = document.getElementById('register-mode-notice');
  var successBox = document.getElementById('register-success-box');
  var successMsg = document.getElementById('register-success-msg');
  var submitBtn = document.getElementById('reg-submit-btn');
  var passInput = document.getElementById('reg-password');
  var togglePass = document.getElementById('reg-toggle-pass');

  function showError(msg) {
    if (!msg) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
      return;
    }
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
    errorBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  if (togglePass && passInput) {
    togglePass.addEventListener('click', function () {
      var hidden = passInput.type === 'password';
      passInput.type = hidden ? 'text' : 'password';
      togglePass.textContent = hidden ? 'Hide' : 'Show';
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');

    var ownerName = document.getElementById('reg-owner-name').value.trim();
    var phone = document.getElementById('reg-owner-phone').value.replace(/\D+/g, '');
    var email = document.getElementById('reg-email').value.trim().toLowerCase();
    var password = passInput.value;

    var shopName = document.getElementById('reg-shop-name').value.trim();
    var area = document.getElementById('reg-area').value.trim();
    var address = document.getElementById('reg-address').value.trim();
    var city = document.getElementById('reg-city').value.trim() || 'Aligarh';
    var hours = document.getElementById('reg-hours').value.trim() || '10:00 AM – 08:00 PM';
    var chairs = Number(document.getElementById('reg-chairs').value) || 3;
    var services = document.getElementById('reg-services').value.trim();
    var description = document.getElementById('reg-description').value.trim();

    if (ownerName.length < 2) return showError('Please enter your full name.');
    if (!/^[6-9]\d{9}$/.test(phone)) return showError('Please enter a valid 10-digit Indian mobile number.');
    if (!email || email.indexOf('@') === -1) return showError('Please enter a valid email address.');
    if (password.length < 8) return showError('Password must be at least 8 characters long.');
    if (shopName.length < 2) return showError('Please enter your shop name.');
    if (area.length < 2) return showError('Please enter your shop area / locality.');
    if (address.length < 5) return showError('Please enter your shop address.');
    if (chairs < 1 || chairs > 20) return showError('Chairs must be between 1 and 20.');

    var payload = {
      owner_name: ownerName,
      phone: phone,
      email: email,
      password: password,
      shop_name: shopName,
      area: area,
      address: address,
      city: city,
      hours: hours,
      chairs: chairs,
      services: services,
      description: description,
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    Data.apiRequest('./api/auth/register.php', {
      method: 'POST',
      body: payload,
    })
      .then(function (data) {
        form.classList.add('hidden');
        if (successMsg && data.message) successMsg.textContent = data.message;
        successBox.classList.remove('hidden');
        Data.showToast('Shop submitted for approval.');
      })
      .catch(function (err) {
        if (err && err.code === 'PHP_NOT_RUNNING') {
          // Static preview fallback ONLY
          var existing = Data.loadPreviewShops();
          var dup = existing.some(function (s) {
            return String(s.owner_email || '').toLowerCase() === email;
          });
          if (dup) {
            showError('An account with this email already exists in preview data.');
            return;
          }
          var nextId = existing.reduce(function (m, s) { return Math.max(m, Number(s.id) || 0); }, 3) + 1;
          existing.push({
            id: nextId,
            owner_user_id: 200 + nextId,
            owner_name: ownerName,
            owner_email: email,
            owner_phone: phone,
            preview_pass: password,
            name: shopName,
            area: area,
            address: address,
            city: city,
            hours: hours,
            chairs: chairs,
            phone: '+91 ' + phone,
            description: description || 'Haircuts, fades, shaves, and beard grooming.',
            services: services ? services.split(',').map(function (v) { return v.trim(); }).filter(Boolean) : ['Haircut', 'Beard Trim'],
            approval_status: 'PENDING',
            is_active: false,
            total_bookings: 0,
            today_bookings: 0,
          });
          Data.savePreviewShops(existing);
          modeNotice.classList.remove('hidden');
          modeNotice.innerHTML = '<div><strong>Preview Mode:</strong> Saved in browser storage only. Live EC2 saves to MySQL.</div>';
          form.classList.add('hidden');
          if (successMsg) {
            successMsg.textContent = 'Preview shop submitted as PENDING. Sign in as Admin to approve it.';
          }
          successBox.classList.remove('hidden');
          return;
        }
        showError((err && err.message) || 'Could not submit registration.');
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Shop for Approval';
      });
  });
})();
