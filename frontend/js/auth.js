/**
 * auth.js
 * ============================================================================
 * Handles username/password login for all account roles against POST /api/auth/login,
 * password visibility toggle, and
 * JWT/session persistence on pages/login.html.
 */

(function () {
  'use strict';

  if (window.DPVS && window.DPVS.redirectIfAuthenticated()) {
    return;
  }

  var form = document.getElementById('loginForm');
  var usernameInput = document.getElementById('loginUsername');
  var usernameError = document.getElementById('usernameError');
  var passwordInput = document.getElementById('officerPassword');
  var passwordError = document.getElementById('passwordError');
  var loginAlert = document.getElementById('loginAlert');
  var submitBtn = document.getElementById('loginSubmitBtn');

  var toggleBtn = document.getElementById('togglePasswordBtn');
  var eyeShow = document.getElementById('eyeIconShow');
  var eyeHide = document.getElementById('eyeIconHide');

  function setPasswordError(message) {
    if (!passwordInput || !passwordError) return;
    if (message) {
      passwordInput.classList.add('is-invalid');
      passwordError.textContent = message;
      passwordError.classList.remove('hidden');
    } else {
      passwordInput.classList.remove('is-invalid');
      passwordError.textContent = '';
      passwordError.classList.add('hidden');
    }
  }

  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener('click', function () {
      var isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      toggleBtn.setAttribute('aria-pressed', String(isHidden));
      toggleBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      if (eyeShow) eyeShow.classList.toggle('hidden', isHidden);
      if (eyeHide) eyeHide.classList.toggle('hidden', !isHidden);
    });
  }

  if (passwordInput) {
    passwordInput.addEventListener('input', function () {
      setPasswordError('');
      window.DPVS.clearAlert(loginAlert);
    });
  }

  if (usernameInput) {
    usernameInput.addEventListener('input', function () {
      usernameInput.classList.remove('is-invalid');
      if (usernameError) {
        usernameError.textContent = '';
        usernameError.classList.add('hidden');
      }
      window.DPVS.clearAlert(loginAlert);
    });
  }

  var demoChips = document.querySelectorAll('.login-demo-chip[data-demo-username]');
  demoChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      if (!usernameInput || !passwordInput) return;
      usernameInput.value = chip.getAttribute('data-demo-username') || '';
      passwordInput.value = chip.getAttribute('data-demo-password') || '';
      usernameInput.classList.remove('is-invalid');
      setPasswordError('');
      if (usernameError) {
        usernameError.textContent = '';
        usernameError.classList.add('hidden');
      }
      window.DPVS.clearAlert(loginAlert);
      usernameInput.focus();
    });
  });

  if (form) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      setPasswordError('');
      if (usernameInput && usernameError) {
        usernameInput.classList.remove('is-invalid');
        usernameError.textContent = '';
        usernameError.classList.add('hidden');
      }
      window.DPVS.clearAlert(loginAlert);

      var username = usernameInput ? usernameInput.value.trim() : '';
      var password = passwordInput ? passwordInput.value : '';

      if (!username) {
        if (usernameInput && usernameError) {
          usernameInput.classList.add('is-invalid');
          usernameError.textContent = 'Please enter your username.';
          usernameError.classList.remove('hidden');
          usernameInput.focus();
        }
        window.DPVS.showAlert(
          loginAlert,
          'error',
          'Username Required',
          'Please enter your username before signing in.'
        );
        return;
      }

      if (!password || !password.trim()) {
        setPasswordError('Please enter your password.');
        window.DPVS.showAlert(
          loginAlert,
          'error',
          'Password Required',
          'Please enter your password before signing in.'
        );
        if (passwordInput) passwordInput.focus();
        return;
      }

      window.DPVS.setButtonLoading(submitBtn, true, 'Signing In...');

      try {
        var response = await fetch(window.DPVS.API_BASE_URL + '/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ username: username, password: password })
        });

        var data = null;
        try {
          data = await response.json();
        } catch (parseErr) {
          data = null;
        }

        if (!response.ok || !data || !data.success || !data.token || !data.user) {
          var serverMessage =
            data && data.message
              ? data.message
              : 'Authentication failed (HTTP ' + response.status + ').';
          window.DPVS.showAlert(loginAlert, 'error', 'Authentication Failed', serverMessage);
          if (passwordInput) passwordInput.focus();
          return;
        }

        window.DPVS.setSession(data.user, data.token);
        window.location.href = window.DPVS.getHomeUrl(data.user);
      } catch (err) {
        window.DPVS.showAlert(
          loginAlert,
          'error',
          'Backend Connection Error',
          'Unable to reach the authentication server at ' +
            window.DPVS.API_BASE_URL +
            '. Make sure the shared Node.js backend is running.'
        );
      } finally {
        window.DPVS.setButtonLoading(submitBtn, false);
      }
    });
  }
})();
