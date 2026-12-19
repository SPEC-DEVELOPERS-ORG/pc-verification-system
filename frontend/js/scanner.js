/**
 * scanner.js
 * ============================================================================
 * Handles serial number lookup, loading/error/not-found states, demo quick-fill
 * chips, and shift lookup history on pages/scan-pc.html.
 */

(function () {
  'use strict';

  var officer = window.DPVS.requireAuth();
  if (!officer) return;

  window.DPVS.initAppHeader(officer);

  var welcomeHeading = document.getElementById('welcomeHeading');
  var welcomeSubtitle = document.getElementById('welcomeSubtitle');
  if (welcomeHeading) {
    welcomeHeading.textContent = 'Welcome, Security Officer';
  }
  if (welcomeSubtitle) {
    welcomeSubtitle.textContent =
      'Jimma University Gate Checkpoint. Scan or enter a computer serial number to retrieve holder details';
  }

  var scanForm = document.getElementById('scanForm');
  var serialInput = document.getElementById('serialInput');
  var verifyBtn = document.getElementById('verifySerialBtn');
  var feedbackEl = document.getElementById('scannerFeedback');
  var demoChips = document.querySelectorAll('.demo-chip[data-serial]');
  var recentLookupCountBadge = document.getElementById('recentLookupCountBadge');

  var prefillSerial = window.DPVS.getQueryParam('sn');
  if (prefillSerial && serialInput) {
    serialInput.value = prefillSerial;
    serialInput.focus();
  } else if (window.DPVS.getQueryParam('focus') === '1' && serialInput) {
    serialInput.focus();
  }

  function updateLookupSummaryBadge() {
    if (!recentLookupCountBadge) return;
    var list = window.DPVS.getRecentLookups();
    recentLookupCountBadge.textContent = list.length + ' (24h)';
  }

  async function performLookup(rawSerial) {
    var serial = String(rawSerial || '').trim();
    window.DPVS.clearAlert(feedbackEl);
    serialInput.classList.remove('is-invalid');

    if (!serial) {
      serialInput.classList.add('is-invalid');
      window.DPVS.showAlert(
        feedbackEl,
        'error',
        'Serial Number Required',
        'Please type or paste a computer serial number before clicking Scan / Verify.'
      );
      serialInput.focus();
      return;
    }

    window.DPVS.setButtonLoading(verifyBtn, true, 'Searching Registry...');

    try {
      var result = await window.MockApi.lookupComputerBySerial(serial);

      if (!result.found) {
        window.DPVS.addRecentLookup({
          time: window.DPVS.formatTimeNow(),
          serialNumber: result.serialNumber,
          status: 'Not Registered',
          summary: 'No computer record matched this serial number.'
        });
        updateLookupSummaryBadge();

        window.DPVS.showAlert(
          feedbackEl,
          'warning',
          'Computer Not Found',
          'No registered computer found with this serial number.',
          '<a href="register-pc.html?sn=' +
            encodeURIComponent(result.serialNumber) +
            '" class="btn btn-secondary btn-sm">Proceed to Register New Computer</a>'
        );
        return;
      }

      // Record found: log lookup (never auto-verify identity) and navigate to holder details
      window.DPVS.addRecentLookup({
        time: window.DPVS.formatTimeNow(),
        serialNumber: result.computer.serialNumber,
        status: 'Record Retrieved',
        summary: result.computer.brand + ' ' + result.computer.model + ' — Visual inspection required'
      });

      window.location.href =
        'holder-details.html?sn=' + encodeURIComponent(result.computer.serialNumber);
    } catch (err) {
      var normalizedSerial = serial.toUpperCase();
      window.DPVS.addRecentLookup({
        time: window.DPVS.formatTimeNow(),
        serialNumber: normalizedSerial,
        status: 'System Error',
        summary: 'Registry lookup failed due to service/network error.'
      });
      updateLookupSummaryBadge();

      window.DPVS.showAlert(
        feedbackEl,
        'error',
        'System / Network Error',
        err && err.message
          ? err.message
          : 'A network error occurred while checking the computer registry.',
        '<button type="button" id="retryLookupBtn" class="btn btn-outline btn-sm">Retry Lookup</button>'
      );

      var retryBtn = document.getElementById('retryLookupBtn');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          performLookup(serialInput.value);
        });
      }
    } finally {
      window.DPVS.setButtonLoading(verifyBtn, false);
    }
  }

  if (scanForm) {
    scanForm.addEventListener('submit', function (event) {
      event.preventDefault();
      performLookup(serialInput.value);
    });
  }

  if (serialInput) {
    serialInput.addEventListener('input', function () {
      serialInput.classList.remove('is-invalid');
      window.DPVS.clearAlert(feedbackEl);
    });
  }

  demoChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var sn = chip.getAttribute('data-serial') || '';
      serialInput.value = sn;
      serialInput.classList.remove('is-invalid');
      window.DPVS.clearAlert(feedbackEl);
      serialInput.focus();
    });
  });

  updateLookupSummaryBadge();
})();
