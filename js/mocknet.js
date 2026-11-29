// Test-only stand-in for PeerJS that talks over BroadcastChannel between tabs of the same browser (?mock=1).
// It lets the multiplayer protocol be exercised without a network.
export function installMockPeer() {
  const bc = new BroadcastChannel('emberwood-mock');
  const peers = new Map();
  bc.onmessage = (ev) => { const m = ev.data, p = peers.get(m.to); if (p) p._recv(m); };
  class Conn {
    constructor(peer, remote, cid) { this.peer = remote; this._p = peer; this.cid = cid; this.open = false; this._h = {}; }
    on(k, f) { (this._h[k] = this._h[k] || []).push(f); }
    _fire(k, a) { (this._h[k] || []).forEach((f) => f(a)); }
    send(d) {
      const chk = (v, path) => { if (v && typeof v === 'object') { const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== Array.prototype && pr !== null) throw new Error('non-plain object on the wire at ' + path); for (const k in v) chk(v[k], path + '.' + k); } };
      chk(d, 'msg');
      bc.postMessage({ to: this.peer, from: this._p.id, cid: this.cid, t: 'data', d: JSON.parse(JSON.stringify(d)) });
    }
    close() { this.open = false; bc.postMessage({ to: this.peer, from: this._p.id, cid: this.cid, t: 'close' }); this._fire('close'); }
  }
  class MockPeer {
    constructor(id) { this.id = id || 'anon-' + Math.random().toString(36).slice(2); this._h = {}; this._c = new Map(); peers.set(this.id, this); setTimeout(() => this._fire('open', this.id), 30); }
    on(k, f) { (this._h[k] = this._h[k] || []).push(f); }
    _fire(k, a) { (this._h[k] || []).forEach((f) => f(a)); }
    connect(remote) { const c = new Conn(this, remote, Math.random().toString(36).slice(2)); this._c.set(c.cid, c); bc.postMessage({ to: remote, from: this.id, cid: c.cid, t: 'hello' }); return c; }
    _recv(m) {
      if (m.t === 'hello') { const c = new Conn(this, m.from, m.cid); this._c.set(m.cid, c); this._fire('connection', c); setTimeout(() => { c.open = true; c._fire('open'); bc.postMessage({ to: m.from, from: this.id, cid: m.cid, t: 'ack' }); }, 10); return; }
      const c = this._c.get(m.cid); if (!c) return;
      if (m.t === 'ack') { c.open = true; c._fire('open'); } else if (m.t === 'data') c._fire('data', m.d); else if (m.t === 'close') { c.open = false; c._fire('close'); }
    }
    reconnect() {} destroy() { for (const c of this._c.values()) c.close(); peers.delete(this.id); }
  }
  window.Peer = MockPeer;
}
