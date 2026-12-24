// وصلة اللعب أونلاين: تكلم سيرفر اللعبة عبر WebSocket وتوفر نفس واجهة الغرف اللي تستخدمها اللعبة
(function () {
  const myId = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
  const rooms = {};
  let ws = null, ready = null, open = false;
  function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  function connect() {
    ready = ready || new Promise(res => { connect._res = res; });
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => send({ t: 'hello', id: myId });
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hello') {
        open = true;
        for (const r of Object.values(rooms)) { send({ t: 'join', room: r.name }); if (Object.keys(r.pres).length) send({ t: 'pres', room: r.name, p: r.pres }); }
        if (connect._res) { connect._res(api); connect._res = null; }
      } else if (m.t === 'peers' && rooms[m.room]) {
        const r = rooms[m.room];
        r.peers = Object.freeze(m.peers.map(p => Object.freeze({ peer: p.id, by: null, isMe: p.id === myId, sameTab: p.id === myId, kind: 'viewer', guest: false, presence: Object.freeze(p.p || {}), updatedAt: Date.now() })));
        for (const f of r.fns) { try { f({ peers: r.peers, joined: [], left: [], updated: [] }); } catch (err) { console.error(err); } }
      }
    };
    ws.onclose = () => { open = false; setTimeout(connect, 1500); };
  }
  const api = {
    async join(name) {
      if (!rooms[name]) rooms[name] = { name, pres: {}, fns: [], peers: Object.freeze([]) };
      const r = rooms[name];
      send({ t: 'join', room: name });
      return {
        name,
        presence(patch) { for (const k in patch) { if (patch[k] === null) delete r.pres[k]; else r.pres[k] = patch[k]; } send({ t: 'pres', room: name, p: patch }); return Promise.resolve(); },
        onPeers(fn) { r.fns.push(fn); if (r.peers.length) setTimeout(() => fn({ peers: r.peers, joined: [], left: [], updated: [] })); return () => { r.fns = r.fns.filter(x => x !== fn); }; },
        peers() { return r.peers; },
        connected() { return open; },
        leave() { send({ t: 'leave', room: name }); delete rooms[name]; return Promise.resolve(); }
      };
    }
  };
  connect();
  window.claude = { use: n => n === 'room' ? ready : Promise.resolve(null) };
})();
