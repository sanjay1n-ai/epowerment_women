/* ═══════════════════════════════════════════════════
   SheFlow – Complete Application Logic
   script.js
═══════════════════════════════════════════════════ */

// ── HELPERS ──────────────────────────────────────
const $ = id => document.getElementById(id);
const today = () => new Date().toISOString().split('T')[0];

function save(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
function load(key, def) { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } }

function showToast(msg, dur = 3000) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), dur);
}

function formatTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hr = parseInt(h);
  return `${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`;
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function daysFromNow(dateStr) {
  const diff = new Date(dateStr + 'T00:00:00') - new Date(today() + 'T00:00:00');
  return Math.ceil(diff / 86400000);
}

// ── STATE ─────────────────────────────────────────
let currentUser = null;
let state = {};

function loadState() {
  if (!currentUser) return;
  const k = `sf_${currentUser.email}`;
  state = load(k, {
    tasks: [], events: [], plannerSlots: [],
    water: 0, sleep: 0, period: { date: '', cycle: 28 },
    moods: {}, goals: [], reminders: [], contacts: [],
    profile: { name: currentUser.name },
    darkMode: true,
    productivityHistory: {}
  });
}

function saveState() {
  if (!currentUser) return;
  save(`sf_${currentUser.email}`, state);
}

// ── PRODUCTIVITY SCORE ────────────────────────────
function calcScore() {
  const todayTasks = state.tasks.filter(t => !t.deadline || t.deadline.startsWith(today()));
  const done = todayTasks.filter(t => t.completed).length;
  const taskScore = todayTasks.length > 0 ? (done / todayTasks.length) * 40 : 0;
  const waterScore = Math.min(state.water / 8, 1) * 30;
  const goalAvg = state.goals.length > 0
    ? state.goals.reduce((s, g) => s + g.progress, 0) / state.goals.length / 100 : 0;
  const goalScore = goalAvg * 30;
  const score = Math.round(taskScore + waterScore + goalScore);
  state.productivityHistory[today()] = score;
  saveState();
  return score;
}

function updateScoreUI(score) {
  $('topbarScore').textContent = score;
  $('dScore').textContent = score;
  $('scoreRingVal').textContent = score;
  const offset = 314 - (score / 100) * 314;
  $('scoreRing').style.strokeDashoffset = offset;
}

// ═══════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════
function initAuth() {
  $('showSignup').addEventListener('click', () => { $('loginCard').classList.add('hidden'); $('signupCard').classList.remove('hidden'); });
  $('showLogin').addEventListener('click', () => { $('signupCard').classList.add('hidden'); $('loginCard').classList.remove('hidden'); });

  // Password toggles
  document.querySelectorAll('.pw-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = $(btn.dataset.target);
      inp.type = inp.type === 'password' ? 'text' : 'password';
      btn.querySelector('i').className = inp.type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
    });
  });

  $('signupBtn').addEventListener('click', handleSignup);
  $('loginBtn').addEventListener('click', handleLogin);
  [$('loginEmail'), $('loginPassword')].forEach(el => el.addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); }));
  [$('signupName'), $('signupEmail'), $('signupPassword')].forEach(el => el.addEventListener('keydown', e => { if (e.key === 'Enter') handleSignup(); }));
}

function handleSignup() {
  const name = $('signupName').value.trim();
  const email = $('signupEmail').value.trim().toLowerCase();
  const password = $('signupPassword').value;
  const err = $('signupError');

  if (!name) { err.textContent = 'Please enter your name.'; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Enter a valid email address.'; return; }
  if (password.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return; }

  const users = load('sf_users', {});
  if (users[email]) { err.textContent = 'An account with this email already exists.'; return; }

  users[email] = { name, email, password };
  save('sf_users', users);
  err.textContent = '';
  showToast('🎉 Account created! Please sign in.');
  $('signupCard').classList.add('hidden');
  $('loginCard').classList.remove('hidden');
  $('loginEmail').value = email;
}

function handleLogin() {
  const email = $('loginEmail').value.trim().toLowerCase();
  const password = $('loginPassword').value;
  const err = $('loginError');

  if (!email || !password) { err.textContent = 'Please fill in all fields.'; return; }

  const users = load('sf_users', {});
  const user = users[email];
  if (!user || user.password !== password) { err.textContent = 'Invalid email or password.'; return; }

  err.textContent = '';
  currentUser = user;
  save('sf_session', email);
  loadState();
  launchApp();
}

function handleLogout() {
  currentUser = null;
  state = {};
  localStorage.removeItem('sf_session');
  $('appScreen').classList.add('hidden');
  $('chatbotWrap').classList.add('hidden');
  $('authScreen').classList.remove('hidden');
  $('loginEmail').value = '';
  $('loginPassword').value = '';
  $('loginError').textContent = '';
}

function checkSession() {
  const email = load('sf_session', null);
  if (email) {
    const users = load('sf_users', {});
    if (users[email]) {
      currentUser = users[email];
      loadState();
      launchApp();
      return true;
    }
  }
  return false;
}

function launchApp() {
  $('authScreen').classList.add('hidden');
  $('appScreen').classList.remove('hidden');
  $('chatbotWrap').classList.remove('hidden');

  // Apply theme
  document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
  $('darkToggle').checked = state.darkMode;

  // Set user info
  const name = state.profile.name || currentUser.name;
  $('userName').textContent = name;
  $('userAvatar').textContent = name.charAt(0).toUpperCase();
  $('topbarAvatar').textContent = name.charAt(0).toUpperCase();

  navigateTo('dashboard');
  initRemindersCheck();
  initEventAlerts();
}

// ═══════════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════════
function initNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(item.dataset.page);
      $('sidebar').classList.remove('open');
    });
  });

  document.querySelectorAll('.btn-link').forEach(el => {
    el.addEventListener('click', () => navigateTo(el.dataset.page));
  });

  $('hamburger').addEventListener('click', () => $('sidebar').classList.toggle('open'));
  $('sidebarClose').addEventListener('click', () => $('sidebar').classList.remove('open'));
  $('logoutBtn').addEventListener('click', handleLogout);

  // Close sidebar on outside click (mobile)
  document.addEventListener('click', e => {
    const sb = $('sidebar');
    if (sb.classList.contains('open') && !sb.contains(e.target) && e.target !== $('hamburger')) {
      sb.classList.remove('open');
    }
  });
}

function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pg = $(`page-${page}`);
  const nav = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (pg) pg.classList.add('active');
  if (nav) nav.classList.add('active');

  const renders = {
    dashboard: renderDashboard, tasks: renderTasks, events: renderEvents,
    planner: renderPlanner, health: renderHealth, mood: renderMood,
    goals: renderGoals, reminders: renderReminders, safety: renderContacts,
    analytics: renderAnalytics, settings: renderSettings
  };
  if (renders[page]) renders[page]();
}

// ═══════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════
function renderDashboard() {
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const name = state.profile.name || currentUser.name;
  $('greetingText').textContent = `${greet}, ${name} 🌸`;
  $('welcomeMsg').textContent = `${greet}, ${name}!`;
  $('welcomeSub').textContent = 'Here\'s your daily overview ✨';
  $('todayDate').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const score = calcScore();
  updateScoreUI(score);

  $('dTasksDone').textContent = state.tasks.filter(t => t.completed).length;
  $('dWater').textContent = state.water;
  $('dSleep').textContent = state.sleep + 'h';

  // Tasks preview
  const tl = $('dashTasksList');
  tl.innerHTML = '';
  const pending = state.tasks.filter(t => !t.completed).slice(0, 5);
  if (!pending.length) {
    tl.innerHTML = '<li style="color:var(--text3);font-size:0.83rem;padding:8px">No pending tasks 🎉</li>';
  } else {
    pending.forEach(t => {
      const li = document.createElement('li');
      li.className = `dash-task-item${t.completed ? ' done' : ''}`;
      li.innerHTML = `<span class="pdot ${t.priority}"></span><span>${t.title}</span>`;
      tl.appendChild(li);
    });
  }

  // Events preview
  const el = $('dashEventsList');
  el.innerHTML = '';
  const upcoming = state.events
    .filter(e => e.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);
  if (!upcoming.length) {
    el.innerHTML = '<li style="color:var(--text3);font-size:0.83rem;padding:8px">No upcoming events</li>';
  } else {
    upcoming.forEach(ev => {
      const li = document.createElement('li');
      li.className = 'dash-event-item';
      const d = daysFromNow(ev.date);
      li.innerHTML = `<span class="event-dot"></span><span style="flex:1">${ev.title}</span><span style="font-size:0.72rem;color:var(--text2)">${d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : formatDate(ev.date)}</span>`;
      el.appendChild(li);
    });
  }

  // Mood
  const todayMood = state.moods[today()];
  $('dashMood').innerHTML = todayMood
    ? `<span title="${todayMood.mood}">${todayMood.emoji}</span>`
    : '<span class="nd">Not logged yet</span>';

  // Water
  $('dWaterNum').textContent = state.water;
  $('dWaterFill').style.width = Math.min(state.water / 8 * 100, 100) + '%';
}

// ═══════════════════════════════════════════════════
// TASKS
// ═══════════════════════════════════════════════════
let taskFilter = 'all';

function initTasks() {
  $('addTaskBtn').addEventListener('click', addTask);
  $('taskInput').addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
  document.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      taskFilter = btn.dataset.filter;
      renderTasks();
    });
  });
}

function addTask() {
  const title = $('taskInput').value.trim();
  if (!title) { showToast('⚠️ Please enter a task title'); return; }
  state.tasks.unshift({ id: Date.now(), title, priority: $('taskPriority').value, deadline: $('taskDeadline').value, completed: false, createdAt: today() });
  saveState();
  $('taskInput').value = '';
  $('taskDeadline').value = '';
  renderTasks();
  showToast('✅ Task added!');
}

function renderTasks() {
  const list = $('tasksList');
  list.innerHTML = '';
  let items = [...state.tasks];
  if (taskFilter === 'pending') items = items.filter(t => !t.completed);
  if (taskFilter === 'completed') items = items.filter(t => t.completed);
  if (taskFilter === 'high') items = items.filter(t => t.priority === 'high');

  if (!items.length) { list.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:0.9rem">No tasks found</div>'; return; }

  items.forEach(task => {
    const div = document.createElement('div');
    div.className = `task-item${task.completed ? ' completed' : ''}`;
    let deadlineHtml = '';
    if (task.deadline) {
      const dt = new Date(task.deadline);
      const isOverdue = !task.completed && new Date(task.deadline) < new Date();
      deadlineHtml = `<span class="deadline-txt${isOverdue ? ' overdue' : ''}"><i class="fas fa-clock"></i> ${dt.toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span>`;
    }
    div.innerHTML = `
      <div class="task-check ${task.completed ? 'checked' : ''}" data-id="${task.id}">
        ${task.completed ? '<i class="fas fa-check" style="font-size:0.65rem"></i>' : ''}
      </div>
      <div class="task-info">
        <div class="task-title">${task.title}</div>
        <div class="task-meta"><span class="pchip ${task.priority}">${task.priority}</span>${deadlineHtml}</div>
      </div>
      <div style="display:flex;gap:5px">
        <button class="item-edit-btn" data-id="${task.id}" title="Edit"><i class="fas fa-pen"></i></button>
        <button class="item-del-btn" data-id="${task.id}" title="Delete"><i class="fas fa-trash"></i></button>
      </div>`;
    list.appendChild(div);
  });

  list.querySelectorAll('.task-check').forEach(el => el.addEventListener('click', () => { const t = state.tasks.find(t => t.id === +el.dataset.id); if (t) { t.completed = !t.completed; saveState(); renderTasks(); renderDashboard(); } }));
  list.querySelectorAll('.item-del-btn').forEach(el => el.addEventListener('click', () => { state.tasks = state.tasks.filter(t => t.id !== +el.dataset.id); saveState(); renderTasks(); showToast('🗑️ Task deleted'); }));
  list.querySelectorAll('.item-edit-btn').forEach(el => el.addEventListener('click', () => { const t = state.tasks.find(t => t.id === +el.dataset.id); if (!t) return; const v = prompt('Edit task:', t.title); if (v?.trim()) { t.title = v.trim(); saveState(); renderTasks(); showToast('✏️ Task updated'); } }));
}

// ═══════════════════════════════════════════════════
// EVENTS
// ═══════════════════════════════════════════════════
function initEvents() {
  $('addEventBtn').addEventListener('click', addEvent);
  $('eventTitle').addEventListener('keydown', e => { if (e.key === 'Enter') addEvent(); });
}

function addEvent() {
  const title = $('eventTitle').value.trim();
  const date = $('eventDate').value;
  const time = $('eventTime').value;
  if (!title || !date) { showToast('⚠️ Please enter title and date'); return; }
  state.events.push({ id: Date.now(), title, date, time });
  state.events.sort((a, b) => a.date.localeCompare(b.date));
  saveState();
  $('eventTitle').value = ''; $('eventDate').value = ''; $('eventTime').value = '';
  renderEvents();
  showToast('📅 Event added!');
}

function renderEvents() {
  const list = $('eventsList');
  list.innerHTML = '';
  if (!state.events.length) { list.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:0.9rem">No events yet</div>'; return; }

  state.events.forEach(ev => {
    const d = daysFromNow(ev.date);
    const isPast = d < 0;
    const div = document.createElement('div');
    div.className = 'event-item';
    div.innerHTML = `
      <span class="event-dot"></span>
      <div class="event-info">
        <div class="event-title">${ev.title}</div>
        <div class="event-meta">
          <span class="event-datetime"><i class="fas fa-calendar"></i> ${formatDate(ev.date)}${ev.time ? ' · ' + formatTime(ev.time) : ''}</span>
          ${!isPast ? `<span class="event-upcoming">${d === 0 ? 'Today!' : d === 1 ? 'Tomorrow' : `In ${d} days`}</span>` : '<span style="font-size:0.7rem;color:var(--text3)">Past</span>'}
        </div>
      </div>
      <button class="item-del-btn" data-id="${ev.id}"><i class="fas fa-trash"></i></button>`;
    list.appendChild(div);
  });

  list.querySelectorAll('.item-del-btn').forEach(el => el.addEventListener('click', () => { state.events = state.events.filter(e => e.id !== +el.dataset.id); saveState(); renderEvents(); showToast('🗑️ Event removed'); }));
}

function initEventAlerts() {
  const upcoming = state.events.filter(e => daysFromNow(e.date) === 0 || daysFromNow(e.date) === 1);
  upcoming.forEach(ev => {
    const d = daysFromNow(ev.date);
    setTimeout(() => showToast(`📅 ${d === 0 ? 'Today' : 'Tomorrow'}: ${ev.title}`, 5000), 2000);
  });
}

// ═══════════════════════════════════════════════════
// PLANNER
// ═══════════════════════════════════════════════════
function initPlanner() {
  $('addPlannerBtn').addEventListener('click', addPlannerSlot);
  $('plannerActivity').addEventListener('keydown', e => { if (e.key === 'Enter') addPlannerSlot(); });
}

function addPlannerSlot() {
  const time = $('plannerTime').value;
  const activity = $('plannerActivity').value.trim();
  if (!time || !activity) { showToast('⚠️ Fill in time and activity'); return; }
  state.plannerSlots.push({ id: Date.now(), time, activity });
  state.plannerSlots.sort((a, b) => a.time.localeCompare(b.time));
  saveState();
  $('plannerTime').value = ''; $('plannerActivity').value = '';
  renderPlanner();
  showToast('📅 Activity added!');
}

function renderPlanner() {
  const container = $('plannerTimeline');
  container.innerHTML = '';
  if (!state.plannerSlots.length) { container.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:0.9rem">No activities planned yet</div>'; return; }
  const now = new Date();
  const cur = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

  state.plannerSlots.forEach(slot => {
    const isNow = slot.time <= cur && cur <= slot.time.replace(/^(\d+):/, h => `${String(parseInt(h)+1).padStart(2,'0')}:`);
    const div = document.createElement('div');
    div.className = 'planner-slot';
    div.innerHTML = `
      <div class="planner-time">${formatTime(slot.time)}</div>
      <div class="planner-dot${isNow ? ' now' : ''}"></div>
      <div class="planner-content${isNow ? ' now-slot' : ''}">
        <span class="planner-act">${slot.activity}</span>
        <button class="planner-del" data-id="${slot.id}"><i class="fas fa-times"></i></button>
      </div>`;
    container.appendChild(div);
  });

  container.querySelectorAll('.planner-del').forEach(btn => {
    btn.addEventListener('click', () => { state.plannerSlots = state.plannerSlots.filter(s => s.id !== +btn.dataset.id); saveState(); renderPlanner(); showToast('🗑️ Removed'); });
  });
}

// ═══════════════════════════════════════════════════
// HEALTH
// ═══════════════════════════════════════════════════
function initHealth() {
  $('addWaterBtn').addEventListener('click', () => { if (state.water < 8) { state.water++; saveState(); renderHealth(); renderDashboard(); showToast('💧 Glass added!'); } else showToast('🎉 Daily water goal reached!'); });
  $('resetWaterBtn').addEventListener('click', () => { state.water = 0; saveState(); renderHealth(); renderDashboard(); showToast('Water reset'); });
  $('dashAddWater').addEventListener('click', () => { if (state.water < 8) { state.water++; saveState(); renderDashboard(); showToast('💧 Glass added!'); } });
  $('saveSleepBtn').addEventListener('click', () => {
    const h = parseFloat($('sleepHours').value);
    if (isNaN(h) || h < 0 || h > 24) { showToast('⚠️ Enter valid hours (0–24)'); return; }
    state.sleep = h; saveState(); renderHealth(); renderDashboard(); showToast('😴 Sleep logged!');
  });
  $('savePeriodBtn').addEventListener('click', () => {
    const date = $('periodDate').value;
    const cycle = parseInt($('cycleLength').value);
    if (!date) { showToast('⚠️ Enter your last period date'); return; }
    state.period = { date, cycle }; saveState(); renderHealth(); showToast('📅 Period tracked!');
  });
}

function renderHealth() {
  // Water glasses
  const gEl = $('waterGlasses');
  gEl.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('span');
    s.className = `glass-ico ${i < state.water ? 'full' : 'empty'}`;
    s.textContent = '💧';
    gEl.appendChild(s);
  }
  $('waterCount').textContent = state.water;
  $('waterBarFill').style.width = (state.water / 8 * 100) + '%';

  // Sleep
  $('sleepLogged').textContent = state.sleep;
  $('sleepBarFill').style.width = Math.min(state.sleep / 8 * 100, 100) + '%';
  if (state.sleep) $('sleepHours').value = state.sleep;

  // Period
  if (state.period.date) {
    $('periodDate').value = state.period.date;
    $('cycleLength').value = state.period.cycle;
    const next = new Date(state.period.date + 'T00:00:00');
    next.setDate(next.getDate() + state.period.cycle);
    const dLeft = Math.ceil((next - new Date()) / 86400000);
    $('periodResult').innerHTML = `
      <div>📅 Last period: <strong>${formatDate(state.period.date)}</strong></div>
      <div>🔮 Next expected: <strong>${formatDate(next.toISOString().split('T')[0])}</strong></div>
      <div>${dLeft > 0 ? `⏳ ${dLeft} days away` : '🌸 Period may have started'}</div>`;
  }
}

// ═══════════════════════════════════════════════════
// MOOD
// ═══════════════════════════════════════════════════
let moodChartInst = null;

function initMood() {
  document.querySelectorAll('.mood-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      state.moods[today()] = { mood: btn.dataset.mood, emoji: btn.dataset.emoji };
      saveState();
      $('moodSavedMsg').textContent = `${btn.dataset.emoji} Mood saved for today!`;
      setTimeout(() => { $('moodSavedMsg').textContent = ''; }, 3000);
      renderDashboard();
      renderMoodChart();
    });
  });
}

function renderMood() {
  const tm = state.moods[today()];
  if (tm) document.querySelectorAll('.mood-btn').forEach(b => b.classList.toggle('selected', b.dataset.mood === tm.mood));
  renderMoodChart();
}

function renderMoodChart() {
  const ctx = $('moodChart');
  if (!ctx) return;
  const scores = { happy: 5, grateful: 5, excited: 4, calm: 4, tired: 2, stressed: 2, sad: 1, angry: 1 };
  const labels = [], data = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = d.toISOString().split('T')[0];
    labels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
    data.push(state.moods[k] ? (scores[state.moods[k].mood] || 3) : null);
  }
  if (moodChartInst) moodChartInst.destroy();
  moodChartInst = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'Mood', data, borderColor: '#f472b6', backgroundColor: 'rgba(244,114,182,0.1)', borderWidth: 3, pointBackgroundColor: '#a855f7', pointRadius: 6, pointHoverRadius: 9, tension: 0.4, fill: true, spanGaps: true }] },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 5, ticks: { stepSize: 1, color: '#a78bca' }, grid: { color: 'rgba(168,85,247,0.1)' } }, x: { ticks: { color: '#a78bca' }, grid: { display: false } } } }
  });
}

// ═══════════════════════════════════════════════════
// GOALS
// ═══════════════════════════════════════════════════
function initGoals() {
  $('addGoalBtn').addEventListener('click', addGoal);
  $('goalInput').addEventListener('keydown', e => { if (e.key === 'Enter') addGoal(); });
}

function addGoal() {
  const title = $('goalInput').value.trim();
  const pct = Math.min(100, Math.max(0, parseInt($('goalPct').value) || 0));
  if (!title) { showToast('⚠️ Enter a goal'); return; }
  state.goals.push({ id: Date.now(), title, progress: pct });
  saveState();
  $('goalInput').value = ''; $('goalPct').value = 0;
  renderGoals();
  showToast('🎯 Goal added!');
}

function renderGoals() {
  const list = $('goalsList');
  list.innerHTML = '';
  if (!state.goals.length) { list.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:0.9rem">No goals yet. Dream big! 🌟</div>'; return; }
  state.goals.forEach(goal => {
    const div = document.createElement('div');
    div.className = 'goal-item';
    div.innerHTML = `
      <div class="goal-hdr">
        <span class="goal-title">${goal.title}</span>
        <span class="goal-pct">${goal.progress}%</span>
      </div>
      <div class="goal-bar-wrap"><div class="goal-bar-fill" style="width:${goal.progress}%"></div></div>
      <div class="goal-actions">
        <input type="range" min="0" max="100" value="${goal.progress}" data-id="${goal.id}"/>
        <button class="item-del-btn" data-id="${goal.id}"><i class="fas fa-trash"></i></button>
      </div>`;
    list.appendChild(div);
  });
  list.querySelectorAll('input[type=range]').forEach(el => {
    el.addEventListener('input', () => { const g = state.goals.find(g => g.id === +el.dataset.id); if (g) { g.progress = +el.value; saveState(); renderGoals(); } });
  });
  list.querySelectorAll('.item-del-btn').forEach(el => {
    el.addEventListener('click', () => { state.goals = state.goals.filter(g => g.id !== +el.dataset.id); saveState(); renderGoals(); showToast('🗑️ Goal removed'); });
  });
}

// ═══════════════════════════════════════════════════
// REMINDERS
// ═══════════════════════════════════════════════════
function initReminders() {
  $('addReminderBtn').addEventListener('click', addReminder);
  $('reminderText').addEventListener('keydown', e => { if (e.key === 'Enter') addReminder(); });
  $('qrWater').addEventListener('click', () => showToast('💧 Reminder: Drink water now!', 4500));
  $('qrBreak').addEventListener('click', () => showToast('☕ Reminder: Take a 5-min break!', 4500));
  $('qrStretch').addEventListener('click', () => showToast('🧘 Reminder: Stand up and stretch!', 4500));
  $('qrMeds').addEventListener('click', () => showToast('💊 Reminder: Time to take your meds!', 4500));
}

function addReminder() {
  const text = $('reminderText').value.trim();
  const time = $('reminderTime').value;
  if (!text || !time) { showToast('⚠️ Fill in reminder details'); return; }
  state.reminders.push({ id: Date.now(), text, time });
  state.reminders.sort((a, b) => a.time.localeCompare(b.time));
  saveState();
  $('reminderText').value = ''; $('reminderTime').value = '';
  renderReminders();
  showToast('🔔 Reminder set!');
}

function renderReminders() {
  const list = $('remindersList');
  list.innerHTML = '';
  if (!state.reminders.length) { list.innerHTML = '<div style="text-align:center;color:var(--text3);padding:32px;font-size:0.9rem">No reminders set</div>'; return; }
  state.reminders.forEach(r => {
    const div = document.createElement('div');
    div.className = 'reminder-item';
    div.innerHTML = `
      <span class="reminder-time-badge">${formatTime(r.time)}</span>
      <span class="reminder-text-span">${r.text}</span>
      <button class="item-del-btn" data-id="${r.id}"><i class="fas fa-times"></i></button>`;
    list.appendChild(div);
  });
  list.querySelectorAll('.item-del-btn').forEach(el => {
    el.addEventListener('click', () => { state.reminders = state.reminders.filter(r => r.id !== +el.dataset.id); saveState(); renderReminders(); showToast('🗑️ Reminder removed'); });
  });
}

function initRemindersCheck() {
  setInterval(() => {
    const now = new Date();
    const cur = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    state.reminders.forEach(r => { if (r.time === cur) showToast(`🔔 ${r.text}`, 6000); });
    // Water reminder every 2 hours
    if (now.getMinutes() === 0 && now.getHours() % 2 === 0 && state.water < 8) {
      showToast('💧 Time to drink some water!', 5000);
    }
  }, 60000);
}

// ═══════════════════════════════════════════════════
// SAFETY
// ═══════════════════════════════════════════════════
function initSafety() {
  $('sosBtn').addEventListener('click', () => $('sosModal').classList.remove('hidden'));
  $('closeSosModal').addEventListener('click', () => $('sosModal').classList.add('hidden'));
  $('fakeCallBtn').addEventListener('click', scheduleFakeCall);
  $('declineCall').addEventListener('click', () => $('fakeCallModal').classList.add('hidden'));
  $('acceptCall').addEventListener('click', () => { $('fakeCallModal').classList.add('hidden'); showToast('📞 Call ended'); });
  $('addContactBtn').addEventListener('click', addContact);
}

function scheduleFakeCall() {
  const name = $('fakeCallerName').value.trim() || 'Mom';
  const delay = parseInt($('fakeCallDelay').value) || 5;
  showToast(`📞 Fake call from "${name}" in ${delay}s`);
  setTimeout(() => { $('fakeCallerDisplay').textContent = name; $('fakeCallModal').classList.remove('hidden'); }, delay * 1000);
}

function addContact() {
  const name = $('contactName').value.trim();
  const phone = $('contactPhone').value.trim();
  if (!name || !phone) { showToast('⚠️ Fill in name and phone'); return; }
  state.contacts.push({ id: Date.now(), name, phone });
  saveState();
  $('contactName').value = ''; $('contactPhone').value = '';
  renderContacts();
  showToast('👤 Contact added!');
}

function renderContacts() {
  const list = $('contactsList');
  list.innerHTML = '';
  if (!state.contacts.length) { list.innerHTML = '<li style="color:var(--text3);font-size:0.84rem;padding:8px">No contacts added</li>'; return; }
  state.contacts.forEach(c => {
    const li = document.createElement('li');
    li.className = 'contact-item';
    li.innerHTML = `
      <div class="contact-av">${c.name.charAt(0).toUpperCase()}</div>
      <div class="contact-info"><div class="contact-name">${c.name}</div><div class="contact-phone">${c.phone}</div></div>
      <button class="contact-del" data-id="${c.id}"><i class="fas fa-times"></i></button>`;
    list.appendChild(li);
  });
  list.querySelectorAll('.contact-del').forEach(el => {
    el.addEventListener('click', () => { state.contacts = state.contacts.filter(c => c.id !== +el.dataset.id); saveState(); renderContacts(); showToast('🗑️ Contact removed'); });
  });
}

// ═══════════════════════════════════════════════════
// ANALYTICS
// ═══════════════════════════════════════════════════
let chartT = null, chartP = null, chartH = null;

function renderAnalytics() {
  const total = state.tasks.length;
  const done = state.tasks.filter(t => t.completed).length;
  const pending = total - done;
  $('aTasks').textContent = total;
  $('aDone').textContent = done;
  const scores = Object.values(state.productivityHistory);
  $('aScore').textContent = scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) + '%' : '0%';
  $('aGoals').textContent = state.goals.length;
  const weekEvents = state.events.filter(e => daysFromNow(e.date) >= 0 && daysFromNow(e.date) <= 7).length;
  $('aEvents').textContent = weekEvents;

  // Tasks donut
  if (chartT) chartT.destroy();
  chartT = new Chart($('tasksChart'), {
    type: 'doughnut',
    data: { labels: ['Completed','Pending'], datasets: [{ data: [done, pending], backgroundColor: ['#a855f7','#f472b6'], borderWidth: 0, hoverOffset: 8 }] },
    options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { color: '#a78bca', padding: 16 } } }, cutout: '65%' }
  });

  // Productivity bar
  const pLabels = [], pData = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = d.toISOString().split('T')[0];
    pLabels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
    pData.push(state.productivityHistory[k] || 0);
  }
  if (chartP) chartP.destroy();
  chartP = new Chart($('prodChart'), {
    type: 'bar',
    data: { labels: pLabels, datasets: [{ label: 'Score', data: pData, backgroundColor: 'rgba(168,85,247,0.7)', borderRadius: 8, borderSkipped: false }] },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 100, ticks: { color: '#a78bca' }, grid: { color: 'rgba(168,85,247,0.1)' } }, x: { ticks: { color: '#a78bca' }, grid: { display: false } } } }
  });

  // Health radar
  if (chartH) chartH.destroy();
  chartH = new Chart($('healthChart'), {
    type: 'radar',
    data: {
      labels: ['Water','Sleep','Tasks','Goals','Mood'],
      datasets: [{ label: 'Today', data: [
        Math.round(state.water/8*100),
        Math.round(state.sleep/8*100),
        total ? Math.round(done/total*100) : 0,
        state.goals.length ? Math.round(state.goals.reduce((s,g)=>s+g.progress,0)/state.goals.length) : 0,
        state.moods[today()] ? 80 : 0
      ], backgroundColor: 'rgba(244,114,182,0.12)', borderColor: '#f472b6', pointBackgroundColor: '#a855f7', borderWidth: 2 }]
    },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { r: { min: 0, max: 100, ticks: { display: false }, grid: { color: 'rgba(168,85,247,0.15)' }, pointLabels: { color: '#a78bca', font: { size: 12 } } } } }
  });
}

// ═══════════════════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════════════════
function initSettings() {
  $('saveProfileBtn').addEventListener('click', () => {
    const name = $('profileName').value.trim();
    if (!name) { showToast('⚠️ Enter a name'); return; }
    state.profile.name = name;
    saveState();
    $('userName').textContent = name;
    $('userAvatar').textContent = name.charAt(0).toUpperCase();
    $('topbarAvatar').textContent = name.charAt(0).toUpperCase();
    renderDashboard();
    showToast('👤 Name saved!');
  });

  $('darkToggle').addEventListener('change', e => {
    state.darkMode = e.target.checked;
    document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
    saveState();
  });

  // Topbar theme button
  $('themeBtn').addEventListener('click', () => {
    state.darkMode = !state.darkMode;
    document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
    $('darkToggle').checked = state.darkMode;
    $('themeBtn').innerHTML = state.darkMode ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
    saveState();
  });

  $('resetDataBtn').addEventListener('click', () => {
    if (confirm('Delete ALL your data permanently?')) {
      localStorage.removeItem(`sf_${currentUser.email}`);
      loadState();
      navigateTo('dashboard');
      showToast('🗑️ All data reset');
    }
  });
}

function renderSettings() {
  $('profileName').value = state.profile.name || currentUser.name;
  $('darkToggle').checked = state.darkMode;
}

// ═══════════════════════════════════════════════════
// CHATBOT
// ═══════════════════════════════════════════════════
function initChatbot() {
  const fab = $('chatFab');
  const win = $('chatbotWindow');
  const badge = $('chatBadge');

  fab.addEventListener('click', () => {
    const isOpen = !win.classList.contains('hidden');
    win.classList.toggle('hidden');
    badge.classList.add('hidden');
    $('chatFabIcon').className = isOpen ? 'fas fa-robot' : 'fas fa-times';
  });

  $('chatClose').addEventListener('click', () => {
    win.classList.add('hidden');
    $('chatFabIcon').className = 'fas fa-robot';
  });

  $('chatSend').addEventListener('click', sendChatMessage);
  $('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendChatMessage(); });

  document.querySelectorAll('.sugg-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      $('chatInput').value = chip.dataset.q;
      sendChatMessage();
    });
  });
}

function sendChatMessage() {
  const input = $('chatInput');
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';

  appendChatMsg(msg, 'user');
  showTyping();
  setTimeout(() => { removeTyping(); appendChatMsg(getBotResponse(msg), 'bot'); }, 900 + Math.random() * 600);
}

function appendChatMsg(text, who) {
  const msgs = $('chatMessages');
  const div = document.createElement('div');
  div.className = `chat-msg ${who}`;
  div.innerHTML = `<div class="msg-bubble">${text}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function showTyping() {
  const msgs = $('chatMessages');
  const div = document.createElement('div');
  div.className = 'chat-msg bot';
  div.id = 'typingIndicator';
  div.innerHTML = '<div class="msg-bubble typing-bubble"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>';
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function removeTyping() {
  const t = $('typingIndicator');
  if (t) t.remove();
}

function getBotResponse(msg) {
  const m = msg.toLowerCase();
  const pending = state.tasks.filter(t => !t.completed);
  const completed = state.tasks.filter(t => t.completed);
  const score = calcScore();
  const todayEvents = state.events.filter(e => e.date === today());
  const upcomingEvents = state.events.filter(e => daysFromNow(e.date) >= 0 && daysFromNow(e.date) <= 3);
  const overdueTasks = state.tasks.filter(t => !t.completed && t.deadline && new Date(t.deadline) < new Date());
  const highPriority = pending.filter(t => t.priority === 'high');

  // Tasks queries
  if (m.includes('task') || m.includes('todo') || m.includes('to do') || m.includes('to-do')) {
    if (!pending.length) return '🎉 Amazing! You have no pending tasks. You\'re all caught up!';
    const list = pending.slice(0, 4).map(t => `• ${t.title} <span style="font-size:0.7rem;opacity:0.7">[${t.priority}]</span>`).join('<br>');
    return `📋 You have <strong>${pending.length}</strong> pending task${pending.length > 1 ? 's' : ''}:<br><br>${list}${pending.length > 4 ? `<br>...and ${pending.length - 4} more` : ''}`;
  }

  // Events queries
  if (m.includes('event') || m.includes('schedule') || m.includes('calendar')) {
    if (todayEvents.length) {
      const list = todayEvents.map(e => `• ${e.title}${e.time ? ' at ' + formatTime(e.time) : ''}`).join('<br>');
      return `📅 You have <strong>${todayEvents.length}</strong> event${todayEvents.length > 1 ? 's' : ''} today:<br><br>${list}`;
    }
    if (upcomingEvents.length) {
      const list = upcomingEvents.slice(0, 3).map(e => `• ${e.title} — ${formatDate(e.date)}`).join('<br>');
      return `📅 No events today, but coming up soon:<br><br>${list}`;
    }
    return '📅 No upcoming events in the next 3 days. Enjoy the free time! 🌸';
  }

  // Today's events specifically
  if (m.includes('today')) {
    const parts = [];
    if (todayEvents.length) parts.push(`📅 <strong>${todayEvents.length}</strong> event${todayEvents.length > 1 ? 's' : ''} today`);
    const todayPending = pending.filter(t => !t.deadline || t.deadline.startsWith(today()));
    if (todayPending.length) parts.push(`✅ <strong>${todayPending.length}</strong> task${todayPending.length > 1 ? 's' : ''} pending`);
    if (!parts.length) return '🌸 Your schedule looks clear today! Great time to relax or get ahead.';
    return `Here's your today summary:<br><br>${parts.join('<br>')}`;
  }

  // Productivity / score
  if (m.includes('productive') || m.includes('score') || m.includes('progress')) {
    if (score >= 80) return `🌟 You're crushing it! Your productivity score is <strong>${score}%</strong>. Keep up the amazing work!`;
    if (score >= 50) return `💪 Good progress! Your score is <strong>${score}%</strong>. Complete more tasks and drink more water to boost it!`;
    return `📈 Your score is <strong>${score}%</strong>. Try completing a few tasks and logging your water intake to improve it!`;
  }

  // What to do next
  if (m.includes('what should') || m.includes('what to do') || m.includes('suggest') || m.includes('next')) {
    if (overdueTasks.length) return `⚠️ You have <strong>${overdueTasks.length}</strong> overdue task${overdueTasks.length > 1 ? 's' : ''}! Start with: <strong>"${overdueTasks[0].title}"</strong>`;
    if (highPriority.length) return `🔴 Focus on your high-priority task: <strong>"${highPriority[0].title}"</strong>`;
    if (pending.length) return `✅ Next up: <strong>"${pending[0].title}"</strong>. You've got this! 💪`;
    if (state.water < 8) return `💧 All tasks done! How about drinking some water? You've had ${state.water}/8 glasses today.`;
    return '🎉 You\'re all caught up! Take a well-deserved break or set a new goal. 🌸';
  }

  // Water / health
  if (m.includes('water') || m.includes('hydrat')) {
    if (state.water >= 8) return '💧 You\'ve hit your water goal for today! Amazing! 🎉';
    return `💧 You've had <strong>${state.water}/8</strong> glasses today. ${8 - state.water} more to go! Stay hydrated 🌊`;
  }

  if (m.includes('sleep')) {
    if (!state.sleep) return '😴 You haven\'t logged your sleep yet. Head to the Health section to track it!';
    if (state.sleep >= 7) return `😴 Great sleep! You logged <strong>${state.sleep} hours</strong>. Well rested = more productive! 🌟`;
    return `😴 You slept <strong>${state.sleep} hours</strong>. Try to get 7–9 hours for optimal energy!`;
  }

  // Mood
  if (m.includes('mood') || m.includes('feel') || m.includes('emotion')) {
    const tm = state.moods[today()];
    if (tm) return `${tm.emoji} You're feeling <strong>${tm.mood}</strong> today. ${tm.mood === 'stressed' || tm.mood === 'sad' || tm.mood === 'angry' ? 'Take a deep breath — you\'ve got this! 💜' : 'That\'s wonderful! Keep that energy going! ✨'}`;
    return '😊 You haven\'t logged your mood today. Head to the Mood section to track how you\'re feeling!';
  }

  // Goals
  if (m.includes('goal')) {
    if (!state.goals.length) return '🎯 No goals set yet! Head to the Goals section to set some. Dream big! 🌟';
    const avg = Math.round(state.goals.reduce((s,g)=>s+g.progress,0)/state.goals.length);
    return `🎯 You have <strong>${state.goals.length}</strong> active goal${state.goals.length > 1 ? 's' : ''} with an average progress of <strong>${avg}%</strong>. Keep pushing! 💪`;
  }

  // Overdue
  if (m.includes('overdue') || m.includes('late') || m.includes('missed')) {
    if (!overdueTasks.length) return '✅ No overdue tasks! You\'re on top of everything. 🌸';
    const list = overdueTasks.slice(0, 3).map(t => `• ${t.title}`).join('<br>');
    return `⚠️ You have <strong>${overdueTasks.length}</strong> overdue task${overdueTasks.length > 1 ? 's' : ''}:<br><br>${list}<br><br>Let's tackle them! 💪`;
  }

  // Greetings
  if (m.includes('hello') || m.includes('hi') || m.includes('hey')) {
    const name = state.profile.name || currentUser.name;
    return `Hi ${name}! 👋 I'm your SheFlow assistant. Ask me about your tasks, events, health, or productivity!`;
  }

  if (m.includes('thank')) return 'You\'re welcome! 🌸 I\'m always here to help you stay on track!';
  if (m.includes('help')) return '🤖 I can help you with:<br><br>• <em>"What are my tasks?"</em><br>• <em>"Any events today?"</em><br>• <em>"What should I do now?"</em><br>• <em>"Am I productive?"</em><br>• <em>"How\'s my water intake?"</em><br>• <em>"How are my goals?"</em>';

  // Default
  const defaults = [
    `I'm not sure about that, but I can tell you: you have <strong>${pending.length}</strong> pending tasks and your score is <strong>${score}%</strong>! 💪`,
    `Try asking me about your tasks, events, or health! I'm here to help 🌸`,
    `Hmm, I didn't catch that. Ask me "What should I do now?" and I'll guide you! ✨`
  ];
  return defaults[Math.floor(Math.random() * defaults.length)];
}

// ═══════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initNav();
  initTasks();
  initEvents();
  initPlanner();
  initHealth();
  initMood();
  initGoals();
  initReminders();
  initSafety();
  initSettings();
  initChatbot();

  // Dashboard water button
  $('dashAddWater').addEventListener('click', () => {
    if (state.water < 8) { state.water++; saveState(); renderDashboard(); showToast('💧 Glass added!'); }
  });

  // Check existing session
  if (!checkSession()) {
    $('authScreen').classList.remove('hidden');
  }
});
