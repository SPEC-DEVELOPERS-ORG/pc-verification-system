/**
 * auth.js
 * ============================================================================
 * Handles Security Officer login, field validation, password visibility toggle,
 * and demo-credential autofill on pages/login.html.
 */

(function () {
  'use strict';

  if (window.DPVS && window.DPVS.redirectIfAuthenticated()) {
    return;
  }

  var form = document.getElementById('loginForm');
  var passwordInput = document.getElementById('officerPassword');
  var passwordError = document.getElementById('passwordError');
  var loginAlert = document.getElementById('loginAlert');
  var submitBtn = document.getElementById('loginSubmitBtn');

  var toggleBtn = document.getElementById('togglePasswordBtn');
  var toggleText = document.getElementById('togglePasswordText');
  var eyeShow = document.getElementById('eyeIconShow');
  var eyeHide = document.getElementById('eyeIconHide');
  var fillDemoBtn = document.getElementById('fillDemoBtn');

  function setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    if (message) {
      inputEl.classList.add('is-invalid');
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    } else {
      inputEl.classList.remove('is-invalid');
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
  }

  function clearAllErrors() {
    setFieldError(passwordInput, passwordError, '');
    window.DPVS.clearAlert(loginAlert);
  }

  function getApiBaseUrl() {
    var configuredUrl =
      window.DPVS_API_URL ||
      (document.querySelector('meta[name="api-base-url"]') &&
        document.querySelector('meta[name="api-base-url"]').getAttribute('content'));

    return String(configuredUrl || 'http://localhost:5000/api/v1').replace(/\/$/, '');
  }

  async function loginWithBackend(password) {
    var controller =
      typeof AbortController === 'function' ? new AbortController() : null;
    var timeoutId = null;

    if (controller) {
      timeoutId = window.setTimeout(function () {
        controller.abort();
      }, 5000);
    }

    try {
      var response = await fetch(getApiBaseUrl() + '/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          password: password
        }),
        signal: controller ? controller.signal : undefined,
        credentials: 'include'
      });

      var payload = null;
      try {
        payload = await response.json();
      } catch (error) {
        payload = null;
      }

      if (!response.ok) {
        var apiError = new Error(
          (payload && (payload.message || payload.error)) ||
            'Authentication failed.'
        );
        apiError.code = 'AUTH_BACKEND_ERROR';
        throw apiError;
      }

      var officer = payload && (payload.officer || payload.user || payload.data);
      if (!officer) {
        throw new Error('The authentication service returned an invalid response.');
      }

      return { officer: officer };
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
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

  if (fillDemoBtn) {
    fillDemoBtn.addEventListener('click', function () {
      var demo = window.MockApi.getDemoData().officers[0];
      clearAllErrors();
      passwordInput.value = demo.password;
      passwordInput.focus();
    });
  }

  if (passwordInput) {
    passwordInput.addEventListener('input', function () {
      setFieldError(passwordInput, passwordError, '');
      window.DPVS.clearAlert(loginAlert);
    });
  }

  if (form) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      clearAllErrors();

      var password = passwordInput.value;
      var hasError = false;

      if (!password) {
        setFieldError(passwordInput, passwordError, 'Please enter your password.');
        hasError = true;
      }

      if (hasError) {
        window.DPVS.showAlert(
          loginAlert,
          'error',
          'Missing Credentials',
          'Please fill in all required login fields before continuing.'
        );
        return;
      }

      window.DPVS.setButtonLoading(submitBtn, true, 'Verifying credentials...');

      try {
        var result;

        try {
          result = await loginWithBackend(password);
        } catch (backendError) {
          var isNetworkFailure =
            backendError &&
            (
              backendError.name === 'AbortError' ||
              backendError.name === 'TypeError' ||
              backendError.code === 'NETWORK_ERROR'
            );

          if (!isNetworkFailure || !window.MockApi) {
            throw backendError;
          }

          result = await window.MockApi.loginOfficer({
            identifier: 'officer.gate1',
            password: password
          });
        }

        window.DPVS.setSession(result.officer);
        window.location.href = 'scan-pc.html';
      } catch (err) {
        window.DPVS.showAlert(
          loginAlert,
          'error',
          'Authentication Failed',
          err && err.message ? err.message : 'Unable to sign in. Please check your credentials.'
        );
        passwordInput.focus();
      } finally {
        window.DPVS.setButtonLoading(submitBtn, false);
      }
    });
  }
})();
