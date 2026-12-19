'use strict';
const $ = (id) => document.getElementById(id);
const paths = {
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M6 4.5Q6 2 8.2 3.4L20 10.7q2 1.3 0 2.6L8.2 20.6Q6 22 6 19.5Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  screen: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  gear: 'M9.5 3 10 1.8h4l.8 2.4 2.5 1.4 2.5-.5 2 3.5-1.7 2V14l1.6 1.6-2 3.5-2.7-.5-2.3 1.2-.7 2.4h-4l-.8-2.4-2.5-1.4-2.5.5-2-3.5 1.7-2v-2.8l-1.7-2 2-3.5 2.5.5 2.5-1.4Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  undo: 'M4 4v7h7M4 11l4-4a8 8 0 1 1 1 12',
  reset: 'M4 4v6h6M4 10a8.5 8.5 0 1 1 .4 5',
  history: 'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
  timer: 'M9 2h6m-3 0v3m6 2 2-2M20 13.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 9v5l3 1',
  edit: 'm14 6 4 4M4 16 16.5 3.5q1.5-1.5 4 1t.1 4L8 21l-5 1z',
  down: 'M6 9l6 6 6-6',
  swap: 'M3 7h17l-4-4m5 14H4l4 4',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
  rack: 'M10 4q2-3 4 0l8 14q1 2-2 2H4q-3 0-2-2zM12 10v1m-3 4v1m6-1v1',
};
function icon(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="${['play', 'pause'].includes(key) ? 'currentColor' : 'none'}"><path d="${paths[key]}"/></svg>`;
}
const dialog = document.querySelector('dialog');
const panels = [0, 1].map((i) => {
  const el = $('player').content.firstElementChild.cloneNode(true);
  if (i) $('board').append(el);
  else $('board').prepend(el);
  const find = (q) => el.querySelector(q);
  const [minus, plus] = el.querySelectorAll('.points button');
  const name = find('.name'),
    ext = find('.extend');
  name.insertAdjacentHTML('beforeend', icon('edit'));
  name.onclick = () => rename(i);
  plus.onclick = () => point(i, 1);
  minus.onclick = () => point(i, -1);
  ext.onclick = () => extend(i);
  return { minus, plus, name, ext, mark: find('.marker'), value: find('.score') };
});
document.querySelectorAll('[data-icon]').forEach((el) => {
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
  if (el.ariaLabel) el.title = el.ariaLabel;
});
$('new').ariaLabel = 'New match';
$('new').title = 'New match';
$('ticks').innerHTML = Array.from(
  { length: 60 },
  (_, i) =>
    `<path transform="rotate(${i * 6} 120 120)" d="M120 20v${i % 5 ? 5 : 10}" stroke="${i % 5 ? '#59616a' : '#a6afb4'}" stroke-width="${i % 5 ? 1 : 2}"/>`,
).join('');
const defaults = {
  game: 8,
  names: ['Player 1', 'Player 2'],
  race: 7,
  minutes: 30,
  shot: 30,
  extra: 30,
  fast: 0,
  first: 0,
  order: 'alternate',
};
const key = 'jn-upscores-v1';
function fresh(c) {
  return {
    c,
    m: c.minutes * 60000,
    s: limit(c, c.minutes * 60000),
    score: [0, 0],
    used: [false, false],
    breaker: c.first,
    mr: false,
    sr: false,
    at: Date.now(),
    log: [],
    started: false,
    rounds: [],
  };
}
function limit(c, m) {
  return (c.fast && m <= c.fast * 60000 ? 15 : c.shot) * 1000;
}
let state = fresh(defaults),
  stack = [],
  archive = [],
  sound = true;
try {
  const data = JSON.parse(localStorage.getItem(key));
  if (data) ({ state, stack, archive, sound } = data);
} catch {}
let audio, toastId, wake;
function toast(msg) {
  $('toast').textContent = msg;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($('toast').textContent = ''), 2500);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ state, stack, archive, sound }));
  } catch {
    toast('Browser storage unavailable. Keep this tab open.');
  }
}
function prepareAudio() {
  if (!sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
function beep(hz = 850, duration = 0.14) {
  if (!sound || !audio) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = hz;
  o.connect(g);
  g.connect(audio.destination);
  g.gain.value = 0.2;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  o.start();
  o.stop(audio.currentTime + duration);
}
document.addEventListener('click', prepareAudio, true);
async function keepAwake() {
  if (!navigator.wakeLock) return;
  if (!state.mr && !state.sr && !state.attempt) {
    wake?.release();
    wake = null;
    return;
  }
  if (!wake || wake.released)
    try {
      wake = await navigator.wakeLock.request('screen');
    } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    tick();
    keepAwake();
  }
});
const pad = (n) => String(n).padStart(2, '0');
const clock = (ms) => pad(Math.floor(Math.ceil(ms / 1000) / 60)) + ':' + pad(Math.ceil(ms / 1000) % 60);
const over = () => state.m === 0 || state.score.some((n) => n >= state.c.race);
const profile = (c) =>
  c.minutes === 30 && c.shot === 30 && c.extra === 30 && !c.fast
    ? 'US League'
    : c.minutes === 50 && c.fast === 10 && c.shot === 30 && c.extra === 15
      ? 'Masters'
      : 'Custom';
const speed = () => limit(state.c, state.m);
const escapeText = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
function timerView() {
  const { m, s, c } = state;
  const n = Math.ceil(s / 1000);
  $('time').textContent = clock(m);
  $('seconds').textContent = String(n);
  $('seconds').style.fontSize = n > 99 ? '37cqw' : '';
  $('shotLabel').textContent = !s ? 'Time foul' : speed() < c.shot * 1000 ? 'Speed round' : 'Shot clock';
  $('dial').style.setProperty('--accent', n <= 5 ? '#ff6459' : n <= 10 ? '#ffbc46' : 'var(--lime)');
  $('progress').style.strokeDashoffset = 1 - Math.min(1, s / (state.base || speed()));
  if ($('attemptTime')) $('attemptTime').textContent = elapsed(Date.now() - state.attempt);
}
function render() {
  const { m, s, c, score, breaker, used, mr, sr, started } = state;
  const end = over(),
    running = mr || sr;
  const racks = score[0] + score[1];
  $('rack').textContent = end ? 'Final' : 'Rack ' + pad(racks + 1);
  $('race').innerHTML = (c.race === 100 ? 'Timed' : 'Race to ' + c.race) + icon('down');
  $('eight').ariaPressed = c.game === 8;
  $('ten').ariaPressed = c.game === 10;
  $('undo').disabled = !stack.length;
  $('sound').innerHTML = icon(sound ? 'sound' : 'mute');
  $('sound').title = $('sound').ariaLabel = sound ? 'Mute sound' : 'Enable sound';
  $('board').classList.toggle('running', mr);
  $('status').textContent = end ? 'Match over' : !mr && started ? 'Match paused' : 'Match clock';
  $('all').innerHTML = end
    ? 'View result'
    : icon(running ? 'pause' : 'play') + (running ? 'Pause all' : started ? 'Resume all' : 'Start all');
  $('shot').innerHTML = icon(sr ? 'pause' : 'play') + (sr ? 'Stop shot' : 'Start shot');
  $('shot').disabled = $('dial').disabled = $('reset').disabled = $('switch').disabled = end;
  $('profile').querySelector('span').innerHTML =
    profile(c) +
    '<small> &nbsp; · &nbsp; ' +
    speed() / 1000 +
    's shots' +
    (c.fast ? ' &nbsp; · &nbsp; 15s final ' + c.fast + 'm' : '') +
    '</small>';
  panels.forEach(({ minus, plus, name, ext, mark, value }, i) => {
    const player = c.names[i];
    name.firstChild.textContent = player;
    name.title = 'Edit ' + player;
    minus.ariaLabel = 'Remove rack from ' + player;
    plus.ariaLabel = 'Award rack to ' + player;
    minus.disabled = !score[i];
    plus.disabled = end || score[i] >= 99;
    value.textContent = score[i];
    value.classList.toggle('double', score[i] > 9);
    mark.innerHTML = end
      ? winner() === i
        ? 'Winner'
        : ''
      : breaker === i
        ? icon('rack') + 'Break'
        : '';
    ext.innerHTML =
      icon('timer') + (used[i] ? 'Used' : c.extra ? 'Extension +' + c.extra + 's' : 'No extension');
    ext.ariaLabel = player + ' ' + ext.textContent;
    ext.disabled = end || used[i] || !s || !c.extra;
  });
  timerView();
  keepAwake();
}
function changed() {
  save();
  render();
}
// The timestamp and both remaining values form one checkpoint, including across reloads.
function tick() {
  const t = Date.now(),
    st = state,
    dt = Math.max(0, t - st.at);
  if (!st.mr && !st.sr) {
    if (st.attempt) timerView();
    return;
  }
  const old = Math.ceil(st.s / 1000),
    prev = speed();
  st.at = t;
  if (st.sr) st.s = Math.max(0, st.s - (st.mr ? Math.min(dt, st.m) : dt));
  if (st.mr) st.m = Math.max(0, st.m - dt);
  const n = Math.ceil(st.s / 1000);
  if (!st.m) {
    st.mr = st.sr = false;
    beep(230, 1);
    changed();
    result();
    return;
  }
  if (!n && st.sr) {
    st.sr = false;
    beep(280, 0.85);
    changed();
    return;
  }
  if (st.sr && n !== old && (n === 10 || n === 5)) beep(n === 10 ? 780 : 1000, 0.36);
  if (prev !== speed()) {
    toast('15-second limit from next shot');
    render();
  }
  timerView();
}
function checkpoint() {
  const snap = structuredClone(state);
  snap.mr = snap.sr = false;
  stack.push(snap);
  if (stack.length > 25) stack.shift();
}
function resetShot() {
  state.s = state.base = speed();
}
function toggleAll() {
  tick();
  if (over()) return result();
  const run = !state.mr && !state.sr;
  if (run && !state.s) resetShot();
  state.mr = state.sr = run;
  state.at = Date.now();
  state.started = true;
  changed();
}
function toggleShot() {
  tick();
  if (over()) return;
  if (!state.s) resetShot();
  state.sr = !state.sr;
  state.at = Date.now();
  changed();
}
function extend(i) {
  tick();
  if (over() || !state.s || state.used[i]) return;
  checkpoint();
  state.used[i] = true;
  state.s += state.c.extra * 1000;
  state.base = state.s;
  changed();
}
function point(i, d) {
  tick();
  if ((d > 0 && over()) || (d < 0 && !state.score[i])) return;
  checkpoint();
  state.score[i] += d;
  state.mr = state.sr = false;
  state.started = true;
  state.used = [false, false];
  resetShot();
  state.rounds = [];
  if (d > 0) state.log.push({ i, at: clock(state.m) });
  else state.log.splice(state.log.map((x) => x.i).lastIndexOf(i), 1);
  const last = state.log.at(-1);
  state.breaker = state.c.order === 'alternate' ? 1 - state.breaker : last ? last.i : state.c.first;
  changed();
  if (over()) result();
}
$('all').onclick = toggleAll;
$('shot').onclick = $('dial').onclick = toggleShot;
$('reset').onclick = () => {
  tick();
  if (over()) return;
  resetShot();
  state.sr = state.mr || state.sr;
  state.at = Date.now();
  changed();
};
$('switch').onclick = () => {
  tick();
  if (!over()) {
    checkpoint();
    state.breaker = 1 - state.breaker;
    changed();
  }
};
$('undo').onclick = () => {
  if (stack.length) {
    state = stack.pop();
    changed();
    toast('Undone · clocks paused');
  }
};
$('sound').onclick = () => {
  sound = !sound;
  prepareAudio();
  beep();
  changed();
  toast(sound ? 'Sound on' : 'Sound off');
};
$('screen').hidden = !document.fullscreenEnabled;
$('screen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast('Fullscreen unavailable');
  }
};
document.onfullscreenchange = () => {
  $('screen').title = $('screen').ariaLabel = document.fullscreenElement
    ? 'Exit full screen'
    : 'Full screen';
};
function openPanel(title, body, submit) {
  $('heading').textContent = title;
  $('content').innerHTML = body;
  if (submit)
    $('content').querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      submit(Object.fromEntries(new FormData(e.target)));
    };
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function closePanel() {
  dialog.close();
}
$('close').onclick = closePanel;
dialog.oncancel = (e) => {
  if (state.attempt) e.preventDefault();
};
dialog.onclick = (e) => {
  if (e.target === dialog && !state.attempt) {
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      closePanel();
  }
};
const field = (title, name, value, min, max) =>
  `<label>${title}<input required type="number" inputmode="numeric" name="${name}" value="${value}" min="${min}" max="${max}"></label>`;
const nameField = (i, n) =>
  `<label>Player ${i + 1}<input name="p${i}" value="${escapeText(n)}" maxlength="24" autocomplete="off" placeholder="Player ${i + 1}"></label>`;
function rename(i) {
  openPanel(
    'Edit player',
    `<form>${nameField(i, state.c.names[i])}<button class="action">Save name</button></form>`,
    (data) => {
      const name = data['p' + i].trim() || 'Player ' + (i + 1);
      for (const item of [state, ...stack]) item.c.names[i] = name;
      changed();
      closePanel();
    },
  );
  const input = dialog.querySelector('input');
  input.focus();
  input.select();
}
$('match').onclick = () => {
  tick();
  if (over() && state.m) return result();
  if (state.mr || state.sr) {
    state.mr = state.sr = false;
    changed();
  }
  const secs = Math.ceil(state.m / 1000);
  openPanel(
    'Adjust match clock',
    `<form><div class="row">${field('Minutes', 'min', Math.floor(secs / 60), 0, 180)}${field('Seconds', 'sec', secs % 60, 0, 59)}</div>
 <p>Both clocks are paused. Set zero to end on time.</p><button class="action">Set time</button></form>`,
    (d) => {
      checkpoint();
      state.m = (60 * Number(d.min) + Number(d.sec)) * 1000;
      state.rounds = [];
      if (!state.started && !state.used.some(Boolean)) resetShot();
      changed();
      closePanel();
      if (over()) result();
    },
  );
};
function setup(isNew = false, game = state.c.game) {
  tick();
  if (state.mr || state.sr) {
    state.mr = state.sr = false;
    changed();
  }
  const c = state.c;
  openPanel(
    isNew ? 'New match' : 'Match settings',
    `<form id="settingsForm">
 ${isNew ? `<div class="row">${nameField(0, c.names[0])}${nameField(1, c.names[1])}</div>` : ''}
 <div class="row"><label>Game<select name="game"><option value="8">8-Ball</option><option value="10">10-Ball</option></select></label>
 <label>Format<select name="preset"><option>US League</option><option>Masters</option><option>Custom</option></select></label></div>
 <div class="row">${field('Race to (0 for timed only)', 'race', c.race === 100 ? 0 : c.race, 0, 99)}${field('Match (minutes)', 'minutes', c.minutes, 1, 180)}</div>
 <div class="row">${field('Shot (seconds)', 'shot', c.shot, 5, 90)}${field('Extension (seconds)', 'extra', c.extra, 0, 90)}</div>
 <div class="row">${field('15s shots in final minutes', 'fast', c.fast, 0, 180)}
 <label>Break order<select name="order"><option value="alternate">Alternate</option><option value="winner">Winner</option></select></label></div>
 ${isNew ? '<label>First break<select name="first"><option value="0">Player 1</option><option value="1">Player 2</option></select></label>' : ''}
 <p>${isNew ? 'The current match will be saved in History.' : 'Clocks paused. Changing the match length restarts match time.'} Set the final minutes to 0 for a constant shot limit.</p>
 <button class="action">${isNew ? 'Create match' : 'Save settings'}</button></form>`,
    (d) => {
      const cfg = {
        ...c,
        game: +d.game,
        minutes: +d.minutes,
        shot: +d.shot,
        extra: +d.extra,
        fast: +d.fast,
        order: d.order,
        race: +d.race || 100,
      };
      if (isNew) {
        cfg.names = [d.p0.trim() || 'Player 1', d.p1.trim() || 'Player 2'];
        cfg.first = +d.first;
        if (state.started || state.log.length || over() || state.m !== c.minutes * 60000) {
          archive.unshift({
            names: c.names,
            game: c.game,
            score: state.score,
            date: new Date().toLocaleDateString(),
            win: over() ? winner() : null,
          });
          archive = archive.slice(0, 30);
        }
        state = fresh(cfg);
        stack = [];
      } else {
        checkpoint();
        state.c = cfg;
        if (c.minutes !== cfg.minutes) state.m = cfg.minutes * 60000;
        if (c.shot !== cfg.shot || c.fast !== cfg.fast || c.minutes !== cfg.minutes) resetShot();
        if (!over()) state.rounds = [];
      }
      closePanel();
      changed();
      if (over()) result();
    },
  );
  const f = $('settingsForm').elements;
  f.game.value = game;
  f.order.value = c.order;
  f.preset.value = profile(c);
  if (isNew) f.first.value = c.first;
  f.preset.onchange = () => {
    if (f.preset.value === 'Custom') return;
    const pro = f.preset.value === 'Masters';
    f.minutes.value = pro ? 50 : 30;
    f.shot.value = 30;
    f.extra.value = pro ? 15 : 30;
    f.fast.value = pro ? 10 : 0;
    f.race.value = pro ? 8 : 7;
  };
  for (const k of ['minutes', 'shot', 'extra', 'fast']) f[k].oninput = () => (f.preset.value = 'Custom');
}
function confirmReset() {
  openPanel(
    'Reset match?',
    `<p>Return to 0–0, restore both clocks and extensions, and clear this match’s rack log. Players, settings and previous matches stay saved.</p>
     <div class="row"><button id="cancelReset" class="secondary">Cancel</button>
     <button id="confirmReset" class="action">Reset match</button></div>`,
  );
  $('cancelReset').onclick = closePanel;
  $('confirmReset').onclick = () => {
    tick();
    checkpoint();
    state = fresh(state.c);
    changed();
    closePanel();
    toast('Match reset · Undo to restore');
  };
}
$('resetMatch').onclick = confirmReset;
$('new').onclick = () => setup(true);
$('settings').onclick = $('profile').onclick = $('race').onclick = () => setup();
for (const game of [8, 10])
  $(game === 8 ? 'eight' : 'ten').onclick = () => {
    if (game === state.c.game) return;
    if (state.started || state.sr || state.log.length || state.used.some(Boolean) || over())
      return setup(true, game);
    state.c.game = game;
    changed();
  };

function winner() {
  const [a, b] = state.score,
    [x, y] = state.rounds;
  if (a !== b) return a > b ? 0 : 1;
  return y != null && x !== y ? (x < y ? 0 : 1) : null;
}
const elapsed = (t) => (t / 1000).toFixed(2) + 's';
function result() {
  const w = winner(),
    r = state.rounds,
    names = state.c.names.map(escapeText);
  $('close').hidden = !!state.attempt;
  const title = state.attempt
    ? 'Six-ball shootout'
    : w === null
      ? 'Match tied'
      : state.c.names[w] + ' wins';
  openPanel(
    title,
    `<div class="entry"><span>${names[0]} &nbsp; vs &nbsp; ${names[1]}</span><b>${state.score.join(' – ')}</b></div>
 ${r.map((t, i) => `<div class="entry"><span>${names[i]}</span><b>${elapsed(t)}</b></div>`).join('')}
 ${
   state.attempt
     ? `<p>${names[r.length]} · Stop when the last ball drops.</p><h2 id="attemptTime"></h2><button class="action" id="finish">Stop timer</button><button class="secondary" id="retry">Cancel attempt</button>`
     : w === null
       ? `<p>Keep the draw or play a six-ball shootout. Start on cue contact. Fastest clearance wins.</p><button class="action" id="startRace">${r.length === 2 ? 'Restart shootout' : 'Start · ' + names[r.length]}</button>`
       : ''
 }
 ${!state.attempt ? '<button id="again" class="secondary">New match</button><button id="resetResult" class="secondary">Reset match</button><button id="back">Back to board</button>' : ''}`,
  );
  if (state.attempt) {
    $('finish').onclick = () => {
      state.rounds.push(Math.max(0, Date.now() - state.attempt));
      state.attempt = 0;
      changed();
      result();
    };
    $('retry').onclick = () => {
      state.attempt = 0;
      changed();
      result();
    };
  } else {
    if ($('startRace'))
      $('startRace').onclick = () => {
        if (r.length === 2) {
          state.rounds = [];
          changed();
          result();
          return;
        }
        state.attempt = Date.now();
        changed();
        result();
      };
    $('again').onclick = () => setup(true);
    $('resetResult').onclick = confirmReset;
    $('back').onclick = closePanel;
  }
}
$('history').onclick = () => {
  const rows = state.log
    .map(
      ({ i, at }, n) =>
        `<div class="entry"><span>Rack ${n + 1} · ${escapeText(state.c.names[i])}</span><b>${at}</b></div>`,
    )
    .reverse();
  openPanel(
    'Match history',
    `<b>Current match · ${state.c.game}-Ball</b>${rows.join('') || '<p>No racks scored yet.</p>'}
 <b>Previous matches</b>${archive.map((a) => `<div><p>${escapeText(a.date)} · ${a.game}-Ball</p><div class="entry"><span>${a.names.map((name, i) => escapeText(name) + (a.win === i ? ' ✓' : '')).join(' vs ')}</span><b>${a.score.join(' – ')}</b></div></div>`).join('') || '<p>Up to 30 previous matches are saved on this device.</p>'}`,
  );
};
$('help').onclick = () =>
  openPanel(
    'How to play',
    `
 <p><b>Set up.</b> Tap a name to edit it. Choose 8-Ball or 10-Ball, then select the race target or timer preset. Switch break selects the breaker.</p>
 <p><b>At the break, press Start all.</b> Stop shot freezes just the shot clock. Tap Reset shot when the balls settle to begin a fresh countdown. Tap the big dial to toggle the shot clock.</p>
 <p><b>Extension</b> adds time once per player per rack. Sound cues mark 10 and 5 seconds and expiry. Call time fouls manually. Pause all stops both clocks. Tap the match time to adjust it.</p>
 <p><b>Score a rack with +.</b> Both clocks pause until the next break. Undo restores the previous score and clocks. The race target or match expiry ends play. A tie can go to a six-ball shootout.</p>
 <p><b>Masters</b> switches to 15 seconds on the next shot in the final 10 minutes. US League keeps 30-second shots throughout.</p>
 <p><b>Reset match</b> starts over with the same players and settings. Use Undo to restore the last match, or New match to save a result in History.</p>
 <p><b>Keys</b> &nbsp; Space · both clocks &nbsp; S · shot &nbsp; R · reset shot &nbsp; B · switch break &nbsp; U · undo</p>
 <p>Independent scorekeeper by James Networks. Use one timekeeping tab. Your matches stay in this browser.</p>`,
  );
document.addEventListener('keydown', (e) => {
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
  const cmd = { Space: 'all', KeyS: 'shot', KeyR: 'reset', KeyB: 'switch', KeyU: 'undo' }[e.code];
  if (!cmd) return;
  e.preventDefault();
  $(cmd).click();
});
tick();
render();
if (state.attempt) result();
setInterval(tick, 80);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./offline.js').catch(() => toast('Offline loading unavailable'));
}
