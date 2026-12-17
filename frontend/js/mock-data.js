/**
 * mock-data.js
 * ============================================================================
 * Mock dataset and simulated REST API layer for the Digital PC Verification System.
 *
 * Production integration note:
 * Each method on `window.MockApi` mirrors a planned Node.js + Express REST API
 * endpoint and returns a Promise with simulated network latency. To connect to
 * a live backend, replace the method bodies inside `MockApi` with `fetch()` calls.
 */

(function (global) {
  'use strict';

  var STORAGE_KEY_REGISTERED_PCS = 'dpvs_registered_computers_v1';

  /**
   * Mock Security Officers (Gate Personnel)
   */
  var MOCK_OFFICERS = [
    {
      id: 'OFF-104',
      username: 'officer.gate1',
      email: 'officer.gate1@university.edu',
      password: 'GateSec@2026',
      fullName: 'Samuel Bekele',
      badgeNumber: 'SEC-0412',
      assignedGate: 'Main Campus North Gate',
      role: 'Senior Gate Security Officer'
    },
    {
      id: 'OFF-109',
      username: 'officer.gate2',
      email: 'officer.gate2@university.edu',
      password: 'GateSec@2026',
      fullName: 'Rahel Tadesse',
      badgeNumber: 'SEC-0488',
      assignedGate: 'Engineering Library Gate',
      role: 'Gate Security Officer'
    }
  ];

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
   * Initial Registered Computers
   */
  var INITIAL_COMPUTERS = [
    {
      serialNumber: 'SN-DELL-88421',
      brand: 'Dell',
      model: 'Latitude 5430',
      universityId: 'UGR/4821/14',
      registeredAt: '2026-09-14 09:20',
      registeredBy: 'SEC-0412'
    },
    {
      serialNumber: 'SN-HP-44910',
      brand: 'HP',
      model: 'EliteBook 840 G9',
      universityId: 'UGR/3190/15',
      registeredAt: '2026-10-03 14:05',
      registeredBy: 'SEC-0488'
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

  function getStoredExtraComputers() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY_REGISTERED_PCS);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveExtraComputer(record) {
    try {
      var current = getStoredExtraComputers();
      current.push(record);
      sessionStorage.setItem(STORAGE_KEY_REGISTERED_PCS, JSON.stringify(current));
    } catch (e) {
      // Fallback: if sessionStorage is unavailable, rely on in-memory INITIAL_COMPUTERS
      INITIAL_COMPUTERS.push(record);
    }
  }

  function getAllComputers() {
    return INITIAL_COMPUTERS.concat(getStoredExtraComputers());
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
     * POST /api/auth/login
     */
    loginOfficer: async function (credentials) {
      await delay(450);

      var identifier = normalizeText(credentials && credentials.identifier);
      var password = String((credentials && credentials.password) || '');

      if (!identifier || !password) {
        var missingErr = new Error('Please enter both username and password.');
        missingErr.code = 'VALIDATION_ERROR';
        throw missingErr;
      }

      for (var i = 0; i < MOCK_OFFICERS.length; i++) {
        var officer = MOCK_OFFICERS[i];
        var matchesId = normalizeText(officer.username) === identifier;

        if (matchesId && officer.password === password) {
          return {
            officer: {
              id: officer.id,
              username: officer.username,
              fullName: officer.fullName,
              badgeNumber: officer.badgeNumber,
              assignedGate: officer.assignedGate,
              role: officer.role
            }
          };
        }
      }

      var authErr = new Error('Invalid officer username or password.');
      authErr.code = 'INVALID_CREDENTIALS';
      throw authErr;
    },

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

      var computers = getAllComputers();
      var matchedComputer = null;

      for (var i = 0; i < computers.length; i++) {
        if (normalizeSerial(computers[i].serialNumber) === cleanSerial) {
          matchedComputer = computers[i];
          break;
        }
      }

      if (!matchedComputer) {
        return {
          found: false,
          serialNumber: cleanSerial
        };
      }

      var matchedStudent = findStudentById(matchedComputer.universityId);
      if (!matchedStudent) {
        var integrityErr = new Error('Computer record exists, but linked student record could not be loaded.');
        integrityErr.code = 'RECORD_INTEGRITY_ERROR';
        throw integrityErr;
      }

      return {
        found: true,
        computer: Object.assign({}, matchedComputer),
        student: Object.assign({}, matchedStudent)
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
     * Registers a new computer ONLY for a verified existing student.
     */
    registerComputer: async function (payload) {
      await delay(600);

      var universityId = String((payload && payload.universityId) || '').trim();
      var brand = String((payload && payload.brand) || '').trim();
      var model = String((payload && payload.model) || '').trim();
      var serialNumber = normalizeSerial(payload && payload.serialNumber);
      var officerBadge = String((payload && payload.officerBadge) || 'SEC-0412');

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

      var existingComputers = getAllComputers();
      for (var i = 0; i < existingComputers.length; i++) {
        if (normalizeSerial(existingComputers[i].serialNumber) === serialNumber) {
          var dupErr = new Error('A computer with serial number "' + serialNumber + '" is already registered.');
          dupErr.code = 'DUPLICATE_SERIAL';
          throw dupErr;
        }
      }

      var now = new Date();
      var timestamp =
        now.getFullYear() +
        '-' +
        String(now.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(now.getDate()).padStart(2, '0') +
        ' ' +
        String(now.getHours()).padStart(2, '0') +
        ':' +
        String(now.getMinutes()).padStart(2, '0');

      var newRecord = {
        serialNumber: serialNumber,
        brand: brand,
        model: model,
        universityId: student.universityId,
        registeredAt: timestamp,
        registeredBy: officerBadge
      };

      saveExtraComputer(newRecord);

      return {
        computer: newRecord,
        student: Object.assign({}, student)
      };
    },

    getDemoData: function () {
      return {
        officers: MOCK_OFFICERS.map(function (o) {
          return { username: o.username, email: o.email, password: o.password };
        }),
        students: MOCK_STUDENTS.map(function (s) {
          return { fullName: s.fullName, universityId: s.universityId, department: s.department };
        }),
        testCases: DEMO_TEST_CASES
      };
    }
  };

  global.MockApi = MockApi;
})(window);
