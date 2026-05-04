// ===== STATE =====
let events = JSON.parse(localStorage.getItem('planday_events') || '[]');
let deadlines = JSON.parse(localStorage.getItem('planday_deadlines') || '[]');
let selectedColor = '#6366f1';
let currentView = 'week';
let weekOffset = 0;
let monthOffset = 0;
let dayOffset = 0;
let editingId = null;

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = [];
for (let h = 0; h <= 23; h++) HOURS.push(`${String(h).padStart(2, '0')}:00`);

const TYPE_COLOR = {
  study: '#d97706', work: '#059669', meeting: '#7c3aed',
  personal: '#d97706', exam: '#dc2626'
};

const TYPE_ICONS = {
  study: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>`,
  work: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>`,
  meeting: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`,
  personal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
  exam: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14.5 2 14.5 7.5 20 7.5"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><line x1="10" y1="9" x2="8" y2="9"></line></svg>`
};

const TYPE_BG = {
  study: '#eff6ff', work: '#f0fdf4', meeting: '#f5f3ff',
  personal: '#fffbeb', exam: '#fef2f2'
};

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  AOS.init({ duration: 500, once: true, offset: 30 });

  document.getElementById('typed-subtitle').textContent = 'Your daily rhythm, simplified.';

  flatpickr('#event-date', { dateFormat: 'Y-m-d', defaultDate: 'today' });
  flatpickr('#event-start', { enableTime: true, noCalendar: true, dateFormat: 'H:i', time_24hr: true, minuteIncrement: 30 });
  flatpickr('#event-end', { enableTime: true, noCalendar: true, dateFormat: 'H:i', time_24hr: true, minuteIncrement: 30 });
  flatpickr('#deadline-date', { dateFormat: 'Y-m-d', minDate: 'today' });

  if (typeof autoAnimate !== 'undefined') {
    const dl = document.getElementById('deadline-list');
    const tf = document.getElementById('today-focus-list');
    if (dl) autoAnimate(dl);
    if (tf) autoAnimate(tf);
  }

  setView('week'); // This will call renderWeekView and scrollToCurrentTime
  renderSidebar();
  renderWeeklyStats();
  initSortable();

  setInterval(updateTimeline, 60000);
  updateGreeting();
  setInterval(updateGreeting, 60000);
});

function updateGreeting() {
  const hr = new Date().getHours();
  let g = "Good Morning";
  if (hr >= 12) g = "Good Afternoon";
  if (hr >= 17) g = "Good Evening";
  const el = document.getElementById('user-greeting');
  if (el) el.textContent = g + ", User";
}

// Helper to format date
function formatDateLocal(date) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().split('T')[0];
}

// ===== WEEK NAV =====
function getWeekDates(offset) {
  const now = new Date();
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function changeWeek(dir) {
  weekOffset += dir;
  renderWeekView();
}

function setView(v) {
  currentView = v;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`btn-${v}-view`).classList.add('active');

  document.getElementById('week-view-section').style.display = (v === 'week') ? 'flex' : 'none';
  document.getElementById('month-view-section').style.display = (v === 'month') ? 'flex' : 'none';
  document.getElementById('today-view-section').style.display = (v === 'today') ? 'flex' : 'none';

  if (v === 'week') renderWeekView();
  if (v === 'month') renderMonthView();
  if (v === 'today') renderTodayFullView();

  if (v === 'week') {
    setTimeout(scrollToCurrentTime, 100);
  }
}

function scrollToCurrentTime() {
  const grid = document.getElementById('calendar-grid');
  const wrap = document.getElementById('calendar-wrap');
  if (!grid || !wrap) return;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const scrollPos = (mins / (24 * 60)) * grid.scrollHeight - (wrap.clientHeight / 2);
  wrap.scrollTo({ top: scrollPos, behavior: 'smooth' });
}

function updateTimeline() {
  if (currentView !== 'week') return;

  const lineId = 'current-time-line';
  const labelId = 'current-time-label';
  const gridId = 'calendar-grid';

  const line = document.getElementById(lineId);
  const label = document.getElementById(labelId);
  const grid = document.getElementById(gridId);

  if (!line || !grid) return;

  const now = new Date();
  const totalMins = now.getHours() * 60 + now.getMinutes();
  const headerH = 70;
  const gridH = grid.scrollHeight - headerH;
  const top = (totalMins / (24 * 60)) * gridH + headerH;

  line.style.top = top + 'px';
  if (label) label.textContent = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

  // Show line only if current week
  const start = new Date();
  start.setDate(start.getDate() - (start.getDay() === 0 ? 6 : start.getDay() - 1) + (weekOffset * 7));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  line.style.display = (now >= start && now <= end) ? 'block' : 'none';
}
function renderWeekView() {
  const grid = document.getElementById('calendar-grid');
  grid.innerHTML = '';
  const dates = getWeekDates(weekOffset);
  const today = new Date();

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const start = dates[0], end = dates[6];
  document.getElementById('week-label').textContent =
    `${monthNames[start.getMonth()]} ${start.getDate()} – ${monthNames[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;

  const shortDay = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // Corner cell
  const corner = document.createElement('div');
  corner.className = 'cal-header-cell';
  corner.style.background = 'var(--surface2)';
  grid.appendChild(corner);

  // Day headers
  dates.forEach((d, i) => {
    const isToday = d.toDateString() === today.toDateString();
    const cell = document.createElement('div');
    cell.className = 'cal-header-cell' + (isToday ? ' today-col' : '');
    cell.innerHTML = `<div class="cal-header-day">${shortDay[i]}</div><div class="cal-header-date">${monthNames[d.getMonth()]} ${d.getDate()}</div>`;

    // Render deadlines for this day in the header cell
    const dateStr = formatDateLocal(d);
    const dayDeadlines = deadlines.filter(dl => dl.date === dateStr);
    dayDeadlines.forEach(dl => {
      const dlEl = document.createElement('div');
      dlEl.className = 'allday-deadline';
      dlEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:12px;height:12px;vertical-align:middle;margin-right:4px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg> ${dl.title}`;
      dlEl.onclick = () => {
        Swal.fire({ title: 'Deadline Detail', text: dl.title, icon: 'info', confirmButtonColor: 'var(--primary)' });
      };
      cell.appendChild(dlEl);
    });

    grid.appendChild(cell);
  });

  // Rows
  HOURS.forEach(hour => {
    const timeCell = document.createElement('div');
    timeCell.className = 'cal-time-cell';
    timeCell.textContent = hour;
    grid.appendChild(timeCell);

    dates.forEach((d, di) => {
      const isToday = d.toDateString() === today.toDateString();
      const dateStr = formatDateLocal(d);
      const slot = document.createElement('div');
      slot.className = 'cal-slot' + (isToday ? ' today-col' : '');
      slot.dataset.date = dateStr;
      slot.dataset.time = hour;
      slot.onclick = (e) => {
        if (e.target === slot) quickAddFromSlot(dateStr, hour);
      };

      const dayEvents = events.filter(ev => ev.date === dateStr);
      dayEvents.forEach(ev => {
        const [hStart, mStart] = ev.start.split(':').map(Number);
        const [hEnd, mEnd] = ev.end.split(':').map(Number);

        if (hStart !== parseInt(hour)) return;

        const startOffsetPct = (mStart / 60) * 100;
        const durationHours = (hEnd + mEnd / 60) - (hStart + mStart / 60);
        const heightPx = Math.max(20, durationHours * 60);

        const block = document.createElement('div');
        block.className = 'event-block';
        const color = ev.color || TYPE_COLOR[ev.type] || '#6366f1';
        block.style.background = color;
        block.style.color = '#fff';
        block.style.height = heightPx + 'px';
        block.style.top = `${startOffsetPct}%`;

        block.innerHTML = `
          <div style="display:flex;align-items:center;gap:4px;">
            ${TYPE_ICONS[ev.type] || ''}
            <div class="event-block-title">${ev.title}</div>
          </div>
          <div class="event-block-time">${ev.start}–${ev.end}</div>
        `;
        block.onclick = (e) => { e.stopPropagation(); openEditModal(ev.id); };

        if (typeof tippy !== 'undefined') {
          tippy(block, {
            content: `<b>${ev.title}</b><br>${ev.start}–${ev.end}<br>${ev.type}${ev.note ? '<br>' + ev.note : ''}`,
            allowHTML: true, theme: 'planday', placement: 'top'
          });
        }

        slot.appendChild(block);
      });

      grid.appendChild(slot);
    });
  });
}

function renderMonthView() {
  const grid = document.getElementById('month-grid');
  grid.innerHTML = '';

  const now = new Date();
  const monthDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();

  const monthNamesFull = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  document.getElementById('month-label').textContent = `${monthNamesFull[month]} ${year}`;

  const shortDay = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  shortDay.forEach(day => {
    const head = document.createElement('div');
    head.className = 'month-day-header';
    head.textContent = day;
    grid.appendChild(head);
  });

  const firstDay = new Date(year, month, 1).getDay();
  const startOffset = (firstDay === 0 ? 6 : firstDay - 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalSlots = 42; // 6 weeks

  const today = new Date();

  for (let i = 0; i < totalSlots; i++) {
    const cellDate = new Date(year, month, i - startOffset + 1);
    const dateStr = formatDateLocal(cellDate);
    const cell = document.createElement('div');
    cell.className = 'month-cell';
    if (cellDate.getMonth() !== month) cell.className += ' not-current';
    if (cellDate.toDateString() === today.toDateString()) cell.className += ' today-cell';

    cell.innerHTML = `<div class="month-cell-num">${cellDate.getDate()}</div>`;

    const dayEvs = events.filter(e => e.date === dateStr);
    const dayDls = deadlines.filter(dl => dl.date === dateStr);

    const evWrap = document.createElement('div');
    evWrap.className = 'month-events';

    dayDls.forEach(dl => {
      const tiny = document.createElement('div');
      tiny.className = 'month-event-tiny is-deadline';
      tiny.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:10px;height:10px;vertical-align:middle;margin-right:2px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg> ${dl.title}`;
      evWrap.appendChild(tiny);
    });

    dayEvs.slice(0, 3).forEach(ev => {
      const tiny = document.createElement('div');
      tiny.className = 'month-event-tiny';
      tiny.style.background = ev.color || TYPE_COLOR[ev.type];
      tiny.textContent = ev.title;
      tiny.onclick = (e) => { e.stopPropagation(); openEditModal(ev.id); };
      evWrap.appendChild(tiny);
    });

    if (dayEvs.length > 3) {
      const more = document.createElement('div');
      more.style.fontSize = '0.6rem';
      more.style.color = 'var(--text-3)';
      more.textContent = `+${dayEvs.length - 3} more`;
      evWrap.appendChild(more);
    }

    cell.appendChild(evWrap);
    cell.onclick = () => {
      openEventModal();
      setTimeout(() => { document.getElementById('event-date')._flatpickr.setDate(dateStr); }, 50);
    };
    grid.appendChild(cell);
  }
}

function changeMonth(dir) {
  monthOffset += dir;
  renderMonthView();
}

// ===== RENDER TODAY VIEW =====
function renderTodayFullView() {
  const now = new Date();
  const dateStr = formatDateLocal(now);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // Update Big Hero
  const hr = now.getHours();
  let g = "สวัสดีตอนเช้า";
  if (hr >= 12 && hr < 17) g = "สวัสดีตอนบ่าย";
  if (hr >= 17 && hr < 21) g = "สวัสดีตอนเย็น";
  if (hr >= 21 || hr < 5) g = "สวัสดีตอนดึก";
  if (hr >= 5 && hr < 12) g = "สวัสดีตอนเช้า";

  document.getElementById('today-greeting-big').textContent = g;

  const dayName = DAYS[(now.getDay() + 6) % 7];
  document.getElementById('today-full-date-big').textContent = `${dayName}, ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;

  const todayEvs = events.filter(e => e.date === dateStr).sort((a, b) => a.start.localeCompare(b.start));
  const todayDls = deadlines.filter(dl => dl.date === dateStr);

  // Stats
  const finishedEvs = todayEvs.filter(e => {
    const [h, m] = e.end.split(':').map(Number);
    return (now.getHours() > h) || (now.getHours() === h && now.getMinutes() >= m);
  });
  const progress = todayEvs.length ? Math.round((finishedEvs.length / todayEvs.length) * 100) : 0;

  document.getElementById('today-progress-circle').style.strokeDasharray = `${progress}, 100`;
  document.getElementById('today-progress-text').textContent = `${progress}%`;
  document.getElementById('today-count-text').textContent = todayEvs.length;
  document.getElementById('today-deadline-count').textContent = todayDls.length;

  // Timeline
  const tl = document.getElementById('today-full-timeline');
  tl.innerHTML = '';
  if (!todayEvs.length) {
    tl.innerHTML = `
      <div class="empty-state-card">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:40px;opacity:0.3;margin-bottom:12px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        <p>วันนี้ไม่มีกิจกรรมที่บันทึกไว้</p>
      </div>`;
  } else {
    todayEvs.forEach(ev => {
      const card = document.createElement('div');
      card.className = 'today-event-card';
      const [eh, em] = ev.end.split(':').map(Number);
      const isPast = (now.getHours() > eh) || (now.getHours() === eh && now.getMinutes() > em);
      if (isPast) card.classList.add('is-past');

      card.innerHTML = `
        <div class="today-event-time">${ev.start} - ${ev.end}</div>
        <div class="today-event-info">
          <div class="today-event-title">${ev.title}</div>
          <div class="today-event-meta">
            <span class="type-pill" style="background:${TYPE_BG[ev.type]}; color:${TYPE_COLOR[ev.type]}">${TYPE_ICONS[ev.type] || ''} ${ev.type}</span>
            ${ev.note ? `<span class="note-pill"><svg viewBox="0 0 20 20" fill="currentColor" style="width:12px;"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd" /></svg> ${ev.note}</span>` : ''}
          </div>
        </div>
      `;
      card.onclick = () => openEditModal(ev.id);
      tl.appendChild(card);
    });
  }

  // Deadlines & Important
  const imp = document.getElementById('today-important-list');
  imp.innerHTML = '';
  if (!todayDls.length) {
    imp.innerHTML = '<div class="empty-state-card" style="font-size:0.8rem;padding:20px;">ไม่มี Deadline ในวันนี้</div>';
  } else {
    todayDls.forEach(dl => {
      const div = document.createElement('div');
      div.className = 'today-imp-item';
      div.innerHTML = `
        <div class="imp-icon"><svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd" /></svg></div>
        <div class="imp-content">
          <div class="imp-title">${dl.title}</div>
          <div class="imp-desc">Due Today</div>
        </div>
      `;
      imp.appendChild(div);
    });
  }
}

// ===== RENDER SIDEBAR =====
function renderSidebar() {
  renderTodayFocus();
  renderDeadlines();
}

function renderTodayFocus() {
  const dateStr = formatDateLocal(new Date());
  const todayEvs = events.filter(e => e.date === dateStr).sort((a, b) => a.start.localeCompare(b.start));
  const list = document.getElementById('today-focus-list');
  const badge = document.getElementById('today-event-count');
  badge.textContent = `${todayEvs.length} tasks`;

  if (!todayEvs.length) {
    list.innerHTML = `
      <div class="empty-state-small">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon-empty"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        No tasks today
      </div>`;
    return;
  }
  list.innerHTML = '';
  todayEvs.forEach(ev => {
    const color = ev.color || TYPE_COLOR[ev.type] || '#6366f1';
    const div = document.createElement('div');
    div.className = 'focus-item';
    div.innerHTML = `
      <div style="color:${color}">${TYPE_ICONS[ev.type] || ''}</div>
      <div class="focus-text">
        <div class="focus-title">${ev.title}</div>
        <div class="focus-time">${ev.start} – ${ev.end}</div>
      </div>`;
    div.onclick = () => openEditModal(ev.id);
    list.appendChild(div);
  });
}

function renderDeadlines() {
  const list = document.getElementById('deadline-list');
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const sorted = [...deadlines].sort((a, b) => new Date(a.date) - new Date(b.date));

  if (!sorted.length) {
    list.innerHTML = `
      <div class="empty-state-small">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon-empty"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
        No upcoming deadlines
      </div>`;
    return;
  }
  list.innerHTML = '';
  sorted.forEach(dl => {
    const due = new Date(dl.date); due.setHours(0, 0, 0, 0);
    const diff = Math.round((due - now) / 86400000);
    let urgClass = 'later', urgText = `${diff}d left`;
    if (diff < 0) { urgClass = 'urgent'; urgText = 'Overdue'; }
    else if (diff <= 2) { urgClass = 'urgent'; urgText = diff === 0 ? 'Today!' : `${diff}d left`; }
    else if (diff <= 5) { urgClass = 'soon'; }

    const div = document.createElement('div');
    div.className = 'deadline-item';
    div.dataset.id = dl.id;
    div.innerHTML = `
      <span class="deadline-urgency ${urgClass}">${urgText}</span>
      <div class="deadline-text">
        <div class="deadline-title">${dl.title}</div>
        <div class="deadline-date">${dl.date}</div>
      </div>
      <button class="deadline-del" onclick="deleteDeadline('${dl.id}')" title="ลบ">
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zm-1 6a1 1 0 112 0v4a1 1 0 11-2 0V8zm4 0a1 1 0 112 0v4a1 1 0 11-2 0V8z" clip-rule="evenodd"/></svg>
      </button>`;
    list.appendChild(div);
  });
}

function renderWeeklyStats() {
  const cats = ['study', 'work', 'meeting', 'personal', 'exam'];
  const counts = {};
  cats.forEach(c => counts[c] = events.filter(e => e.type === c).length);
  const total = events.length || 1;

  const grid = document.createElement('div');
  grid.className = 'stats-grid';
  grid.innerHTML = `
    <div class="stat-card"><div class="stat-card-num">${events.length}</div><div class="stat-card-label">Total Events</div></div>
    <div class="stat-card"><div class="stat-card-num">${deadlines.length}</div><div class="stat-card-label">Deadlines</div></div>
    <div class="stat-card"><div class="stat-card-num">${counts.study}</div><div class="stat-card-label">Study</div></div>
    <div class="stat-card"><div class="stat-card-num">${counts.work + counts.meeting}</div><div class="stat-card-label">Work/Meeting</div></div>`;

  const bars = document.createElement('div');
  bars.className = 'progress-bar-row';
  cats.forEach(c => {
    const pct = Math.round((counts[c] / total) * 100);
    if (!counts[c]) return;
    bars.innerHTML += `
      <div class="progress-label"><span>${c}</span><span>${counts[c]}</span></div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${TYPE_COLOR[c]}"></div></div>`;
  });

  const ws = document.getElementById('weekly-stats');
  ws.innerHTML = '';
  ws.appendChild(grid);
  ws.appendChild(bars);
}

// ===== SORTABLE =====
function initSortable() {
  const el = document.getElementById('deadline-list');
  if (el && typeof Sortable !== 'undefined') {
    Sortable.create(el, {
      animation: 150,
      onEnd: () => {
        const ids = [...el.querySelectorAll('.deadline-item')].map(d => d.dataset.id);
        deadlines = ids.map(id => deadlines.find(d => d.id === id)).filter(Boolean);
        saveData();
      }
    });
  }
}

// ===== MODAL EVENT =====
function openEventModal() {
  editingId = null;
  document.getElementById('modal-title').innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd"/></svg> Add Event`;
  document.getElementById('form-submit-btn').innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd"/></svg> เพิ่มกิจกรรม`;
  document.getElementById('event-form').reset();
  document.getElementById('edit-event-id').value = '';
  document.getElementById('btn-delete-event').style.display = 'none';
  selectedColor = '#f59e0b';
  document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
  document.querySelector('.color-swatch[data-color="#f59e0b"]')?.classList.add('active');
  document.getElementById('event-modal-overlay').classList.add('open');
}

function openEditModal(id) {
  const ev = events.find(e => e.id === id);
  if (!ev) return;
  editingId = id;
  document.getElementById('modal-title').innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/></svg> Edit Event`;
  document.getElementById('form-submit-btn').innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/></svg> บันทึก`;
  document.getElementById('btn-delete-event').style.display = 'flex';
  document.getElementById('edit-event-id').value = id;
  document.getElementById('event-title').value = ev.title;
  document.getElementById('event-date')._flatpickr.setDate(ev.date || '');
  document.getElementById('event-type').value = ev.type;
  document.getElementById('event-note').value = ev.note || '';

  const startPicker = document.getElementById('event-start')._flatpickr;
  const endPicker = document.getElementById('event-end')._flatpickr;
  if (startPicker) startPicker.setDate(ev.start);
  if (endPicker) endPicker.setDate(ev.end);

  selectedColor = ev.color || TYPE_COLOR[ev.type] || '#6366f1';
  document.querySelectorAll('.color-swatch').forEach(s => {
    s.classList.toggle('active', s.dataset.color === selectedColor);
  });

  document.getElementById('event-modal-overlay').classList.add('open');
}

function closeEventModal(e) {
  if (e && e.target !== document.getElementById('event-modal-overlay')) return;
  document.getElementById('event-modal-overlay').classList.remove('open');
}

// ===== MODAL DEADLINE =====
function openDeadlineModal() {
  document.getElementById('deadline-form').reset();
  document.getElementById('deadline-modal-overlay').classList.add('open');
}

function closeDeadlineModal(e) {
  if (e && e.target !== document.getElementById('deadline-modal-overlay')) return;
  document.getElementById('deadline-modal-overlay').classList.remove('open');
}

// ===== FORM SUBMIT =====
function handleFormSubmit(e) {
  e.preventDefault();
  const title = document.getElementById('event-title').value.trim();
  const date = document.getElementById('event-date').value;
  const type = document.getElementById('event-type').value;
  const start = document.getElementById('event-start').value;
  const end = document.getElementById('event-end').value;
  const note = document.getElementById('event-note').value.trim();

  if (!title || !date || !type || !start || !end) return;
  if (start >= end) { showToast('เวลาเริ่มต้องน้อยกว่าเวลาจบ', 'error'); return; }

  NProgress.start();

  if (editingId) {
    const idx = events.findIndex(ev => ev.id === editingId);
    if (idx > -1) events[idx] = { ...events[idx], title, date, type, start, end, note, color: selectedColor };
    showToast('✏️ แก้ไขกิจกรรมแล้ว', 'success');
  } else {
    events.push({ id: Date.now().toString(), title, date, type, start, end, note, color: selectedColor });
    showToast('✅ เพิ่มกิจกรรมแล้ว', 'success');
  }

  saveData();
  document.getElementById('event-modal-overlay').classList.remove('open');
  if (currentView === 'week') renderWeekView();
  if (currentView === 'month') renderMonthView();
  if (currentView === 'today') renderTodayFullView();
  renderSidebar();
  renderWeeklyStats();
  NProgress.done();
}

function handleDeadlineSubmit(e) {
  e.preventDefault();
  const title = document.getElementById('deadline-title').value.trim();
  const date = document.getElementById('deadline-date').value;
  const type = document.getElementById('deadline-type').value;
  if (!title || !date) return;

  deadlines.push({ id: Date.now().toString(), title, date, type });
  saveData();
  showToast('🔥 เพิ่ม Deadline แล้ว', 'success');
  document.getElementById('deadline-modal-overlay').classList.remove('open');
  renderDeadlines();
  renderWeeklyStats();
}

// ===== DELETE =====
function deleteDeadline(id) {
  deadlines = deadlines.filter(d => d.id !== id);
  saveData();
  renderDeadlines();
  renderWeeklyStats();
  showToast('🗑️ ลบ Deadline แล้ว', 'info');
}

async function deleteEvent(id) {
  const result = await Swal.fire({
    title: 'ลบกิจกรรม?',
    text: 'ไม่สามารถกู้คืนได้',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#ef4444',
    cancelButtonColor: '#6366f1',
    confirmButtonText: 'ลบ',
    cancelButtonText: 'ยกเลิก',
    background: document.body.dataset.theme === 'dark' ? '#1a1d2e' : '#fff',
    color: document.body.dataset.theme === 'dark' ? '#f1f5f9' : '#1f2937',
    borderRadius: '14px'
  });
  if (!result.isConfirmed) return;
  events = events.filter(e => e.id !== id);
  saveData();
  document.getElementById('event-modal-overlay').classList.remove('open');
  if (currentView === 'week') renderCalendar();
  if (currentView === 'month') renderMonthView();
  renderSidebar();
  renderWeeklyStats();
  showToast('🗑️ ลบกิจกรรมแล้ว', 'info');
}

// ===== QUICK ADD =====
function quickAddFromSlot(date, time) {
  openEventModal();
  setTimeout(() => {
    document.getElementById('event-date')._flatpickr.setDate(date);
    const sp = document.getElementById('event-start')._flatpickr;
    if (sp) sp.setDate(time);
  }, 50);
}

// ===== COLOR =====
function selectColor(color, el) {
  selectedColor = color;
  document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
  el.classList.add('active');
}

function selectCustomColor(val) {
  selectedColor = val;
  document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
}

function updateTypeColor() {
  const type = document.getElementById('event-type').value;
  if (!type) return;
  const color = TYPE_COLOR[type];
  if (color) {
    selectedColor = color;
    document.querySelectorAll('.color-swatch').forEach(s => {
      s.classList.toggle('active', s.dataset.color === color);
    });
  }
}

// ===== THEME =====
function toggleTheme() {
  const body = document.body;
  const isDark = body.dataset.theme === 'dark';
  body.dataset.theme = isDark ? 'light' : 'dark';
  localStorage.setItem('planday_theme', body.dataset.theme);
  document.getElementById('theme-icon-moon').style.display = isDark ? '' : 'none';
  document.getElementById('theme-icon-sun').style.display = isDark ? 'none' : '';
}

// Apply saved theme
(function () {
  const t = localStorage.getItem('planday_theme') || 'light';
  document.body.dataset.theme = t;
  if (t === 'dark') {
    document.getElementById('theme-icon-moon').style.display = 'none';
    document.getElementById('theme-icon-sun').style.display = '';
  }
})();

// ===== SAVE =====
function saveData() {
  localStorage.setItem('planday_events', JSON.stringify(events));
  localStorage.setItem('planday_deadlines', JSON.stringify(deadlines));
}

// ===== TOAST =====
function showToast(msg, type = 'success') {
  const colors = { success: '#22c55e', error: '#ef4444', info: '#6366f1', warning: '#f59e0b' };
  Toastify({
    text: msg, duration: 3000, gravity: 'top', position: 'right',
    style: { background: colors[type] || colors.success, borderRadius: '10px', fontFamily: 'Inter, sans-serif', fontWeight: '600', fontSize: '0.85rem' },
    stopOnFocus: true
  }).showToast();
}

// ===== KEYBOARD =====
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('event-modal-overlay').classList.remove('open');
    document.getElementById('deadline-modal-overlay').classList.remove('open');
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') { e.preventDefault(); openEventModal(); }
});

// ===== SAMPLE DATA =====
if (!events.length) {
  const todayStr = formatDateLocal(new Date());
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = formatDateLocal(tomorrow);
  const next2 = new Date(); next2.setDate(next2.getDate() + 2);
  const next2Str = formatDateLocal(next2);

  events = [
    { id: '1', title: 'อ่าน JavaScript', date: todayStr, start: '09:00', end: '11:00', type: 'study', color: '#f59e0b', note: 'Chapter 8-10' },
    { id: '2', title: 'ทำ Assignment', date: todayStr, start: '13:00', end: '15:00', type: 'work', color: '#10b981', note: '' },
    { id: '3', title: 'Team Meeting', date: tomorrowStr, start: '10:00', end: '11:00', type: 'meeting', color: '#8b5cf6', note: 'Zoom' },
    { id: '4', title: 'อ่านหนังสือสอบ', date: next2Str, start: '08:00', end: '10:00', type: 'exam', color: '#ef4444', note: 'Midterm prep' },
  ];
  deadlines = [
    { id: 'd1', title: 'ส่งโปรเจกต์', date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10), type: 'work' },
    { id: 'd2', title: 'Midterm Exam', date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10), type: 'exam' },
  ];
  saveData();
}
