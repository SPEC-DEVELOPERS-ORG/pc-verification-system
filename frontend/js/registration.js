/**
 * registration.js
 * ============================================================================
 * Implements the two-stage New PC Registration workflow on pages/register-pc.html:
 *   Stage 1: Verify an existing student (exact full name + university ID match).
 *            Officers cannot create or modify student identity records.
 *   Stage 2: Unlocked only after Stage 1 succeeds; registers PC details.
 */

(function () {
  'use strict';

  var officer = window.DPVS.requireAuth();
  if (!officer) return;

  window.DPVS.initAppHeader(officer);
  var homeUrl = window.DPVS.getHomeUrl(officer);
  var summaryBackLink = document.getElementById('summaryBackLink');
  var summaryBackLinkText = document.getElementById('summaryBackLinkText');
  if (summaryBackLink) summaryBackLink.href = homeUrl;
  if (summaryBackLinkText) {
    summaryBackLinkText.textContent =
      officer.role === 'admin' ? 'Back to Dashboard' : 'Return to Scanning Page';
  }

  var verifiedStudent = null;
  var prefillSerial = window.DPVS.getQueryParam('sn') || '';

  // Stage 1 elements
  var verifyStudentForm = document.getElementById('verifyStudentForm');
  var studentNameInput = document.getElementById('studentNameInput');
  var studentIdInput = document.getElementById('studentIdInput');
  var studentNameError = document.getElementById('studentNameError');
  var studentIdError = document.getElementById('studentIdError');
  var verifyStudentBtn = document.getElementById('verifyStudentBtn');
  var resetStage1Btn = document.getElementById('resetStage1Btn');
  var stage1Alert = document.getElementById('stage1Alert');
  var stage1Badge = document.getElementById('stage1Badge');
  var matchedStudentBox = document.getElementById('matchedStudentBox');
  var matchedNameEl = document.getElementById('matchedName');
  var matchedIdEl = document.getElementById('matchedId');
  var matchedDeptEl = document.getElementById('matchedDept');

  // Stepper elements
  var step1Indicator = document.getElementById('step1Indicator');
  var step2Indicator = document.getElementById('step2Indicator');
  var step2IndicatorDesc = document.getElementById('step2IndicatorDesc');

  // Stage 2 elements
  var stage2Card = document.getElementById('stage2Card');
  var stage2Badge = document.getElementById('stage2Badge');
  var stage2LockBanner = document.getElementById('stage2LockBanner');
  var stage2Alert = document.getElementById('stage2Alert');
  var registerComputerForm = document.getElementById('registerComputerForm');
  var pcBrandInput = document.getElementById('pcBrandInput');
  var pcModelInput = document.getElementById('pcModelInput');
  var pcSerialInput = document.getElementById('pcSerialInput');
  var pcBrandError = document.getElementById('pcBrandError');
  var pcModelError = document.getElementById('pcModelError');
  var pcSerialError = document.getElementById('pcSerialError');
  var registerComputerBtn = document.getElementById('registerComputerBtn');

  // Success summary elements
  var registrationSuccessCard = document.getElementById('registrationSuccessCard');
  var summaryStudentPhoto = document.getElementById('summaryStudentPhoto');
  var summaryStudentName = document.getElementById('summaryStudentName');
  var summaryStudentId = document.getElementById('summaryStudentId');
  var summaryStudentDept = document.getElementById('summaryStudentDept');
  var summaryTimestamp = document.getElementById('summaryTimestamp');
  var summaryBrand = document.getElementById('summaryBrand');
  var summaryModel = document.getElementById('summaryModel');
  var summarySerial = document.getElementById('summarySerial');
  var summaryViewHolderLink = document.getElementById('summaryViewHolderLink');
  var registerAnotherBtn = document.getElementById('registerAnotherBtn');

  var demoFillButtons = document.querySelectorAll('.js-fill-student');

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

  function lockStage2() {
    verifiedStudent = null;

    stage2Card.classList.add('is-locked');
    stage2LockBanner.classList.remove('hidden');
    stage2Badge.className = 'badge badge-neutral';
    stage2Badge.textContent = 'Locked';

    pcBrandInput.disabled = true;
    pcModelInput.disabled = true;
    pcSerialInput.disabled = true;
    registerComputerBtn.disabled = true;

    step1Indicator.classList.add('is-active');
    step1Indicator.classList.remove('is-complete');
    step2Indicator.classList.remove('is-active', 'is-complete');
    step2IndicatorDesc.textContent = 'Locked until student record is verified';

    stage1Badge.className = 'badge badge-info';
    stage1Badge.textContent = 'Required First';
    matchedStudentBox.classList.add('hidden');
    resetStage1Btn.classList.add('hidden');
    studentNameInput.disabled = false;
    studentIdInput.disabled = false;
    verifyStudentBtn.disabled = false;

    window.DPVS.clearAlert(stage2Alert);
    setFieldError(pcBrandInput, pcBrandError, '');
    setFieldError(pcModelInput, pcModelError, '');
    setFieldError(pcSerialInput, pcSerialError, '');
  }

  function unlockStage2(student) {
    verifiedStudent = student;

    stage2Card.classList.remove('is-locked');
    stage2LockBanner.classList.add('hidden');
    stage2Badge.className = 'badge badge-info';
    stage2Badge.textContent = 'Unlocked';

    pcBrandInput.disabled = false;
    pcModelInput.disabled = false;
    pcSerialInput.disabled = false;
    registerComputerBtn.disabled = false;

    if (prefillSerial && !pcSerialInput.value) {
      pcSerialInput.value = prefillSerial.toUpperCase();
    }

    step1Indicator.classList.remove('is-active');
    step1Indicator.classList.add('is-complete');
    step2Indicator.classList.add('is-active');
    step2IndicatorDesc.textContent = 'Enter computer details for ' + student.fullName;

    stage1Badge.className = 'badge badge-success';
    stage1Badge.textContent = 'Verified';

    matchedNameEl.textContent = student.fullName;
    matchedIdEl.textContent = student.universityId;
    matchedDeptEl.textContent = student.department;
    matchedStudentBox.classList.remove('hidden');

    studentNameInput.disabled = true;
    studentIdInput.disabled = true;
    verifyStudentBtn.disabled = true;
    resetStage1Btn.classList.remove('hidden');

    pcBrandInput.focus();
  }

  function resetAllWorkflow() {
    registrationSuccessCard.classList.add('hidden');
    window.DPVS.clearAlert(stage1Alert);
    window.DPVS.clearAlert(stage2Alert);
    setFieldError(studentNameInput, studentNameError, '');
    setFieldError(studentIdInput, studentIdError, '');
    studentNameInput.value = '';
    studentIdInput.value = '';
    pcBrandInput.value = '';
    pcModelInput.value = '';
    pcSerialInput.value = '';
    prefillSerial = '';
    lockStage2();
    studentNameInput.focus();
  }

  // Stage 1 Demo Hint Buttons
  demoFillButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (verifiedStudent) {
        lockStage2();
      }
      registrationSuccessCard.classList.add('hidden');
      window.DPVS.clearAlert(stage1Alert);
      setFieldError(studentNameInput, studentNameError, '');
      setFieldError(studentIdInput, studentIdError, '');
      studentNameInput.value = btn.getAttribute('data-name') || '';
      studentIdInput.value = btn.getAttribute('data-id') || '';
      studentNameInput.focus();
    });
  });

  if (resetStage1Btn) {
    resetStage1Btn.addEventListener('click', function () {
      window.DPVS.clearAlert(stage1Alert);
      registrationSuccessCard.classList.add('hidden');
      lockStage2();
      studentNameInput.focus();
    });
  }

  [studentNameInput, studentIdInput].forEach(function (input) {
    if (!input) return;
    input.addEventListener('input', function () {
      if (input === studentNameInput) setFieldError(studentNameInput, studentNameError, '');
      else setFieldError(studentIdInput, studentIdError, '');
      window.DPVS.clearAlert(stage1Alert);
    });
  });

  [pcBrandInput, pcModelInput, pcSerialInput].forEach(function (input) {
    if (!input) return;
    input.addEventListener('input', function () {
      if (input === pcBrandInput) setFieldError(pcBrandInput, pcBrandError, '');
      else if (input === pcModelInput) setFieldError(pcModelInput, pcModelError, '');
      else setFieldError(pcSerialInput, pcSerialError, '');
      window.DPVS.clearAlert(stage2Alert);
    });
  });

  // Stage 1 Form Submit: Verify Existing Student
  if (verifyStudentForm) {
    verifyStudentForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      window.DPVS.clearAlert(stage1Alert);
      registrationSuccessCard.classList.add('hidden');

      var fullName = studentNameInput.value.trim();
      var universityId = studentIdInput.value.trim();
      var hasError = false;

      if (!fullName) {
        setFieldError(studentNameInput, studentNameError, 'Please enter the student full name.');
        hasError = true;
      } else {
        setFieldError(studentNameInput, studentNameError, '');
      }

      if (!universityId) {
        setFieldError(studentIdInput, studentIdError, 'Please enter the university ID.');
        hasError = true;
      } else {
        setFieldError(studentIdInput, studentIdError, '');
      }

      if (hasError) {
        lockStage2();
        return;
      }

      window.DPVS.setButtonLoading(verifyStudentBtn, true, 'Checking Directory...');

      try {
        var result = await window.MockApi.verifyExistingStudent({
          fullName: fullName,
          universityId: universityId
        });

        if (!result.matched) {
          lockStage2();
          window.DPVS.showAlert(
            stage1Alert,
            'error',
            'Student Record Not Found',
            'No matching student record found. Computer registration cannot continue.'
          );
          return;
        }

        window.DPVS.showAlert(
          stage1Alert,
          'success',
          'Student Verified',
          'Student record found. Stage 2 is now unlocked.'
        );
        unlockStage2(result.student);
      } catch (err) {
        lockStage2();
        window.DPVS.showAlert(
          stage1Alert,
          'error',
          'Verification Error',
          err && err.message ? err.message : 'Unable to verify student record.'
        );
      } finally {
        window.DPVS.setButtonLoading(verifyStudentBtn, false);
        if (verifiedStudent) {
          verifyStudentBtn.disabled = true;
        }
      }
    });
  }

  // Stage 2 Form Submit: Register Computer
  if (registerComputerForm) {
    registerComputerForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      window.DPVS.clearAlert(stage2Alert);

      if (!verifiedStudent) {
        lockStage2();
        window.DPVS.showAlert(
          stage2Alert,
          'error',
          'Student Verification Required',
          'Please verify an existing student in Stage 1 first.'
        );
        return;
      }

      var brand = pcBrandInput.value.trim();
      var model = pcModelInput.value.trim();
      var serialNumber = pcSerialInput.value.trim();
      var hasError = false;

      if (!brand) {
        setFieldError(pcBrandInput, pcBrandError, 'Please enter the PC brand.');
        hasError = true;
      } else {
        setFieldError(pcBrandInput, pcBrandError, '');
      }

      if (!model) {
        setFieldError(pcModelInput, pcModelError, 'Please enter the PC model.');
        hasError = true;
      } else {
        setFieldError(pcModelInput, pcModelError, '');
      }

      if (!serialNumber) {
        setFieldError(pcSerialInput, pcSerialError, 'Please enter the computer serial number.');
        hasError = true;
      } else {
        setFieldError(pcSerialInput, pcSerialError, '');
      }

      if (hasError) {
        window.DPVS.showAlert(
          stage2Alert,
          'error',
          'Missing Computer Details',
          'Please complete PC brand, model, and serial number.'
        );
        return;
      }

      window.DPVS.setButtonLoading(registerComputerBtn, true, 'Saving Computer...');

      try {
        var saved = await window.MockApi.registerComputer({
          universityId: verifiedStudent.universityId,
          brand: brand,
          model: model,
          serialNumber: serialNumber,
          officerBadge: officer.badgeNumber,
          role: officer.role,
          authToken: window.DPVS.getAuthToken(),
          studentFullName: verifiedStudent.fullName
        });

        step2Indicator.classList.remove('is-active');
        step2Indicator.classList.add('is-complete');
        stage2Badge.className = 'badge badge-success';
        stage2Badge.textContent = 'Registered';

        if (summaryStudentPhoto) {
          summaryStudentPhoto.src = saved.student.studentPhoto || '';
          summaryStudentPhoto.alt = 'Student photograph of ' + saved.student.fullName;
        }
        summaryStudentName.textContent = saved.student.fullName;
        summaryStudentId.textContent = saved.student.universityId;
        if (summaryStudentDept) {
          summaryStudentDept.textContent = saved.student.department || 'Registered Student';
        }
        summaryTimestamp.textContent = saved.computer.registeredAt;
        summaryBrand.textContent = saved.computer.brand;
        summaryModel.textContent = saved.computer.model;
        summarySerial.textContent = saved.computer.serialNumber;
        if (summaryViewHolderLink) {
          summaryViewHolderLink.href =
            'holder-details.html?sn=' + encodeURIComponent(saved.computer.serialNumber);
        }

        registrationSuccessCard.classList.remove('hidden');
        registrationSuccessCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        // Lock inputs after successful submission to prevent accidental duplicate submit
        pcBrandInput.disabled = true;
        pcModelInput.disabled = true;
        pcSerialInput.disabled = true;
        registerComputerBtn.disabled = true;
      } catch (err) {
        window.DPVS.showAlert(
          stage2Alert,
          'error',
          'Registration Failed',
          err && err.message ? err.message : 'Unable to register computer.'
        );
      } finally {
        window.DPVS.setButtonLoading(registerComputerBtn, false);
        if (!registrationSuccessCard.classList.contains('hidden')) {
          registerComputerBtn.disabled = true;
        }
      }
    });
  }

  if (registerAnotherBtn) {
    registerAnotherBtn.addEventListener('click', resetAllWorkflow);
  }

  lockStage2();
})();
