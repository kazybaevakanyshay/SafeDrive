// SafeDrive - simple timer + reminder demo
// Functional behavior:
// - Start / Stop / Reset a driving timer
// - Show elapsed time in HH:MM:SS
// - Trigger a reminder every demoInterval (10s) with a random wellness tip
// - Save cumulative driving time to localStorage so it's preserved across refreshes

// ---- Configuration ----
const demoInterval = 10 * 1000; // 10 seconds for demo. Production: 2 * 60 * 60 * 1000
const STORAGE_KEY = 'safedrive_total_seconds';

// UI Elements
const timerEl = document.getElementById('timer');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const resetBtn = document.getElementById('resetBtn');
const totalTimeEl = document.getElementById('totalTime');
const timerCard = document.querySelector('.timer-card');

let startTimestamp = null; // when current run started (ms)
let elapsedMs = 0; // elapsed ms for current run
let intervalId = null; // setInterval id for UI updates
let reminderTimeoutId = null; // timeout for next reminder

// Tips pool
const TIPS = [
  'Выпей воды — подпитайся энергией',
  'Разомни ноги и шею',
  'Прогуляйся 5 минут на свежем воздухе',
  'Сделай короткое дыхательное упражнение',
  'Проверь осанку: сиди прямо',
  'Не ешь тяжёлую пищу перед продолжительным вождением',
  'Послушай бодрую музыку или короткий подкаст',
  'Дай глазам отдохнуть — посмотри вдаль',
];

// Load saved total seconds from localStorage
function loadSavedTotalSeconds(){
  const v = localStorage.getItem(STORAGE_KEY);
  return v ? Number(v) : 0;
}

function saveTotalSeconds(seconds){
  localStorage.setItem(STORAGE_KEY, String(Math.max(0, Math.floor(seconds))));
}

// formatTime - returns HH:MM:SS for a given number of seconds
function formatTime(totalSeconds){
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const p = n => String(n).padStart(2,'0');
  return `${p(hrs)}:${p(mins)}:${p(secs)}`;
}

// Update UI every 200ms while running
function startUIUpdater(){
  if(intervalId) return;
  intervalId = setInterval(()=>{
    const now = Date.now();
    const runMs = startTimestamp ? (now - startTimestamp) + elapsedMs : elapsedMs;
    timerEl.textContent = formatTime(Math.floor(runMs / 1000));
    // Update live total: saved total + current run seconds
    const saved = loadSavedTotalSeconds();
    const liveTotal = saved + Math.floor(runMs / 1000);
    totalTimeEl.textContent = formatTime(liveTotal);
  }, 200);
}

function stopUIUpdater(){
  if(intervalId) { clearInterval(intervalId); intervalId = null; }
}

// Reminders - schedule the next reminder after demoInterval from start of run
function scheduleReminder(){
  clearReminder();
  // Use setTimeout so that reminder aligns even if UI is updated more frequently
  reminderTimeoutId = setTimeout(()=>{
    showReminder();
    // schedule subsequent reminders every demoInterval while running
    scheduleReminder();
  }, demoInterval);
}

function clearReminder(){
  if(reminderTimeoutId){ clearTimeout(reminderTimeoutId); reminderTimeoutId = null; }
}

function showReminder(){
  const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  // Try a gentle audio beep
  try{
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.value = 0.03; // low volume
    o.connect(g); g.connect(ctx.destination);
    o.start();
    setTimeout(()=>{ o.stop(); ctx.close(); }, 250);
  }catch(e){
    try{ new Audio().play().catch(()=>{}); }catch(e){}
  }

  const title = 'Пора сделать перерыв! 🚗';
  const body = tip + '\nВстаньте, разомнитесь и выпейте воды.';
  // Try to show native notification, fallback to alert
  showNotification(title, body);
}

// Show native Notification if possible, fallback to alert
function showNotification(title, body){
  if('Notification' in window){
    if(Notification.permission === 'granted'){
      new Notification(title, { body });
      return;
    }
    if(Notification.permission !== 'denied'){
      // Request permission then show notification if granted
      Notification.requestPermission().then(permission => {
        if(permission === 'granted') new Notification(title, { body });
        else alert(title + '\n\n' + body);
      });
      return;
    }
  }
  // Fallback to alert
  alert(title + '\n\n' + body);
}

// Button handlers
function startTimer(){
  if(startTimestamp) return; // already running
  startTimestamp = Date.now();
  statusEl.textContent = 'В пути';
  startBtn.disabled = true; stopBtn.disabled = false;
  timerCard.classList.add('running');
  startUIUpdater();
  scheduleReminder();
  // Request notification permission on user interaction (Start)
  if('Notification' in window && Notification.permission === 'default'){
    Notification.requestPermission().catch(()=>{});
  }
}

function stopTimer(){
  if(!startTimestamp) return;
  const now = Date.now();
  elapsedMs += now - startTimestamp;
  // Add to total saved seconds
  const totalSavedSeconds = loadSavedTotalSeconds() + Math.floor((now - startTimestamp) / 1000);
  saveTotalSeconds(totalSavedSeconds);
  totalTimeEl.textContent = formatTime(loadSavedTotalSeconds());

  startTimestamp = null;
  statusEl.textContent = 'Остановлен';
  startBtn.disabled = false; stopBtn.disabled = true;
  timerCard.classList.remove('running');
  stopUIUpdater();
  clearReminder();
}

function resetTimer(){
  // Reset current run only; does not erase saved total unless long-press (not implemented)
  startTimestamp = null; elapsedMs = 0;
  timerEl.textContent = '00:00:00';
  statusEl.textContent = 'Остановлен';
  startBtn.disabled = false; stopBtn.disabled = true;
  timerCard.classList.remove('running');
  stopUIUpdater();
  clearReminder();
}

// Wire events
startBtn.addEventListener('click', startTimer);
stopBtn.addEventListener('click', stopTimer);
resetBtn.addEventListener('click', resetTimer);

// Initialize UI from localStorage
function init(){
  const saved = loadSavedTotalSeconds();
  totalTimeEl.textContent = formatTime(saved);
  timerEl.textContent = '00:00:00';
  statusEl.textContent = 'Остановлен';
}

init();

// Save state when window is unloaded to ensure we capture a running session
window.addEventListener('beforeunload', ()=>{
  if(startTimestamp){
    const now = Date.now();
    const runSec = Math.floor((now - startTimestamp) / 1000);
    const totalSavedSeconds = loadSavedTotalSeconds() + runSec;
    saveTotalSeconds(totalSavedSeconds);
  }
});
