/**
 * BarberBook — Shop Owner Login UI Logic (Phase 1 Preview Only)
 * Note: Real password hashing (bcrypt) and Express session authentication
 * will replace this preview check in Phase 4.
 */
(function () {
  'use strict';

  var Data = window.BarberBookData;
  if (!Data || !document.getElementById('owner-login-form')) return;

  var escapeHTML = Data.escapeHTML;

  // Redirect if an owner preview session is already active
  if (Data.getOwnerSession()) {
    window.location.href = './dashboard.html';
    return;
  }

  var form = document.getElementById('owner-login-form');
  var emailInput = document.getElementById('login-email');
  var passwordInput = document.getElementById('login-password');
  var toggleBtn = document.getElementById('toggle-password');
  var errorBox = document.getElementById('login-error');
  var demoList = document.getElementById('demo-account-list');

  function showError(message) {
    if (!errorBox) return;
    if (!message) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
      return;
    }
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
  }

  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener('click', function () {
      var isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      toggleBtn.textContent = isHidden ? 'Hide' : 'Show';
    });
  }

  if (demoList) {
    demoList.innerHTML = Data.PREVIEW_OWNERS.map(function (owner) {
      return (
        '<button type="button" class="demo-account-btn" data-email="' +
        escapeHTML(owner.email) +
        '" data-pass="' +
        escapeHTML(owner.preview_pass) +
        '">' +
        '<strong>' +
        escapeHTML(owner.shop_name) +
        '</strong>' +
        '<span>' +
        escapeHTML(owner.email) +
        '</span>' +
        '</button>'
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

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');

    var email = emailInput.value.trim().toLowerCase();
    var password = passwordInput.value;

    if (!email || !password) {
      showError('Please enter both your email address and password.');
      return;
    }

    var matchedOwner = Data.PREVIEW_OWNERS.find(function (owner) {
      return owner.email.toLowerCase() === email && owner.preview_pass === password;
    });

    if (!matchedOwner) {
      showError('Invalid email or password. Use one of the Phase 1 preview accounts below.');
      return;
    }

    // Never store password in session state
    Data.setOwnerSession({
      user_id: matchedOwner.user_id,
      shop_id: matchedOwner.shop_id,
      name: matchedOwner.name,
      email: matchedOwner.email,
      shop_name: matchedOwner.shop_name,
    });

    window.location.href = './dashboard.html';
  });
})();
