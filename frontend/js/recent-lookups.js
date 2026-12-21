/**
 * recent-lookups.js
 * ============================================================================
 * Dedicated 24-hour Recent Serial Lookups dashboard controller on
 * pages/recent-lookups.html. Automatically prunes lookups older than 24 hours.
 */

(function () {
  'use strict';

  var officer = window.DPVS.requireAuth();
  if (!officer) return;

  window.DPVS.initAppHeader(officer);

  var lookupsBody = document.getElementById('recentLookupsBody');
  var lookupCountBadge = document.getElementById('lookupCountBadge');
  var searchInput = document.getElementById('lookupSearchInput');
  var clearBtn = document.getElementById('clearLookupsBtn');
  var clearConfirmModal = document.getElementById('clearConfirmModal');
  var confirmClearBtn = document.getElementById('confirmClearBtn');
  var cancelClearBtn = document.getElementById('cancelClearBtn');
  var filterButtons = document.querySelectorAll('.js-outcome-filter[data-filter]');

  var statTotalEl = document.getElementById('statTotalCount');
  var statRetrievedEl = document.getElementById('statRetrievedCount');
  var statUnregisteredEl = document.getElementById('statUnregisteredCount');
  var statErrorEl = document.getElementById('statErrorCount');

  var activeFilter = 'all';

  function updateStats(allEntries) {
    var retrieved = 0;
    var unregistered = 0;
    var errors = 0;

    allEntries.forEach(function (item) {
      if (item.status === 'Record Retrieved') retrieved += 1;
      else if (item.status === 'Not Registered') unregistered += 1;
      else if (item.status === 'System Error') errors += 1;
    });

    if (statTotalEl) statTotalEl.textContent = String(allEntries.length);
    if (statRetrievedEl) statRetrievedEl.textContent = String(retrieved);
    if (statUnregisteredEl) statUnregisteredEl.textContent = String(unregistered);
    if (statErrorEl) statErrorEl.textContent = String(errors);
  }

  function renderLookups() {
    if (!lookupsBody || !lookupCountBadge) return;

    var allEntries = window.DPVS.getRecentLookups();
    updateStats(allEntries);

    var query = String((searchInput && searchInput.value) || '')
      .trim()
      .toLowerCase();

    var filtered = allEntries.filter(function (item) {
      var matchesOutcome = activeFilter === 'all' || item.status === activeFilter;
      var matchesSerial =
        !query || String(item.serialNumber || '').toLowerCase().indexOf(query) !== -1;
      return matchesOutcome && matchesSerial;
    });

    lookupCountBadge.textContent =
      filtered.length + (filtered.length === 1 ? ' lookup' : ' lookups');

    if (clearBtn) {
      clearBtn.disabled = allEntries.length === 0;
    }

    if (allEntries.length === 0) {
      lookupsBody.innerHTML =
        '<tr><td colspan="6" class="empty-state">No serial lookups stored in the last 24 hours. Scan a computer on the dashboard to record lookups here.</td></tr>';
      return;
    }

    if (filtered.length === 0) {
      lookupsBody.innerHTML =
        '<tr><td colspan="6" class="empty-state">No stored lookups match the current filter.</td></tr>';
      return;
    }

    lookupsBody.innerHTML = filtered
      .map(function (item) {
        var badgeClass = 'badge-neutral';
        if (item.status === 'Record Retrieved') badgeClass = 'badge-info';
        else if (item.status === 'Not Registered') badgeClass = 'badge-warning';
        else if (item.status === 'System Error') badgeClass = 'badge-error';

        var scannedDisplay = item.createdAt
          ? window.DPVS.formatLookupTimestamp(item.createdAt)
          : item.time || '';
        var remainingDisplay = item.expiresAt
          ? window.DPVS.formatRemainingTime(item.expiresAt)
          : '24h';

        var actionHtml =
          item.status === 'Record Retrieved'
            ? '<a href="holder-details.html?sn=' +
              encodeURIComponent(item.serialNumber) +
              '" class="btn btn-outline btn-sm">View Holder</a>'
            : '<a href="scan-pc.html?sn=' +
              encodeURIComponent(item.serialNumber) +
              '" class="btn btn-outline btn-sm">Re-scan</a>';

        return (
          '<tr>' +
          '<td class="mono">' +
          window.DPVS.escapeHtml(scannedDisplay) +
          '</td>' +
          '<td class="mono"><strong>' +
          window.DPVS.escapeHtml(item.serialNumber) +
          '</strong></td>' +
          '<td><span class="badge ' +
          badgeClass +
          '">' +
          window.DPVS.escapeHtml(item.status) +
          '</span></td>' +
          '<td>' +
          window.DPVS.escapeHtml(item.summary) +
          '</td>' +
          '<td class="mono">' +
          window.DPVS.escapeHtml(remainingDisplay) +
          '</td>' +
          '<td>' +
          actionHtml +
          '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  filterButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeFilter = btn.getAttribute('data-filter') || 'all';
      filterButtons.forEach(function (other) {
        var isCurrent = other === btn;
        other.classList.toggle('is-active', isCurrent);
        other.classList.toggle('btn-primary', isCurrent);
        other.classList.toggle('btn-outline', !isCurrent);
      });
      renderLookups();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', renderLookups);
  }

  function openClearModal() {
    if (!clearConfirmModal) return;
    clearConfirmModal.classList.remove('hidden');
    if (cancelClearBtn) cancelClearBtn.focus();
  }

  function closeClearModal() {
    if (!clearConfirmModal) return;
    clearConfirmModal.classList.add('hidden');
    if (clearBtn && !clearBtn.disabled) clearBtn.focus();
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', openClearModal);
  }

  if (cancelClearBtn) {
    cancelClearBtn.addEventListener('click', closeClearModal);
  }

  if (clearConfirmModal) {
    clearConfirmModal.addEventListener('click', function (event) {
      if (event.target === clearConfirmModal) {
        closeClearModal();
      }
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && clearConfirmModal && !clearConfirmModal.classList.contains('hidden')) {
      closeClearModal();
    }
  });

  if (confirmClearBtn) {
    confirmClearBtn.addEventListener('click', function () {
      closeClearModal();
      window.DPVS.clearRecentLookups();
      renderLookups();
    });
  }

  renderLookups();

  // Periodically prune expired entries and refresh remaining countdowns every 30s
  setInterval(renderLookups, 30000);
})();
