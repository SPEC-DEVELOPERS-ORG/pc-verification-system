/**
 * main.js
 * ============================================================================
 * Shared session management, header initialization, alert rendering,
 * button loading utilities, and session lookup log helpers.
 */

(function (global) {
  'use strict';

  var SESSION_KEY = 'dpvs_officer_session';
  var LOOKUPS_KEY = 'dpvs_recent_lookups_v1';

  var ALERT_ICONS = {
    info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>',
    success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>',
    error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
    warning: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>'
  };

  function escapeHtml(text) {
    var str = String(text == null ? '' : text);
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function setSession(officer) {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(officer));
    } catch (e) {
      // Ignore storage write errors in restricted environments
    }
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {
      // Ignore
    }
  }

  function requireAuth() {
    var session = getSession();
    if (!session) {
      window.location.replace('login.html');
      return null;
    }
    return session;
  }

  function redirectIfAuthenticated() {
    var session = getSession();
    if (session) {
      window.location.replace('scan-pc.html');
      return true;
    }
    return false;
  }

  function getInitials(fullName) {
    var parts = String(fullName || 'SO')
      .trim()
      .split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function initAppHeader(officer) {
    if (!officer) return;

    var nameEl = document.getElementById('headerOfficerName');
    var roleEl = document.getElementById('headerOfficerRole');
    var avatarEl = document.getElementById('headerOfficerAvatar');
    var logoutBtn = document.getElementById('logoutBtn');

    var fullName = String(
      officer.fullName ||
      officer.name ||
      ''
    ).trim() || 'Security Officer';
    var badge = String(
      officer.badge ||
      officer.badgeNumber ||
      officer.badgeNo ||
      ''
    ).trim();
    var checkpoint = String(
      officer.checkpoint ||
      officer.assignedGate ||
      officer.gate ||
      ''
    ).trim();

    if (nameEl) {
      nameEl.textContent = fullName;
    }
    if (roleEl) {
      var roleParts = [];
      if (badge) roleParts.push(badge);
      if (checkpoint) roleParts.push(checkpoint);
      if (!checkpoint) roleParts.push('Gate Officer');
      roleEl.textContent = 'Jimma University · ' + roleParts.join(' · ');
    }
    if (avatarEl) {
      avatarEl.textContent = getInitials(fullName);
    }
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        clearSession();
        window.location.href = 'login.html';
      });
    }
  }

  function setButtonLoading(button, isLoading, loadingLabel) {
    if (!button) return;

    if (isLoading) {
      if (!button.dataset.originalHtml) {
        button.dataset.originalHtml = button.innerHTML;
      }
      button.disabled = true;
      button.innerHTML =
        '<span class="spinner" aria-hidden="true"></span><span>' +
        escapeHtml(loadingLabel || 'Processing...') +
        '</span>';
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
      }
    }
  }

  function showAlert(container, type, title, message, extraHtml) {
    if (!container) return;
    var variant = ALERT_ICONS[type] ? type : 'info';
    var titleHtml = title ? '<span class="alert-title">' + escapeHtml(title) + '</span>' : '';
    var msgHtml = message ? '<span>' + escapeHtml(message) + '</span>' : '';
    var extra = extraHtml ? '<div style="margin-top:0.55rem;">' + extraHtml + '</div>' : '';

    container.className = 'alert alert-' + variant;
    container.setAttribute('role', variant === 'error' ? 'alert' : 'status');
    container.innerHTML =
      '<span class="alert-icon" aria-hidden="true">' +
      ALERT_ICONS[variant] +
      '</span>' +
      '<div class="alert-content">' +
      titleHtml +
      msgHtml +
      extra +
      '</div>';
    container.classList.remove('hidden');
  }

  function clearAlert(container) {
    if (!container) return;
    container.classList.add('hidden');
    container.innerHTML = '';
  }

  function getQueryParam(key) {
    try {
      var params = new URLSearchParams(window.location.search);
      return params.get(key);
    } catch (e) {
      return null;
    }
  }

  function getRecentLookups() {
    try {
      var raw = sessionStorage.getItem(LOOKUPS_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function addRecentLookup(entry) {
    try {
      var list = getRecentLookups();
      list.unshift(entry);
      if (list.length > 6) {
        list = list.slice(0, 6);
      }
      sessionStorage.setItem(LOOKUPS_KEY, JSON.stringify(list));
    } catch (e) {
      // Ignore storage errors
    }
  }

  function formatTimeNow() {
    var now = new Date();
    return (
      String(now.getHours()).padStart(2, '0') +
      ':' +
      String(now.getMinutes()).padStart(2, '0') +
      ':' +
      String(now.getSeconds()).padStart(2, '0')
    );
  }

  global.DPVS = {
    escapeHtml: escapeHtml,
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession,
    requireAuth: requireAuth,
    redirectIfAuthenticated: redirectIfAuthenticated,
    initAppHeader: initAppHeader,
    setButtonLoading: setButtonLoading,
    showAlert: showAlert,
    clearAlert: clearAlert,
    getQueryParam: getQueryParam,
    getRecentLookups: getRecentLookups,
    addRecentLookup: addRecentLookup,
    formatTimeNow: formatTimeNow
  };
})(window);
