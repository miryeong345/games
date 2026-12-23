import { Board, SLOTS, normCode, savedCode, unlock } from './net.js';
import { W, H, TOP, POS, COLORS, drawPoster, drawTree, drawWreath, iconsReady, iconUrl, nightScene } from './art.js';

const $ = (s, el = document) => el.querySelector(s);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const josa = (w, a, b) => { const c = (w.trim().slice(-1).charCodeAt(0) || 0) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? a : b; };
const given = (n) => (n.length > 2 ? n.slice(1) : n);
const called = (n) => given(n) + (josa(given(n), '이', '') || ''); // 지원이
export { el, $, called };

// ---------- 소리: 오르골 〈고요한 밤〉(1818, 프란츠 그루버) ----------
const sound = { on: false, ctx: null, timer: 0 };
const SONG = [[67,1.5],[69,.5],[67,1],[64,3],[67,1.5],[69,.5],[67,1],[64,3],[74,2],[74,1],[71,3],[72,2],[72,1],[67,3],[69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],[69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],[74,2],[74,1],[77,1.5],[74,.5],[71,1],[72,3],[76,3],[72,1.5],[67,.5],[64,1],[67,1.5],[65,.5],[62,1],[60,6]];
function note(m, at, vol = 0.13, len = 2.2) {
  const a = sound.ctx; for (const [mul, v] of [[2, 1], [4, 0.28], [8.1, 0.07]]) {
    const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 440 * 2 ** ((m - 69) / 12) * mul; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(a.destination); o.start(at); o.stop(at + len);
  }
}
let songI = 0, songAt = 0;
function toggleSound(btn) {
  sound.on = !sound.on;
  sound.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); 
  if (sound.on) {
    sound.ctx.resume(); songAt = sound.ctx.currentTime + 0.1; songI = 0;
    sound.timer = setInterval(() => { while (songAt < sound.ctx.currentTime + 1.2) { const [m, b] = SONG[songI]; note(m, songAt, 0.09); songAt += b * 0.62; if (++songI === SONG.length) { songI = 0; songAt += 1.5; } } }, 300);
  } else { clearInterval(sound.timer); sound.ctx.suspend(); }
  btn.setAttribute('aria-pressed', sound.on); btn.textContent = sound.on ? '음악 끄기' : '음악 켜기';
}
function chime() { if (sound.on) [76, 79, 84].forEach((m, i) => note(m, sound.ctx.currentTime + i * 0.09, 0.12, 1.6)); }

// ---------- 눈 ----------
function snow(cv) {
  if (calm) return;
  const c = cv.getContext('2d'); let w, h; const fit = () => { w = cv.width = innerWidth; h = cv.height = innerHeight; }; fit(); addEventListener('resize', fit);
  const fl = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2, v: 0.012 + Math.random() * 0.02, p: Math.random() * 6 }));
  let last = 0; const step = (t) => { requestAnimationFrame(step); if (t - last < 33) return; const dt = Math.min(0.1, (t - last) / 1000); last = t; c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.75)';
    c.beginPath(); for (const f of fl) { f.y += f.v * dt * 1.6; if (f.y > 1.02) f.y = -0.02; const x = f.x * w + Math.sin(t / 2600 + f.p) * 16; c.moveTo(x + f.r, f.y * h); c.arc(x, f.y * h, f.r, 0, 7); } c.fill(); }; requestAnimationFrame(step);
}

export async function start(mode) {
  document.body.className = mode.key;
  document.body.prepend(el(nightScene())); const sc = el('<canvas class="snow" aria-hidden="true"></canvas>'); document.body.append(sc); snow(sc);
  const app = $('#app');
  let room = null;
  const tryCode = async (code) => { try { return code ? await unlock(code) : null; } catch { return null; } };
  room = await tryCode(savedCode());
  if (!room) room = await new Promise((done) => {
    const g = el(`<form class="gate"><h1>고요한 밤, 칭찬트리</h1><label for="code">반 코드를 적어 주세요</label><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="16"><p class="err" role="alert"></p><button class="main">들어가기</button></form>`);
    app.append(g); $('input', g).focus();
    g.onsubmit = async (e) => { e.preventDefault(); $('.err', g).textContent = ''; const r = await tryCode(normCode($('input', g).value)); if (r) { g.remove(); done(r); } else $('.err', g).textContent = '코드가 달라요. 선생님이 알려 준 코드를 다시 확인해 주세요.'; };
  });
  if (normCode(location.hash.slice(1)) !== room.code) history.replaceState(null, '', location.pathname + location.search + '#' + room.code);

  await Promise.all([iconsReady, document.fonts.load('30px "Gowun Dodum"', '가a'), document.fonts.load('30px Jua', '가a'), document.fonts.load('700 30px "Gowun Batang"', '가a')].map((p) => p.catch(() => {})));
  const net = new Board(room), names = room.names;
  let teacher = false, open = -1, slot = -1, hidden = null;
  const ctx = { net, mode };

  // ---------- 숲(첫 화면) ----------
  const home = el(`<main class="home"><header><div><h1>${mode.title}</h1><p class="lead">${mode.lead}</p></div><nav><button class="soft" data-a="sound" aria-pressed="false">음악 켜기</button><button class="soft" data-a="all">모두 한 장에 저장</button><button class="soft" data-a="teacher">선생님 메뉴</button></nav></header><div class="forest"></div><p class="status" role="status"></p></main>`);
  app.append(home);
  const trees = names.map((n, t) => {
    const b = el(`<button class="tree" style="--i:${t}"><canvas width="400" height="532"></canvas><span class="plaque"><b>${n}</b><small></small></span></button>`);
    b.onclick = () => { history.pushState({ t }, ''); show(t); }; $('.forest', home).append(b); return b;
  });
  const itemsOf = (t, drafts = true) => Array.from({ length: SLOTS }, (_, s) => { const e = net.get(t, s); if (e) return e; const d = drafts && net.draft(t, s); return d ? { ...d, draft: true } : null; });
  function paintSmall(t) {
    const c = $('canvas', trees[t]).getContext('2d'), n = net.filled(t); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 400, 532); c.scale(0.4, 0.4); c.translate(0, TOP);
    drawTree(c, { seed: t, items: itemsOf(t), full: n === SLOTS, detail: false });
    $('small', trees[t]).textContent = n === SLOTS ? '별이 켜졌어요' : `${n}개`; trees[t].setAttribute('aria-label', `${names[t]} 트리, 칭찬 ${n}개`);
  }
  const status = () => { $('.status', home).textContent = net.online ? '친구들과 함께 보는 중' : '연결하는 중이에요. 적은 칭찬은 이 기기에 남아 있어요.'; home.classList.toggle('off', !net.online); };

  // ---------- 트리와 리스 ----------
  const room2 = el(`<main class="room" hidden><header><button class="soft" data-a="back">숲으로 가기</button><h2></h2><button class="soft" data-a="save">이미지로 저장</button></header>
<section class="big"><canvas width="1000" height="1330" role="img"></canvas></section>
<section class="ring"><canvas width="1200" height="1200" aria-hidden="true"></canvas><div class="slots"></div><div class="center" aria-live="polite"></div></section></main>`);
  app.append(room2);
  const big = $('.big canvas', room2), ring = $('.ring', room2), center = $('.center', room2);
  drawWreath($('.ring canvas', room2).getContext('2d'), 1200);
  const slots = Array.from({ length: SLOTS }, (_, s) => {
    const a = -Math.PI / 2 + (s / SLOTS) * 2 * Math.PI;
    const b = el(`<button class="slot" style="left:${50 + Math.cos(a) * 37.5}%;top:${50 + Math.sin(a) * 37.5}%;--c:${COLORS[s][0]};--d:${COLORS[s][1]}"></button>`);
    b.onclick = () => pick(s); $('.slots', room2).append(b); return b;
  });
  const swings = new Map(); let raf = 0;
  const swing = (s) => { const t0 = swings.get(s); if (!t0) return 0; const u = (performance.now() - t0) / 1000; if (u > 2.2) { swings.delete(s); return 0; } return Math.sin(u * 7) * 0.16 * Math.exp(-u * 2); };
  function paintBig() {
    if (open < 0) return; const c = big.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.translate(0, TOP);
    drawTree(c, { seed: open, items: itemsOf(open), full: net.filled(open) === SLOTS, hide: hidden, swing });
    big.setAttribute('aria-label', `${names[open]} 트리. ` + itemsOf(open, false).filter(Boolean).map((e) => e.x).join(', '));
  }
  function swingLoop() { cancelAnimationFrame(raf); const f = () => { paintBig(); if (swings.size) raf = requestAnimationFrame(f); }; f(); }
  function paintSlots() {
    if (open < 0) return; const n = net.filled(open);
    $('h2', room2).textContent = `${called(names[open])}의 칭찬트리`;
    slots.forEach((b, s) => {
      const e = net.get(open, s), d = net.draft(open, s);
      b.className = 'slot' + (e ? ' full' : d ? ' busy' : '') + (s === slot ? ' on' : '');
      b.disabled = !e && !!d;
      b.innerHTML = e ? (e.i ? `<img src="${iconUrl(e.i)}" alt="">` : '<i class="star"></i>') : d ? '<em>쓰는 중</em>' : '<i class="plus"></i>';
      b.setAttribute('aria-label', e ? `${s + 1}번 칭찬: ${e.x}` : d ? '친구가 쓰는 중' : `${s + 1}번 빈 방울에 칭찬 쓰기`);
    });
    if (slot < 0) rest(n);
  }
  function rest(n) {
    center.className = 'center'; center.innerHTML = n === SLOTS ? `<p class="say">일곱 개의 칭찬이<br>모두 걸렸어요</p><button class="main">이미지로 저장</button>` : `<p class="say">${mode.ask(called(names[open]))}</p><p class="cnt">칭찬 ${n}개, 빈 방울 ${SLOTS - n}개</p>`;
    const b = $('button', center); if (b) b.onclick = () => savePic([open]);
  }
  function closeCard() { if (slot < 0) return; slot = -1; net.stopTyping(); paintSlots(); }
  function pick(s, edit = false) {
    if (slot >= 0) net.stopTyping();
    const e = net.get(open, s); slot = s; paintSlots();
    center.className = 'center card'; center.innerHTML = '';
    if (e && !edit) {
      const v = el(`<div class="view">${e.i ? `<img src="${iconUrl(e.i)}" alt="">` : ''}<p class="read"></p><div class="row"></div></div>`); $('.read', v).textContent = e.x; const row = $('.row', v);
      const add = (t, f, k = 'soft') => { const b = el(`<button class="${k}">${t}</button>`); b.onclick = f; row.append(b); return b; };
      if (mode.speak) add('듣기', () => mode.speak(e.x));
      if (net.mine(e) || teacher) { add('고치기', () => pick(s, true)); add('떼기', () => { net.put(open, s, ''); closeCard(); }); }
      add('닫기', closeCard, 'main').focus({ preventScroll: true }); center.append(v); mode.speak?.(e.x); return;
    }
    const t = open;
    mode.editor(center, { name: called(names[t]), text: e?.x || '', icon: e?.i || '', typing: (x, i) => net.type(t, s, x, i), cancel: closeCard,
      save: (x, i = '') => {
        x = x.replace(/\s+/g, ' ').trim().slice(0, 60); if (!x) return;
        const target = e ? s : net.freeSlot(t, s); net.stopTyping();
        if (target < 0) { closeCard(); return; }
        slot = -1; fly(s, target, () => net.put(t, target, x, i), i);
      } });
    net.type(t, s, e?.x || '', e?.i || '');
  }
  // 리스의 방울이 트리로 날아가 걸립니다
  function fly(from, to, commit, icon) {
    const a = slots[from].getBoundingClientRect(), b = big.getBoundingClientRect(); hidden = to; commit(); 
    const land = () => { hidden = null; swings.set(to, performance.now()); swingLoop(); chime(); };
    if (calm) return land();
    const g = el(`<div class="flyer" style="left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;--c:${COLORS[to][0]};--d:${COLORS[to][1]}">${icon ? `<img src="${iconUrl(icon)}" alt="">` : '<i class="star"></i>'}</div>`); document.body.append(g);
    if (b.top > innerHeight * 0.6 || b.bottom < 80) $('.big', room2).scrollIntoView({ behavior: 'smooth', block: 'center' });
    const dx = b.left + (POS[to][0] / W) * b.width - a.left - a.width / 2, dy = b.top + ((POS[to][1] + TOP + 100) / H) * b.height - a.top - a.height / 2;
    const m = g.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.5}px,${Math.min(0, dy) - 90}px) scale(1.12)`, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.9)` }], { duration: 950, easing: 'cubic-bezier(.45,.05,.4,1)' });
    let done = false; const fin = () => { if (!done) { done = true; g.remove(); land(); } }; m.onfinish = fin; setTimeout(fin, 1300);
  }
  function show(t) {
    if (open >= 0) closeCard(); open = t; slot = -1; home.hidden = t >= 0; room2.hidden = t < 0; document.body.classList.toggle('inroom', t >= 0); scrollTo(0, 0);
    if (t >= 0) { swings.clear(); hidden = null; paintBig(); paintSlots(); } else trees.forEach((_, i) => paintSmall(i));
  }
  addEventListener('popstate', (e) => show(e.state?.t ?? -1));

  net.addEventListener('item', ({ detail: d }) => {
    paintSmall(d.t);
    if (d.t !== open) return;
    if (d.added && !d.local) { swings.set(d.s, performance.now()); chime(); swingLoop(); } else paintBig();
    if (slot === d.s && !d.local && !$('input,textarea', center)) slot = -1;
    paintSlots();
  });
  net.addEventListener('draft', ({ detail: d }) => { paintSmall(d.t); if (d.t === open) { paintBig(); paintSlots(); } });
  net.addEventListener('status', status);

  // ---------- 저장 ----------
  const dlg = (html) => { const d = el(`<dialog>${html}</dialog>`); document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }); d.showModal(); return d; };
  function savePic(list) {
    const one = list.length === 1, cv = document.createElement('canvas'), c = cv.getContext('2d');
    const opt = (t) => ({ seed: t, items: itemsOf(t, false), full: net.filled(t) === SLOTS });
    if (one) { cv.width = 1200; cv.height = 1600; drawPoster(c, called(names[list[0]]), opt(list[0])); }
    else {
      const k = 0.75, cols = 4, w = 1200 * k, h = 1600 * k, rows = Math.ceil((list.length + 1) / cols); cv.width = w * cols; cv.height = h * rows; c.fillStyle = '#0f1f45'; c.fillRect(0, 0, cv.width, cv.height);
      list.forEach((t, i) => { const j = i + 1; c.save(); c.translate((j % cols) * w, Math.floor(j / cols) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.scale(k, k); drawPoster(c, called(names[t]), opt(t)); c.restore(); });
      const d = new Date(); c.textAlign = 'center'; c.fillStyle = '#fff6de'; c.font = '700 100px "Gowun Batang", serif'; c.fillText('고요한 밤,', w / 2, h * 0.42); c.fillText('우리 칭찬트리', w / 2, h * 0.53); c.font = '44px "Gowun Dodum"'; c.fillText(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, w / 2, h * 0.64);
    }
    cv.toBlob((blob) => {
      const url = URL.createObjectURL(blob), file = one ? `${names[list[0]]}_칭찬트리.png` : '우리반_칭찬트리.png';
      const d = dlg(`<img class="shot" alt="저장할 그림"><p>태블릿에서는 그림을 꾹 눌러 사진첩에 저장할 수도 있어요.</p><div class="row"><button class="soft" data-x>닫기</button><a class="main" download="${file}">내려받기</a></div>`);
      $('img', d).src = url; $('a', d).href = url; d.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 60000));
    }, 'image/png');
  }

  // ---------- 선생님 ----------
  function teacherMenu() {
    const base = new URL('../', location.href).href.split(/[?#]/)[0], q = location.search, link = (k) => `${base}praise-tree-${k}/${q}#${room.code}`;
    const qr = (u) => { const x = qrcode(0, 'M'); x.addData(u); x.make(); return x.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); };
    const d = dlg(`<h2>선생님 메뉴</h2><div class="qrs">${[['high', '생각하며 쓰기'], ['low', '그림 고르고 단어 쓰기']].map(([k, t]) => `<div><b>${t}</b><a href="${link(k)}">${qr(link(k))}</a></div>`).join('')}</div>
<p>태블릿 카메라로 비추면 바로 들어와요. 반 코드는 <b>${room.code}</b>예요.</p>
<label class="chk"><input type="checkbox" ${teacher ? 'checked' : ''}> 이 기기에서 모든 칭찬을 고치거나 떼기</label>
<form class="wipe"><label for="wipe">처음부터 다시 하려면 <b>모두 지우기</b>라고 적어 주세요. 되돌릴 수 없어요.</label><div class="row"><input id="wipe" autocomplete="off"><button class="soft" disabled>모두 지우기</button></div></form><div class="row"><button class="main" data-x>닫기</button></div>`);
    $('.chk input', d).onchange = (e) => { teacher = e.target.checked; };
    $('#wipe', d).oninput = (e) => { $('.wipe button', d).disabled = e.target.value.replace(/\s/g, '') !== '모두지우기'; };
    $('.wipe', d).onsubmit = (e) => { e.preventDefault(); net.clearAll(); d.close(); };
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'sound') toggleSound(e.target); if (a === 'teacher') teacherMenu(); if (a === 'all') savePic(names.map((_, i) => i)); if (a === 'save') savePic([open]);
    if (a === 'back') { if (history.state?.t !== undefined) history.back(); else show(-1); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing) closeCard(); });
  addEventListener('pagehide', () => net.stopTyping());
  history.replaceState(null, ''); names.forEach((_, t) => paintSmall(t)); status();
  window.__pt = ctx;
}
