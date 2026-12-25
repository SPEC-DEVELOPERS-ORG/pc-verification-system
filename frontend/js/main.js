/**
 * main.js
 * ============================================================================
 * Shared session management, header initialization, alert rendering,
 * button loading utilities, and session lookup log helpers.
 */

(function (global) {
  'use strict';

  var SESSION_KEY = 'dpvs_officer_session';
  var TOKEN_KEY = 'dpvs_auth_token';
  var LOOKUPS_KEY = 'dpvs_recent_lookups_24h_v1';
  var LEGACY_LOOKUPS_KEY = 'dpvs_recent_lookups_v1';
  var LOOKUP_RETENTION_MS = 24 * 60 * 60 * 1000;
  var MAX_RECENT_LOOKUPS = 200;

  var API_BASE_URL =
    window.location.hostname === 'localhost'
      ? 'http://localhost:5000'
      : 'http://127.0.0.1:5000';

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

  function setSession(officer, token) {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(officer));
      if (token) {
        sessionStorage.setItem(TOKEN_KEY, String(token));
      }
    } catch (e) {
      // Ignore storage write errors in restricted environments
    }
  }

  function getAuthToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      // Ignore
    }
  }

  function getPageUrl(page) {
    var isDashboardPage = window.location.pathname.indexOf('/dashboard/') !== -1;
    if (page === 'admin-dashboard.html') {
      return isDashboardPage
        ? 'admin-dashboard.html'
        : '../../dashboard/pages/admin-dashboard.html';
    }
    return isDashboardPage ? '../../frontend/pages/' + page : page;
  }

  function getHomeUrl(user) {
    return user && user.role === 'admin'
      ? getPageUrl('admin-dashboard.html')
      : getPageUrl('scan-pc.html');
  }

  function requireAuth(requiredRole) {
    var session = getSession();
    if (!session) {
      window.location.replace(getPageUrl('login.html'));
      return null;
    }
    if (requiredRole && session.role !== requiredRole) {
      window.location.replace(getHomeUrl(session));
      return null;
    }
    return session;
  }

  function redirectIfAuthenticated() {
    var session = getSession();
    if (session) {
      window.location.replace(getHomeUrl(session));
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
    var brandLink = document.querySelector('.header-brand');
    var brandSubtitle = document.querySelector('.brand-subtitle');
    var isAdmin = officer.role === 'admin';

    if (nameEl) {
      nameEl.textContent = officer.fullName || (isAdmin ? 'Administrator' : 'Security Officer');
    }
    if (roleEl) {
      roleEl.textContent = isAdmin ? 'System Administrator' : 'Jimma University · Gate Officer';
    }
    if (avatarEl) {
      avatarEl.textContent = getInitials(officer.fullName);
    }
    if (brandLink) {
      brandLink.href = getHomeUrl(officer);
    }
    if (brandSubtitle) {
      brandSubtitle.textContent = isAdmin
        ? officer.fullName || officer.username || 'Administrator'
        : 'Security Officer Portal';
    }

    var registrationBackLink = document.getElementById('registrationBackLink');
    if (registrationBackLink) {
      registrationBackLink.href = getHomeUrl(officer);
      registrationBackLink.querySelector('span').textContent = isAdmin
        ? 'Back to Dashboard'
        : 'Back to Scan';
    }
    var recentLookupsBackLink = document.getElementById('recentLookupsBackLink');
    if (recentLookupsBackLink) {
      recentLookupsBackLink.href = getHomeUrl(officer);
      recentLookupsBackLink.querySelector('span').textContent = isAdmin
        ? 'Back to Dashboard'
        : 'Back to Scan';
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        clearSession();
        window.location.href = getPageUrl('login.html');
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

  function readLookupStorageRaw() {
    try {
      return localStorage.getItem(LOOKUPS_KEY);
    } catch (e) {
      try {
        return sessionStorage.getItem(LOOKUPS_KEY);
      } catch (err) {
        return null;
      }
    }
  }

  function writeLookupStorage(list) {
    var serialized = JSON.stringify(list);
    try {
      localStorage.setItem(LOOKUPS_KEY, serialized);
    } catch (e) {
      try {
        sessionStorage.setItem(LOOKUPS_KEY, serialized);
      } catch (err) {
        // Ignore storage errors
      }
    }
  }

  function clearLegacySessionLookups() {
    try {
      sessionStorage.removeItem(LEGACY_LOOKUPS_KEY);
    } catch (e) {
      // Ignore
    }
  }

  function pruneExpiredLookups(list, nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    return list.filter(function (item) {
      if (!item || typeof item !== 'object') return false;
      var createdAt = Number(item.createdAt);
      if (!Number.isFinite(createdAt)) return false;
      var expiresAt = Number(item.expiresAt);
      var cutoff = Number.isFinite(expiresAt) ? expiresAt : createdAt + LOOKUP_RETENTION_MS;
      return now < cutoff && now - createdAt < LOOKUP_RETENTION_MS;
    });
  }

  function getRecentLookups() {
    clearLegacySessionLookups();
    try {
      var raw = readLookupStorageRaw();
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];

      var valid = pruneExpiredLookups(list, Date.now());
      if (valid.length !== list.length) {
        writeLookupStorage(valid);
      }
      return valid;
    } catch (e) {
      return [];
    }
  }

  function addRecentLookup(entry) {
    try {
      var now = Date.now();
      var list = getRecentLookups();
      var normalized = Object.assign({}, entry, {
        createdAt: Number.isFinite(Number(entry && entry.createdAt)) ? Number(entry.createdAt) : now,
        expiresAt:
          Number.isFinite(Number(entry && entry.expiresAt))
            ? Number(entry.expiresAt)
            : now + LOOKUP_RETENTION_MS
      });
      list.unshift(normalized);
      if (list.length > MAX_RECENT_LOOKUPS) {
        list = list.slice(0, MAX_RECENT_LOOKUPS);
      }
      writeLookupStorage(list);
      return normalized;
    } catch (e) {
      return null;
    }
  }

  function clearRecentLookups() {
    try {
      localStorage.removeItem(LOOKUPS_KEY);
    } catch (e) {
      // Ignore
    }
    try {
      sessionStorage.removeItem(LOOKUPS_KEY);
      sessionStorage.removeItem(LEGACY_LOOKUPS_KEY);
    } catch (err) {
      // Ignore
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

  function formatLookupTimestamp(ms) {
    var dt = new Date(Number(ms));
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleString([], {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  }

  function formatRemainingTime(expiresAtMs) {
    var diff = Number(expiresAtMs) - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) return 'Expiring';
    var totalMinutes = Math.ceil(diff / 60000);
    var hours = Math.floor(totalMinutes / 60);
    var mins = totalMinutes % 60;
    if (hours > 0) {
      return hours + 'h ' + mins + 'm left';
    }
    return mins + 'm left';
  }

  global.DPVS = {
    API_BASE_URL: API_BASE_URL,
    LOOKUP_RETENTION_MS: LOOKUP_RETENTION_MS,
    escapeHtml: escapeHtml,
    getSession: getSession,
    setSession: setSession,
    getAuthToken: getAuthToken,
    clearSession: clearSession,
    getHomeUrl: getHomeUrl,
    requireAuth: requireAuth,
    redirectIfAuthenticated: redirectIfAuthenticated,
    initAppHeader: initAppHeader,
    setButtonLoading: setButtonLoading,
    showAlert: showAlert,
    clearAlert: clearAlert,
    getQueryParam: getQueryParam,
    getRecentLookups: getRecentLookups,
    addRecentLookup: addRecentLookup,
    clearRecentLookups: clearRecentLookups,
    formatTimeNow: formatTimeNow,
    formatLookupTimestamp: formatLookupTimestamp,
    formatRemainingTime: formatRemainingTime
  };
})(window);
