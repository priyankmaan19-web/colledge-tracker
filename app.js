// ========== CampusHub — Main Application ==========
// All data persisted in localStorage

(function() {
  'use strict';

  // ===== DATA STORE =====
  const KEYS = {
    subjects: 'campushub_subjects',
    timetable: 'campushub_timetable',
    semesters: 'campushub_semesters',
    expenses: 'campushub_expenses',
    notes: 'campushub_notes',
    tasks: 'campushub_tasks',
    theme: 'campushub_theme',
    dailyMarks: 'campushub_daily_marks',
    profile: 'campushub_profile',
    friends: 'campushub_friends',
    proxies: 'campushub_proxies',
    referralCode: 'campushub_referral_code',
    eatoutGroups: 'campushub_eatout_groups',
    friendRequests: 'campushub_friend_requests',
    memberExpenses: 'campushub_member_expenses',
    activeUser: 'campushub_active_user',
  };

  let currentUsername = null;
  let allUsersCache = [];
  let dbFriendRequestsCache = [];
  let dbFriendshipsCache = [];
  let classResourcesCache = [];
  let classFoldersCache = [];

  function syncUserDataToDB() {
    if (!currentUsername || !window.CampusDB) return;
    const payload = {
      username: currentUsername,
      subjects: load(KEYS.subjects),
      timetable: load(KEYS.timetable),
      semesters: load(KEYS.semesters),
      expenses: load(KEYS.expenses),
      notes: load(KEYS.notes),
      tasks: load(KEYS.tasks),
      dailyMarks: getDailyMarks(),
      proxies: load(KEYS.proxies),
      friends: load(KEYS.friends),
      referralCode: loadVal(KEYS.referralCode) || '',
      theme: loadVal(KEYS.theme) || 'light',
    };
    CampusDB.putOne('userData', payload).catch(() => {});
  }

  function syncEatoutGroupsToDB(groups) {
    if (!window.CampusDB || !Array.isArray(groups)) return;
    groups.forEach(g => CampusDB.putOne('eatoutGroups', g).catch(() => {}));
  }

  let editingDashEntryId = null;

  function getTodayDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getDailyMarks() {
    try { return JSON.parse(localStorage.getItem(KEYS.dailyMarks)) || {}; }
    catch { return {}; }
  }
  function saveDailyMarks(data) {
    localStorage.setItem(KEYS.dailyMarks, JSON.stringify(data));
    syncUserDataToDB();
  }

  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  }
  function save(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
    if (key === KEYS.eatoutGroups) syncEatoutGroupsToDB(data);
    else syncUserDataToDB();
  }
  function loadVal(key) { return localStorage.getItem(key); }
  function saveVal(key, val) {
    localStorage.setItem(key, val);
    syncUserDataToDB();
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // ===== TOAST =====
  function toast(msg, type = 'success') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  // ===== THEME =====
  function initTheme() {
    const saved = loadVal(KEYS.theme);
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.getElementById('theme-icon').textContent = '☀️';
      document.getElementById('theme-label').textContent = 'Light Mode';
    }
  }

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      document.getElementById('theme-icon').textContent = '🌙';
      document.getElementById('theme-label').textContent = 'Dark Mode';
      saveVal(KEYS.theme, 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.getElementById('theme-icon').textContent = '☀️';
      document.getElementById('theme-label').textContent = 'Light Mode';
      saveVal(KEYS.theme, 'dark');
    }
  });

  // ===== NAVIGATION =====
  const navItems = document.querySelectorAll('.nav-item');
  const pages = document.querySelectorAll('.page');

  function switchPage(pageName) {
    navItems.forEach(n => n.classList.remove('active'));
    pages.forEach(p => p.classList.remove('active'));
    document.querySelector(`.nav-item[data-page="${pageName}"]`).classList.add('active');
    document.getElementById(`page-${pageName}`).classList.add('active');
    // Close sidebar on mobile
    document.getElementById('sidebar').classList.remove('open');
  }

  navItems.forEach(item => {
    item.addEventListener('click', () => switchPage(item.dataset.page));
  });

  // Mobile menu toggle
  document.getElementById('menu-toggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', e => {
      e.stopPropagation();
      document.getElementById('sidebar').classList.toggle('open');
    });
  }

  // Close sidebar when clicking content on mobile
  document.getElementById('content').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
  });

  // ===== MODALS =====
  function openModal(id) {
    document.getElementById(id).classList.add('show');
  }
  function closeModal(id) {
    document.getElementById(id).classList.remove('show');
  }

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeModal(overlay.id);
    });
  });

  // ========================================
  // ===== ATTENDANCE TRACKER =====
  // ========================================
  function getSubjects() { return load(KEYS.subjects); }
  function saveSubjects(data) { save(KEYS.subjects, data); }

  document.getElementById('add-subject-btn').addEventListener('click', () => {
    document.getElementById('subject-form').reset();
    document.getElementById('subject-edit-id').value = '';
    document.getElementById('subject-modal-title').textContent = 'Add Subject';
    document.getElementById('subject-color').value = '#' + Math.floor(Math.random()*0xFFFFFF).toString(16).padStart(6,'0');
    openModal('subject-modal');
  });

  document.getElementById('subject-form').addEventListener('submit', e => {
    e.preventDefault();
    const subjects = getSubjects();
    const editId = document.getElementById('subject-edit-id').value;
    const data = {
      name: document.getElementById('subject-name').value.trim(),
      attended: parseInt(document.getElementById('subject-attended').value) || 0,
      total: parseInt(document.getElementById('subject-total').value) || 0,
      color: document.getElementById('subject-color').value,
    };

    if (editId) {
      const idx = subjects.findIndex(s => s.id === editId);
      if (idx !== -1) { subjects[idx] = { ...subjects[idx], ...data }; }
      toast('Subject updated!');
    } else {
      data.id = uid();
      subjects.push(data);
      toast('Subject added!');
    }

    saveSubjects(subjects);
    closeModal('subject-modal');
    renderSubjects();
    updateDashboard();
  });

  function renderSubjects(lastAction = null) {
    const subjects = getSubjects();
    const container = document.getElementById('subjects-list');

    // Update stats
    document.getElementById('total-subjects').textContent = subjects.length;
    let totalAtt = 0, totalCls = 0;
    subjects.forEach(s => { totalAtt += s.attended; totalCls += s.total; });
    const overallPct = totalCls > 0 ? ((totalAtt / totalCls) * 100).toFixed(1) : 0;
    document.getElementById('overall-attendance').textContent = overallPct + '%';
    document.getElementById('total-classes').textContent = totalCls;

    if (subjects.length === 0) {
      container.innerHTML = `<div class="empty-state-large"><span class="empty-icon">📚</span><p>No subjects added yet</p><p class="empty-hint">Click "Add Subject" to get started</p></div>`;
      return;
    }

    container.innerHTML = subjects.map(s => {
      const pct = s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : 0;
      const pctNum = parseFloat(pct);
      let barColor = s.color;
      let pctColor = pctNum >= 75 ? 'var(--success)' : pctNum >= 65 ? 'var(--warning)' : 'var(--danger)';

      // Calculate tip
      let tip = '';
      if (s.total > 0) {
        if (pctNum >= 75) {
          // How many can skip
          const canSkip = Math.floor(s.attended / 0.75) - s.total;
          if (canSkip > 0) {
            tip = `<div class="subject-tip">✅ You can miss ${canSkip} more class${canSkip > 1 ? 'es' : ''} and stay above 75%</div>`;
          } else {
            tip = `<div class="subject-tip">⚠️ Attend the next class to maintain 75%</div>`;
          }
        } else {
          // How many need to attend
          const need = Math.ceil((0.75 * s.total - s.attended) / (1 - 0.75));
          tip = `<div class="subject-tip danger">❌ Attend next ${need} class${need > 1 ? 'es' : ''} consecutively to reach 75%</div>`;
        }
      }

      const animClass = lastAction && lastAction.id === s.id ? `anim-${lastAction.type}` : '';
      const badgeLabel = lastAction && lastAction.id === s.id
        ? (lastAction.type === 'present' ? '+1 ATTENDED ✓' : lastAction.type === 'absent' ? 'MISSED ✗' : 'NO CLASS ⊘')
        : '';

      return `
        <div class="subject-card ${animClass}" data-subject-id="${s.id}" style="border-left-color: ${s.color}">
          ${badgeLabel ? `<span class="decision-badge ${lastAction.type}">${badgeLabel}</span>` : ''}
          <div class="subject-card-header">
            <h3>${escHtml(s.name)}</h3>
            <div class="subject-actions">
              <button class="btn-icon" onclick="editSubject('${s.id}')" title="Edit">✏️</button>
              <button class="btn-icon" onclick="deleteSubject('${s.id}')" title="Delete">🗑️</button>
            </div>
          </div>
          <div class="attendance-percentage" style="color: ${pctColor}">${pct}%</div>
          <div class="attendance-bar-container">
            <div class="attendance-bar" style="width: ${pct}%; background: ${barColor}"></div>
          </div>
          <div class="attendance-details">
            <span>Attended: ${s.attended}/${s.total}</span>
            <span>Missed: ${s.total - s.attended}</span>
          </div>
          <div class="attendance-buttons">
            <button class="att-btn present" onclick="markAttendance('${s.id}', 'present')">✓ Present</button>
            <button class="att-btn absent" onclick="markAttendance('${s.id}', 'absent')">✗ Absent</button>
            <button class="att-btn cancelled" onclick="markAttendance('${s.id}', 'cancelled')">⊘ No Class</button>
          </div>
          ${tip}
        </div>`;
    }).join('');
  }

  window.markAttendance = function(id, type) {
    const subjects = getSubjects();
    const s = subjects.find(s => s.id === id);
    if (!s) return;

    if (type === 'present') { s.attended++; s.total++; toast(`Marked present for ${s.name}`); }
    else if (type === 'absent') { s.total++; toast(`Marked absent for ${s.name}`, 'error'); }
    else { toast(`Class cancelled for ${s.name}`, 'info'); }

    saveSubjects(subjects);
    renderSubjects({ id, type });
    updateDashboard();
  };

  window.editSubject = function(id) {
    const s = getSubjects().find(s => s.id === id);
    if (!s) return;
    document.getElementById('subject-edit-id').value = s.id;
    document.getElementById('subject-name').value = s.name;
    document.getElementById('subject-attended').value = s.attended;
    document.getElementById('subject-total').value = s.total;
    document.getElementById('subject-color').value = s.color;
    document.getElementById('subject-modal-title').textContent = 'Edit Subject';
    openModal('subject-modal');
  };

  window.deleteSubject = function(id) {
    if (!confirm('Delete this subject?')) return;
    const subjects = getSubjects().filter(s => s.id !== id);
    saveSubjects(subjects);
    renderSubjects();
    updateDashboard();
    toast('Subject deleted');
  };

  // ========================================
  // ===== TIMETABLE =====
  // ========================================
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const TIME_SLOTS = [
    '08:00-09:00', '09:00-10:00', '10:00-11:00', '11:00-12:00',
    '12:00-13:00', '13:00-14:00', '14:00-15:00', '15:00-16:00',
    '16:00-17:00', '17:00-18:00'
  ];

  function getTimetable() { return load(KEYS.timetable); }
  function saveTimetable(data) { save(KEYS.timetable, data); }

  function renderTimetable() {
    const entries = getTimetable();
    const grid = document.getElementById('timetable-grid');
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });

    // Update subject dropdown
    const subjects = getSubjects();
    const ttSubject = document.getElementById('tt-subject');
    ttSubject.innerHTML = '<option value="">Select a subject</option>' +
      subjects.map(s => `<option value="${escHtml(s.name)}">${escHtml(s.name)}</option>`).join('') +
      '<option value="__custom">+ Type custom name</option>';

    // Build grid
    let html = '<div class="tt-header" style="border-radius: 6px 0 0 0;"></div>';
    DAYS.forEach((d, i) => {
      const isToday = d === today;
      const lastRadius = i === DAYS.length - 1 ? 'border-radius: 0 6px 0 0;' : '';
      html += `<div class="tt-header" style="${lastRadius}">${d.slice(0, 3)}</div>`;
    });

    TIME_SLOTS.forEach(slot => {
      const [start, end] = slot.split('-');
      html += `<div class="tt-time">${start}<br>${end}</div>`;

      DAYS.forEach(day => {
        const isToday = day === today;
        const cellEntries = entries.filter(e => e.day === day && e.startTime >= start && e.startTime < end);
        const cellClass = isToday ? 'tt-cell tt-today' : 'tt-cell';

        html += `<div class="${cellClass}" onclick="addTimetableEntry('${day}', '${start}', '${end}')">`;
        cellEntries.forEach(e => {
          const color = getSubjectColor(e.subject) || '#2d6a4f';
          html += `<div class="tt-entry" style="background: ${color}" onclick="event.stopPropagation(); editTimetableEntry('${e.id}')">
            ${escHtml(e.subject)}<br>
            <span class="tt-room">${e.startTime}–${e.endTime}${e.room ? ' • ' + escHtml(e.room) : ''}</span>
            <span class="tt-type-badge">${e.type || ''}</span>
          </div>`;
        });
        html += '</div>';
      });
    });

    grid.innerHTML = html;
  }

  function getSubjectColor(name) {
    const s = getSubjects().find(s => s.name === name);
    return s ? s.color : null;
  }

  document.getElementById('add-timetable-btn').addEventListener('click', () => {
    document.getElementById('timetable-form').reset();
    document.getElementById('tt-edit-id').value = '';
    document.getElementById('tt-delete-btn').style.display = 'none';
    document.getElementById('timetable-modal-title').textContent = 'Add Class';
    document.getElementById('tt-start').value = '09:00';
    document.getElementById('tt-end').value = '10:00';
    // Refresh subjects
    const subjects = getSubjects();
    const ttSubject = document.getElementById('tt-subject');
    ttSubject.innerHTML = '<option value="">Select a subject</option>' +
      subjects.map(s => `<option value="${escHtml(s.name)}">${escHtml(s.name)}</option>`).join('') +
      '<option value="__custom">+ Type custom name</option>';
    openModal('timetable-modal');
  });

  window.addTimetableEntry = function(day, start, end) {
    document.getElementById('timetable-form').reset();
    document.getElementById('tt-edit-id').value = '';
    document.getElementById('tt-delete-btn').style.display = 'none';
    document.getElementById('timetable-modal-title').textContent = 'Add Class';
    document.getElementById('tt-day').value = day;
    document.getElementById('tt-start').value = start;
    document.getElementById('tt-end').value = end;
    // Refresh subjects
    const subjects = getSubjects();
    const ttSubject = document.getElementById('tt-subject');
    ttSubject.innerHTML = '<option value="">Select a subject</option>' +
      subjects.map(s => `<option value="${escHtml(s.name)}">${escHtml(s.name)}</option>`).join('') +
      '<option value="__custom">+ Type custom name</option>';
    openModal('timetable-modal');
  };

  window.editTimetableEntry = function(id) {
    const e = getTimetable().find(e => e.id === id);
    if (!e) return;
    document.getElementById('tt-edit-id').value = e.id;
    document.getElementById('tt-delete-btn').style.display = 'block';
    document.getElementById('timetable-modal-title').textContent = 'Edit Class';
    // Refresh subjects
    const subjects = getSubjects();
    const ttSubject = document.getElementById('tt-subject');
    ttSubject.innerHTML = '<option value="">Select a subject</option>' +
      subjects.map(s => `<option value="${escHtml(s.name)}">${escHtml(s.name)}</option>`).join('') +
      '<option value="__custom">+ Type custom name</option>';
    // Check if subject is in the list
    const inList = subjects.find(s => s.name === e.subject);
    if (inList) {
      ttSubject.value = e.subject;
    } else {
      // Add as custom option
      const opt = document.createElement('option');
      opt.value = e.subject;
      opt.textContent = e.subject;
      ttSubject.insertBefore(opt, ttSubject.lastElementChild);
      ttSubject.value = e.subject;
    }
    document.getElementById('tt-day').value = e.day;
    document.getElementById('tt-start').value = e.startTime;
    document.getElementById('tt-end').value = e.endTime;
    document.getElementById('tt-room').value = e.room || '';
    document.getElementById('tt-type').value = e.type || 'Lecture';
    openModal('timetable-modal');
  };

  // Handle custom subject in timetable
  document.getElementById('tt-subject').addEventListener('change', function() {
    if (this.value === '__custom') {
      const name = prompt('Enter subject name:');
      if (name && name.trim()) {
        const opt = document.createElement('option');
        opt.value = name.trim();
        opt.textContent = name.trim();
        this.insertBefore(opt, this.lastElementChild);
        this.value = name.trim();
      } else {
        this.value = '';
      }
    }
  });

  document.getElementById('timetable-form').addEventListener('submit', e => {
    e.preventDefault();
    const entries = getTimetable();
    const editId = document.getElementById('tt-edit-id').value;
    const data = {
      subject: document.getElementById('tt-subject').value,
      day: document.getElementById('tt-day').value,
      startTime: document.getElementById('tt-start').value,
      endTime: document.getElementById('tt-end').value,
      room: document.getElementById('tt-room').value.trim(),
      type: document.getElementById('tt-type').value,
    };

    if (!data.subject) { toast('Please select a subject', 'error'); return; }

    if (editId) {
      const idx = entries.findIndex(e => e.id === editId);
      if (idx !== -1) entries[idx] = { ...entries[idx], ...data };
      toast('Class updated!');
    } else {
      data.id = uid();
      entries.push(data);
      toast('Class added!');
    }

    saveTimetable(entries);
    closeModal('timetable-modal');
    renderTimetable();
    updateDashboard();
  });

  document.getElementById('tt-delete-btn').addEventListener('click', () => {
    const id = document.getElementById('tt-edit-id').value;
    if (!id || !confirm('Delete this class?')) return;
    const entries = getTimetable().filter(e => e.id !== id);
    saveTimetable(entries);
    closeModal('timetable-modal');
    renderTimetable();
    updateDashboard();
    toast('Class removed');
  });

  // ========================================
  // ===== SGPA CALCULATOR =====
  // ========================================
  const GRADES = [
    { label: 'O (Outstanding)', value: 10 },
    { label: 'A+ (Excellent)', value: 9 },
    { label: 'A (Very Good)', value: 8 },
    { label: 'B+ (Good)', value: 7 },
    { label: 'B (Above Average)', value: 6 },
    { label: 'C (Average)', value: 5 },
    { label: 'P (Pass)', value: 4 },
    { label: 'F (Fail)', value: 0 },
  ];

  function getSemesters() { return load(KEYS.semesters); }
  function saveSemesters(data) { save(KEYS.semesters, data); }

  document.getElementById('add-semester-btn').addEventListener('click', () => {
    const semesters = getSemesters();
    const semNum = semesters.length + 1;
    semesters.push({
      id: uid(),
      name: `Semester ${semNum}`,
      courses: [
        { id: uid(), name: '', credits: 3, grade: 10 },
        { id: uid(), name: '', credits: 3, grade: 10 },
        { id: uid(), name: '', credits: 3, grade: 10 },
      ]
    });
    saveSemesters(semesters);
    renderSemesters();
    toast('Semester added!');
  });

  function renderSemesters() {
    const semesters = getSemesters();
    const container = document.getElementById('semesters-container');

    if (semesters.length === 0) {
      container.innerHTML = `<div class="empty-state-large"><span class="empty-icon">📐</span><p>No semesters added yet</p><p class="empty-hint">Click "Add Semester" to calculate your SGPA</p></div>`;
      document.getElementById('sgpa-result').textContent = '--';
      document.getElementById('cgpa-result').textContent = '--';
      document.getElementById('total-credits-result').textContent = '--';
      return;
    }

    const gradeOptions = GRADES.map(g => `<option value="${g.value}">${g.label}</option>`).join('');

    container.innerHTML = semesters.map((sem, si) => {
      let semCredits = 0, semPoints = 0;
      sem.courses.forEach(c => {
        semCredits += c.credits;
        semPoints += c.credits * c.grade;
      });
      const sgpa = semCredits > 0 ? (semPoints / semCredits).toFixed(2) : '0.00';

      return `
        <div class="semester-card">
          <div class="semester-header">
            <h3 contenteditable="true" onblur="renameSemester('${sem.id}', this.textContent)">${escHtml(sem.name)}</h3>
            <div style="display:flex; align-items:center; gap:12px;">
              <span class="semester-sgpa">SGPA: ${sgpa}</span>
              <button class="btn-icon" onclick="deleteSemester('${sem.id}')" title="Delete semester">🗑️</button>
            </div>
          </div>
          <table class="courses-table">
            <thead><tr><th>Course Name</th><th style="width:90px">Credits</th><th style="width:160px">Grade</th><th style="width:40px"></th></tr></thead>
            <tbody>
              ${sem.courses.map(c => `
                <tr>
                  <td><input type="text" value="${escHtml(c.name)}" placeholder="Course name" onchange="updateCourse('${sem.id}','${c.id}','name',this.value)"></td>
                  <td><input type="number" value="${c.credits}" min="1" max="10" onchange="updateCourse('${sem.id}','${c.id}','credits',parseInt(this.value)||1)"></td>
                  <td><select onchange="updateCourse('${sem.id}','${c.id}','grade',parseFloat(this.value))">${GRADES.map(g => `<option value="${g.value}" ${g.value === c.grade ? 'selected' : ''}>${g.label}</option>`).join('')}</select></td>
                  <td><button class="btn-icon" onclick="removeCourse('${sem.id}','${c.id}')">✕</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
          <div class="semester-actions">
            <button class="btn btn-secondary btn-sm" onclick="addCourse('${sem.id}')">+ Add Course</button>
          </div>
        </div>`;
    }).join('');

    // Calculate CGPA
    let totalCredits = 0, totalPoints = 0;
    let latestSGPA = '--';
    semesters.forEach((sem, i) => {
      let sc = 0, sp = 0;
      sem.courses.forEach(c => { sc += c.credits; sp += c.credits * c.grade; });
      totalCredits += sc;
      totalPoints += sp;
      if (i === semesters.length - 1 && sc > 0) latestSGPA = (sp / sc).toFixed(2);
    });
    const cgpa = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : '--';

    document.getElementById('sgpa-result').textContent = latestSGPA;
    document.getElementById('cgpa-result').textContent = cgpa;
    document.getElementById('total-credits-result').textContent = totalCredits;
    updateDashboard();
  }

  window.updateCourse = function(semId, courseId, field, value) {
    const semesters = getSemesters();
    const sem = semesters.find(s => s.id === semId);
    if (!sem) return;
    const course = sem.courses.find(c => c.id === courseId);
    if (!course) return;
    course[field] = value;
    saveSemesters(semesters);
    renderSemesters();
  };

  window.addCourse = function(semId) {
    const semesters = getSemesters();
    const sem = semesters.find(s => s.id === semId);
    if (!sem) return;
    sem.courses.push({ id: uid(), name: '', credits: 3, grade: 10 });
    saveSemesters(semesters);
    renderSemesters();
  };

  window.removeCourse = function(semId, courseId) {
    const semesters = getSemesters();
    const sem = semesters.find(s => s.id === semId);
    if (!sem) return;
    sem.courses = sem.courses.filter(c => c.id !== courseId);
    saveSemesters(semesters);
    renderSemesters();
  };

  window.deleteSemester = function(id) {
    if (!confirm('Delete this semester?')) return;
    saveSemesters(getSemesters().filter(s => s.id !== id));
    renderSemesters();
    toast('Semester deleted');
  };

  window.renameSemester = function(id, name) {
    const semesters = getSemesters();
    const sem = semesters.find(s => s.id === id);
    if (sem) { sem.name = name.trim() || sem.name; saveSemesters(semesters); }
  };

  // ========================================
  // ===== EXPENSE MANAGER =====
  // ========================================
  const CATEGORY_EMOJI = {
    Food: '🍕', Transport: '🚌', Books: '📚', Entertainment: '🎬',
    Shopping: '🛒', Recharge: '📱', Rent: '🏠', Health: '🏥',
    Scholarship: '🎓', Allowance: '👨‍👩‍👧', Freelance: '💻', Other: '📦'
  };

  const CATEGORY_COLORS = {
    Food: '#FF6384', Transport: '#36A2EB', Books: '#FFCE56',
    Entertainment: '#FF9F40', Shopping: '#4BC0C0', Recharge: '#9966FF',
    Rent: '#C9CBCF', Health: '#7BC67E', Scholarship: '#FFB1C1',
    Allowance: '#87CEEB', Freelance: '#DDA0DD', Other: '#D4E157'
  };

  function getExpenses() { return load(KEYS.expenses); }
  function saveExpenses(data) { save(KEYS.expenses, data); }

  // Toggle expense/income
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('expense-type').value = btn.dataset.type;
    });
  });

  // Set default date to today
  document.getElementById('expense-date').valueAsDate = new Date();

  document.getElementById('add-expense-btn').addEventListener('click', () => {
    document.getElementById('expense-form').reset();
    document.getElementById('expense-date').valueAsDate = new Date();
    document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.toggle-btn[data-type="expense"]').classList.add('active');
    document.getElementById('expense-type').value = 'expense';
    openModal('expense-modal');
  });

  document.getElementById('expense-form').addEventListener('submit', e => {
    e.preventDefault();
    const expenses = getExpenses();
    expenses.unshift({
      id: uid(),
      type: document.getElementById('expense-type').value,
      amount: parseFloat(document.getElementById('expense-amount').value),
      category: document.getElementById('expense-category').value,
      description: document.getElementById('expense-desc').value.trim(),
      date: document.getElementById('expense-date').value,
    });
    saveExpenses(expenses);
    closeModal('expense-modal');
    renderExpenses();
    updateDashboard();
    toast('Transaction added!');
  });

  function getMemberExpensesMap() {
    try { return JSON.parse(localStorage.getItem(KEYS.memberExpenses)) || {}; }
    catch { return {}; }
  }
  function saveMemberExpensesMap(data) { localStorage.setItem(KEYS.memberExpenses, JSON.stringify(data)); }

  function renderExpenses(filterMonth = 'all') {
    const memberSelect = document.getElementById('expense-member-filter');
    const profile = getProfile();
    const myName = (profile && profile.name) ? profile.name : 'You';
    const memberMap = getMemberExpensesMap();
    const allMembers = [...new Set([myName, ...Object.keys(memberMap)])];
    const currentSelected = memberSelect ? (memberSelect.value || '__me__') : '__me__';

    if (memberSelect) {
      memberSelect.innerHTML = `<option value="__me__">My Expenses (${escHtml(myName)})</option>` +
        allMembers.filter(m => m.toLowerCase() !== myName.toLowerCase())
          .map(m => `<option value="${escHtml(m)}">👤 ${escHtml(m)}'s Split Expenses</option>`).join('');
      memberSelect.value = allMembers.some(m => m === currentSelected) ? currentSelected : '__me__';
    }

    const viewingMember = memberSelect ? memberSelect.value : '__me__';
    const expenses = viewingMember === '__me__'
      ? getExpenses()
      : (memberMap[viewingMember] || []);

    // Filter
    let filtered = expenses;
    if (filterMonth !== 'all') {
      filtered = expenses.filter(e => e.date && e.date.startsWith(filterMonth));
    }

    // Totals
    let income = 0, expense = 0;
    filtered.forEach(e => {
      if (e.type === 'income') income += e.amount;
      else expense += e.amount;
    });

    document.getElementById('total-income').textContent = '₹' + income.toLocaleString('en-IN');
    document.getElementById('total-expense').textContent = '₹' + expense.toLocaleString('en-IN');
    document.getElementById('net-balance').textContent = '₹' + (income - expense).toLocaleString('en-IN');

    // Category chart
    const catTotals = {};
    filtered.filter(e => e.type === 'expense').forEach(e => {
      catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
    });

    const chartContainer = document.getElementById('expense-chart');
    if (Object.keys(catTotals).length === 0) {
      chartContainer.innerHTML = '<p class="empty-state">No expenses to show</p>';
    } else {
      const maxVal = Math.max(...Object.values(catTotals));
      chartContainer.innerHTML = Object.entries(catTotals)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, amt]) => `
          <div class="chart-bar-wrapper">
            <span class="chart-label">${CATEGORY_EMOJI[cat] || '📦'} ${cat}</span>
            <div class="chart-bar-bg"><div class="chart-bar-fill" style="width: ${(amt/maxVal*100)}%; background: ${CATEGORY_COLORS[cat] || '#2d6a4f'}"></div></div>
            <span class="chart-amount">₹${amt.toLocaleString('en-IN')}</span>
          </div>`).join('');
    }

    // Month filter dropdown
    const months = [...new Set(expenses.map(e => e.date ? e.date.slice(0, 7) : null).filter(Boolean))].sort().reverse();
    const monthFilter = document.getElementById('expense-month-filter');
    monthFilter.innerHTML = '<option value="all">All Time</option>' +
      months.map(m => {
        const [y, mo] = m.split('-');
        const label = new Date(y, parseInt(mo) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        return `<option value="${m}" ${filterMonth === m ? 'selected' : ''}>${label}</option>`;
      }).join('');

    // Transactions list
    const list = document.getElementById('transactions-list');
    if (filtered.length === 0) {
      list.innerHTML = '<p class="empty-state">No transactions yet</p>';
    } else {
      list.innerHTML = filtered.map(e => {
        const emoji = CATEGORY_EMOJI[e.category] || '📦';
        const amtClass = e.type === 'income' ? 'income' : 'expense';
        const sign = e.type === 'income' ? '+' : '-';
        const dateStr = e.date ? new Date(e.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
        return `
          <div class="transaction-item">
            <div class="transaction-left">
              <span class="transaction-emoji">${emoji}</span>
              <div class="transaction-info">
                <h4>${escHtml(e.description || e.category)}</h4>
                <p>${e.category} • ${dateStr}</p>
              </div>
            </div>
            <span class="transaction-amount ${amtClass}">${sign}₹${e.amount.toLocaleString('en-IN')}</span>
            <button class="transaction-delete" onclick="deleteExpense('${e.id}')">🗑️</button>
          </div>`;
      }).join('');
    }
  }

  document.getElementById('expense-month-filter').addEventListener('change', function() {
    renderExpenses(this.value);
  });

  document.getElementById('expense-member-filter').addEventListener('change', function() {
    renderExpenses(document.getElementById('expense-month-filter').value);
  });

  window.deleteExpense = function(id) {
    saveExpenses(getExpenses().filter(e => e.id !== id));
    renderExpenses(document.getElementById('expense-month-filter').value);
    updateDashboard();
    toast('Transaction deleted');
  };

  // ========================================
  // ===== NOTES & TASKS =====
  // ========================================
  function getNotes() { return load(KEYS.notes); }
  function saveNotes(data) { save(KEYS.notes, data); }
  function getTasks() { return load(KEYS.tasks); }
  function saveTasks(data) { save(KEYS.tasks, data); }

  // Notes
  document.getElementById('add-note-btn').addEventListener('click', () => {
    document.getElementById('note-form').reset();
    document.getElementById('note-color-value').value = '#fff9c4';
    document.querySelectorAll('.color-opt').forEach(o => o.classList.remove('active'));
    document.querySelector('.color-opt[data-color="#fff9c4"]').classList.add('active');
    openModal('note-modal');
  });

  document.querySelectorAll('.color-opt').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.color-opt').forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      document.getElementById('note-color-value').value = opt.dataset.color;
    });
  });

  document.getElementById('note-form').addEventListener('submit', e => {
    e.preventDefault();
    const notes = getNotes();
    notes.unshift({
      id: uid(),
      title: document.getElementById('note-title').value.trim(),
      content: document.getElementById('note-content').value.trim(),
      color: document.getElementById('note-color-value').value,
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    });
    saveNotes(notes);
    closeModal('note-modal');
    renderNotes();
    toast('Note saved!');
  });

  function renderNotes() {
    const notes = getNotes();
    const container = document.getElementById('notes-container');
    if (notes.length === 0) {
      container.innerHTML = '<p class="empty-state">No notes yet</p>';
      return;
    }
    container.innerHTML = notes.map(n => `
      <div class="note-card" style="background: ${n.color}">
        <button class="note-delete" onclick="deleteNote('${n.id}')">✕</button>
        <h4>${escHtml(n.title)}</h4>
        <p>${escHtml(n.content)}</p>
        <span class="note-date">${n.date}</span>
      </div>`).join('');
  }

  window.deleteNote = function(id) {
    saveNotes(getNotes().filter(n => n.id !== id));
    renderNotes();
    toast('Note deleted');
  };

  // Tasks
  document.getElementById('add-task-btn').addEventListener('click', () => {
    document.getElementById('task-form').reset();
    openModal('task-modal');
  });

  document.getElementById('task-form').addEventListener('submit', e => {
    e.preventDefault();
    const tasks = getTasks();
    tasks.unshift({
      id: uid(),
      title: document.getElementById('task-title').value.trim(),
      due: document.getElementById('task-due').value,
      priority: document.getElementById('task-priority').value,
      subject: document.getElementById('task-subject').value.trim(),
      completed: false,
    });
    saveTasks(tasks);
    closeModal('task-modal');
    renderTasks();
    updateDashboard();
    toast('Task added!');
  });

  let currentTaskFilter = 'all';

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTaskFilter = btn.dataset.filter;
      renderTasks();
    });
  });

  function renderTasks() {
    let tasks = getTasks();
    if (currentTaskFilter === 'pending') tasks = tasks.filter(t => !t.completed);
    else if (currentTaskFilter === 'completed') tasks = tasks.filter(t => t.completed);

    const container = document.getElementById('tasks-container');
    if (tasks.length === 0) {
      container.innerHTML = `<p class="empty-state">${currentTaskFilter === 'completed' ? 'No completed tasks' : currentTaskFilter === 'pending' ? 'No pending tasks — nice!' : 'No tasks yet'}</p>`;
      return;
    }

    container.innerHTML = tasks.map(t => {
      const dueStr = t.due ? new Date(t.due + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
      const isOverdue = t.due && !t.completed && new Date(t.due) < new Date(new Date().toDateString());
      return `
        <div class="task-item">
          <div class="task-checkbox ${t.completed ? 'checked' : ''}" onclick="toggleTask('${t.id}')">
            ${t.completed ? '✓' : ''}
          </div>
          <div class="task-content">
            <h4 class="${t.completed ? 'completed' : ''}">${escHtml(t.title)}</h4>
            <div class="task-meta">
              <span class="priority-${t.priority}">${t.priority}</span>
              ${dueStr ? `<span class="task-due" ${isOverdue ? 'style="background:var(--danger-bg);color:var(--danger)"' : ''}>${isOverdue ? '⚠ ' : ''}${dueStr}</span>` : ''}
              ${t.subject ? `<span class="task-subject-tag">${escHtml(t.subject)}</span>` : ''}
            </div>
          </div>
          <button class="task-delete" onclick="deleteTask('${t.id}')">🗑️</button>
        </div>`;
    }).join('');
  }

  window.toggleTask = function(id) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      saveTasks(tasks);
      renderTasks();
      updateDashboard();
      toast(task.completed ? 'Task completed! 🎉' : 'Task reopened');
    }
  };

  window.deleteTask = function(id) {
    saveTasks(getTasks().filter(t => t.id !== id));
    renderTasks();
    updateDashboard();
    toast('Task deleted');
  };

  // ========================================
  // ===== DASHBOARD =====
  // ========================================
  function updateDashboard(lastDashAction = null) {
    // Attendance
    const subjects = getSubjects();
    let totalAtt = 0, totalCls = 0;
    subjects.forEach(s => { totalAtt += s.attended; totalCls += s.total; });
    const overallPct = totalCls > 0 ? ((totalAtt / totalCls) * 100).toFixed(1) : '--';
    document.getElementById('dash-attendance').textContent = overallPct === '--' ? '--' : overallPct + '%';
    document.getElementById('dash-attendance-detail').textContent = subjects.length > 0 ? `${subjects.length} subjects, ${totalCls} classes` : 'No subjects added';

    // SGPA
    const dashSgpaEl = document.getElementById('dash-sgpa');
    const dashCgpaEl = document.getElementById('dash-cgpa-detail');
    if (dashSgpaEl && dashCgpaEl) {
      const semesters = getSemesters();
      if (semesters.length > 0) {
        const lastSem = semesters[semesters.length - 1];
        let sc = 0, sp = 0;
        lastSem.courses.forEach(c => { sc += c.credits; sp += c.credits * c.grade; });
        dashSgpaEl.textContent = sc > 0 ? (sp / sc).toFixed(2) : '--';

        let tc = 0, tp = 0;
        semesters.forEach(s => s.courses.forEach(c => { tc += c.credits; tp += c.credits * c.grade; }));
        dashCgpaEl.textContent = 'CGPA: ' + (tc > 0 ? (tp / tc).toFixed(2) : '--');
      } else {
        dashSgpaEl.textContent = '--';
        dashCgpaEl.textContent = 'CGPA: --';
      }
    }

    // Expenses (this month)
    const dashBalEl = document.getElementById('dash-balance');
    const dashExpEl = document.getElementById('dash-expense-detail');
    if (dashBalEl && dashExpEl) {
      const expenses = getExpenses();
      const thisMonth = new Date().toISOString().slice(0, 7);
      let monthIncome = 0, monthExpense = 0;
      expenses.filter(e => e.date && e.date.startsWith(thisMonth)).forEach(e => {
        if (e.type === 'income') monthIncome += e.amount;
        else monthExpense += e.amount;
      });
      dashBalEl.textContent = '₹' + (monthIncome - monthExpense).toLocaleString('en-IN');
      dashExpEl.textContent = `Income: ₹${monthIncome.toLocaleString('en-IN')} | Spent: ₹${monthExpense.toLocaleString('en-IN')}`;
    }

    // Tasks
    const tasks = getTasks();
    const pending = tasks.filter(t => !t.completed).length;
    document.getElementById('dash-tasks').textContent = pending;
    document.getElementById('dash-tasks-detail').textContent = pending === 0 ? 'All caught up! 🎉' : `${pending} task${pending > 1 ? 's' : ''} remaining`;

    // Today's classes
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const todayStr = getTodayDateStr();
    const dailyMarks = getDailyMarks();
    const todayClasses = getTimetable().filter(e => e.day === today).sort((a, b) => a.startTime.localeCompare(b.startTime));
    const classesEl = document.getElementById('dash-today-classes');
    if (todayClasses.length === 0) {
      classesEl.innerHTML = '<p class="empty-state">No classes scheduled for today</p>';
    } else {
      classesEl.innerHTML = todayClasses.map(c => {
        const subj = subjects.find(s => s.name.toLowerCase() === c.subject.toLowerCase());
        const pct = subj && subj.total > 0 ? ((subj.attended / subj.total) * 100).toFixed(1) : null;
        const pctColor = pct === null ? 'var(--text-muted)' : parseFloat(pct) >= 75 ? 'var(--success)' : parseFloat(pct) >= 65 ? 'var(--warning)' : 'var(--danger)';
        const animClass = lastDashAction && lastDashAction.entryId === c.id ? `anim-${lastDashAction.type}` : '';
        const encodedSubj = encodeURIComponent(c.subject);
        const markKey = `${todayStr}_${c.id}`;
        const existingMark = dailyMarks[markKey];
        const isEditing = editingDashEntryId === c.id;

        let actionsHtml = '';
        if (existingMark && !isEditing) {
          const statusLabel = existingMark.status === 'present' ? '✓ Present'
            : existingMark.status === 'absent' ? '✗ Absent' : '⊘ No Class';
          actionsHtml = `
            <span class="dash-marked-badge ${existingMark.status}">${statusLabel}</span>
            <button class="dash-att-btn edit" onclick="editDashboardAttendance('${c.id}')" title="Edit today's mark">✏️ Edit</button>
          `;
        } else {
          actionsHtml = `
            <button class="dash-att-btn present" onclick="markDashboardAttendance('${c.id}', '${encodedSubj}', 'present')" title="Mark Present">✓ Present</button>
            <button class="dash-att-btn absent" onclick="markDashboardAttendance('${c.id}', '${encodedSubj}', 'absent')" title="Mark Absent">✗ Absent</button>
            <button class="dash-att-btn cancelled" onclick="markDashboardAttendance('${c.id}', '${encodedSubj}', 'cancelled')" title="No Class">⊘</button>
            ${isEditing ? `<button class="dash-att-btn cancel-edit" onclick="cancelEditDashboardAttendance()" title="Cancel">✕</button>` : ''}
          `;
        }

        return `
        <div class="dash-class-item ${animClass}">
          <div class="dash-class-info">
            <span><strong>${escHtml(c.subject)}</strong> ${c.room ? '— ' + escHtml(c.room) : ''}</span>
            <div class="dash-class-meta">
              <span>${c.startTime} - ${c.endTime}</span>
              ${pct !== null ? `<span class="dash-class-pct" style="color: ${pctColor}">${pct}% (${subj.attended}/${subj.total})</span>` : `<span class="dash-class-pct" style="color: var(--text-muted)">Not tracked yet</span>`}
            </div>
          </div>
          <div class="dash-class-actions">
            ${actionsHtml}
          </div>
        </div>`;
      }).join('');
    }

    // Attendance alerts
    const alertsEl = document.getElementById('dash-attendance-alerts');
    const alerts = subjects.filter(s => s.total > 0 && (s.attended / s.total * 100) < 75);
    if (alerts.length === 0) {
      alertsEl.innerHTML = '<p class="empty-state">All subjects are above 75% ✅</p>';
    } else {
      alertsEl.innerHTML = alerts.map(s => {
        const pct = (s.attended / s.total * 100).toFixed(1);
        const isWarning = parseFloat(pct) >= 65;
        return `
          <div class="dash-alert-item ${isWarning ? 'warning' : ''}">
            <span>${escHtml(s.name)}</span>
            <span style="font-weight:700; color: ${isWarning ? 'var(--warning)' : 'var(--danger)'}">${pct}%</span>
          </div>`;
      }).join('');
    }

    // Greeting
    const hour = new Date().getHours();
    let greet = 'Good morning';
    if (hour >= 12 && hour < 17) greet = 'Good afternoon';
    else if (hour >= 17) greet = 'Good evening';
    const profile = getProfile();
    const namePart = profile && profile.name ? `, ${profile.name}` : '';
    const branchPart = profile ? ` • B.Tech ${profile.branch} (${profile.year}, ${profile.semester})` : '';
    document.getElementById('greeting').textContent = `${greet}${namePart}! ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}${branchPart}`;

    // Dashboard Eating Out Groups (for active user / all members)
    const dashEatoutEl = document.getElementById('dash-eatout-groups');
    if (dashEatoutEl) {
      const myName = (profile && profile.name) ? profile.name : 'You';
      const groups = getEatoutGroups().filter(g =>
        g.members.some(m => m.toLowerCase() === myName.toLowerCase() || m === 'You')
      );
      if (groups.length === 0) {
        dashEatoutEl.innerHTML = '<p class="empty-state">No eating out groups yet</p>';
      } else {
        dashEatoutEl.innerHTML = groups.map(g => {
          const isHost = g.creator.toLowerCase() === myName.toLowerCase() || g.creator === 'You';
          const myShare = g.expenses.reduce((sum, ex) => {
            const s = ex.shares.find(sh => sh.member.toLowerCase() === myName.toLowerCase() || sh.member === 'You');
            return sum + (s ? s.amount : 0);
          }, 0);
          return `
            <div class="dash-class-item">
              <div class="dash-class-info">
                <span><strong>${escHtml(g.name)}</strong> ${g.place ? '— ' + escHtml(g.place) : ''}</span>
                <div class="dash-class-meta">
                  <span>${isHost ? '👑 Host' : '👥 Invited by ' + escHtml(g.creator)}</span>
                  <span class="dash-class-pct">${g.members.length} members</span>
                </div>
              </div>
              <span style="font-weight:800; color:var(--accent);">Your Share: ₹${myShare.toLocaleString('en-IN')}</span>
            </div>`;
        }).join('');
      }
    }
  }

  window.editDashboardAttendance = function(entryId) {
    editingDashEntryId = entryId;
    updateDashboard();
  };

  window.cancelEditDashboardAttendance = function() {
    editingDashEntryId = null;
    updateDashboard();
  };

  window.markDashboardAttendance = function(entryId, encodedSubject, type) {
    const subjectName = decodeURIComponent(encodedSubject);
    const subjects = getSubjects();
    let s = subjects.find(sub => sub.name.toLowerCase() === subjectName.toLowerCase());

    if (!s) {
      s = {
        id: uid(),
        name: subjectName,
        attended: 0,
        total: 0,
        color: '#2d6a4f',
      };
      subjects.push(s);
    }

    const todayStr = getTodayDateStr();
    const dailyMarks = getDailyMarks();
    const markKey = `${todayStr}_${entryId}`;
    const prevMark = dailyMarks[markKey];

    // If editing an existing mark for today, undo the previous mark first
    if (prevMark) {
      if (prevMark.status === 'present') {
        s.attended = Math.max(0, s.attended - 1);
        s.total = Math.max(0, s.total - 1);
      } else if (prevMark.status === 'absent') {
        s.total = Math.max(0, s.total - 1);
      }
    }

    if (type === 'present') {
      s.attended++;
      s.total++;
      toast(`${prevMark ? 'Updated to' : 'Marked'} present for ${s.name}`);
    } else if (type === 'absent') {
      s.total++;
      toast(`${prevMark ? 'Updated to' : 'Marked'} absent for ${s.name}`, 'error');
    } else {
      toast(`Class marked as no class for ${s.name}`, 'info');
    }

    dailyMarks[markKey] = { status: type, subjectName: s.name, date: todayStr };
    editingDashEntryId = null;

    saveDailyMarks(dailyMarks);
    saveSubjects(subjects);
    renderSubjects();
    updateDashboard({ entryId, type });
  };

  // ===== UTILITY =====
  function escHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ========================================
  // ===== STUDENT PROFILE WIZARD =====
  // ========================================
  function getProfile() {
    try { return JSON.parse(localStorage.getItem(KEYS.profile)); }
    catch { return null; }
  }
  function saveProfile(data) { localStorage.setItem(KEYS.profile, JSON.stringify(data)); }

  const STEP_LABELS = {
    1: 'Step 1 of 3 — Your Name',
    2: 'Step 2 of 3 — B.Tech Branch',
    3: 'Step 3 of 3 — Year & Semester',
  };

  function goToProfileStep(step) {
    document.querySelectorAll('#profile-form .wizard-step').forEach(el => {
      el.classList.toggle('active', parseInt(el.dataset.step) === step);
    });
    document.getElementById('profile-step-label').textContent = STEP_LABELS[step];
    document.getElementById('profile-progress-bar').style.width = `${(step / 3) * 100}%`;
  }

  let pendingProfilePhoto = null;

  document.getElementById('profile-photo-input').addEventListener('change', async function() {
    if (!this.files || !this.files[0]) return;
    try {
      pendingProfilePhoto = await CampusDB.resizeImageToDataUrl(this.files[0], 180);
      document.getElementById('profile-photo-preview').innerHTML = `<img src="${pendingProfilePhoto}" alt="Profile">`;
    } catch {
      toast('Could not load photo', 'error');
    }
  });

  function openProfileWizard() {
    const profile = getProfile();
    pendingProfilePhoto = profile ? (profile.photoDataUrl || null) : null;
    const previewEl = document.getElementById('profile-photo-preview');
    const badgeEl = document.getElementById('profile-username-badge');
    if (profile) {
      document.getElementById('profile-name').value = profile.name || '';
      document.getElementById('profile-subsection').value = profile.subsection || '';
      badgeEl.textContent = `@${profile.username || currentUsername || 'user'} (locked — 1 per account)`;
      previewEl.innerHTML = profile.photoDataUrl ? `<img src="${profile.photoDataUrl}" alt="Profile">` : '👤';
      const branchBtns = document.querySelectorAll('.branch-opt');
      const presetBranches = Array.from(branchBtns).map(b => b.dataset.branch);
      if (presetBranches.includes(profile.branch)) {
        branchBtns.forEach(b => b.classList.toggle('active', b.dataset.branch === profile.branch));
        document.getElementById('profile-branch').value = profile.branch;
        document.getElementById('profile-branch-custom').style.display = 'none';
      } else {
        branchBtns.forEach(b => b.classList.toggle('active', b.dataset.branch === 'Other'));
        document.getElementById('profile-branch').value = 'Other';
        document.getElementById('profile-branch-custom').style.display = 'block';
        document.getElementById('profile-branch-custom').value = profile.branch || '';
      }
      document.getElementById('profile-year').value = profile.year || '1st Year';
      document.getElementById('profile-semester').value = profile.semester || 'Sem 1';
    } else {
      document.getElementById('profile-form').reset();
      previewEl.innerHTML = '👤';
      badgeEl.textContent = `@${currentUsername || 'user'} (locked)`;
      document.querySelectorAll('.branch-opt').forEach(b => b.classList.toggle('active', b.dataset.branch === 'CSE'));
      document.getElementById('profile-branch').value = 'CSE';
      document.getElementById('profile-branch-custom').style.display = 'none';
    }
    goToProfileStep(1);
    openModal('profile-modal');
    setTimeout(() => document.getElementById('profile-name').focus(), 100);
  }

  function renderProfileMini() {
    const profile = getProfile();
    const avatarEl = document.getElementById('profile-avatar');
    const nameEl = document.getElementById('profile-mini-name');
    const subEl = document.getElementById('profile-mini-sub');
    if (!profile) {
      avatarEl.textContent = '👤';
      nameEl.textContent = 'Set Profile';
      subEl.textContent = 'B.Tech • Tap to setup';
      return;
    }
    const initials = profile.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '🎓';
    if (profile.photoDataUrl) {
      avatarEl.innerHTML = `<img src="${profile.photoDataUrl}" alt="${escHtml(profile.name)}">`;
    } else {
      avatarEl.textContent = initials;
    }
    nameEl.textContent = profile.username ? `${profile.name} (@${profile.username})` : profile.name;
    subEl.textContent = `${profile.branch} • ${profile.year} (${profile.semester})`;
  }

  document.getElementById('profile-mini').addEventListener('click', openProfileWizard);

  document.getElementById('profile-next-1').addEventListener('click', () => {
    const name = document.getElementById('profile-name').value.trim();
    if (!name) { toast('Please enter your name', 'error'); document.getElementById('profile-name').focus(); return; }
    goToProfileStep(2);
  });

  document.querySelectorAll('.branch-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.branch-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const branch = btn.dataset.branch;
      document.getElementById('profile-branch').value = branch;
      const customInput = document.getElementById('profile-branch-custom');
      customInput.style.display = branch === 'Other' ? 'block' : 'none';
      if (branch === 'Other') customInput.focus();
    });
  });

  document.getElementById('profile-back-2').addEventListener('click', () => goToProfileStep(1));
  document.getElementById('profile-next-2').addEventListener('click', () => {
    const branchVal = document.getElementById('profile-branch').value;
    if (branchVal === 'Other' && !document.getElementById('profile-branch-custom').value.trim()) {
      toast('Please enter your B.Tech branch', 'error');
      return;
    }
    goToProfileStep(3);
  });

  document.getElementById('profile-year').addEventListener('change', function() {
    const yearMap = { '1st Year': 'Sem 1', '2nd Year': 'Sem 3', '3rd Year': 'Sem 5', '4th Year': 'Sem 7' };
    if (yearMap[this.value]) document.getElementById('profile-semester').value = yearMap[this.value];
  });

  document.getElementById('profile-back-3').addEventListener('click', () => goToProfileStep(2));

  document.getElementById('profile-form').addEventListener('submit', async e => {
    e.preventDefault();
    const name = document.getElementById('profile-name').value.trim();
    if (!name) { goToProfileStep(1); toast('Please enter your name', 'error'); return; }
    let branch = document.getElementById('profile-branch').value;
    if (branch === 'Other') {
      branch = document.getElementById('profile-branch-custom').value.trim() || 'Other';
    }
    const year = document.getElementById('profile-year').value;
    const semester = document.getElementById('profile-semester').value;
    const subsection = document.getElementById('profile-subsection').value.trim();
    const existing = getProfile() || {};
    const updated = {
      ...existing,
      username: existing.username || currentUsername,
      name,
      branch,
      year,
      semester,
      subsection,
      photoDataUrl: pendingProfilePhoto !== null ? pendingProfilePhoto : (existing.photoDataUrl || null),
    };

    saveProfile(updated);
    if (updated.username && window.CampusDB) {
      const dbUser = await CampusDB.getOne('users', updated.username);
      if (dbUser) {
        await CampusDB.putOne('users', {
          ...dbUser,
          name: updated.name,
          branch: updated.branch,
          year: updated.year,
          semester: updated.semester,
          subsection: updated.subsection,
          photoDataUrl: updated.photoDataUrl,
        });
        allUsersCache = await CampusDB.getAll('users');
      }
    }
    closeModal('profile-modal');
    renderProfileMini();
    renderUserSearch();
    updateDashboard();
    toast(`Profile updated, ${name}!`);
  });

  // ========================================
  // ===== TIMETABLE PHOTO UPLOAD (OCR) =====
  // ========================================
  const dropzone = document.getElementById('photo-dropzone');
  const photoInput = document.getElementById('timetable-photo-input');
  const photoPreview = document.getElementById('timetable-photo-preview');
  const dropzonePrompt = document.getElementById('dropzone-prompt');

  const uploadTtBtn = document.getElementById('upload-timetable-btn');
  if (uploadTtBtn) uploadTtBtn.addEventListener('click', () => {
    photoInput.value = '';
    photoPreview.style.display = 'none';
    dropzonePrompt.style.display = 'block';
    document.getElementById('ocr-progress-box').style.display = 'none';
    document.getElementById('ocr-results-box').style.display = 'none';
    document.getElementById('ocr-parsed-body').innerHTML = '';
    openModal('timetable-photo-modal');
  });

  dropzone.addEventListener('click', () => photoInput.click());
  dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleTimetablePhoto(e.dataTransfer.files[0]);
  });
  photoInput.addEventListener('change', () => {
    if (photoInput.files && photoInput.files[0]) handleTimetablePhoto(photoInput.files[0]);
  });

  let lastOcrParsedEntries = [];

  function cropCanvasRegion(sourceCanvas, x, y, w, h, upscale = 1.5) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * upscale));
    c.height = Math.max(1, Math.round(h * upscale));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(sourceCanvas, x, y, w, h, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  function preprocessImageForOCR(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = img.width < 2200 ? Math.min(2.5, 2400 / img.width) : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // High-contrast grayscale boost for crisp table text OCR
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const contrasted = Math.min(255, Math.max(0, (gray - 128) * 1.45 + 128));
          d[i] = d[i + 1] = d[i + 2] = contrasted;
        }
        ctx.putImageData(imgData, 0, 0);
        resolve({ canvas, dataUrl: canvas.toDataURL('image/png'), width: w, height: h });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not load image')); };
      img.src = url;
    });
  }

  async function handleTimetablePhoto(file) {
    if (!file.type.startsWith('image/')) { toast('Please upload an image file', 'error'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      photoPreview.src = ev.target.result;
      photoPreview.style.display = 'block';
      dropzonePrompt.style.display = 'none';
    };
    reader.readAsDataURL(file);

    const progressBox = document.getElementById('ocr-progress-box');
    const resultsBox = document.getElementById('ocr-results-box');
    const statusText = document.getElementById('ocr-status-text');
    const pctEl = document.getElementById('ocr-pct');
    const barEl = document.getElementById('ocr-progress-bar');

    progressBox.style.display = 'block';
    resultsBox.style.display = 'none';
    statusText.textContent = 'Enhancing timetable image...';
    pctEl.textContent = '0%';
    barEl.style.width = '0%';

    try {
      if (typeof Tesseract === 'undefined') {
        throw new Error('OCR library not loaded (check internet connection)');
      }
      const processed = await preprocessImageForOCR(file);
      statusText.textContent = 'Detecting timetable layout...';

      const result = await Tesseract.recognize(processed.dataUrl, 'eng', {
        logger: m => {
          if (m.status === 'recognizing text') {
            const pct = Math.round((m.progress || 0) * 40);
            pctEl.textContent = pct + '%';
            barEl.style.width = pct + '%';
          }
        }
      });

      const rawText = result.data.text || '';
      document.getElementById('ocr-raw-text').textContent = rawText.trim() || '(No text detected)';

      let parsed = await parseTimetableDayByDay(result.data, processed, (pct, msg) => {
        statusText.textContent = msg;
        pctEl.textContent = pct + '%';
        barEl.style.width = pct + '%';
      });

      if (parsed.length === 0) {
        parsed = parseTimetableText(rawText);
      }

      // If no subsections or only 1 section detected, default to Section A
      const detectedSubs = [...new Set(parsed.map(e => e.subsection).filter(Boolean))];
      if (parsed.length > 0 && detectedSubs.length === 0) {
        parsed.forEach(e => { e.section = 'A'; e.subsection = 'Section A'; });
      }

      lastOcrParsedEntries = parsed;
      setupOcrSubsectionFilter(parsed);
      const filtered = getFilteredOcrEntries();

      progressBox.style.display = 'none';
      resultsBox.style.display = 'block';
      renderOcrRows(filtered);

      if (parsed.length === 0) {
        toast('Could not auto-detect rows — add or edit from raw text below', 'info');
      } else {
        toast(`Detected ${filtered.length} class${filtered.length > 1 ? 'es' : ''}!`);
      }
    } catch (err) {
      progressBox.style.display = 'none';
      resultsBox.style.display = 'block';
      document.getElementById('ocr-raw-text').textContent = err.message || 'OCR failed';
      renderOcrRows([]);
      toast('OCR failed — you can add rows manually below', 'error');
    }
  }

  function updateSubsectionDropdownOptions() {
    const sec = document.getElementById('ocr-target-section').value;
    const subSelect = document.getElementById('ocr-target-subsection');
    if (sec === 'A') {
      subSelect.innerHTML = `
        <option value="all">All in Section A</option>
        <option value="A1">A1</option>
        <option value="A2">A2</option>
        <option value="A3">A3</option>`;
    } else if (sec === 'B') {
      subSelect.innerHTML = `
        <option value="all">All in Section B</option>
        <option value="B4">B4</option>
        <option value="B5">B5</option>
        <option value="B6">B6</option>`;
    } else {
      subSelect.innerHTML = `
        <option value="all">All Subsections</option>
        <option value="A1">A1</option>
        <option value="A2">A2</option>
        <option value="A3">A3</option>
        <option value="B4">B4</option>
        <option value="B5">B5</option>
        <option value="B6">B6</option>`;
    }
  }

  function getFilteredOcrEntries() {
    const sec = document.getElementById('ocr-target-section').value;
    const sub = document.getElementById('ocr-target-subsection').value;
    return lastOcrParsedEntries.filter(e => {
      const entrySec = e.section || (e.subsection && e.subsection.toUpperCase().endsWith('-B') ? 'B' : 'A');
      if (sec !== 'all' && entrySec !== sec) return false;
      if (sub !== 'all') {
        if (Array.isArray(e.subgroups)) {
          if (!e.subgroups.includes(sub)) return false;
        } else if (e.subgroup && e.subgroup !== sub) {
          return false;
        }
      }
      return true;
    });
  }

  function setupOcrSubsectionFilter(entries) {
    const select = document.getElementById('ocr-subsection-filter');
    const subs = [...new Set(entries.map(e => e.subsection).filter(Boolean))];
    if (subs.length > 0) {
      select.style.display = 'inline-block';
      select.innerHTML = '<option value="all">All Sections</option>' +
        subs.map(s => `<option value="${escHtml(s)}">${escHtml(s)}</option>`).join('');
      const targetSec = document.getElementById('ocr-target-section').value;
      const match = subs.length === 1
        ? subs[0]
        : (subs.find(s => s.toUpperCase().endsWith('-' + targetSec) || s.toUpperCase() === targetSec) || 'all');
      select.value = match;
      return match;
    } else {
      select.style.display = 'none';
      return 'all';
    }
  }

  document.getElementById('ocr-target-section').addEventListener('change', () => {
    updateSubsectionDropdownOptions();
    if (lastOcrParsedEntries.length > 0) {
      setupOcrSubsectionFilter(lastOcrParsedEntries);
      renderOcrRows(getFilteredOcrEntries());
    }
  });

  document.getElementById('ocr-target-subsection').addEventListener('change', () => {
    if (lastOcrParsedEntries.length > 0) {
      renderOcrRows(getFilteredOcrEntries());
    }
  });

  document.getElementById('ocr-subsection-filter').addEventListener('change', function() {
    const val = this.value;
    const filtered = val === 'all' ? lastOcrParsedEntries : lastOcrParsedEntries.filter(e => e.subsection === val);
    renderOcrRows(filtered);
  });

  function fuzzyMatchDay(word) {
    const w = word.toUpperCase().replace(/[^A-Z]/g, '');
    if (/^MON/.test(w)) return 'Monday';
    if (/^TUE/.test(w)) return 'Tuesday';
    if (/^WED/.test(w)) return 'Wednesday';
    if (/^TH[UO]R/.test(w) || /^THURS/.test(w)) return 'Thursday';
    if (/^FRI/.test(w)) return 'Friday';
    if (/^SAT/.test(w)) return 'Saturday';
    return null;
  }

  function addMinutesHHMM(hhmm, mins) {
    const [h, m] = hhmm.split(':').map(Number);
    const total = Math.min(23 * 60 + 59, h * 60 + m + mins);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  async function parseTimetableDayByDay(data, processed, onProgress) {
    const imgW = processed.width;
    const imgH = processed.height;
    const words = (data && data.words) ? data.words : [];
    if (words.length === 0) return [];

    // 1. Find Day banners sorted top-to-bottom
    const foundDays = [];
    words.forEach(w => {
      const day = fuzzyMatchDay(w.text);
      if (day && !foundDays.some(b => b.day === day)) {
        foundDays.push({ day, y: (w.bbox.y0 + w.bbox.y1) / 2, y0: w.bbox.y0, y1: w.bbox.y1 });
      }
    });
    foundDays.sort((a, b) => a.y - b.y);
    if (foundDays.length === 0) return [];

    // Interpolate any missing Mon-Fri days if >= 2 days found
    const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    let dayBands = foundDays;
    if (foundDays.length >= 2 && foundDays.length < 5) {
      const firstIdx = WEEKDAYS.indexOf(foundDays[0].day);
      const lastIdx = WEEKDAYS.indexOf(foundDays[foundDays.length - 1].day);
      if (firstIdx !== -1 && lastIdx > firstIdx) {
        const stepY = (foundDays[foundDays.length - 1].y - foundDays[0].y) / (lastIdx - firstIdx);
        const bannerH = foundDays[0].y1 - foundDays[0].y0;
        dayBands = WEEKDAYS.map((d, idx) => {
          const existing = foundDays.find(f => f.day === d);
          if (existing) return existing;
          const estY = foundDays[0].y + (idx - firstIdx) * stepY;
          return { day: d, y: estY, y0: estY - bannerH / 2, y1: estY + bannerH / 2 };
        });
      }
    }

    // 2. Crop & OCR the Time Header Strip at 2x scale for accurate time column detection
    onProgress(45, 'Scanning time columns...');
    const headerMaxY = Math.max(40, dayBands[0].y0 + 10);
    const headerUrl = cropCanvasRegion(processed.canvas, 0, 0, imgW, headerMaxY, 2.0);
    const headerRes = await Tesseract.recognize(headerUrl, 'eng');
    const timeCols = [];
    const headerWords = (headerRes.data && headerRes.data.words && headerRes.data.words.length > 0)
      ? headerRes.data.words.map(w => ({
          text: w.text,
          bbox: { x0: w.bbox.x0 / 2.0, y0: w.bbox.y0 / 2.0, x1: w.bbox.x1 / 2.0, y1: w.bbox.y1 / 2.0 }
        }))
      : words.filter(w => w.bbox.y1 <= headerMaxY);

    headerWords.forEach(w => {
      const m = w.text.match(/(\d{1,2})[:.](\d{2})/);
      if (m) {
        const hh = parseInt(m[1], 10);
        const mm = parseInt(m[2], 10);
        if (hh >= 7 && hh <= 20 && mm >= 0 && mm < 60) {
          const startTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
          const xCenter = (w.bbox.x0 + w.bbox.x1) / 2;
          if (!timeCols.some(c => Math.abs(c.xCenter - xCenter) < imgW * 0.04)) {
            timeCols.push({ startTime, xCenter, x0: w.bbox.x0, x1: w.bbox.x1 });
          }
        }
      }
    });
    timeCols.sort((a, b) => a.xCenter - b.xCenter);
    if (timeCols.length < 2) return [];

    for (let i = 0; i < timeCols.length; i++) {
      timeCols[i].endTime = (i < timeCols.length - 1)
        ? timeCols[i + 1].startTime
        : addMinutesHHMM(timeCols[i].startTime, 55);
      timeCols[i].xMin = i === 0 ? imgW * 0.08 : (timeCols[i - 1].xCenter + timeCols[i].xCenter) / 2;
      timeCols[i].xMax = i === timeCols.length - 1 ? imgW : (timeCols[i].xCenter + timeCols[i + 1].xCenter) / 2;
    }

    const avgDayHeight = dayBands.length > 1
      ? (dayBands[dayBands.length - 1].y - dayBands[0].y) / (dayBands.length - 1)
      : imgH * 0.14;
    const gridBottomY = Math.min(imgH, dayBands[dayBands.length - 1].y + avgDayHeight);

    // 3. Parse Subject Legend below the grid
    const legendMap = {};
    const legendWords = words.filter(w => w.bbox.y0 >= gridBottomY - 20);
    const legendLines = [];
    legendWords.forEach(w => {
      const cy = (w.bbox.y0 + w.bbox.y1) / 2;
      let line = legendLines.find(l => Math.abs(l.y - cy) < 14);
      if (!line) { line = { y: cy, words: [] }; legendLines.push(line); }
      line.words.push(w);
    });
    legendLines.forEach(l => {
      l.words.sort((a, b) => a.bbox.x0 - b.bbox.x0);
      const textLine = l.words.map(w => w.text).join(' ');
      const codeMatch = textLine.match(/\b([A-Z]{2,5}\d{3})\b\s+(.+?)(?:\s+\d-\d-\d|$)/);
      if (codeMatch) {
        legendMap[codeMatch[1]] = codeMatch[2].replace(/[|]+/g, '').trim();
      }
    });

    // Detect global branch prefix & whether 2 sections exist
    let branchPrefix = 'SEC';
    let hasSectionB = false;
    words.filter(w => w.bbox.x0 < imgW * 0.14 && w.bbox.y0 >= dayBands[0].y0 && w.bbox.y1 <= gridBottomY).forEach(w => {
      const cleaned = w.text.toUpperCase().replace(/[^A-Z0-9-]/g, '');
      const m = cleaned.match(/^([A-Z]{2,5})-([AB8])$/);
      if (m) {
        branchPrefix = m[1];
        if (m[2] === 'B' || m[2] === '8') hasSectionB = true;
      }
      if (/^[456]$/.test(cleaned)) hasSectionB = true;
    });

    // 4. Crop & OCR each Day Band individually for high-accuracy cell recognition
    const entries = [];
    for (let dIdx = 0; dIdx < dayBands.length; dIdx++) {
      const pct = Math.round(50 + ((dIdx + 1) / dayBands.length) * 48);
      onProgress(pct, `Scanning ${dayBands[dIdx].day}...`);

      const yStart = Math.max(0, dayBands[dIdx].y1 - 4);
      const yEnd = dIdx < dayBands.length - 1 ? dayBands[dIdx + 1].y0 : gridBottomY;
      const bandH = Math.max(20, yEnd - yStart);

      const dayCropUrl = cropCanvasRegion(processed.canvas, 0, yStart, imgW, bandH, 1.6);
      const dayRes = await Tesseract.recognize(dayCropUrl, 'eng');
      const dayWords = (dayRes.data && dayRes.data.words && dayRes.data.words.length > 0)
        ? dayRes.data.words.map(w => ({
            text: w.text,
            bbox: {
              x0: w.bbox.x0 / 1.6,
              y0: yStart + w.bbox.y0 / 1.6,
              x1: w.bbox.x1 / 1.6,
              y1: yStart + w.bbox.y1 / 1.6,
            }
          }))
        : words.filter(w => w.bbox.y0 >= yStart && w.bbox.y1 <= yEnd);

      let aLabelY = null;
      let bLabelY = null;
      let labelAName = `${branchPrefix}-A`;
      let labelBName = `${branchPrefix}-B`;

      dayWords.filter(w => w.bbox.x0 < imgW * 0.14).forEach(w => {
        const cleaned = w.text.toUpperCase().replace(/[^A-Z0-9-]/g, '');
        const m = cleaned.match(/^([A-Z]{2,5})-([AB8])$/);
        if (m) {
          const cy = (w.bbox.y0 + w.bbox.y1) / 2;
          if (m[2] === 'A') { aLabelY = cy; labelAName = `${m[1]}-A`; }
          if (m[2] === 'B' || m[2] === '8') { bLabelY = cy; labelBName = `${m[1]}-B`; hasSectionB = true; }
        }
      });

      const yMid = (aLabelY !== null && bLabelY !== null)
        ? (aLabelY + bLabelY) / 2
        : (yStart + yEnd) / 2;

      const subBands = hasSectionB
        ? [
            { secLetter: 'A', subsection: labelAName, yMin: yStart, yMax: yMid },
            { secLetter: 'B', subsection: labelBName, yMin: yMid, yMax: yEnd },
          ]
        : [
            { secLetter: 'A', subsection: labelAName, yMin: yStart, yMax: yEnd },
          ];

      subBands.forEach(sb => {
        const bandWords = dayWords.filter(w => {
          const cy = (w.bbox.y0 + w.bbox.y1) / 2;
          return cy >= sb.yMin && cy <= sb.yMax;
        });

        const secEntries = [];
        bandWords.forEach(w => {
          const rawCode = w.text.toUpperCase().replace(/[^A-Z0-9-/]/g, '');
          const codeMatch = rawCode.match(/^([A-Z]{2,5}[0-9IL]{3})(?:-?([LPT]))?/);
          if (!codeMatch) return;

          const basePrefix = codeMatch[1].slice(0, -3);
          const baseDigits = codeMatch[1].slice(-3).replace(/[IL]/g, '1');
          if (!/^\d{3}$/.test(baseDigits)) return;
          const baseCode = basePrefix + baseDigits;

          const suffix = codeMatch[2] || 'L';
          const type = suffix === 'P' ? 'Lab' : suffix === 'T' ? 'Tutorial' : 'Lecture';
          const wx = (w.bbox.x0 + w.bbox.x1) / 2;
          const wy = (w.bbox.y0 + w.bbox.y1) / 2;

          const col = timeCols.find(c => wx >= c.xMin && wx <= c.xMax) ||
            timeCols.reduce((best, c) => Math.abs(c.xCenter - wx) < Math.abs(best.xCenter - wx) ? c : best, timeCols[0]);

          let room = '';
          const nearbyRooms = bandWords.filter(rw => {
            const rx = (rw.bbox.x0 + rw.bbox.x1) / 2;
            const ry = (rw.bbox.y0 + rw.bbox.y1) / 2;
            return Math.abs(rx - wx) < imgW * 0.08 && ry > wy && ry - wy < 55;
          });
          for (const rw of nearbyRooms) {
            const rt = rw.text.toUpperCase().replace(/[^A-Z0-9-]/g, '');
            if (/^(?:[ELAC]\d{1,3}|AU-[IVX]+|LH-?\d+|CR-?\d+)$/.test(rt)) {
              room = rt;
              break;
            }
          }

          const fullName = legendMap[baseCode] ? `${legendMap[baseCode]} (${baseCode})` : baseCode;
          const relY = (sb.yMax > sb.yMin) ? (wy - sb.yMin) / (sb.yMax - sb.yMin) : 0.5;
          const singleSub = sb.secLetter === 'A'
            ? (relY < 0.34 ? 'A1' : relY < 0.67 ? 'A2' : 'A3')
            : (relY < 0.34 ? 'B4' : relY < 0.67 ? 'B5' : 'B6');
          const subjectLabel = `${fullName} [${sb.subsection}]`;

          if (!secEntries.some(e => e.startTime === col.startTime && e.subject === subjectLabel && Math.abs(e._wy - wy) < 20)) {
            secEntries.push({
              day: dayBands[dIdx].day,
              startTime: col.startTime,
              endTime: col.endTime,
              subject: subjectLabel,
              room,
              type,
              section: sb.secLetter,
              subgroup: singleSub,
              subgroups: sb.secLetter === 'A' ? ['A1', 'A2', 'A3'] : ['B4', 'B5', 'B6'],
              subsection: sb.subsection,
              _wy: wy,
            });
          }
        });

        const byCol = {};
        secEntries.forEach(e => { (byCol[e.startTime] = byCol[e.startTime] || []).push(e); });
        Object.values(byCol).forEach(list => {
          if (list.length > 1) {
            list.forEach(e => { e.subgroups = [e.subgroup]; });
          }
        });

        secEntries.forEach(e => { delete e._wy; entries.push(e); });
      });
    }

    return entries;
  }

  function normalizeTime24(timeStr, ampm) {
    const m = timeStr.match(/(\d{1,2})[:.](\d{2})/);
    if (!m) return '09:00';
    let h = parseInt(m[1], 10);
    const min = m[2];
    if (ampm) {
      const mod = ampm.toUpperCase();
      if (mod === 'PM' && h < 12) h += 12;
      if (mod === 'AM' && h === 12) h = 0;
    } else if (h >= 1 && h <= 7) {
      // College classes 1-7 without AM/PM are typically afternoon (13:00-19:00)
      h += 12;
    }
    return `${String(h).padStart(2, '0')}:${min}`;
  }

  function addOneHour(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function parseTimetableText(text) {
    const dayMap = {
      mon: 'Monday', monday: 'Monday',
      tue: 'Tuesday', tues: 'Tuesday', tuesday: 'Tuesday',
      wed: 'Wednesday', wednesday: 'Wednesday',
      thu: 'Thursday', thur: 'Thursday', thurs: 'Thursday', thursday: 'Thursday',
      fri: 'Friday', friday: 'Friday',
      sat: 'Saturday', saturday: 'Saturday',
    };
    const entries = [];
    let currentDay = 'Monday';
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    lines.forEach(line => {
      const dayMatch = line.match(/\b(monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\b/i);
      if (dayMatch) {
        currentDay = dayMap[dayMatch[1].toLowerCase()] || currentDay;
      }

      // Match time range e.g. 09:00 - 10:00 or 9.30 AM to 10.30 AM
      const rangeRegex = /(\d{1,2}[:.]\d{2})\s*(AM|PM)?\s*(?:-|–|to)\s*(\d{1,2}[:.]\d{2})\s*(AM|PM)?/i;
      const singleRegex = /(\d{1,2}[:.]\d{2})\s*(AM|PM)?/i;
      const rangeMatch = line.match(rangeRegex);
      const singleMatch = !rangeMatch ? line.match(singleRegex) : null;

      if (rangeMatch || singleMatch) {
        let startTime, endTime, cleaned = line;
        if (rangeMatch) {
          startTime = normalizeTime24(rangeMatch[1], rangeMatch[2] || rangeMatch[4]);
          endTime = normalizeTime24(rangeMatch[3], rangeMatch[4]);
          cleaned = cleaned.replace(rangeMatch[0], ' ');
        } else {
          startTime = normalizeTime24(singleMatch[1], singleMatch[2]);
          endTime = addOneHour(startTime);
          cleaned = cleaned.replace(singleMatch[0], ' ');
        }

        if (dayMatch) cleaned = cleaned.replace(dayMatch[0], ' ');

        // Extract room if mentioned
        let room = '';
        const roomMatch = cleaned.match(/\b(?:room|rm|lh|cr|lab)\s*[-:]?\s*([a-z0-9-]+)\b/i);
        if (roomMatch) {
          room = roomMatch[0].trim();
        }

        // Detect type
        let type = 'Lecture';
        if (/\blab\b/i.test(cleaned)) type = 'Lab';
        else if (/\btut(?:orial)?\b/i.test(cleaned)) type = 'Tutorial';

        const subject = cleaned.replace(/[|•_,]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (subject.length >= 2) {
          entries.push({ day: currentDay, startTime, endTime, subject, room, type });
        }
      }
    });

    return entries;
  }

  function createOcrRow(entry = { day: 'Monday', startTime: '09:00', endTime: '10:00', subject: '', room: '', type: 'Lecture' }) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <select class="ocr-day">
          ${DAYS.map(d => `<option value="${d}" ${d === entry.day ? 'selected' : ''}>${d.slice(0, 3)}</option>`).join('')}
        </select>
      </td>
      <td><input type="time" class="ocr-start" value="${entry.startTime}"></td>
      <td><input type="time" class="ocr-end" value="${entry.endTime}"></td>
      <td><input type="text" class="ocr-subject" value="${escHtml(entry.subject)}" placeholder="Subject"></td>
      <td><input type="text" class="ocr-room" value="${escHtml(entry.room || '')}" placeholder="Room"></td>
      <td>
        <select class="ocr-type">
          <option value="Lecture" ${entry.type === 'Lecture' ? 'selected' : ''}>Lecture</option>
          <option value="Lab" ${entry.type === 'Lab' ? 'selected' : ''}>Lab</option>
          <option value="Tutorial" ${entry.type === 'Tutorial' ? 'selected' : ''}>Tutorial</option>
        </select>
      </td>
      <td><button type="button" class="btn-icon" onclick="this.closest('tr').remove()">✕</button></td>
    `;
    return tr;
  }

  function renderOcrRows(entries) {
    const tbody = document.getElementById('ocr-parsed-body');
    tbody.innerHTML = '';
    if (entries.length === 0) {
      tbody.appendChild(createOcrRow());
    } else {
      entries.forEach(e => tbody.appendChild(createOcrRow(e)));
    }
  }

  document.getElementById('ocr-add-row-btn').addEventListener('click', () => {
    document.getElementById('ocr-parsed-body').appendChild(createOcrRow());
  });

  document.getElementById('ocr-save-btn').addEventListener('click', () => {
    const rows = document.querySelectorAll('#ocr-parsed-body tr');
    const entries = getTimetable();
    const syncSubjects = document.getElementById('ocr-sync-subjects').checked;
    const subjects = getSubjects();
    let addedCount = 0;

    rows.forEach(tr => {
      const subject = tr.querySelector('.ocr-subject').value.trim();
      if (!subject) return;
      entries.push({
        id: uid(),
        day: tr.querySelector('.ocr-day').value,
        startTime: tr.querySelector('.ocr-start').value,
        endTime: tr.querySelector('.ocr-end').value,
        subject,
        room: tr.querySelector('.ocr-room').value.trim(),
        type: tr.querySelector('.ocr-type').value,
      });
      addedCount++;

      if (syncSubjects && !subjects.find(s => s.name.toLowerCase() === subject.toLowerCase())) {
        subjects.push({
          id: uid(),
          name: subject,
          attended: 0,
          total: 0,
          color: '#2d6a4f',
        });
      }
    });

    if (addedCount === 0) {
      toast('Please enter at least one subject name', 'error');
      return;
    }

    saveTimetable(entries);
    if (syncSubjects) saveSubjects(subjects);
    closeModal('timetable-photo-modal');
    renderTimetable();
    renderSubjects();
    updateDashboard();
    toast(`Added ${addedCount} class${addedCount > 1 ? 'es' : ''} to your timetable!`);
  });

  // ========================================
  // ===== REFERRAL FRIENDS & PROXY HUB =====
  // ========================================
  function getFriends() { return load(KEYS.friends); }
  function saveFriends(data) { save(KEYS.friends, data); }
  function getProxies() { return load(KEYS.proxies); }
  function saveProxies(data) { save(KEYS.proxies, data); }

  function getMyReferralCode() {
    let code = loadVal(KEYS.referralCode);
    if (!code) {
      const profile = getProfile();
      const prefix = profile && profile.name
        ? profile.name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X')
        : 'USER';
      const num = Math.floor(1000 + Math.random() * 9000);
      code = `CH-${prefix}-${num}`;
      saveVal(KEYS.referralCode, code);
    }
    return code;
  }

  let currentProxyFilter = 'all';

  const copyRefBtn = document.getElementById('copy-referral-btn');
  if (copyRefBtn) {
    copyRefBtn.addEventListener('click', () => {
      const code = getMyReferralCode();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      toast(`Referral code ${code} copied!`);
    });
  }

  function openFriendModal(editId = null) {
    document.getElementById('friend-form').reset();
    document.getElementById('friend-edit-id').value = editId || '';
    if (editId) {
      const f = getFriends().find(x => x.id === editId);
      if (!f) return;
      document.getElementById('friend-modal-title').textContent = 'Edit Friend';
      document.getElementById('friend-name').value = f.name || '';
      document.getElementById('friend-branch').value = f.branch || 'CSE';
      document.getElementById('friend-year').value = f.year || '1st Year';
      document.getElementById('friend-subsection').value = f.subsection || '';
      document.getElementById('friend-referral-code').value = f.code || '';
    } else {
      document.getElementById('friend-modal-title').textContent = 'Add Friend';
    }
    openModal('friend-modal');
  }

  const addFriendBtnEl = document.getElementById('add-friend-btn');
  if (addFriendBtnEl) addFriendBtnEl.addEventListener('click', () => openFriendModal(null));
  document.getElementById('social-add-friend-btn').addEventListener('click', () => openFriendModal(null));
  window.editFriend = function(id) { openFriendModal(id); };

  document.getElementById('friend-form').addEventListener('submit', e => {
    e.preventDefault();
    const editId = document.getElementById('friend-edit-id').value;
    const name = document.getElementById('friend-name').value.trim();
    const branch = document.getElementById('friend-branch').value;
    const year = document.getElementById('friend-year').value;
    const subsection = document.getElementById('friend-subsection').value.trim();
    let code = document.getElementById('friend-referral-code').value.trim().toUpperCase();
    if (!name) return;

    if (!code) {
      const prefix = name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
      code = `CH-${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const friends = getFriends();
    if (friends.some(f => f.code === code && f.id !== editId)) {
      toast('Friend with this referral code is already added!', 'error');
      return;
    }

    if (editId) {
      const idx = friends.findIndex(f => f.id === editId);
      if (idx !== -1) {
        friends[idx] = { ...friends[idx], code, name, branch, year, subsection };
      }
      toast(`${name} updated!`);
    } else {
      friends.unshift({ id: uid(), code, name, branch, year, subsection });
      toast(`${name} added to your friends!`);
    }

    saveFriends(friends);
    closeModal('friend-modal');
    renderProxyHub();
    renderSocialPage();
  });

  document.getElementById('add-proxy-btn').addEventListener('click', () => {
    const friends = getFriends();
    if (friends.length === 0) {
      toast('Add a friend via referral first!', 'info');
      document.getElementById('friend-form').reset();
      openModal('friend-modal');
      return;
    }
    document.getElementById('proxy-form').reset();
    document.getElementById('proxy-date').valueAsDate = new Date();
    document.querySelectorAll('.proxy-dir-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.proxy-dir-btn[data-dir="for_friend"]').classList.add('active');
    document.getElementById('proxy-direction').value = 'for_friend';

    const select = document.getElementById('proxy-friend');
    select.innerHTML = '<option value="">Select a friend</option>' +
      friends.map(f => `<option value="${f.id}">${escHtml(f.name)} (${escHtml(f.code)})</option>`).join('');
    openModal('proxy-modal');
  });

  document.querySelectorAll('.proxy-dir-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.proxy-dir-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('proxy-direction').value = btn.dataset.dir;
    });
  });

  document.getElementById('proxy-form').addEventListener('submit', e => {
    e.preventDefault();
    const friendId = document.getElementById('proxy-friend').value;
    const friend = getFriends().find(f => f.id === friendId);
    if (!friend) { toast('Please select a friend', 'error'); return; }

    const proxies = getProxies();
    proxies.unshift({
      id: uid(),
      friendId: friend.id,
      friendName: friend.name,
      direction: document.getElementById('proxy-direction').value,
      subject: document.getElementById('proxy-subject').value.trim(),
      date: document.getElementById('proxy-date').value,
      note: document.getElementById('proxy-note').value.trim(),
      settled: false,
    });
    saveProxies(proxies);
    closeModal('proxy-modal');
    renderProxyHub();
    toast('Proxy attendance logged!');
  });

  document.querySelectorAll('.proxy-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.proxy-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentProxyFilter = btn.dataset.pfilter;
      renderProxyHub();
    });
  });

  window.toggleProxySettled = function(id) {
    const proxies = getProxies();
    const p = proxies.find(x => x.id === id);
    if (!p) return;
    p.settled = !p.settled;
    saveProxies(proxies);
    renderProxyHub();
    toast(p.settled ? 'Proxy marked as settled ✓' : 'Proxy marked as pending');
  };

  window.deleteProxy = function(id) {
    saveProxies(getProxies().filter(p => p.id !== id));
    renderProxyHub();
    toast('Proxy entry removed');
  };

  window.deleteFriend = function(id) {
    if (!confirm('Remove this friend?')) return;
    saveFriends(getFriends().filter(f => f.id !== id));
    renderProxyHub();
    renderSocialPage();
    toast('Friend removed');
  };

  function renderProxyHub() {
    const refEl = document.getElementById('my-referral-code');
    if (refEl) refEl.textContent = getMyReferralCode();
    const friends = getFriends();
    const proxies = getProxies();

    document.getElementById('proxy-friends-count').textContent = friends.length;
    document.getElementById('proxy-total-count').textContent = proxies.length;

    const friendsEl = document.getElementById('friends-list');
    if (friends.length === 0) {
      friendsEl.innerHTML = '<p class="empty-state">No friends added yet. Share or enter a referral code!</p>';
    } else {
      friendsEl.innerHTML = friends.map(f => {
        let balance = 0;
        proxies.filter(p => p.friendId === f.id && !p.settled).forEach(p => {
          balance += p.direction === 'for_friend' ? 1 : -1;
        });
        const balClass = balance > 0 ? 'pos' : balance < 0 ? 'neg' : 'even';
        const balText = balance > 0 ? `+${balance} owed to you` : balance < 0 ? `${balance} you owe` : 'Even';
        return `
          <div class="friend-item">
            <div class="friend-info">
              <h4>${escHtml(f.name)}</h4>
              <p>${escHtml(f.code)}${f.branch ? ' • ' + escHtml(f.branch) : ''}</p>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="proxy-balance-badge ${balClass}">${balText}</span>
              <button class="btn-icon" onclick="deleteFriend('${f.id}')" title="Remove friend">🗑️</button>
            </div>
          </div>`;
      }).join('');
    }

    let filtered = proxies;
    if (currentProxyFilter !== 'all') {
      filtered = proxies.filter(p => p.direction === currentProxyFilter);
    }

    const logEl = document.getElementById('proxy-log-list');
    if (filtered.length === 0) {
      logEl.innerHTML = '<p class="empty-state">No proxy attendance logged yet</p>';
    } else {
      logEl.innerHTML = filtered.map(p => {
        const dirLabel = p.direction === 'for_friend' ? `You → ${escHtml(p.friendName)}` : `${escHtml(p.friendName)} → You`;
        const dateStr = p.date ? new Date(p.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
        return `
          <div class="proxy-log-item">
            <div class="proxy-log-info">
              <h4><span class="proxy-dir-tag ${p.direction}">${dirLabel}</span> ${escHtml(p.subject)}</h4>
              <p>${dateStr}${p.note ? ' • ' + escHtml(p.note) : ''}</p>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <button class="proxy-status-btn ${p.settled ? 'settled' : 'pending'}" onclick="toggleProxySettled('${p.id}')">
                ${p.settled ? '✓ Settled' : 'Pending'}
              </button>
              <button class="btn-icon" onclick="deleteProxy('${p.id}')" title="Delete">🗑️</button>
            </div>
          </div>`;
      }).join('');
    }
  }

  // ========================================
  // ===== EATING OUT & EXPENSE SPLIT =====
  // ========================================
  function getEatoutGroups() { return load(KEYS.eatoutGroups); }
  function saveEatoutGroups(data) { save(KEYS.eatoutGroups, data); }

  let tempExtraMembers = [];

  function renderExtraMembersTags() {
    const el = document.getElementById('eatout-extra-members-list');
    el.innerHTML = tempExtraMembers.map((m, idx) => `
      <span class="extra-member-tag">
        ${escHtml(m)}
        <button type="button" class="btn-icon" style="padding:0 2px; font-size:12px;" onclick="removeExtraGroupMember(${idx})">✕</button>
      </span>`).join('');
  }

  window.removeExtraGroupMember = function(idx) {
    tempExtraMembers.splice(idx, 1);
    renderExtraMembersTags();
  };

  function openEatoutGroupModal(editGroupId = null) {
    document.getElementById('eatout-group-form').reset();
    document.getElementById('eatout-group-edit-id').value = editGroupId || '';
    document.getElementById('eatout-group-date').valueAsDate = new Date();
    const profile = getProfile();
    document.getElementById('eatout-group-creator').value = (profile && profile.name) ? profile.name : 'You';
    tempExtraMembers = [];

    const friends = getFriends();
    const existingGroup = editGroupId ? getEatoutGroups().find(g => g.id === editGroupId) : null;
    if (existingGroup) {
      document.getElementById('eatout-group-modal-title').textContent = 'Edit Eating Out Group';
      document.getElementById('eatout-group-name').value = existingGroup.name;
      document.getElementById('eatout-group-place').value = existingGroup.place || '';
      document.getElementById('eatout-group-date').value = existingGroup.date || '';
      document.getElementById('eatout-group-creator').value = existingGroup.creator || 'You';
      const friendNames = friends.map(f => f.name);
      tempExtraMembers = existingGroup.members.filter(m => m !== existingGroup.creator && !friendNames.includes(m));
    } else {
      document.getElementById('eatout-group-modal-title').textContent = 'Create Eating Out Group';
    }

    const inviteBox = document.getElementById('eatout-invite-friends');
    if (friends.length === 0) {
      inviteBox.innerHTML = '<p class="empty-state" style="padding:6px; grid-column:1/-1;">No friends added yet — add friends on the Social page or invite a guest below</p>';
    } else {
      inviteBox.innerHTML = friends.map(f => {
        const isSelected = existingGroup && existingGroup.members.includes(f.name);
        const initials = (f.name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
        const avatarHtml = f.photoDataUrl ? `<img src="${f.photoDataUrl}" alt="${escHtml(f.name)}">` : escHtml(initials);
        const subText = f.username ? `@${f.username}` : (f.branch || 'Friend');
        return `
          <label class="invite-friend-card ${isSelected ? 'selected' : ''}">
            <input type="checkbox" class="eatout-friend-cb" value="${escHtml(f.name)}" ${isSelected ? 'checked' : ''}>
            <div class="invite-friend-avatar">${avatarHtml}</div>
            <div class="invite-friend-meta">
              <strong>${escHtml(f.name)}</strong>
              <span>${escHtml(subText)}</span>
            </div>
            <span class="invite-check-badge">${isSelected ? '✓' : '+'}</span>
          </label>`;
      }).join('');

      inviteBox.querySelectorAll('.eatout-friend-cb').forEach(cb => {
        cb.addEventListener('change', function() {
          const card = this.closest('.invite-friend-card');
          card.classList.toggle('selected', this.checked);
          card.querySelector('.invite-check-badge').textContent = this.checked ? '✓' : '+';
        });
      });
    }
    renderExtraMembersTags();
    openModal('eatout-group-modal');
  }

  document.getElementById('create-eatout-group-btn').addEventListener('click', () => openEatoutGroupModal(null));
  window.editEatoutGroup = function(id) { openEatoutGroupModal(id); };

  document.getElementById('eatout-add-member-btn').addEventListener('click', () => {
    const input = document.getElementById('eatout-extra-member');
    const val = input.value.trim();
    if (!val) return;
    // Check if matches a friend's referral code
    const byCode = getFriends().find(f => f.code.toUpperCase() === val.toUpperCase());
    const nameToAdd = byCode ? byCode.name : val;
    if (!tempExtraMembers.includes(nameToAdd)) {
      tempExtraMembers.push(nameToAdd);
      renderExtraMembersTags();
    }
    input.value = '';
  });

  document.getElementById('eatout-group-form').addEventListener('submit', e => {
    e.preventDefault();
    const editId = document.getElementById('eatout-group-edit-id').value;
    const creator = document.getElementById('eatout-group-creator').value.trim() || 'You';
    const checkedFriends = Array.from(document.querySelectorAll('.eatout-friend-cb:checked')).map(cb => cb.value);
    const members = [...new Set([creator, ...checkedFriends, ...tempExtraMembers])];

    const groups = getEatoutGroups();
    if (editId) {
      const idx = groups.findIndex(g => g.id === editId);
      if (idx !== -1) {
        groups[idx] = {
          ...groups[idx],
          name: document.getElementById('eatout-group-name').value.trim(),
          place: document.getElementById('eatout-group-place').value.trim(),
          date: document.getElementById('eatout-group-date').value,
          creator,
          members,
        };
      }
      toast('Group updated!');
    } else {
      groups.unshift({
        id: uid(),
        name: document.getElementById('eatout-group-name').value.trim(),
        place: document.getElementById('eatout-group-place').value.trim(),
        date: document.getElementById('eatout-group-date').value,
        creator,
        members,
        expenses: [],
      });
      toast('Eating out group created!');
    }

    saveEatoutGroups(groups);
    syncEatoutExpenses();
    closeModal('eatout-group-modal');
    renderEatoutGroups();
  });

  window.deleteEatoutGroup = function(id) {
    if (!confirm('Delete this eating out group?')) return;
    saveEatoutGroups(getEatoutGroups().filter(g => g.id !== id));
    syncEatoutExpenses();
    renderEatoutGroups();
    toast('Group deleted');
  };

  // Split Modal Logic
  function recalcSplitRows() {
    const mode = document.getElementById('split-mode').value;
    const total = parseFloat(document.getElementById('split-total').value) || 0;
    const rows = Array.from(document.querySelectorAll('#split-members-rows .split-member-row'));
    const checkedRows = rows.filter(r => r.querySelector('.split-cb').checked);

    if (mode === 'equal') {
      const share = checkedRows.length > 0 ? +(total / checkedRows.length).toFixed(2) : 0;
      rows.forEach(r => {
        const amtInput = r.querySelector('.split-amt');
        const isChecked = r.querySelector('.split-cb').checked;
        amtInput.value = isChecked ? share : 0;
        amtInput.disabled = true;
      });
    } else {
      rows.forEach(r => {
        const amtInput = r.querySelector('.split-amt');
        const isChecked = r.querySelector('.split-cb').checked;
        amtInput.disabled = !isChecked;
        if (!isChecked) amtInput.value = 0;
      });
    }

    let sum = 0;
    checkedRows.forEach(r => { sum += parseFloat(r.querySelector('.split-amt').value) || 0; });
    sum = +sum.toFixed(2);
    const indicator = document.getElementById('split-balance-indicator');
    indicator.textContent = `Matched: ₹${sum} / ₹${total}`;
    const isOk = Math.abs(sum - total) < 0.5 || mode === 'equal';
    indicator.className = `split-indicator ${isOk ? 'ok' : 'mismatch'}`;
  }

  window.openSplitModal = function(groupId, expenseId = null) {
    const group = getEatoutGroups().find(g => g.id === groupId);
    if (!group) return;

    document.getElementById('eatout-split-form').reset();
    document.getElementById('split-group-id').value = groupId;
    document.getElementById('split-expense-edit-id').value = expenseId || '';

    const paidBySelect = document.getElementById('split-paid-by');
    paidBySelect.innerHTML = group.members.map(m => `<option value="${escHtml(m)}">${escHtml(m)}</option>`).join('');

    const existingExp = expenseId ? group.expenses.find(e => e.id === expenseId) : null;
    const mode = existingExp ? existingExp.mode : 'equal';
    document.getElementById('split-mode').value = mode;
    document.querySelectorAll('.split-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));

    if (existingExp) {
      document.getElementById('eatout-split-modal-title').textContent = 'Edit Expense Split';
      document.getElementById('split-desc').value = existingExp.description;
      document.getElementById('split-total').value = existingExp.total;
      paidBySelect.value = existingExp.paidBy;
    } else {
      document.getElementById('eatout-split-modal-title').textContent = 'Add & Split Expense';
      paidBySelect.value = group.creator || group.members[0];
    }

    const rowsBox = document.getElementById('split-members-rows');
    rowsBox.innerHTML = group.members.map(m => {
      const shareObj = existingExp ? existingExp.shares.find(s => s.member === m) : null;
      const isChecked = existingExp ? !!shareObj : true;
      const amt = shareObj ? shareObj.amount : 0;
      return `
        <div class="split-member-row">
          <label>
            <input type="checkbox" class="split-cb" data-member="${escHtml(m)}" ${isChecked ? 'checked' : ''}>
            ${escHtml(m)}
          </label>
          <input type="number" class="split-amt" min="0" step="0.01" value="${amt}">
        </div>`;
    }).join('');

    rowsBox.querySelectorAll('.split-cb').forEach(cb => cb.addEventListener('change', recalcSplitRows));
    rowsBox.querySelectorAll('.split-amt').forEach(inp => inp.addEventListener('input', recalcSplitRows));

    recalcSplitRows();
    openModal('eatout-split-modal');
  };

  document.getElementById('split-total').addEventListener('input', recalcSplitRows);
  document.querySelectorAll('.split-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.split-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('split-mode').value = btn.dataset.mode;
      recalcSplitRows();
    });
  });

  document.getElementById('eatout-split-form').addEventListener('submit', e => {
    e.preventDefault();
    const groupId = document.getElementById('split-group-id').value;
    const editExpId = document.getElementById('split-expense-edit-id').value;
    const groups = getEatoutGroups();
    const group = groups.find(g => g.id === groupId);
    if (!group) return;

    const description = document.getElementById('split-desc').value.trim();
    const total = parseFloat(document.getElementById('split-total').value) || 0;
    const paidBy = document.getElementById('split-paid-by').value;
    const mode = document.getElementById('split-mode').value;

    const shares = [];
    const existingExp = editExpId ? group.expenses.find(ex => ex.id === editExpId) : null;
    document.querySelectorAll('#split-members-rows .split-member-row').forEach(r => {
      if (!r.querySelector('.split-cb').checked) return;
      const member = r.querySelector('.split-cb').dataset.member;
      const amount = +(parseFloat(r.querySelector('.split-amt').value) || 0).toFixed(2);
      const prevShare = existingExp ? existingExp.shares.find(s => s.member === member) : null;
      shares.push({
        member,
        amount,
        paid: prevShare ? prevShare.paid : (member === paidBy),
      });
    });

    if (shares.length === 0) {
      toast('Select at least one person to split with', 'error');
      return;
    }

    if (editExpId) {
      const idx = group.expenses.findIndex(ex => ex.id === editExpId);
      if (idx !== -1) {
        group.expenses[idx] = { ...group.expenses[idx], description, total, paidBy, mode, shares };
      }
      toast('Split updated!');
    } else {
      group.expenses.unshift({ id: uid(), description, total, paidBy, mode, shares });
      toast('Expense split added!');
    }

    saveEatoutGroups(groups);
    syncEatoutExpenses();
    closeModal('eatout-split-modal');
    renderEatoutGroups();
  });

  window.toggleEatoutSharePaid = function(groupId, expId, memberName) {
    const groups = getEatoutGroups();
    const group = groups.find(g => g.id === groupId);
    if (!group) return;
    const exp = group.expenses.find(e => e.id === expId);
    if (!exp) return;
    const share = exp.shares.find(s => s.member === decodeURIComponent(memberName));
    if (!share) return;
    share.paid = !share.paid;
    saveEatoutGroups(groups);
    syncEatoutExpenses();
    renderEatoutGroups();
  };

  function syncEatoutExpenses() {
    const groups = getEatoutGroups();
    const profile = getProfile();
    const myName = (profile && profile.name) ? profile.name : 'You';
    const todayStr = getTodayDateStr();

    // Build per-member expense list for every person in every group
    const memberMap = {};
    groups.forEach(g => {
      const dateVal = g.date || todayStr;
      g.expenses.forEach(ex => {
        ex.shares.forEach(s => {
          if (s.amount <= 0) return;
          if (!memberMap[s.member]) memberMap[s.member] = [];
          memberMap[s.member].push({
            id: `eatout_${g.id}_${ex.id}_${s.member}`,
            type: 'expense',
            amount: s.amount,
            category: 'Food',
            description: `🍕 ${g.name}: ${ex.description} (${s.paid ? 'Paid' : 'Split'})`,
            date: dateVal,
            eatoutSync: true,
          });
        });
      });
    });

    saveMemberExpensesMap(memberMap);

    // Sync active user's shares into main Expenses tab (preserving manual transactions)
    const manualExpenses = getExpenses().filter(e => !e.eatoutSync);
    const mySynced = [];
    Object.entries(memberMap).forEach(([member, list]) => {
      if (member.toLowerCase() === myName.toLowerCase() || member === 'You') {
        mySynced.push(...list);
      }
    });
    saveExpenses([...mySynced, ...manualExpenses]);
    renderExpenses(document.getElementById('expense-month-filter').value);
    updateDashboard();
  }

  document.getElementById('eatout-view-as').addEventListener('change', renderEatoutGroups);

  function renderEatoutGroups() {
    const allGroups = getEatoutGroups();
    const profile = getProfile();
    const myName = (profile && profile.name) ? profile.name : 'You';
    const viewSelect = document.getElementById('eatout-view-as');
    const allMembers = [...new Set([myName, ...allGroups.flatMap(g => g.members || [])])];
    const currentView = viewSelect.value && allMembers.includes(viewSelect.value) ? viewSelect.value : myName;

    viewSelect.innerHTML = allMembers.map(m =>
      `<option value="${escHtml(m)}" ${m === currentView ? 'selected' : ''}>Viewing as: ${escHtml(m)}${m.toLowerCase() === myName.toLowerCase() ? ' (You)' : ''}</option>`
    ).join('');

    const groups = allGroups.filter(g => g.members.some(m => m.toLowerCase() === currentView.toLowerCase()));
    const container = document.getElementById('eatout-groups-container');

    if (groups.length === 0) {
      container.innerHTML = `<div class="empty-state-large"><span class="empty-icon">🍕</span><p>No eating out groups for ${escHtml(currentView)}</p><p class="empty-hint">Click "Create Group" to invite friends and split bills</p></div>`;
      return;
    }

    container.innerHTML = groups.map(g => {
      const dateStr = g.date ? new Date(g.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
      const groupTotal = g.expenses.reduce((sum, e) => sum + e.total, 0);
      const isHost = g.creator.toLowerCase() === currentView.toLowerCase();

      const expensesHtml = g.expenses.length === 0
        ? '<p class="empty-state" style="padding:10px;">No bills added yet</p>'
        : g.expenses.map(ex => `
          <div class="eatout-expense-box">
            <div class="eatout-expense-head">
              <div>
                <strong>${escHtml(ex.description)}</strong> — <strong>₹${ex.total.toLocaleString('en-IN')}</strong>
                <div style="font-size:11px; color:var(--text-secondary);">Paid by ${escHtml(ex.paidBy)} • <span class="split-mode-pill">${ex.mode === 'equal' ? 'Equal' : 'Partial'}</span> • <span style="color:var(--success); font-weight:700;">Synced to Expenses ✓</span></div>
              </div>
              ${isHost ? `<button class="btn btn-secondary btn-sm" onclick="openSplitModal('${g.id}', '${ex.id}')">✏️ Edit Split</button>` : ''}
            </div>
            ${ex.shares.map(s => `
              <div class="eatout-share-row">
                <span>${escHtml(s.member)}${s.member.toLowerCase() === currentView.toLowerCase() ? ' <strong>(Viewing)</strong>' : ''}</span>
                <div style="display:flex; align-items:center; gap:8px;">
                  <strong>₹${s.amount.toLocaleString('en-IN')}</strong>
                  <button class="share-paid-btn ${s.paid ? 'paid' : 'unpaid'}" onclick="toggleEatoutSharePaid('${g.id}', '${ex.id}', '${encodeURIComponent(s.member)}')">
                    ${s.paid ? 'Paid ✓' : 'Unpaid'}
                  </button>
                </div>
              </div>`).join('')}
          </div>`).join('');

      return `
        <div class="eatout-group-card">
          <div class="eatout-group-header">
            <div>
              <h3>${escHtml(g.name)}</h3>
              <div class="eatout-group-meta">${g.place ? '📍 ' + escHtml(g.place) + ' • ' : ''}${dateStr} • Total: ₹${groupTotal.toLocaleString('en-IN')}</div>
              <span class="creator-tag">${isHost ? `👑 Host: ${escHtml(g.creator)} (Can Edit)` : `👥 Invited by ${escHtml(g.creator)}`}</span>
            </div>
            ${isHost ? `<div style="display:flex; gap:4px;">
              <button class="btn-icon" onclick="editEatoutGroup('${g.id}')" title="Edit Group & Invites">✏️</button>
              <button class="btn-icon" onclick="deleteEatoutGroup('${g.id}')" title="Delete Group">🗑️</button>
            </div>` : ''}
          </div>
          <div class="eatout-members-strip">
            ${g.members.map(m => `<span class="member-chip">${escHtml(m)}</span>`).join('')}
          </div>
          ${expensesHtml}
          ${isHost ? `<button class="btn btn-primary btn-sm" onclick="openSplitModal('${g.id}')">+ Add & Split Expense</button>` : ''}
        </div>`;
    }).join('');
  }

  // ========================================
  // ===== SOCIAL & FRIENDS DIRECTORY =====
  // ========================================
  function renderSocialPage() {
    const friends = getFriends();
    const query = (document.getElementById('social-search').value || '').trim().toLowerCase();
    const branchFilter = document.getElementById('social-branch-filter').value;
    const grid = document.getElementById('social-friends-grid');

    const filtered = friends.filter(f => {
      const matchesBranch = branchFilter === 'all' || f.branch === branchFilter;
      if (!matchesBranch) return false;
      if (!query) return true;
      const hay = `${f.name} ${f.branch || ''} ${f.year || ''} ${f.subsection || ''} ${f.code || ''}`.toLowerCase();
      return hay.includes(query);
    });

    if (filtered.length === 0) {
      grid.innerHTML = friends.length === 0
        ? `<div class="empty-state-large"><span class="empty-icon">🌐</span><p>No friends added yet</p><p class="empty-hint">Click "+ Add Friend" to add classmates with their branch, year & subsection</p></div>`
        : `<div class="empty-state-large"><span class="empty-icon">🔍</span><p>No matching friends found</p><p class="empty-hint">Try clearing your search or branch filter</p></div>`;
      return;
    }

    grid.innerHTML = filtered.map(f => {
      const initials = f.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '👤';
      const avatarHtml = f.photoDataUrl
        ? `<img src="${f.photoDataUrl}" alt="${escHtml(f.name)}">`
        : escHtml(initials);
      return `
        <div class="social-friend-card">
          <div class="social-card-top">
            <div class="social-card-identity">
              <div class="social-avatar">${avatarHtml}</div>
              <div style="min-width:0;">
                <h3>${escHtml(f.name)}</h3>
                <span class="social-ref-code">${f.username ? '@' + escHtml(f.username) + ' • ' : ''}${escHtml(f.code || '')}</span>
              </div>
            </div>
            <div style="display:flex; gap:4px;">
              <button class="btn-icon" onclick="editFriend('${f.id}')" title="Edit Friend">✏️</button>
              <button class="btn-icon" onclick="deleteFriend('${f.id}')" title="Remove Friend">🗑️</button>
            </div>
          </div>
          <div class="social-tags">
            ${f.branch ? `<span class="social-tag branch">🎓 ${escHtml(f.branch)}</span>` : ''}
            ${f.year ? `<span class="social-tag year">📅 ${escHtml(f.year)}</span>` : ''}
            ${f.subsection ? `<span class="social-tag subsection">🏷️ ${escHtml(f.subsection)}</span>` : ''}
          </div>
        </div>`;
    }).join('');
  }

  document.getElementById('social-search').addEventListener('input', renderSocialPage);
  document.getElementById('social-branch-filter').addEventListener('change', renderSocialPage);

  // ========================================
  // ===== INSTAGRAM-STYLE USER SEARCH & REQUESTS =====
  // ========================================
  function getFriendRequests() { return load(KEYS.friendRequests); }
  function saveFriendRequests(data) { save(KEYS.friendRequests, data); }

  function areMutualFriends(u1, u2) {
    return dbFriendshipsCache.some(fs =>
      fs.users && fs.users.includes(u1) && fs.users.includes(u2)
    );
  }

  function renderUserSearch() {
    const query = (document.getElementById('social-user-search').value || '').trim().toLowerCase().replace(/^@/, '');
    const box = document.getElementById('social-search-results');
    if (!box) return;

    if (!query) {
      box.innerHTML = '<p class="empty-state">Enter a @username above to search for a friend</p>';
      return;
    }

    const others = allUsersCache.filter(u => u.username !== currentUsername);
    const matches = others.filter(u => u.username.toLowerCase().includes(query));

    if (matches.length === 0) {
      box.innerHTML = `<p class="empty-state">No account found for "@${escHtml(query)}"</p>`;
      return;
    }

    box.innerHTML = matches.map(u => {
      const initials = (u.name || u.username).split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
      const avatarHtml = u.photoDataUrl ? `<img src="${u.photoDataUrl}" alt="${escHtml(u.username)}">` : escHtml(initials);
      const isFriend = areMutualFriends(currentUsername, u.username) || getFriends().some(f => f.username === u.username);
      const pendingOut = dbFriendRequestsCache.some(r => r.fromUsername === currentUsername && r.toUsername === u.username && r.status === 'pending');
      const pendingIn = dbFriendRequestsCache.find(r => r.fromUsername === u.username && r.toUsername === currentUsername && r.status === 'pending');

      let actionBtn = '';
      if (isFriend) {
        actionBtn = `<span class="proxy-balance-badge pos">Friends ✓</span>`;
      } else if (pendingIn) {
        actionBtn = `<button class="dash-att-btn present" onclick="acceptFriendRequest('${pendingIn.id}')">✓ Accept</button>`;
      } else if (pendingOut) {
        actionBtn = `<span class="proxy-balance-badge even">Requested</span>`;
      } else {
        actionBtn = `<button class="btn btn-primary btn-sm" onclick="sendUsernameFriendRequest('${escHtml(u.username)}')">+ Add Friend</button>`;
      }

      return `
        <div class="social-user-row">
          <div class="social-user-left">
            <div class="social-avatar">${avatarHtml}</div>
            <div style="min-width:0;">
              <h4>${escHtml(u.name)}</h4>
              <p>@${escHtml(u.username)} • ${escHtml(u.branch || '')}${u.subsection ? ' (' + escHtml(u.subsection) + ')' : ''}</p>
            </div>
          </div>
          ${actionBtn}
        </div>`;
    }).join('');
  }

  document.getElementById('social-user-search').addEventListener('input', renderUserSearch);

  window.sendUsernameFriendRequest = async function(targetUsername) {
    if (!currentUsername) return;
    const target = allUsersCache.find(u => u.username === targetUsername);
    if (!target) return;

    const reqObj = {
      id: `req_${currentUsername}_${targetUsername}`,
      fromUsername: currentUsername,
      toUsername: targetUsername,
      status: 'pending',
      createdAt: Date.now(),
    };
    await CampusDB.putOne('friendRequests', reqObj);
    dbFriendRequestsCache = await CampusDB.getAll('friendRequests');
    renderUserSearch();
    renderFriendRequests();
    toast(`Friend request sent to @${targetUsername}! ✉️`);
  };

  document.getElementById('social-send-request-btn').addEventListener('click', () => {
    document.getElementById('friend-request-form').reset();
    openModal('friend-request-modal');
  });

  document.getElementById('friend-request-form').addEventListener('submit', e => {
    e.preventDefault();
    const code = document.getElementById('req-referral-code').value.trim().toUpperCase();
    const name = document.getElementById('req-name').value.trim();
    const branch = document.getElementById('req-branch').value;
    const year = document.getElementById('req-year').value;
    const subsection = document.getElementById('req-subsection').value.trim();
    if (!code || !name) return;

    if (getFriends().some(f => f.code === code)) {
      toast('Already in your friends list!', 'info');
      return;
    }
    const reqs = getFriendRequests();
    if (reqs.some(r => r.code === code && r.status === 'pending')) {
      toast('Friend request already pending!', 'info');
      return;
    }

    reqs.unshift({
      id: uid(),
      direction: 'outgoing',
      code,
      name,
      branch,
      year,
      subsection,
      status: 'pending',
    });
    saveFriendRequests(reqs);
    closeModal('friend-request-modal');
    renderFriendRequests();
    toast(`Friend request sent to ${name}! ✉️`);
  });

  window.acceptFriendRequest = async function(reqId) {
    // Check DB cross-user request first
    const dbReq = dbFriendRequestsCache.find(r => r.id === reqId);
    if (dbReq) {
      const otherUsername = dbReq.fromUsername === currentUsername ? dbReq.toUsername : dbReq.fromUsername;
      const otherUser = allUsersCache.find(u => u.username === otherUsername);
      const myProfile = getProfile();

      // Create mutual friendship in DB
      const pair = [currentUsername, otherUsername].sort();
      await CampusDB.putOne('friendships', {
        id: `fs_${pair[0]}_${pair[1]}`,
        users: pair,
        createdAt: Date.now(),
      });
      await CampusDB.deleteOne('friendRequests', dbReq.id);

      // Add otherUser to my friends list
      if (otherUser) {
        const myFriends = getFriends();
        if (!myFriends.some(f => f.username === otherUser.username)) {
          myFriends.unshift({
            id: uid(),
            username: otherUser.username,
            code: otherUser.referralCode || `CH-${otherUser.username.toUpperCase()}`,
            name: otherUser.name,
            branch: otherUser.branch || 'CSE',
            year: otherUser.year || '1st Year',
            subsection: otherUser.subsection || '',
            photoDataUrl: otherUser.photoDataUrl || null,
          });
          saveFriends(myFriends);
        }
        // Also add me to otherUser's userData.friends in DB so it's mutual immediately
        const otherData = await CampusDB.getOne('userData', otherUsername) || { username: otherUsername, friends: [] };
        const otherFriends = otherData.friends || [];
        if (myProfile && !otherFriends.some(f => f.username === currentUsername)) {
          otherFriends.unshift({
            id: uid(),
            username: currentUsername,
            code: getMyReferralCode(),
            name: myProfile.name,
            branch: myProfile.branch || 'CSE',
            year: myProfile.year || '1st Year',
            subsection: myProfile.subsection || '',
            photoDataUrl: myProfile.photoDataUrl || null,
          });
          otherData.friends = otherFriends;
          await CampusDB.putOne('userData', otherData);
        }
      }

      dbFriendRequestsCache = await CampusDB.getAll('friendRequests');
      dbFriendshipsCache = await CampusDB.getAll('friendships');
      renderUserSearch();
      renderFriendRequests();
      renderSocialPage();
      renderProxyHub();
      toast(`You and @${otherUsername} are now friends! 🤝`);
      return;
    }

    // Fallback for manual referral-code requests
    const reqs = getFriendRequests();
    const req = reqs.find(r => r.id === reqId);
    if (!req) return;
    const friends = getFriends();
    if (!friends.some(f => f.code === req.code)) {
      friends.unshift({
        id: uid(),
        code: req.code,
        name: req.name,
        branch: req.branch || 'CSE',
        year: req.year || '1st Year',
        subsection: req.subsection || '',
      });
      saveFriends(friends);
    }
    saveFriendRequests(reqs.filter(r => r.id !== reqId));
    renderFriendRequests();
    renderSocialPage();
    renderProxyHub();
    toast(`${req.name} is now your friend! 🤝`);
  };

  window.declineFriendRequest = async function(reqId) {
    const dbReq = dbFriendRequestsCache.find(r => r.id === reqId);
    if (dbReq) {
      await CampusDB.deleteOne('friendRequests', reqId);
      dbFriendRequestsCache = await CampusDB.getAll('friendRequests');
      renderUserSearch();
      renderFriendRequests();
      toast('Request removed');
      return;
    }
    saveFriendRequests(getFriendRequests().filter(r => r.id !== reqId));
    renderFriendRequests();
    toast('Request removed');
  };

  function renderFriendRequests() {
    const manualReqs = getFriendRequests();
    const dbIncoming = dbFriendRequestsCache
      .filter(r => r.toUsername === currentUsername && r.status === 'pending')
      .map(r => {
        const u = allUsersCache.find(x => x.username === r.fromUsername) || {};
        return {
          id: r.id,
          name: u.name || r.fromUsername,
          username: r.fromUsername,
          code: `@${r.fromUsername}`,
          branch: u.branch || '',
          year: u.year || '',
          photoDataUrl: u.photoDataUrl || null,
          isDb: true,
        };
      });
    const dbOutgoing = dbFriendRequestsCache
      .filter(r => r.fromUsername === currentUsername && r.status === 'pending')
      .map(r => {
        const u = allUsersCache.find(x => x.username === r.toUsername) || {};
        return {
          id: r.id,
          name: u.name || r.toUsername,
          username: r.toUsername,
          code: `@${r.toUsername}`,
          branch: u.branch || '',
          subsection: u.subsection || '',
          isDb: true,
        };
      });

    const incoming = [...dbIncoming, ...manualReqs.filter(r => r.direction === 'incoming' && r.status === 'pending')];
    const outgoing = [...dbOutgoing, ...manualReqs.filter(r => r.direction === 'outgoing' && r.status === 'pending')];

    const inEl = document.getElementById('incoming-requests-list');
    if (incoming.length === 0) {
      inEl.innerHTML = '<p class="empty-state">No incoming friend requests</p>';
    } else {
      inEl.innerHTML = incoming.map(r => `
        <div class="friend-item">
          <div class="friend-info">
            <h4>${escHtml(r.name)}</h4>
            <p>${escHtml(r.code)} • ${escHtml(r.branch || '')} ${escHtml(r.year || '')}</p>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="dash-att-btn present" onclick="acceptFriendRequest('${r.id}')">✓ Accept</button>
            <button class="dash-att-btn absent" onclick="declineFriendRequest('${r.id}')">✕</button>
          </div>
        </div>`).join('');
    }

    const outEl = document.getElementById('outgoing-requests-list');
    if (outgoing.length === 0) {
      outEl.innerHTML = '<p class="empty-state">No sent friend requests</p>';
    } else {
      outEl.innerHTML = outgoing.map(r => `
        <div class="friend-item">
          <div class="friend-info">
            <h4>${escHtml(r.name)}</h4>
            <p>${escHtml(r.code)} • ${escHtml(r.branch || '')}${r.subsection ? ' (' + escHtml(r.subsection) + ')' : ''}</p>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            ${r.isDb ? '<span class="proxy-balance-badge even">Pending</span>' : `<button class="dash-att-btn present" onclick="acceptFriendRequest('${r.id}')" title="Mark Accepted">✓ Accept</button>`}
            <button class="dash-att-btn absent" onclick="declineFriendRequest('${r.id}')" title="Cancel Request">✕ Cancel</button>
          </div>
        </div>`).join('');
    }
  }

  // ========================================
  // ===== AUTHENTICATION & DB SESSION =====
  // ========================================
  let signupPhotoDataUrl = null;

  document.querySelectorAll('.auth-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.authTab;
      document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
      document.getElementById('signup-form').style.display = tab === 'signup' ? 'block' : 'none';
      document.getElementById('login-error').style.display = 'none';
      document.getElementById('signup-error').style.display = 'none';
    });
  });

  document.getElementById('signup-photo-input').addEventListener('change', async function() {
    if (!this.files || !this.files[0]) return;
    try {
      signupPhotoDataUrl = await CampusDB.resizeImageToDataUrl(this.files[0], 180);
      document.getElementById('signup-photo-preview').innerHTML = `<img src="${signupPhotoDataUrl}" alt="Profile">`;
    } catch {
      toast('Could not load photo', 'error');
    }
  });

  document.getElementById('signup-year').addEventListener('change', function() {
    const yearMap = { '1st Year': 'Sem 1', '2nd Year': 'Sem 3', '3rd Year': 'Sem 5', '4th Year': 'Sem 7' };
    if (yearMap[this.value]) document.getElementById('signup-semester').value = yearMap[this.value];
  });

  document.getElementById('signup-username').addEventListener('input', async function() {
    const val = this.value.trim().toLowerCase();
    const statusEl = document.getElementById('username-status');
    if (!val) { statusEl.textContent = ''; return; }
    if (!/^[a-z0-9_.]{3,20}$/.test(val)) {
      statusEl.textContent = 'Use 3–20 chars (letters, numbers, _ or .)';
      statusEl.className = 'username-status err';
      return;
    }
    const existing = await CampusDB.getOne('users', val);
    if (existing) {
      statusEl.textContent = `✕ @${val} is already taken (1 username per person)`;
      statusEl.className = 'username-status err';
    } else {
      statusEl.textContent = `✓ @${val} is available`;
      statusEl.className = 'username-status ok';
    }
  });

  document.getElementById('signup-form').addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = document.getElementById('signup-error');
    errEl.style.display = 'none';

    const username = document.getElementById('signup-username').value.trim().toLowerCase();
    const password = document.getElementById('signup-password').value;
    const name = document.getElementById('signup-name').value.trim();
    const branch = document.getElementById('signup-branch').value;
    const subsection = document.getElementById('signup-subsection').value.trim();
    const year = document.getElementById('signup-year').value;
    const semester = document.getElementById('signup-semester').value;

    if (!username || !/^[a-z0-9_.]{3,20}$/.test(username)) {
      errEl.textContent = 'Please enter a valid unique username (3–20 letters, numbers, _ or .).';
      errEl.style.display = 'block';
      return;
    }
    const existing = await CampusDB.getOne('users', username);
    if (existing) {
      errEl.textContent = `Username @${username} is already taken. A person can only have 1 unique username.`;
      errEl.style.display = 'block';
      return;
    }

    const passwordHash = await CampusDB.hashPassword(password);
    const prefix = name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
    const referralCode = `CH-${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    const userRecord = {
      username,
      passwordHash,
      name,
      branch,
      year,
      semester,
      subsection,
      photoDataUrl: signupPhotoDataUrl,
      referralCode,
      createdAt: Date.now(),
    };
    await CampusDB.putOne('users', userRecord);
    await CampusDB.putOne('userData', {
      username,
      subjects: [],
      timetable: [],
      semesters: [],
      expenses: [],
      notes: [],
      tasks: [],
      dailyMarks: {},
      proxies: [],
      friends: [],
      referralCode,
      theme: loadVal(KEYS.theme) || 'light',
    });

    signupPhotoDataUrl = null;
    localStorage.setItem(KEYS.activeUser, username);
    await loadUserSession(userRecord);
    document.getElementById('auth-overlay').classList.remove('show');
    toast(`Welcome @${username}! Account created.`);
  });

  document.getElementById('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.style.display = 'none';

    const username = document.getElementById('login-username').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;

    if (!username || !password) {
      errEl.textContent = 'Username and password are required to log in.';
      errEl.style.display = 'block';
      return;
    }

    let userRecord = await CampusDB.getOne('users', username);
    if (!userRecord) {
      // Fallback: if username was edited in Firebase Console, match by userRecord.username
      const allUsers = await CampusDB.getAll('users');
      userRecord = allUsers.find(u => u && u.username && u.username.toLowerCase() === username) || null;
    }
    if (!userRecord) {
      errEl.textContent = `No account found for @${username}.`;
      errEl.style.display = 'block';
      return;
    }

    const hash = await CampusDB.hashPassword(password);
    if (userRecord.passwordHash !== hash) {
      errEl.textContent = 'Incorrect password.';
      errEl.style.display = 'block';
      return;
    }

    localStorage.setItem(KEYS.activeUser, username);
    await loadUserSession(userRecord);
    document.getElementById('auth-overlay').classList.remove('show');
    toast(`Welcome back, @${username}!`);
  });

  document.getElementById('logout-btn').addEventListener('click', () => {
    syncUserDataToDB();
    currentUsername = null;
    localStorage.removeItem(KEYS.activeUser);
    localStorage.removeItem(KEYS.profile);
    document.getElementById('login-form').reset();
    document.getElementById('signup-form').reset();
    document.getElementById('auth-overlay').classList.add('show');
    toast('Logged out', 'info');
  });

  async function loadUserSession(userRecord) {
    currentUsername = userRecord.username;
    const uData = (await CampusDB.getOne('userData', currentUsername)) || {};

    localStorage.setItem(KEYS.profile, JSON.stringify({
      username: userRecord.username,
      name: userRecord.name,
      branch: userRecord.branch,
      year: userRecord.year,
      semester: userRecord.semester,
      subsection: userRecord.subsection || '',
      photoDataUrl: userRecord.photoDataUrl || null,
      role: userRecord.role || 'student',
    }));
    localStorage.setItem(KEYS.subjects, JSON.stringify(uData.subjects || []));
    localStorage.setItem(KEYS.timetable, JSON.stringify(uData.timetable || []));
    localStorage.setItem(KEYS.semesters, JSON.stringify(uData.semesters || []));
    localStorage.setItem(KEYS.expenses, JSON.stringify(uData.expenses || []));
    localStorage.setItem(KEYS.notes, JSON.stringify(uData.notes || []));
    localStorage.setItem(KEYS.tasks, JSON.stringify(uData.tasks || []));
    localStorage.setItem(KEYS.dailyMarks, JSON.stringify(uData.dailyMarks || {}));
    localStorage.setItem(KEYS.proxies, JSON.stringify(uData.proxies || []));
    localStorage.setItem(KEYS.friends, JSON.stringify(uData.friends || []));
    if (userRecord.referralCode) localStorage.setItem(KEYS.referralCode, userRecord.referralCode);
    document.getElementById('auth-overlay').classList.remove('show');

    const dbGroups = await CampusDB.getAll('eatoutGroups');
    if (dbGroups && dbGroups.length > 0) {
      localStorage.setItem(KEYS.eatoutGroups, JSON.stringify(dbGroups));
    }

    allUsersCache = await CampusDB.getAll('users');
    dbFriendRequestsCache = await CampusDB.getAll('friendRequests');
    dbFriendshipsCache = await CampusDB.getAll('friendships');
    classResourcesCache = await CampusDB.getAll('classResources');
    classFoldersCache = await CampusDB.getAll('classFolders');

    const navCrEl = document.getElementById('nav-manage-crs');
    if (navCrEl) navCrEl.style.display = isAdminUser() ? 'flex' : 'none';

    const adminBar = document.getElementById('admin-timetable-bar');
    if (adminBar) {
      if (currentUsername === 'admin' || userRecord.role === 'admin') {
        adminBar.style.display = 'block';
        const b = document.getElementById('admin-tt-branch').value || 'CSE';
        await loadAdminBranchTimetable(b);
      } else {
        adminBar.style.display = 'none';
        await syncStudentBranchTimetable(userRecord.branch);
      }
    }

    initTheme();
    renderProfileMini();
    renderSubjects();
    renderTimetable();
    renderSemesters();
    syncEatoutExpenses();
    renderNotes();
    renderClassResources();
    renderManageCRs();
    renderTasks();
    renderProxyHub();
    renderEatoutGroups();
    renderUserSearch();
    renderFriendRequests();
    renderSocialPage();
    updateDashboard();
  }

  // ========================================
  // ===== ADMIN BRANCH TIMETABLE SYNC =====
  // ========================================
  function isAdminUser() {
    const p = getProfile();
    return currentUsername === 'admin' || (p && p.role === 'admin');
  }

  async function loadAdminBranchTimetable(branch) {
    const rec = await CampusDB.getOne('branchTimetables', branch);
    saveTimetable(rec && Array.isArray(rec.entries) ? rec.entries : []);
    renderTimetable();
    updateDashboard();
  }

  const adminBranchSelect = document.getElementById('admin-tt-branch');
  if (adminBranchSelect) {
    adminBranchSelect.addEventListener('change', async function() {
      if (!isAdminUser()) return;
      await loadAdminBranchTimetable(this.value);
      toast(`Loaded ${this.value} timetable`);
    });
  }

  const adminPublishBtn = document.getElementById('admin-publish-tt-btn');
  if (adminPublishBtn) {
    adminPublishBtn.addEventListener('click', async () => {
      if (!isAdminUser()) return;
      const branch = document.getElementById('admin-tt-branch').value;
      const entries = getTimetable();
      await CampusDB.putOne('branchTimetables', {
        branch,
        entries,
        updatedAt: Date.now(),
      });
      toast(`Published ${entries.length} classes for ${branch} — all ${branch} students will auto-update! 👑`);
    });
  }

  async function syncStudentBranchTimetable(branch) {
    if (!branch || isAdminUser()) return;
    try {
      const rec = await CampusDB.getOne('branchTimetables', branch);
      if (rec && Array.isArray(rec.entries) && rec.entries.length > 0) {
        const lastSync = parseInt(localStorage.getItem('campushub_tt_sync_' + currentUsername) || '0', 10);
        if (rec.updatedAt > lastSync || getTimetable().length === 0) {
          saveTimetable(rec.entries);
          localStorage.setItem('campushub_tt_sync_' + currentUsername, String(rec.updatedAt));
        }
      }
    } catch {}
  }

  // ========================================
  // ===== CLASS RESOURCES (CR) & MANAGE CRs =====
  // ========================================
  function canManageClassResources() {
    const p = getProfile();
    const liveUser = allUsersCache.find(u => u.username === currentUsername);
    return isAdminUser() || (p && p.role === 'cr') || (liveUser && liveUser.role === 'cr');
  }

  const addFolderBtn = document.getElementById('add-folder-btn');
  if (addFolderBtn) {
    addFolderBtn.addEventListener('click', async () => {
      if (!canManageClassResources()) return;
      const name = prompt('Enter Chapter / Folder name (e.g., Unit 1: Electrostatics):');
      if (!name || !name.trim()) return;
      const p = getProfile();
      const folder = {
        id: uid(),
        name: name.trim(),
        branch: (p && p.branch) ? p.branch : 'CSE',
        createdBy: currentUsername || 'cr',
        createdAt: Date.now(),
      };
      await CampusDB.putOne('classFolders', folder);
      classFoldersCache = await CampusDB.getAll('classFolders');
      renderClassResources();
      toast(`Folder "${folder.name}" created! 📁`);
    });
  }

  window.deleteClassFolder = async function(id) {
    if (!canManageClassResources()) return;
    if (!confirm('Delete this folder? (Resources inside will move to General)')) return;
    await CampusDB.deleteOne('classFolders', id);
    classFoldersCache = await CampusDB.getAll('classFolders');
    renderClassResources();
    toast('Folder deleted');
  };

  const addResBtn = document.getElementById('add-resource-btn');
  if (addResBtn) {
    addResBtn.addEventListener('click', () => {
      if (!canManageClassResources()) return;
      document.getElementById('resource-form').reset();
      document.getElementById('res-edit-id').value = '';
      document.getElementById('resource-modal-title').textContent = '📚 Upload Class Resource (CR)';
      const p = getProfile();
      if (p && p.branch) document.getElementById('res-branch').value = p.branch;
      const folderSel = document.getElementById('res-folder');
      const branchFolders = isAdminUser()
        ? classFoldersCache
        : classFoldersCache.filter(f => !f.branch || f.branch === (p ? p.branch : ''));
      folderSel.innerHTML = '<option value="">General (No Folder)</option>' +
        branchFolders.map(f => `<option value="${f.id}">📁 ${escHtml(f.name)}</option>`).join('');
      openModal('resource-modal');
    });
  }

  window.editClassResource = function(id) {
    if (!canManageClassResources()) return;
    const r = classResourcesCache.find(x => x.id === id);
    if (!r) return;
    document.getElementById('resource-form').reset();
    document.getElementById('res-edit-id').value = r.id;
    document.getElementById('resource-modal-title').textContent = '✏️ Edit Class Resource';
    document.getElementById('res-title').value = r.title || '';
    document.getElementById('res-type').value = r.type || 'PDF';
    document.getElementById('res-branch').value = r.branch || 'CSE';
    const p = getProfile();
    const folderSel = document.getElementById('res-folder');
    const branchFolders = isAdminUser()
      ? classFoldersCache
      : classFoldersCache.filter(f => !f.branch || f.branch === (p ? p.branch : ''));
    folderSel.innerHTML = '<option value="">General (No Folder)</option>' +
      branchFolders.map(f => `<option value="${f.id}">📁 ${escHtml(f.name)}</option>`).join('');
    folderSel.value = r.folderId || '';
    openModal('resource-modal');
  };

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });
  }

  document.getElementById('resource-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!canManageClassResources()) { toast('Only Batch CRs or Admin can upload', 'error'); return; }
    const editId = document.getElementById('res-edit-id').value;
    const existing = editId ? classResourcesCache.find(x => x.id === editId) : null;
    const title = document.getElementById('res-title').value.trim();
    const type = document.getElementById('res-type').value;
    const branch = document.getElementById('res-branch').value;
    const folderId = document.getElementById('res-folder').value || '';
    const fileInput = document.getElementById('res-media-file');
    const file = fileInput.files && fileInput.files[0];

    if (!file && !existing) {
      toast('Please select a PDF or Image file', 'error');
      return;
    }

    let mediaDataUrl = existing ? existing.mediaDataUrl : null;
    let fileDataUrl = existing ? existing.fileDataUrl : null;
    let fileName = existing ? existing.fileName : '';

    if (file) {
      fileName = file.name;
      try {
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          fileDataUrl = await readFileAsDataUrl(file);
          mediaDataUrl = null;
        } else {
          mediaDataUrl = await CampusDB.resizeImageToDataUrl(file, 800);
          fileDataUrl = null;
        }
      } catch {
        toast('Could not read file', 'error');
        return;
      }
    }

    const item = {
      id: existing ? existing.id : uid(),
      title,
      type,
      branch,
      folderId,
      fileName,
      fileDataUrl,
      mediaDataUrl,
      uploadedBy: existing ? existing.uploadedBy : (currentUsername || 'CR'),
      createdAt: existing ? existing.createdAt : Date.now(),
    };
    await CampusDB.putOne('classResources', item);
    classResourcesCache = await CampusDB.getAll('classResources');
    classFoldersCache = await CampusDB.getAll('classFolders');
    closeModal('resource-modal');
    renderClassResources();
    toast(existing ? `Updated "${title}"!` : `Published "${title}" to ${branch}! 📚`);
  });
    renderClassResources();
    toast(`Published "${title}" to ${branch}! 📚`);
  });

  window.deleteClassResource = async function(id) {
    if (!canManageClassResources()) return;
    if (!confirm('Remove this class resource?')) return;
    await CampusDB.deleteOne('classResources', id);
    classResourcesCache = await CampusDB.getAll('classResources');
    classFoldersCache = await CampusDB.getAll('classFolders');
    renderClassResources();
    toast('Resource removed');
  };

  const resBranchFilter = document.getElementById('resources-branch-filter');
  if (resBranchFilter) resBranchFilter.addEventListener('change', renderClassResources);

  function renderClassResources() {
    const listEl = document.getElementById('class-resources-list');
    const badgeEl = document.getElementById('class-resources-badge');
    const addBtn = document.getElementById('add-resource-btn');
    const folderBtn = document.getElementById('add-folder-btn');
    const branchFilterEl = document.getElementById('resources-branch-filter');
    if (!listEl) return;

    const isAdmin = isAdminUser();
    const canUpload = canManageClassResources();
    if (addBtn) addBtn.style.display = canUpload ? 'inline-flex' : 'none';
    if (folderBtn) folderBtn.style.display = canUpload ? 'inline-flex' : 'none';
    if (branchFilterEl) branchFilterEl.style.display = isAdmin ? 'inline-block' : 'none';
    if (badgeEl) badgeEl.textContent = canUpload ? 'CR / Admin Upload Enabled' : 'Read-Only';

    const p = getProfile();
    const myBranch = p ? p.branch : '';
    const adminBranch = (isAdmin && branchFilterEl) ? branchFilterEl.value : 'all';

    const items = isAdmin
      ? (adminBranch === 'all' ? classResourcesCache : classResourcesCache.filter(r => r.branch === adminBranch))
      : classResourcesCache.filter(r => r.branch === myBranch);
    const folders = isAdmin
      ? (adminBranch === 'all' ? classFoldersCache : classFoldersCache.filter(f => f.branch === adminBranch))
      : classFoldersCache.filter(f => f.branch === myBranch);

    if (items.length === 0 && folders.length === 0) {
      listEl.innerHTML = '<p class="empty-state">No class resources uploaded yet</p>';
      return;
    }

    const renderResCard = r => {
      const dlHref = r.fileDataUrl || r.mediaDataUrl || '';
      const dlName = r.fileName || (r.title + (r.fileDataUrl ? '.pdf' : '.jpg'));
      return `
      <div class="social-friend-card">
        <div class="social-card-top">
          <div style="min-width:0;">
            <h3>${escHtml(r.title)}</h3>
            <span class="social-ref-code">${escHtml(r.type)} • ${escHtml(r.branch)} • By @${escHtml(r.uploadedBy || 'cr')}</span>
            ${r.fileName ? `<div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">📎 ${escHtml(r.fileName)}</div>` : ''}
          </div>
          ${canUpload ? `<div style="display:flex; gap:4px;"><button class="btn-icon" onclick="editClassResource('${r.id}')" title="Edit">✏️</button><button class="btn-icon" onclick="deleteClassResource('${r.id}')" title="Delete">🗑️</button></div>` : ''}
        </div>
        ${dlHref ? `<a href="${dlHref}" download="${escHtml(dlName)}" class="btn btn-secondary btn-sm" style="justify-content:center;">📥 Download ${escHtml(r.type)} ↓</a>` : ''}
      </div>`;
    };

    let html = '';
    folders.forEach(f => {
      const fItems = items.filter(r => r.folderId === f.id);
      html += `
        <div style="grid-column: 1 / -1; border: 2px solid var(--border-color); background: var(--bg-hover); padding: 14px;">
          <div class="section-header" style="margin-bottom: 10px;">
            <h4 style="font-size:15px; font-weight:800;">📁 ${escHtml(f.name)} (${fItems.length})</h4>
            ${canUpload ? `<button class="btn-icon" onclick="deleteClassFolder('${f.id}')" title="Delete Folder">🗑️</button>` : ''}
          </div>
          <div class="social-friends-grid">
            ${fItems.length > 0 ? fItems.map(renderResCard).join('') : '<p class="empty-state" style="padding:8px;">Empty folder</p>'}
          </div>
        </div>`;
    });

    const uncategorized = items.filter(r => !r.folderId || !folders.some(f => f.id === r.folderId));
    if (uncategorized.length > 0) {
      html += uncategorized.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map(renderResCard).join('');
    }
    listEl.innerHTML = html;
  }

  function renderManageCRs() {
    const listEl = document.getElementById('manage-crs-list');
    if (!listEl || !isAdminUser()) return;
    const query = (document.getElementById('cr-search-input').value || '').trim().toLowerCase();
    const students = allUsersCache.filter(u => u.username !== 'admin' && u.role !== 'admin');
    const filtered = query
      ? students.filter(u =>
          u.username.toLowerCase().includes(query) ||
          (u.name || '').toLowerCase().includes(query) ||
          (u.branch || '').toLowerCase().includes(query)
        )
      : students;

    if (filtered.length === 0) {
      listEl.innerHTML = '<p class="empty-state">No students found</p>';
      return;
    }

    listEl.innerHTML = filtered.map(u => {
      const isCR = u.role === 'cr';
      const initials = (u.name || u.username).split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
      const avatarHtml = u.photoDataUrl ? `<img src="${u.photoDataUrl}" alt="${escHtml(u.username)}">` : escHtml(initials);
      return `
        <div class="social-friend-card">
          <div class="social-card-top">
            <div class="social-card-identity">
              <div class="social-avatar">${avatarHtml}</div>
              <div style="min-width:0;">
                <h3>${escHtml(u.name)}</h3>
                <span class="social-ref-code">@${escHtml(u.username)} • ${escHtml(u.branch || '')}</span>
              </div>
            </div>
          </div>
          <button type="button" class="btn ${isCR ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="toggleUserCR('${escHtml(u.username)}')">
            ${isCR ? '👑 Batch CR (Click to Remove)' : 'Make Batch CR'}
          </button>
        </div>`;
    }).join('');
  }

  window.toggleUserCR = async function(username) {
    if (!isAdminUser()) return;
    const user = await CampusDB.getOne('users', username);
    if (!user) return;
    user.role = user.role === 'cr' ? 'student' : 'cr';
    await CampusDB.putOne('users', user);
    allUsersCache = await CampusDB.getAll('users');
    renderManageCRs();
    toast(`@${username} is now ${user.role === 'cr' ? 'a Batch CR 👑' : 'a regular student'}`);
  };

  const crSearchEl = document.getElementById('cr-search-input');
  if (crSearchEl) crSearchEl.addEventListener('input', renderManageCRs);

  // ===== INIT =====
  (async function bootApp() {
    initTheme();
    const active = localStorage.getItem(KEYS.activeUser);
    const cachedProfile = getProfile();
    if (active && cachedProfile) {
      // Immediately stay logged in from persistent localStorage until browser data is cleared or user logs out
      currentUsername = active;
      document.getElementById('auth-overlay').classList.remove('show');
      renderProfileMini();
      renderSubjects();
      renderTimetable();
      renderNotes();
      renderClassResources();
      renderTasks();
      renderEatoutGroups();
      renderSocialPage();
      updateDashboard();
    }

    try {
      await CampusDB.openDB();
      // Ensure default admin account exists in DB
      const existingAdmin = await CampusDB.getOne('users', 'admin');
      if (!existingAdmin) {
        const adminHash = await CampusDB.hashPassword('admin123');
        await CampusDB.putOne('users', {
          username: 'admin',
          passwordHash: adminHash,
          name: 'Admin',
          branch: 'CSE',
          year: '4th Year',
          semester: 'Sem 8',
          subsection: 'ADMIN',
          role: 'admin',
          referralCode: 'CH-ADMI-0001',
          createdAt: Date.now(),
        });
      }
      allUsersCache = await CampusDB.getAll('users');
      dbFriendRequestsCache = await CampusDB.getAll('friendRequests');
      dbFriendshipsCache = await CampusDB.getAll('friendships');

      if (active) {
        let userRecord = await CampusDB.getOne('users', active);
        if (!userRecord && cachedProfile) {
          userRecord = cachedProfile;
        }
        if (userRecord) {
          await loadUserSession(userRecord);
          console.log('🎓 CampusHub loaded for @' + active);
          return;
        }
      }
    } catch (err) {
      console.error('DB init error:', err);
      if (active && cachedProfile) return;
    }
    // Enforce login with username & password only when no active session exists
    document.getElementById('auth-overlay').classList.add('show');
  })();
})();
