/**
 * notifications.js — ՀԱՂՈՐԴԱԳՐՈՒԹՅՈՒՆՆԵՐ
 * -------------------------------------------------------------
 * Երկու ալիք.
 *   1) Message Area — էկրանի ներքևի հոսքը (պահպանվում է state.log-ում,
 *      այսինքն բացակայության ընթացքում գրանցված warning-ները տեսանելի են
 *      վերադարձի պահին — կանոն 37)։
 *   2) Toast — ժամանակավոր pop-up հաղորդագրություն։
 *
 * Բույսի օպտիմալ պայմանների տեղեկատվական հաղորդագրությունը
 * պարտադիր անհետանում է 15 վայրկյանից (կանոն 23 / 38)։
 */

export const INFO_TIMEOUT_MS = 15000;
const TOAST_TIMEOUT_MS = 4500;

/** Warning-ների տեքստերի կատալոգ */
export const MESSAGES = {
  tempHigh: '⚠️ Ջերմաստիճանը չափազանց բարձր է։',
  tempLow: '⚠️ Ջերմաստիճանը չափազանց ցածր է։',
  tempDangerousHigh: '⚠️ Ջերմաստիճանը վտանգավոր բարձր է։',
  tempDangerousLow: '⚠️ Ջերմաստիճանը վտանգավոր ցածր է։',
  waterLow: '⚠️ Բույսը շատ քիչ ջուր ունի։',
  waterHigh: '⚠️ Բույսը չափից շատ է ջրվել։',
  waterCritical: '⚠️ Ջրի մակարդակը վտանգավոր ցածր է։',
  waterOverflow: '⚠️ Բույսը վտանգավոր չափով գերջրված է։',
  growthStopped: '⚠️ Բույսի պայմանները վտանգավոր են։ Աճը ժամանակավորապես դադարեցված է։'
};

let messageAreaEl = null;
let toastAreaEl = null;
let stateRef = null;
let saveFn = null;
let infoTimer = null;

/**
 * Մոդուլի միացում DOM-ին։
 * @param {{messageArea:HTMLElement, toastArea:HTMLElement, state:object, save:Function}} options
 */
export function initNotifications({ messageArea, toastArea, state, save }) {
  messageAreaEl = messageArea;
  toastAreaEl = toastArea;
  stateRef = state;
  saveFn = save;
  renderLog();
}

/** State-ի հղման թարմացում (օրինակ՝ reset-ից հետո) */
export function setNotificationState(state) {
  stateRef = state;
  renderLog();
}

/**
 * Ավելացնել հաղորդագրություն Message Area-ում և պահպանել log-ում։
 * @param {string} text
 * @param {'info'|'success'|'warning'|'danger'} level
 * @param {{day?:number, silent?:boolean}} [options] silent=true՝ առանց toast-ի
 */
export function notify(text, level = 'info', options = {}) {
  const entry = {
    text,
    level,
    day: options.day ?? (stateRef ? stateRef.simulationDay : null),
    time: Date.now()
  };

  if (stateRef) {
    if (!Array.isArray(stateRef.log)) stateRef.log = [];
    stateRef.log.push(entry);
    if (stateRef.log.length > 60) stateRef.log = stateRef.log.slice(-60);
    if (saveFn) saveFn();
  }

  appendMessage(entry);
  if (!options.silent) showToast(text, level);
}

/** Warning ըստ key-ի (MESSAGES կատալոգից) */
export function notifyKey(key, level = 'warning', options = {}) {
  const text = MESSAGES[key];
  if (!text) return;
  notify(text, level, options);
}

/**
 * Տեղեկատվական հաղորդագրություն, որն ավտոմատ անհետանում է 15 վայրկյանից։
 * Օգտագործվում է բույս ընտրելիս՝ օպտիմալ պայմանները ցույց տալու համար։
 * @param {HTMLElement} container
 * @param {string} html
 */
export function showTimedInfo(container, html) {
  if (!container) return;
  clearTimeout(infoTimer);
  container.innerHTML = html;
  container.hidden = false;
  container.classList.add('info-box--visible');
  infoTimer = setTimeout(() => {
    container.classList.remove('info-box--visible');
    container.hidden = true;
    container.innerHTML = '';
  }, INFO_TIMEOUT_MS);
}

/** Toast pop-up */
export function showToast(text, level = 'info') {
  if (!toastAreaEl) return;
  const el = document.createElement('div');
  el.className = `toast toast--${level}`;
  el.setAttribute('role', 'status');
  el.textContent = text;
  toastAreaEl.appendChild(el);

  requestAnimationFrame(() => el.classList.add('toast--in'));
  setTimeout(() => {
    el.classList.remove('toast--in');
    setTimeout(() => el.remove(), 350);
  }, TOAST_TIMEOUT_MS);
}

/** Message Area-ի վերարտադրում պահպանված log-ից */
export function renderLog() {
  if (!messageAreaEl || !stateRef) return;
  messageAreaEl.innerHTML = '';
  const entries = Array.isArray(stateRef.log) ? stateRef.log.slice(-25) : [];
  if (entries.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'message message--info';
    empty.textContent = 'Ջերմոցը պատրաստ է։ Ընտրեք ազատ հողային հատված և տնկեք առաջին բույսը։';
    messageAreaEl.appendChild(empty);
    return;
  }
  for (const entry of entries) appendMessage(entry, false);
  messageAreaEl.scrollTop = messageAreaEl.scrollHeight;
}

/** Մեկ գրառում ավելացնել Message Area-ում */
function appendMessage(entry, scroll = true) {
  if (!messageAreaEl) return;
  const el = document.createElement('p');
  el.className = `message message--${entry.level}`;
  const dayLabel = entry.day ? `Օր ${entry.day} · ` : '';
  el.textContent = `${dayLabel}${entry.text}`;
  messageAreaEl.appendChild(el);

  // չափազանց երկար չդառնա
  while (messageAreaEl.children.length > 40) {
    messageAreaEl.removeChild(messageAreaEl.firstChild);
  }
  if (scroll) messageAreaEl.scrollTop = messageAreaEl.scrollHeight;
}

/** Մաքրել Message Area-ն և log-ը */
export function clearMessages() {
  if (stateRef) stateRef.log = [];
  renderLog();
}
