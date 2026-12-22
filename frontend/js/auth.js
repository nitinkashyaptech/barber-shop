/**
 * BarberBook — Shop Owner Login (Live PHP bcrypt Auth + Static Preview Fallback)
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data || !document.getElementById('owner-login-form')) return;

  var escapeHTML = Data.escapeHTML;
  var apiLive = null;

  var form = document.getElementById('owner-login-form');
  var emailInput = document.getElementById('login-email');
  var passwordInput = document.getElementById('login-password');
  var toggleBtn = document.getElementById('toggle-password');
  var submitBtn = document.getElementById('login-submit-btn');
  var errorBox = document.getElementById('login-error');
  var modeNotice = document.getElementById('login-mode-notice');
  var demoBox = document.getElementById('demo-accounts-box');
  var demoList = document.getElementById('demo-account-list');

  function showError(msg) {
    if (!msg) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
      return;
    }
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  }

  function enableStaticPreviewUI() {
    apiLive = false;
    modeNotice.classList.remove('hidden');
    modeNotice.innerHTML =
      '<div><strong>Preview Mode:</strong> PHP backend is not running in this static preview. Live EC2 uses MySQL + bcrypt authentication.</div>';
    if (demoBox && demoList) {
      demoBox.classList.remove('hidden');
      var previewAccounts = [Data.PREVIEW_ADMIN].concat(Data.PREVIEW_OWNERS);
      demoList.innerHTML = previewAccounts
        .map(function (acc) {
          return (
            '<button type="button" class="demo-account-btn" data-email="' +
            escapeHTML(acc.email) +
            '" data-pass="' +
            escapeHTML(acc.preview_pass) +
            '"><strong>' +
            escapeHTML(acc.role === 'ADMIN' ? 'Admin Panel' : acc.shop_name) +
            '</strong><span>' +
            escapeHTML(acc.email) +
            '</span></button>'
          );
        })
        .join('');
      demoList.querySelectorAll('.demo-account-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          emailInput.value = btn.getAttribute('data-email');
          passwordInput.value = btn.getAttribute('data-pass');
          showError('');
        });
      });
    }
  }

  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener('click', function () {
      var isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      toggleBtn.textContent = isHidden ? 'Hide' : 'Show';
    });
  }

  // Check if PHP auth API is live and if admin or owner is already signed in
  Data.apiRequest('./api/auth/me.php')
    .then(function (data) {
      window.location.href = (data && data.redirect) || (data && data.role === 'ADMIN' ? './admin.html' : './dashboard.html');
    })
    .catch(function (err) {
      if (err && err.code === 'API_ERROR' && err.status === 401) {
        apiLive = true;
        return;
      }
      if (err && err.code === 'API_ERROR') {
        apiLive = true;
        return;
      }
      // Static preview mode
      var existing = Data.getPreviewOwnerSession();
      if (existing) {
        window.location.href = existing.role === 'ADMIN' ? './admin.html' : './dashboard.html';
        return;
      }
      enableStaticPreviewUI();
    });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');

    var email = emailInput.value.trim().toLowerCase();
    var password = passwordInput.value;

    if (!email || !password) {
      showError('Please enter both your email address and password.');
      return;
    }

    if (apiLive !== false) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';

      Data.apiRequest('./api/auth/login.php', {
        method: 'POST',
        body: { email: email, password: password },
      })
        .then(function (data) {
          window.location.href = (data && data.redirect) || (data && data.role === 'ADMIN' ? './admin.html' : './dashboard.html');
        })
        .catch(function (err) {
          if (err && err.code === 'PHP_NOT_RUNNING') {
            enableStaticPreviewUI();
            showError('Static preview mode enabled. Click a preview account below.');
          } else {
            showError(err.message || 'Invalid email or password.');
          }
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Sign In';
        });
      return;
    }

    // Static preview login: check Admin first, then preview shops
    if (Data.PREVIEW_ADMIN && Data.PREVIEW_ADMIN.email.toLowerCase() === email && Data.PREVIEW_ADMIN.preview_pass === password) {
      Data.setPreviewOwnerSession({
        user_id: Data.PREVIEW_ADMIN.user_id,
        name: Data.PREVIEW_ADMIN.name,
        email: Data.PREVIEW_ADMIN.email,
        role: 'ADMIN',
      });
      window.location.href = './admin.html';
      return;
    }

    var shopMatch = Data.loadPreviewShops().find(function (s) {
      return String(s.owner_email || '').toLowerCase() === email && s.preview_pass === password;
    });

    if (shopMatch) {
      if (shopMatch.approval_status === 'PENDING') {
        showError('Your shop is waiting for admin approval. Sign in as Admin to approve it.');
        return;
      }
      if (shopMatch.approval_status === 'SUSPENDED') {
        showError('Your shop is currently suspended. Contact the admin to activate it.');
        return;
      }
      Data.setPreviewOwnerSession({
        user_id: shopMatch.owner_user_id,
        shop_id: shopMatch.id,
        name: shopMatch.owner_name,
        email: shopMatch.owner_email,
        role: 'SHOP_OWNER',
        shop_name: shopMatch.name,
        area: shopMatch.area,
        city: shopMatch.city,
      });
      window.location.href = './dashboard.html';
      return;
    }

    showError('Invalid email or password.');
  });
})();
