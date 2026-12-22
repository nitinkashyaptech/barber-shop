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
      demoList.innerHTML = Data.PREVIEW_OWNERS.map(function (owner) {
        return (
          '<button type="button" class="demo-account-btn" data-email="' +
          escapeHTML(owner.email) +
          '" data-pass="' +
          escapeHTML(owner.preview_pass) +
          '"><strong>' +
          escapeHTML(owner.shop_name) +
          '</strong><span>' +
          escapeHTML(owner.email) +
          '</span></button>'
        );
      }).join('');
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

  // Check if PHP auth API is live and if owner is already signed in
  Data.apiRequest('./api/auth/me.php')
    .then(function () {
      window.location.href = './dashboard.html';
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
      if (Data.getPreviewOwnerSession()) {
        window.location.href = './dashboard.html';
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
        .then(function () {
          window.location.href = './dashboard.html';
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

    var matched = Data.PREVIEW_OWNERS.find(function (o) {
      return o.email.toLowerCase() === email && o.preview_pass === password;
    });

    if (!matched) {
      showError('Invalid email or password.');
      return;
    }

    Data.setPreviewOwnerSession({
      user_id: matched.user_id,
      shop_id: matched.shop_id,
      name: matched.name,
      email: matched.email,
      shop_name: matched.shop_name,
      area: matched.area,
      city: matched.city,
    });
    window.location.href = './dashboard.html';
  });
})();
