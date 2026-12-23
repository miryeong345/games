// 실시간 함께 쓰기: 내용은 반 코드로 암호화한 뒤 공개 중계 서버(MQTT)로 주고받습니다.
// 중계 서버 하나가 막히거나 쉬어도 되도록 네 곳에 동시에 연결합니다.
import { SALT, ROSTER } from './roster.js';

const BROKERS = [
  'wss://mqtt.eclipseprojects.io:443/mqtt',
  'wss://public:public@public.cloud.shiftr.io:443',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
const enc = new TextEncoder(), dec = new TextDecoder();
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const SLOTS = 7;

const params = new URLSearchParams(location.search);
const board = (params.get('b') || '1').replace(/[^\w가-힣-]/g, '').slice(0, 20) || '1';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* 저장이 막힌 브라우저 */ } },
};
let device = store.get('pt-device');
if (!device) { device = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); store.set('pt-device', device); }

export const normCode = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const savedCode = () => normCode(location.hash.slice(1)) || store.get('pt-code') || '';

export async function unlock(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(SALT), iterations: 250000 }, base, 384));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const room = [...bits.slice(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const raw = unb64(ROSTER);
  let names;
  try { names = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12)))); }
  catch { return null; }
  store.set('pt-code', code);
  return { names, key, room, code };
}

export class Board extends EventTarget {
  constructor({ key, room, names }) {
    super();
    this.key = key; this.names = names; this.count = names.length;
    this.root = `praisetree/${room}/${encodeURIComponent(board)}`;
    this.cacheKey = `pt-${room.slice(0, 8)}-${board}`;
    this.items = new Map(); this.drafts = new Map(); this.clients = []; this.clock = 0;
    this.recent = new Map(); this.repair = new Map();
    try { for (const e of JSON.parse(store.get(this.cacheKey) || '[]')) if (this.valid(e)) { this.items.set(e.t + '-' + e.s, e); this.clock = Math.max(this.clock, e.v); } } catch { /* 첫 방문 */ }
    this.connect();
    setInterval(() => this.expire(), 1500);
  }
  valid(e) {
    return e && Number.isInteger(e.t) && e.t >= 0 && e.t < this.count && Number.isInteger(e.s) && e.s >= 0 && e.s < SLOTS
      && Number.isSafeInteger(e.v) && typeof e.d === 'string' && typeof e.x === 'string' && e.x.length <= 60;
  }
  get(t, s) { const e = this.items.get(t + '-' + s); return e && e.x ? e : null; }
  draft(t, s) { return this.drafts.get(t + '-' + s) || null; }
  filled(t) { let n = 0; for (let s = 0; s < SLOTS; s++) if (this.get(t, s)) n++; return n; }
  mine(e) { return e.d === device; }
  get online() { return this.clients.some((c) => c.connected); }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  connect() {
    const urls = window.PT_BROKERS || BROKERS;
    for (const url of urls) {
      const c = mqtt.connect(url, { clientId: 'pt' + Math.random().toString(36).slice(2, 14), clean: true, keepalive: 30, reconnectPeriod: 4000, connectTimeout: 9000, queueQoSZero: false });
      this.clients.push(c);
      c.on('connect', () => {
        this.emit('status'); c.seen = new Map();
        c.subscribe(this.root + '/#', { qos: 1 }, () => {
          // 서버에 남은 내용을 받은 뒤, 이 기기에만 있는 칭찬을 다시 올려 둡니다.
          setTimeout(() => { for (const [k, e] of this.items) if ((c.seen.get(k) ?? -1) < e.v) this.push(e, c); this.hello(c); }, 2500);
        });
      });
      c.on('close', () => this.emit('status'));
      c.on('error', () => {});
      c.on('message', (topic, buf) => this.receive(topic, buf, c));
    }
  }
  // 새로 들어온 기기가 가진 내용이 다르면, 먼저 있던 기기들이 전체를 다시 보내 줍니다.
  digest() { return [...this.items.values()].map((e) => `${e.t}${e.s}${e.v}${e.d}`).sort().join('|'); }
  async hello(c) { const topic = this.root + '/hello'; if (c.connected) c.publish(topic, await this.seal(topic, { d: device, g: this.digest() }), { qos: 1 }); }
  gotHello(h, c) {
    if (h.d === device || h.g === this.digest() || Date.now() - (c.resent || 0) < 5000) return;
    c.resent = Date.now(); setTimeout(() => { for (const e of this.items.values()) this.push(e, c); }, Math.random() * 1500);
  }
  async seal(topic, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(topic) }, this.key, enc.encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12); return out;
  }
  async receive(topic, buf, c) {
    let e;
    try {
      const b = new Uint8Array(buf);
      e = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: enc.encode(topic) }, this.key, b.slice(12))));
    } catch { return; }
    if (topic === this.root + '/draft') return this.gotDraft(e);
    if (topic === this.root + '/hello') return this.gotHello(e, c);
    if (!this.valid(e) || topic !== `${this.root}/s/${e.t}-${e.s}`) return;
    const k = e.t + '-' + e.s;
    c.seen = c.seen || new Map(); c.seen.set(k, Math.max(c.seen.get(k) ?? -1, e.v));
    const old = this.items.get(k);
    if (old && old.v === e.v && old.d === e.d) { clearTimeout(this.repair.get(k)); return; }
    if (old && (old.v > e.v || (old.v === e.v && old.d > e.d))) {
      // 늦게 도착한 옛 내용이면 최신 내용을 다시 올립니다.
      clearTimeout(this.repair.get(k));
      this.repair.set(k, setTimeout(() => this.push(this.items.get(k)), 400 + Math.random() * 1500));
      return;
    }
    this.apply(e, false);
    // 같은 칸에 동시에 걸었다면, 밀려난 내 칭찬을 다음 빈칸으로 옮깁니다.
    const r = this.recent.get(k);
    if (r && e.x && e.d !== device && Date.now() - r.at < 8000) {
      this.recent.delete(k);
      const s = this.freeSlot(e.t);
      if (s >= 0) this.put(e.t, s, r.e.x, r.e.i);
    }
  }
  apply(e, local) {
    const k = e.t + '-' + e.s, had = this.get(e.t, e.s);
    this.items.set(k, e); this.clock = Math.max(this.clock, e.v);
    this.drafts.delete(k);
    store.set(this.cacheKey, JSON.stringify([...this.items.values()]));
    this.emit('item', { t: e.t, s: e.s, added: !!e.x && (!had || had.x !== e.x), local });
  }
  async push(e, only) {
    const topic = `${this.root}/s/${e.t}-${e.s}`, data = await this.seal(topic, e);
    for (const c of only ? [only] : this.clients) if (c.connected) c.publish(topic, data, { qos: 1, retain: true });
  }
  put(t, s, x, i = '') {
    const had = this.get(t, s);
    const e = { t, s, v: ++this.clock, d: device, x, i };
    if (x && !had) this.recent.set(t + '-' + s, { e, at: Date.now() });
    this.apply(e, true); this.push(e);
  }
  freeSlot(t, prefer = -1) {
    const free = (s) => !this.get(t, s) && !this.draft(t, s);
    if (prefer >= 0 && !this.get(t, prefer)) return prefer;
    for (let s = 0; s < SLOTS; s++) if (free(s)) return s;
    for (let s = 0; s < SLOTS; s++) if (!this.get(t, s)) return s;
    return -1;
  }
  clearAll() { for (let t = 0; t < this.count; t++) for (let s = 0; s < SLOTS; s++) if (this.get(t, s)) this.put(t, s, ''); }

  // 쓰는 중인 글자를 친구 화면에 보여 줍니다.
  type(t, s, x, i = '') {
    this.typing = { t, s, x, i, d: device };
    if (!this.typeTimer) this.typeTimer = setTimeout(() => { this.typeTimer = 0; this.sendDraft(); }, 300);
    clearInterval(this.beat); this.beat = setInterval(() => this.sendDraft(), 3000);
  }
  stopTyping() {
    clearInterval(this.beat); clearTimeout(this.typeTimer); this.typeTimer = 0;
    if (!this.typing) return;
    this.typing = { ...this.typing, end: 1 }; this.sendDraft(); this.typing = null;
  }
  async sendDraft() {
    if (!this.typing) return;
    const topic = this.root + '/draft', data = await this.seal(topic, { ...this.typing, n: Date.now() });
    for (const c of this.clients) if (c.connected) c.publish(topic, data, { qos: 0 });
  }
  gotDraft(e) {
    if (!e || e.d === device || !this.valid({ ...e, v: 0 })) return;
    this.lastDraft = this.lastDraft || new Map();
    if ((this.lastDraft.get(e.d) || 0) >= e.n) return;
    this.lastDraft.set(e.d, e.n);
    const k = e.t + '-' + e.s, cur = this.drafts.get(k);
    if (e.end) { if (cur && cur.d === e.d) { this.drafts.delete(k); this.emit('draft', e); } return; }
    if (cur && cur.d !== e.d) return;
    for (const [kk, o] of this.drafts) if (o.d === e.d && kk !== k) { this.drafts.delete(kk); this.emit('draft', o); }
    this.drafts.set(k, { ...e, at: Date.now() });
    if (!cur || cur.x !== e.x || cur.i !== e.i) this.emit('draft', e);
  }
  expire() {
    for (const [k, o] of this.drafts) if (Date.now() - o.at > 8000) { this.drafts.delete(k); this.emit('draft', o); }
  }
}
