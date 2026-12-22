/**
 * mock-data.js
 * ============================================================================
 * Demo student directory and client for the Digital PC Verification System.
 */

(function (global) {
  'use strict';

  /**
   * Mock Existing University Students (Read-only master directory)
   * Security officers CANNOT create, edit, or delete student identity records.
   */
  var MOCK_STUDENTS = [
    {
      universityId: 'UGR/4821/14',
      fullName: 'Abebe Girma',
      department: 'Computer Science & Engineering',
      academicYear: '4th Year Undergraduate',
      studentPhoto: '../assets/images/student-abebe.jpg',
      idCardIssued: 'Sep 2024',
      idCardExpires: 'Aug 2027'
    },
    {
      universityId: 'UGR/3190/15',
      fullName: 'Selamawit Hailu',
      department: 'Electrical & Computer Engineering',
      academicYear: '3rd Year Undergraduate',
      studentPhoto: '../assets/images/student-selam.jpg',
      idCardIssued: 'Sep 2024',
      idCardExpires: 'Aug 2028'
    },
    {
      universityId: 'UGR/7712/13',
      fullName: 'Daniel Tesfaye',
      department: 'Architecture & Urban Planning',
      academicYear: '5th Year Undergraduate',
      studentPhoto: '../assets/images/student-daniel.jpg',
      idCardIssued: 'Sep 2023',
      idCardExpires: 'Aug 2027'
    }
  ];

  /**
   * Special demo test triggers and examples
   */
  var DEMO_TEST_CASES = {
    registeredSerials: ['SN-DELL-88421', 'SN-HP-44910'],
    unregisteredSerial: 'SN-UNREG-90412',
    networkErrorSerial: 'SN-NET-ERR500',
    mismatchedStudentExample: {
      fullName: 'Daniel Tesfaye',
      universityId: 'UGR/9999/16'
    }
  };

  function delay(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function normalizeText(value) {
    return String(value || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  function normalizeSerial(serial) {
    return String(serial || '')
      .trim()
      .toUpperCase();
  }

  function findStudentById(universityId) {
    var target = normalizeText(universityId);
    for (var i = 0; i < MOCK_STUDENTS.length; i++) {
      if (normalizeText(MOCK_STUDENTS[i].universityId) === target) {
        return MOCK_STUDENTS[i];
      }
    }
    return null;
  }

  /**
   * Simulated REST API Client
   */
  var MockApi = {
    /**
     * GET /api/computers/lookup?serialNumber=...
     */
    lookupComputerBySerial: async function (serialNumber) {
      await delay(550);

      var cleanSerial = normalizeSerial(serialNumber);
      if (!cleanSerial) {
        var emptyErr = new Error('Please enter or scan a computer serial number.');
        emptyErr.code = 'VALIDATION_ERROR';
        throw emptyErr;
      }

      // Simulated server / network failure scenario
      if (cleanSerial === DEMO_TEST_CASES.networkErrorSerial || cleanSerial === 'ERR-500') {
        var netErr = new Error(
          'Unable to reach the University Asset Registry service (HTTP 503). Please verify your network connection and try again.'
        );
        netErr.code = 'SYSTEM_NETWORK_ERROR';
        throw netErr;
      }

      var response = await fetch(
        window.DPVS.API_BASE_URL + '/api/computers/lookup?serialNumber=' + encodeURIComponent(cleanSerial),
        { headers: { Authorization: 'Bearer ' + window.DPVS.getAuthToken() } }
      );
      var data = null;
      try {
        data = await response.json();
      } catch (parseErr) {
        data = null;
      }
      if (!response.ok || !data || !data.success) {
        throw new Error(
          data && data.message
            ? data.message
            : 'Registry lookup failed (HTTP ' + response.status + ').'
        );
      }
      if (!data.found) return { found: false, serialNumber: data.serialNumber || cleanSerial };

      var localStudent = findStudentById(data.student.universityId);
      return {
        found: true,
        computer: data.computer,
        student: Object.assign({}, localStudent || {}, data.student)
      };
    },

    /**
     * POST /api/students/verify
     * Checks whether BOTH full name AND university ID match an existing student record.
     */
    verifyExistingStudent: async function (payload) {
      await delay(500);

      var cleanName = normalizeText(payload && payload.fullName);
      var cleanId = normalizeText(payload && payload.universityId);

      if (!cleanName || !cleanId) {
        var valErr = new Error('Both student full name and university ID are required.');
        valErr.code = 'VALIDATION_ERROR';
        throw valErr;
      }

      for (var i = 0; i < MOCK_STUDENTS.length; i++) {
        var student = MOCK_STUDENTS[i];
        if (
          normalizeText(student.fullName) === cleanName &&
          normalizeText(student.universityId) === cleanId
        ) {
          return {
            matched: true,
            student: Object.assign({}, student)
          };
        }
      }

      return {
        matched: false
      };
    },

    /**
     * POST /api/computers
     * Registers a new computer for a verified existing student.
     */
    registerComputer: async function (payload) {
      await delay(600);

      var universityId = String((payload && payload.universityId) || '').trim();
      var brand = String((payload && payload.brand) || '').trim();
      var model = String((payload && payload.model) || '').trim();
      var serialNumber = normalizeSerial(payload && payload.serialNumber);

      var student = findStudentById(universityId);
      if (!student) {
        var studentErr = new Error('Verified existing student record not found. Registration rejected.');
        studentErr.code = 'STUDENT_NOT_FOUND';
        throw studentErr;
      }

      if (!brand || !model || !serialNumber) {
        var fieldErr = new Error('PC brand, model, and serial number are all required.');
        fieldErr.code = 'VALIDATION_ERROR';
        throw fieldErr;
      }

      if (serialNumber === DEMO_TEST_CASES.networkErrorSerial) {
        var errTrigger = new Error('Cannot register reserved diagnostic serial number.');
        errTrigger.code = 'VALIDATION_ERROR';
        throw errTrigger;
      }

      var response = await fetch(window.DPVS.API_BASE_URL + '/api/computers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + String((payload && payload.authToken) || '')
        },
        body: JSON.stringify({
          studentFullName: payload.studentFullName || student.fullName,
          universityId: universityId,
          brand: brand,
          model: model,
          serialNumber: serialNumber
        })
      });
      var result = null;
      try {
        result = await response.json();
      } catch (parseErr) {
        result = null;
      }
      if (!response.ok || !result || !result.success || !result.computer) {
        throw new Error(
          result && result.message
            ? result.message
            : 'Unable to register computer (HTTP ' + response.status + ').'
        );
      }
      return {
        computer: result.computer,
        student: Object.assign({}, student, result.student || {})
      };
    },

    getDemoData: function () {
      return {
        students: MOCK_STUDENTS.map(function (s) {
          return { fullName: s.fullName, universityId: s.universityId, department: s.department };
        }),
        testCases: DEMO_TEST_CASES
      };
    }
  };

  global.MockApi = MockApi;
})(window);
