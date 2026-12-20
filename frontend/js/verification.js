/**
 * verification.js
 * ============================================================================
 * Loads student and computer details for a scanned serial number on
 * pages/holder-details.html so the security officer can visually compare
 * the holder's photographs and details against the person at the gate.
 */

(function () {
  'use strict';

  var officer = window.DPVS.requireAuth();
  if (!officer) return;

  window.DPVS.initAppHeader(officer);

  var loadingState = document.getElementById('loadingState');
  var errorState = document.getElementById('errorState');
  var errorStateAlert = document.getElementById('errorStateAlert');
  var detailsContent = document.getElementById('detailsContent');

  var studentPortraitImg = document.getElementById('studentPortraitImg');
  var idCardPortraitImg = document.getElementById('idCardPortraitImg');
  var idCardName = document.getElementById('idCardName');
  var idCardNumber = document.getElementById('idCardNumber');
  var idCardDept = document.getElementById('idCardDept');
  var idCardValidity = document.getElementById('idCardValidity');

  var studentFullName = document.getElementById('studentFullName');
  var studentUniversityId = document.getElementById('studentUniversityId');
  var studentDepartment = document.getElementById('studentDepartment');
  var studentAcademicYear = document.getElementById('studentAcademicYear');

  var pcSerialNumber = document.getElementById('pcSerialNumber');
  var pcBrand = document.getElementById('pcBrand');
  var pcModel = document.getElementById('pcModel');
  var pcRegisteredAt = document.getElementById('pcRegisteredAt');

  function showErrorView(title, message) {
    if (loadingState) loadingState.classList.add('hidden');
    if (detailsContent) detailsContent.classList.add('hidden');
    if (errorState) errorState.classList.remove('hidden');
    window.DPVS.showAlert(errorStateAlert, 'error', title, message);
  }

  function renderDetails(student, computer) {
    if (studentPortraitImg) {
      studentPortraitImg.src = student.studentPhoto;
      studentPortraitImg.alt = 'Student photograph of ' + student.fullName;
    }
    if (idCardPortraitImg) {
      idCardPortraitImg.src = student.studentPhoto;
      idCardPortraitImg.alt = 'University ID card portrait of ' + student.fullName;
    }

    if (idCardName) idCardName.textContent = student.fullName;
    if (idCardNumber) idCardNumber.textContent = student.universityId;
    if (idCardDept) idCardDept.textContent = student.department;
    if (idCardValidity) {
      idCardValidity.textContent = 'Exp: ' + (student.idCardExpires || 'Aug 2027');
    }

    if (studentFullName) studentFullName.textContent = student.fullName;
    if (studentUniversityId) studentUniversityId.textContent = student.universityId;
    if (studentDepartment) studentDepartment.textContent = student.department;
    if (studentAcademicYear) {
      studentAcademicYear.textContent = student.academicYear || 'Registered Student';
    }

    if (pcSerialNumber) pcSerialNumber.textContent = computer.serialNumber;
    if (pcBrand) pcBrand.textContent = computer.brand;
    if (pcModel) pcModel.textContent = computer.model;
    if (pcRegisteredAt) pcRegisteredAt.textContent = computer.registeredAt || 'On File';

    if (loadingState) loadingState.classList.add('hidden');
    if (errorState) errorState.classList.add('hidden');
    if (detailsContent) detailsContent.classList.remove('hidden');
  }

  async function loadHolderDetails() {
    var serialParam = window.DPVS.getQueryParam('sn');

    if (!serialParam) {
      showErrorView(
        'No Serial Number Provided',
        'Please return to the PC scanning page and enter a serial number to inspect holder details.'
      );
      return;
    }

    try {
      var result = await window.MockApi.lookupComputerBySerial(serialParam);
      if (!result.found) {
        showErrorView(
          'Computer Not Registered',
          'No registered computer found with serial number "' + serialParam.toUpperCase() + '".'
        );
        return;
      }

      renderDetails(result.student, result.computer);
    } catch (err) {
      showErrorView(
        'Unable to Load Holder Details',
        err && err.message ? err.message : 'An unexpected error occurred while retrieving this record.'
      );
    }
  }

  loadHolderDetails();
})();
