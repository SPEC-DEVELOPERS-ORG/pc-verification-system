(function () {
  'use strict';

  var admin = window.DPVS.requireAuth('admin');
  if (!admin) return;
  window.DPVS.initAppHeader(admin);

  var views = {
    dashboard: document.getElementById('dashboardView'),
    admins: document.getElementById('adminManagementView'),
    computers: document.getElementById('computerManagementView')
  };
  var sidebar = document.getElementById('adminSidebar');
  var sidebarToggle = document.getElementById('adminSidebarToggle');
  var sidebarBackdrop = document.getElementById('sidebarBackdrop');
  var sidebarLinks = document.querySelectorAll('.sidebar-link[data-view]');
  var adminForm = document.getElementById('createAdminForm');
  var adminFormAlert = document.getElementById('adminFormAlert');
  var createAdminBtn = document.getElementById('createAdminBtn');
  var createAdminPanel = document.getElementById('createAdminPanel');
  var toggleAdminFormBtn = document.getElementById('toggleAdminFormBtn');
  var computerSearchInput = document.getElementById('computerSearchInput');
  var computersTableBody = document.getElementById('computersTableBody');
  var computerAlert = document.getElementById('computerAlert');
  var detailsDialog = document.getElementById('computerDetailsDialog');
  var editComputerDialog = document.getElementById('editComputerDialog');
  var editComputerForm = document.getElementById('editComputerForm');
  var editComputerAlert = document.getElementById('editComputerAlert');
  var saveComputerEditBtn = document.getElementById('saveComputerEditBtn');
  var allComputers = [];

  document.getElementById('adminWelcomeName').textContent =
    admin.fullName || admin.username || 'Administrator';
  document.getElementById('sidebarAdminName').textContent =
    admin.fullName || admin.username || 'Administrator';
  document.getElementById('sidebarAdminAvatar').textContent =
    document.getElementById('headerOfficerAvatar').textContent;

  function request(path, options) {
    var config = options || {};
    config.headers = Object.assign(
      { Authorization: 'Bearer ' + window.DPVS.getAuthToken() },
      config.headers || {}
    );
    return fetch(window.DPVS.API_BASE_URL + path, config).then(async function (response) {
      var data = null;
      try {
        data = await response.json();
      } catch (err) {
        data = null;
      }
      if (!response.ok || !data || !data.success) {
        throw new Error(
          data && data.message ? data.message : 'Request failed (HTTP ' + response.status + ').'
        );
      }
      return data;
    });
  }

  function addCell(row, value, className) {
    var cell = document.createElement('td');
    cell.textContent = value == null ? '' : String(value);
    if (className) cell.className = className;
    row.appendChild(cell);
    return cell;
  }

  function showEmptyRow(body, columnCount, message) {
    var row = document.createElement('tr');
    var cell = document.createElement('td');
    cell.colSpan = columnCount;
    cell.className = 'empty-state';
    cell.textContent = message;
    row.appendChild(cell);
    body.replaceChildren(row);
  }

  function closeSidebar() {
    sidebar.classList.remove('is-open');
    sidebarBackdrop.classList.remove('is-visible');
    sidebarToggle.setAttribute('aria-expanded', 'false');
    sidebarToggle.setAttribute('aria-label', 'Open navigation');
  }

  function openSidebar() {
    sidebar.classList.add('is-open');
    sidebarBackdrop.classList.add('is-visible');
    sidebarToggle.setAttribute('aria-expanded', 'true');
    sidebarToggle.setAttribute('aria-label', 'Close navigation');
  }

  function showView(name) {
    Object.keys(views).forEach(function (key) {
      views[key].classList.toggle('hidden', key !== name);
    });
    sidebarLinks.forEach(function (link) {
      var isActive = link.getAttribute('data-view') === name;
      link.classList.toggle('is-active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    if (name === 'admins') loadAdmins();
    if (name === 'computers') loadComputers();
    closeSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setAdminFormOpen(isOpen) {
    createAdminPanel.classList.toggle('hidden', !isOpen);
    toggleAdminFormBtn.setAttribute('aria-expanded', String(isOpen));
    toggleAdminFormBtn.textContent = isOpen ? 'Close Form' : 'Add Administrator';
    if (isOpen) document.getElementById('newAdminName').focus();
  }

  function filterComputers() {
    var query = String(computerSearchInput.value || '').trim().toLowerCase();
    var filtered = allComputers.filter(function (computer) {
      return [
        computer.serialNumber,
        computer.universityId,
        computer.studentFullName
      ].some(function (value) {
        return String(value || '').toLowerCase().includes(query);
      });
    });

    document.getElementById('computerResultCount').textContent =
      filtered.length + (filtered.length === 1 ? ' computer' : ' computers');
    renderComputers(filtered);
  }

  function renderComputers(computers) {
    computersTableBody.replaceChildren();
    if (!computers.length) {
      showEmptyRow(
        computersTableBody,
        7,
        allComputers.length ? 'No computers match this search.' : 'No computers are registered.'
      );
      return;
    }

    computers.forEach(function (computer) {
      var row = document.createElement('tr');
      addCell(row, computer.serialNumber, 'mono');
      addCell(row, [computer.brand, computer.model].filter(Boolean).join(' '));
      addCell(row, computer.studentFullName);
      addCell(row, computer.universityId, 'mono');

      var statusCell = document.createElement('td');
      var statusBadge = document.createElement('span');
      var isActive = String(computer.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
      statusBadge.className = isActive ? 'badge badge-success' : 'badge badge-neutral';
      statusBadge.textContent = isActive ? 'Active' : 'Inactive';
      statusCell.appendChild(statusBadge);
      row.appendChild(statusCell);

      addCell(row, computer.registeredAt);

      var actions = document.createElement('td');
      var actionGroup = document.createElement('div');
      actionGroup.className = 'pc-action-group';
      var detailsButton = document.createElement('button');
      detailsButton.type = 'button';
      detailsButton.className = 'btn btn-outline btn-sm';
      detailsButton.textContent = 'Details';
      detailsButton.setAttribute('data-computer-action', 'details');
      detailsButton.setAttribute('data-computer-id', computer.id);

      var editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'btn btn-outline btn-sm';
      editButton.textContent = 'Edit';
      editButton.setAttribute('data-computer-action', 'edit');
      editButton.setAttribute('data-computer-id', computer.id);

      var deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'btn-delete';
      deleteButton.textContent = 'Delete';
      deleteButton.setAttribute('data-computer-action', 'delete');
      deleteButton.setAttribute('data-computer-id', computer.id);

      actionGroup.appendChild(detailsButton);
      actionGroup.appendChild(editButton);
      actionGroup.appendChild(deleteButton);
      actions.appendChild(actionGroup);
      row.appendChild(actions);
      computersTableBody.appendChild(row);
    });
  }

  function renderAdmins(admins) {
    var body = document.getElementById('adminsTableBody');
    body.replaceChildren();
    if (!admins.length) {
      showEmptyRow(body, 3, 'No administrator accounts found.');
      return;
    }

    admins.forEach(function (account) {
      var row = document.createElement('tr');
      addCell(row, account.fullName);
      addCell(row, account.username, 'mono');
      var statusCell = document.createElement('td');
      var status = document.createElement('span');
      status.className = account.isActive ? 'badge badge-success' : 'badge badge-neutral';
      status.textContent = account.isActive ? 'Active' : 'Inactive';
      statusCell.appendChild(status);
      row.appendChild(statusCell);
      body.appendChild(row);
    });
  }

  async function loadOverview() {
    try {
      var overview = await request('/api/admin/overview');
      document.getElementById('computerCount').textContent = overview.counts.computers;
      document.getElementById('adminCount').textContent = overview.counts.admins;
      window.DPVS.clearAlert(document.getElementById('dashboardAlert'));
      return true;
    } catch (err) {
      window.DPVS.showAlert(
        document.getElementById('dashboardAlert'),
        'error',
        'Dashboard could not load',
        err && err.message ? err.message : 'Unable to load dashboard totals.'
      );
      return false;
    }
  }

  async function loadComputers() {
    try {
      var data = await request('/api/admin/computers');
      allComputers = data.computers;
      filterComputers();
      window.DPVS.clearAlert(computerAlert);
      return true;
    } catch (err) {
      window.DPVS.showAlert(
        computerAlert,
        'error',
        'Could not load computer registry',
        err && err.message ? err.message : 'Unable to load registered computers.'
      );
      return false;
    }
  }

  async function loadAdmins() {
    try {
      var data = await request('/api/admin/admins');
      renderAdmins(data.admins);
      return true;
    } catch (err) {
      window.DPVS.showAlert(
        document.getElementById('adminListAlert'),
        'error',
        'Could not load administrator accounts',
        err && err.message ? err.message : 'Unable to load administrator accounts.'
      );
      return false;
    }
  }

  function openComputerDetails(computer) {
    var statusValue = String(computer.status || 'ACTIVE').toUpperCase();
    var values = {
      detailSerial: computer.serialNumber,
      detailModel: [computer.brand, computer.model].filter(Boolean).join(' '),
      detailStatus: statusValue === 'INACTIVE' ? 'Inactive' : 'Active',
      detailRegisteredAt: computer.registeredAt,
      detailStudent: computer.studentFullName,
      detailStudentId: computer.universityId,
      detailDepartment: computer.department,
      detailAcademicYear: computer.academicYear
    };
    Object.keys(values).forEach(function (id) {
      document.getElementById(id).textContent = values[id] || '—';
    });
    detailsDialog.showModal();
  }

  function openComputerEdit(computer) {
    var statusValue = String(computer.status || 'ACTIVE').toUpperCase() === 'INACTIVE'
      ? 'INACTIVE'
      : 'ACTIVE';
    document.getElementById('editStudentNameReadonly').textContent = computer.studentFullName || '—';
    document.getElementById('editStudentIdReadonly').textContent = computer.universityId || '—';
    document.getElementById('editComputerSerial').value = computer.serialNumber || '';
    document.getElementById('editComputerBrand').value = computer.brand || '';
    document.getElementById('editComputerModel').value = computer.model || '';
    document.getElementById('editComputerStatus').value = statusValue;
    editComputerForm.dataset.expectedStatus = statusValue;
    window.DPVS.clearAlert(editComputerAlert);
    editComputerDialog.showModal();
    document.getElementById('editComputerSerial').focus();
  }

  async function saveComputerEdit(event) {
    event.preventDefault();
    if (!editComputerForm.reportValidity()) return;

    window.DPVS.clearAlert(editComputerAlert);
    window.DPVS.setButtonLoading(saveComputerEditBtn, true, 'Saving Changes...');
    var computerId = editComputerForm.dataset.computerId;
    var payload = {
      serialNumber: document.getElementById('editComputerSerial').value.trim().toUpperCase(),
      brand: document.getElementById('editComputerBrand').value.trim(),
      model: document.getElementById('editComputerModel').value.trim(),
      status: document.getElementById('editComputerStatus').value
    };
    if (editComputerForm.dataset.expectedStatus) {
      payload.expectedStatus = editComputerForm.dataset.expectedStatus;
    }

    try {
      var result = await request(
        '/api/admin/computers/' + encodeURIComponent(computerId),
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      );
      editComputerDialog.close();
      if (await loadComputers()) {
        window.DPVS.showAlert(
          computerAlert,
          'success',
          'Registration updated',
          result.message
        );
      }
    } catch (err) {
      window.DPVS.showAlert(
        editComputerAlert,
        'error',
        'Update failed',
        err && err.message ? err.message : 'Unable to update this computer registration.'
      );
    } finally {
      window.DPVS.setButtonLoading(saveComputerEditBtn, false);
    }
  }

  async function deleteComputer(computer, button) {
    var confirmation =
      'Delete this computer registration?\n\n' +
      'Computer: ' + computer.serialNumber + ' (' + computer.brand + ' ' + computer.model + ')\n' +
      'Student: ' + computer.studentFullName + ' (' + computer.universityId + ')\n\n' +
      'This serial number will no longer be treated as registered.';
    if (!window.confirm(confirmation)) return;

    button.disabled = true;
    button.textContent = 'Deleting…';
    window.DPVS.clearAlert(computerAlert);
    try {
      var deleteParams = new URLSearchParams();
      if (computer.serialNumber) {
        deleteParams.set('expectedSerialNumber', String(computer.serialNumber));
      }
      if (computer.universityId) {
        deleteParams.set('expectedUniversityId', String(computer.universityId));
      }
      var deleteQuery = deleteParams.toString();
      var result = await request(
        '/api/admin/computers/' +
          encodeURIComponent(computer.id) +
          (deleteQuery ? '?' + deleteQuery : ''),
        { method: 'DELETE' }
      );
      var refreshed = await Promise.all([loadOverview(), loadComputers()]);
      if (refreshed.every(Boolean)) {
        window.DPVS.showAlert(computerAlert, 'success', 'Registration removed', result.message);
      }
    } catch (err) {
      window.DPVS.showAlert(
        computerAlert,
        'error',
        'Deletion failed',
        err && err.message ? err.message : 'Unable to delete this computer registration.'
      );
      button.disabled = false;
      button.textContent = 'Delete';
    }
  }

  sidebarLinks.forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      showView(link.getAttribute('data-view'));
      window.history.replaceState(null, '', link.getAttribute('href'));
    });
  });

  document.getElementById('addAdminAction').addEventListener('click', function () {
    showView('admins');
    setAdminFormOpen(true);
  });

  document.getElementById('viewComputersAction').addEventListener('click', function () {
    showView('computers');
  });

  toggleAdminFormBtn.addEventListener('click', function () {
    setAdminFormOpen(createAdminPanel.classList.contains('hidden'));
  });

  sidebarToggle.addEventListener('click', function () {
    if (sidebar.classList.contains('is-open')) closeSidebar();
    else openSidebar();
  });
  sidebarBackdrop.addEventListener('click', closeSidebar);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      closeSidebar();
      if (detailsDialog.open) detailsDialog.close();
      if (editComputerDialog.open) editComputerDialog.close();
    }
  });

  document.getElementById('sidebarLogoutBtn').addEventListener('click', function () {
    window.DPVS.clearSession();
    window.location.href = '../../frontend/pages/login.html';
  });

  document.getElementById('closeComputerDetailsBtn').addEventListener('click', function () {
    detailsDialog.close();
  });

  document.getElementById('closeEditComputerBtn').addEventListener('click', function () {
    editComputerDialog.close();
  });
  document.getElementById('cancelEditComputerBtn').addEventListener('click', function () {
    editComputerDialog.close();
  });
  editComputerForm.addEventListener('submit', saveComputerEdit);

  computersTableBody.addEventListener('click', function (event) {
    var button = event.target.closest('[data-computer-action]');
    if (!button) return;
    var computer = allComputers.find(
      function (item) {
        return String(item.id) === button.getAttribute('data-computer-id');
      }
    );
    if (!computer) return;

    if (button.getAttribute('data-computer-action') === 'details') {
      openComputerDetails(computer);
    } else if (button.getAttribute('data-computer-action') === 'edit') {
      editComputerForm.dataset.computerId = computer.id;
      openComputerEdit(computer);
    } else {
      deleteComputer(computer, button);
    }
  });

  computerSearchInput.addEventListener('input', filterComputers);

  if (adminForm) {
    adminForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      window.DPVS.clearAlert(adminFormAlert);
      window.DPVS.setButtonLoading(createAdminBtn, true, 'Creating Account...');

      var formData = new FormData(adminForm);
      try {
        var result = await request('/api/admin/admins', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: formData.get('fullName'),
            username: formData.get('username'),
            password: formData.get('password')
          })
        });
        adminForm.reset();
        window.DPVS.showAlert(adminFormAlert, 'success', 'Administrator created', result.message);
        await Promise.all([loadOverview(), loadAdmins()]);
      } catch (err) {
        window.DPVS.showAlert(
          adminFormAlert,
          'error',
          'Could not create administrator',
          err && err.message ? err.message : 'Unable to create the account.'
        );
      } finally {
        window.DPVS.setButtonLoading(createAdminBtn, false);
      }
    });
  }

  loadOverview();
})();
