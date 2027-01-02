// Shared Teams (Live Multi-Player Roster) & Dual-Channel Cloud Chat (Team Chat + All Chat)
// Used by both Hide + Seek (hider.html / seeker.html) and Connect 4 Across America (connect4.html).

(function () {
  const NAME_KEY = 'jetlagonline_player_name';
  const STALE_MS = 105000;
  const MAX_MSGS = 90;

  function cleanName(s) {
    return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  }

  function loadStoredPlayerName(fallback) {
    try {
      const qn = cleanName(new URLSearchParams(location.search).get('name'));
      if (qn) {
        localStorage.setItem(NAME_KEY, qn);
        return qn;
      }
      const saved = cleanName(localStorage.getItem(NAME_KEY) || localStorage.getItem('hideseek6_name'));
      if (saved) return saved;
    } catch {}
    return cleanName(fallback) || 'Player';
  }

  function saveStoredPlayerName(name) {
    const n = cleanName(name);
    if (!n) return '';
    try {
      localStorage.setItem(NAME_KEY, n);
      localStorage.setItem('hideseek6_name', n);
    } catch {}
    return n;
  }

  window.getPlayerName = loadStoredPlayerName;
  window.setPlayerName = saveStoredPlayerName;

  window.createTeamChat = function createTeamChat(cfg) {
    const room = cfg.room || '';
    const game = cfg.game || 'hs';
    const myTeam = cfg.team || 'H';
    const otherTeam = cfg.otherTeam || (myTeam === 'H' ? 'S' : myTeam === 'R' ? 'Y' : 'H');
    const clientId = cfg.clientId || ('p_' + Math.random().toString(36).slice(2, 9));
    const storeKey = room ? `jlo_chat_v1_${game}_${myTeam}_${room}` : '';
    const teamSlot = 'team_' + myTeam;

    let playerName = loadStoredPlayerName(cfg.defaultName || (cfg.teamLabel ? cfg.teamLabel(myTeam) : 'Player'));
    let open = false;
    let activeTab = 'team'; // 'team' | 'all'
    const msgs = { all: [], team: [] };
    const seenIds = { all: new Set(), team: new Set() };
    const unread = { all: 0, team: 0 };
    const members = new Map(); // clientId -> { id, team, name, ts, online }
    let hbTimer = null;
    let drawer = null;
    let listEl = null;
    let inputEl = null;
    let lastRenderedKey = '';

    // Restore local chat cache
    if (storeKey) {
      try {
        const raw = localStorage.getItem(storeKey);
        if (raw) {
          const sv = JSON.parse(raw);
          for (const ch of ['all', 'team']) {
            for (const m of (sv?.[ch] || [])) {
              if (m && m.id && !seenIds[ch].has(m.id)) {
                seenIds[ch].add(m.id);
                msgs[ch].push(m);
              }
            }
            msgs[ch].sort((a, b) => (a.ts || 0) - (b.ts || 0));
            if (msgs[ch].length > MAX_MSGS) msgs[ch].splice(0, msgs[ch].length - MAX_MSGS);
          }
        }
      } catch {}
    }

    function persistLocal() {
      if (!storeKey) return;
      try {
        localStorage.setItem(storeKey, JSON.stringify({
          all: msgs.all.slice(-MAX_MSGS),
          team: msgs.team.slice(-MAX_MSGS)
        }));
      } catch {}
    }

    function isLocked() {
      return typeof cfg.isLocked === 'function' ? !!cfg.isLocked() : false;
    }

    function clockFmt(ts) {
      try {
        if (typeof cfg.formatTime === 'function') return cfg.formatTime(ts);
        return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch {
        return '';
      }
    }

    function getTeamMembers(team) {
      const now = Date.now();
      const out = [];
      for (const [id, m] of members) {
        if (!m || !m.online || now - (m.seenLocal || 0) > STALE_MS) {
          members.delete(id);
          continue;
        }
        if (!team || m.team === team) out.push(m);
      }
      if (!team || myTeam === team) {
        if (!out.some(x => x.id === clientId)) {
          out.unshift({ id: clientId, team: myTeam, name: playerName, online: true, self: true });
        }
      }
      out.sort((a, b) => (b.self ? 1 : 0) - (a.self ? 1 : 0) || (a.name || '').localeCompare(b.name || ''));
      return out;
    }

    function publishMember(online = true) {
      if (!room || typeof cfg.publish !== 'function') return;
      if (online && isLocked()) return;
      const payload = {
        id: clientId,
        team: myTeam,
        name: playerName,
        online: !!online,
        ts: typeof utcNow === 'function' ? utcNow() : Date.now(),
        by: clientId
      };
      members.set(clientId, { ...payload, seenLocal: Date.now(), self: true });
      cfg.publish(`member/${myTeam}/${clientId}`, payload, { retain: true, live: true });
      renderRosterAndBadge();
    }

    function ingestMember(data) {
      if (!data || !data.id || !data.team) return;
      if (data.id === clientId) return;
      const nowUtc = typeof utcNow === 'function' ? utcNow() : Date.now();
      const fresh = data.online !== false && data.ts && Math.abs(nowUtc - data.ts) < 130000;
      if (!fresh) {
        members.delete(data.id);
      } else {
        members.set(data.id, {
          id: String(data.id),
          team: String(data.team),
          name: cleanName(data.name) || (cfg.teamLabel ? cfg.teamLabel(data.team) : 'Player'),
          ts: data.ts,
          online: true,
          seenLocal: Date.now()
        });
      }
      renderRosterAndBadge();
      if (typeof cfg.onRosterChange === 'function') cfg.onRosterChange();
    }

    function addMessages(ch, list, isHistory) {
      if (ch !== 'all' && ch !== 'team') return false;
      let added = 0;
      for (const raw of (list || [])) {
        if (!raw || !raw.id || typeof raw.text !== 'string') continue;
        if (seenIds[ch].has(raw.id)) continue;
        const m = {
          id: String(raw.id),
          ts: Number(raw.ts) || (typeof utcNow === 'function' ? utcNow() : Date.now()),
          from: String(raw.from || ''),
          name: cleanName(raw.name) || (cfg.teamLabel ? cfg.teamLabel(raw.team) : 'Player'),
          team: String(raw.team || myTeam),
          text: String(raw.text).slice(0, 400)
        };
        seenIds[ch].add(m.id);
        msgs[ch].push(m);
        added++;
        if (!isHistory && m.from !== clientId) {
          if (!open || activeTab !== ch) unread[ch]++;
        }
      }
      if (!added) return false;
      msgs[ch].sort((a, b) => (a.ts || 0) - (b.ts || 0));
      if (msgs[ch].length > MAX_MSGS) {
        const drop = msgs[ch].splice(0, msgs[ch].length - MAX_MSGS);
        drop.forEach(d => seenIds[ch].delete(d.id));
      }
      persistLocal();
      renderDrawer();
      renderRosterAndBadge();
      return true;
    }

    async function ingestSlot(slot, data, meta) {
      if (!slot || !data) return false;
      if (slot.startsWith('member/')) {
        ingestMember(data);
        return true;
      }
      const isHist = !!(meta && meta.retained);
      if (slot === 'chat/all') {
        if (data.cleared) { clearAllLocal(); return true; }
        if (Array.isArray(data.list)) addMessages('all', data.list, true);
        else if (data.id && data.text) addMessages('all', [data], isHist);
        return true;
      }
      if (slot === 'chatmsg/all') {
        if (data.msg) addMessages('all', [data.msg], false);
        else if (data.id && data.text) addMessages('all', [data], false);
        return true;
      }
      if (slot === 'chat/' + teamSlot || slot === 'chatmsg/' + teamSlot) {
        if (data.cleared) { clearAllLocal(); return true; }
        if (isLocked()) return true;
        let payload = data;
        if (data.enc === 1 && typeof cfg.decryptTeam === 'function') {
          try {
            payload = await cfg.decryptTeam(data);
          } catch {
            return true;
          }
        }
        const isLive = slot.startsWith('chatmsg/');
        if (Array.isArray(payload?.list)) addMessages('team', payload.list, true);
        else if (payload?.msg) addMessages('team', [payload.msg], !isLive && isHist);
        else if (payload?.id && payload?.text) addMessages('team', [payload], !isLive && isHist);
        return true;
      }
      return false;
    }

    async function sendMessage(ch, text) {
      const clean = String(text || '').trim().slice(0, 400);
      if (!clean || !room || isLocked()) return;
      const now = typeof utcNow === 'function' ? utcNow() : Date.now();
      const msg = {
        id: now.toString(36) + '_' + clientId.slice(-4) + '_' + Math.random().toString(36).slice(2, 5),
        ts: now,
        from: clientId,
        name: playerName,
        team: myTeam,
        text: clean
      };
      addMessages(ch, [msg], false);
      if (typeof cfg.publish !== 'function') return;

      if (ch === 'all') {
        cfg.publish('chatmsg/all', { msg, by: clientId, ts: now }, { retain: false, live: true, msgId: msg.id });
        cfg.publish('chat/all', { list: msgs.all.slice(-MAX_MSGS), ts: now, by: clientId }, { retain: true, live: false });
      } else {
        let liveObj = { msg, by: clientId, ts: now };
        let histObj = { list: msgs.team.slice(-MAX_MSGS), ts: now, by: clientId };
        if (typeof cfg.encryptTeam === 'function') {
          try {
            liveObj = await cfg.encryptTeam(liveObj);
            histObj = await cfg.encryptTeam(histObj);
          } catch {}
        }
        cfg.publish('chatmsg/' + teamSlot, liveObj, { retain: false, live: true, msgId: msg.id });
        cfg.publish('chat/' + teamSlot, histObj, { retain: true, live: false });
      }
    }

    function clearAllLocal() {
      msgs.all = []; msgs.team = [];
      seenIds.all.clear(); seenIds.team.clear();
      unread.all = 0; unread.team = 0;
      if (storeKey) try { localStorage.removeItem(storeKey); } catch {}
      renderDrawer();
      renderRosterAndBadge();
    }

    function renderRosterAndBadge() {
      const btn = $('chatBtn');
      const totalUnread = unread.all + unread.team;
      if (btn) {
        btn.hidden = !room || isLocked();
        btn.innerHTML = totalUnread > 0
          ? `Chat <span class="chat-pill-cnt">${totalUnread > 99 ? '99+' : totalUnread}</span>`
          : 'Chat';
        btn.className = 'chat-btn' + (totalUnread > 0 ? ' chat-has-unread' : open ? ' on' : '');
      }
      const strip = $('teamRosterBar');
      if (strip) {
        const mine = getTeamMembers(myTeam);
        const opp = getTeamMembers(otherTeam);
        const myLbl = cfg.teamLabel ? cfg.teamLabel(myTeam) : myTeam;
        const oppLbl = cfg.teamLabel ? cfg.teamLabel(otherTeam) : otherTeam;
        const myCol = cfg.teamColor ? cfg.teamColor(myTeam) : 'var(--red)';
        const oppCol = cfg.teamColor ? cfg.teamColor(otherTeam) : 'var(--teal)';
        strip.innerHTML = `<span class="roster-grp"><i class="roster-dot" style="background:${myCol}"></i><b>${esc(myLbl)} (${mine.length}):</b> ${mine.map(m => esc(m.name) + (m.self ? ' (you)' : '')).join(', ')}</span>`
          + `<span class="roster-grp"><i class="roster-dot" style="background:${oppCol}"></i><b>${esc(oppLbl)} (${opp.length}):</b> ${opp.length ? opp.map(m => esc(m.name)).join(', ') : '<span class="mut">offline</span>'}</span>`;
      }
    }

    function ensureDrawer() {
      if (drawer) return drawer;
      drawer = document.createElement('section');
      drawer.id = 'chatDrawer';
      drawer.className = 'chat-drawer';
      drawer.hidden = true;
      drawer.setAttribute('aria-label', 'Team roster and chat');
      drawer.innerHTML = `
        <div class="chat-head">
          <div class="chat-head-l">
            <b>Team &amp; Chat</b>
            <span class="mut mono">#${esc(room || '—')}</span>
          </div>
          <div class="chat-head-r">
            <button type="button" id="chatRenameBtn" title="Change your display name"></button>
            <button type="button" id="chatInvMateBtn" class="btn-s" title="Copy invite link for a teammate on your team">+ Teammate</button>
            <button type="button" id="chatCloseBtn" aria-label="Close chat">×</button>
          </div>
        </div>
        <div class="chat-roster" id="teamRosterBar"></div>
        <div class="chat-tabs" id="chatTabs">
          <button type="button" data-ctab="team" class="on"></button>
          <button type="button" data-ctab="all"></button>
        </div>
        <div class="chat-msgs" id="chatMsgList"></div>
        <form class="chat-form" id="chatForm">
          <input id="chatInput" maxlength="400" placeholder="Message your team…" autocomplete="off">
          <button type="submit" class="btn-fill-s">Send</button>
        </form>`;
      document.body.appendChild(drawer);
      listEl = drawer.querySelector('#chatMsgList');
      inputEl = drawer.querySelector('#chatInput');

      drawer.querySelector('#chatCloseBtn').onclick = () => toggle(false);
      drawer.querySelector('#chatRenameBtn').onclick = () => {
        const next = window.prompt('Your display name (shown to teammates & in chat):', playerName);
        if (!next) return;
        const cleaned = saveStoredPlayerName(next);
        if (!cleaned) return;
        playerName = cleaned;
        publishMember(true);
        renderDrawer(true);
        if (typeof cfg.onNameChange === 'function') cfg.onNameChange(playerName);
      };
      drawer.querySelector('#chatInvMateBtn').onclick = () => {
        if (typeof cfg.copyTeammateInvite === 'function') {
          cfg.copyTeammateInvite(drawer.querySelector('#chatInvMateBtn'));
        }
      };
      drawer.querySelector('#chatTabs').onclick = e => {
        const b = e.target.closest('[data-ctab]');
        if (!b) return;
        activeTab = b.dataset.ctab === 'all' ? 'all' : 'team';
        unread[activeTab] = 0;
        renderDrawer(true);
        renderRosterAndBadge();
        inputEl?.focus();
      };
      drawer.querySelector('#chatForm').onsubmit = e => {
        e.preventDefault();
        const v = inputEl.value;
        if (!v.trim()) return;
        inputEl.value = '';
        sendMessage(activeTab, v);
        inputEl.focus();
      };
      return drawer;
    }

    function renderDrawer(force) {
      if (!drawer) ensureDrawer();
      const myLbl = cfg.teamLabel ? cfg.teamLabel(myTeam) : myTeam;
      const isEnc = typeof cfg.isTeamEncrypted === 'function' && cfg.isTeamEncrypted();
      const renBtn = drawer.querySelector('#chatRenameBtn');
      if (renBtn) renBtn.textContent = '✎ ' + playerName;

      const tBtn = drawer.querySelector('[data-ctab="team"]');
      const aBtn = drawer.querySelector('[data-ctab="all"]');
      if (tBtn) {
        tBtn.className = activeTab === 'team' ? 'on' : '';
        tBtn.innerHTML = `${isEnc ? '🔒 ' : ''}${esc(myLbl)} Chat${unread.team > 0 ? ` <span class="chat-pill-cnt">${unread.team}</span>` : ''}`;
      }
      if (aBtn) {
        aBtn.className = activeTab === 'all' ? 'on' : '';
        aBtn.innerHTML = `All Chat${unread.all > 0 ? ` <span class="chat-pill-cnt">${unread.all}</span>` : ''}`;
      }
      if (inputEl) {
        inputEl.placeholder = activeTab === 'team'
          ? `Private message to ${myLbl}…`
          : 'Message everyone in the room…';
        inputEl.disabled = isLocked();
      }
      if (!open && !force) return;

      const cur = msgs[activeTab] || [];
      const key = `${activeTab}|${cur.length}|${cur.at(-1)?.id || ''}`;
      if (!force && key === lastRenderedKey) return;
      lastRenderedKey = key;

      if (!cur.length) {
        listEl.innerHTML = `<p class="mut chat-empty">${activeTab === 'team'
          ? `Private ${esc(myLbl)} chat${isEnc ? ' (AES-256 encrypted with your PIN)' : ''}. Invite teammates with “+ Teammate” above to coordinate moves!`
          : 'All-players chat for this room. Say hi to the other team!'}</p>`;
      } else {
        listEl.innerHTML = cur.map(m => {
          const mine = m.from === clientId;
          const col = cfg.teamColor ? cfg.teamColor(m.team) : 'var(--teal)';
          const tName = cfg.teamLabel ? cfg.teamLabel(m.team) : m.team;
          return `<div class="chat-msg${mine ? ' chat-msg-me' : ''}" style="border-left-color:${col}">
            <div class="chat-msg-meta"><b style="color:${col}">${esc(m.name)}</b> <span class="mut">${esc(tName)} · ${esc(clockFmt(m.ts))}</span></div>
            <div class="chat-msg-txt">${esc(m.text)}</div>
          </div>`;
        }).join('');
      }
      listEl.scrollTop = listEl.scrollHeight;
    }

    function toggle(forceState) {
      if (isLocked()) return;
      ensureDrawer();
      open = typeof forceState === 'boolean' ? forceState : !open;
      drawer.hidden = !open;
      if (open) {
        unread[activeTab] = 0;
        renderDrawer(true);
        renderRosterAndBadge();
        setTimeout(() => inputEl?.focus(), 40);
      } else {
        renderRosterAndBadge();
      }
    }

    function renderCompactRosterHtml() {
      const mine = getTeamMembers(myTeam);
      const opp = getTeamMembers(otherTeam);
      const myLbl = cfg.teamLabel ? cfg.teamLabel(myTeam) : myTeam;
      const oppLbl = cfg.teamLabel ? cfg.teamLabel(otherTeam) : otherTeam;
      const myCol = cfg.teamColor ? cfg.teamColor(myTeam) : 'var(--red)';
      const oppCol = cfg.teamColor ? cfg.teamColor(otherTeam) : 'var(--teal)';
      const totU = unread.all + unread.team;
      return `<div class="team-bar">
        <div class="team-bar-rows">
          <span><i class="roster-dot" style="background:${myCol}"></i><b>${esc(myLbl)} (${mine.length}):</b> ${mine.map(m => esc(m.name) + (m.self ? ' <i>(you)</i>' : '')).join(', ')}</span>
          <span><i class="roster-dot" style="background:${oppCol}"></i><b>${esc(oppLbl)} (${opp.length}):</b> ${opp.length ? opp.map(m => esc(m.name)).join(', ') : '<span class="mut">offline</span>'}</span>
        </div>
        <div class="q" style="margin:6px 0 0">
          <button data-do="openchat" class="btn-s" style="padding:3px 8px;font-size:12px">💬 Chat${totU ? ` (${totU})` : ''}</button>
          <button data-do="invmate" style="padding:3px 8px;font-size:12px">+ Invite teammate</button>
        </div>
      </div>`;
    }

    // Initialize UI & heartbeats
    ensureDrawer();
    const headerBtn = $('chatBtn');
    if (headerBtn) headerBtn.onclick = () => toggle();

    if (room) {
      hbTimer = setInterval(() => publishMember(true), 25000);
      window.addEventListener('beforeunload', () => publishMember(false));
      document.addEventListener('visibilitychange', () => { if (!document.hidden) publishMember(true); });
    }
    renderRosterAndBadge();

    return {
      toggle,
      openTab(t) { activeTab = t === 'all' ? 'all' : 'team'; toggle(true); },
      ingestSlot,
      publishMember,
      sendMessage,
      clearAllLocal,
      getName: () => playerName,
      setName(n) { const c = saveStoredPlayerName(n); if (c) { playerName = c; publishMember(true); renderDrawer(true); } },
      getTeamMembers,
      hasOnline(t) { return getTeamMembers(t).length > 0; },
      countOnline(t) { return getTeamMembers(t).length; },
      renderCompactRosterHtml,
      refreshUi() { renderRosterAndBadge(); renderDrawer(false); },
      pushAllHistory() {
        if (!room || typeof cfg.publish !== 'function' || isLocked()) return;
        if (msgs.all.length) cfg.publish('chat/all', { list: msgs.all.slice(-MAX_MSGS), ts: utcNow(), by: clientId }, { retain: true, live: false });
        if (msgs.team.length) {
          const histObj = { list: msgs.team.slice(-MAX_MSGS), ts: utcNow(), by: clientId };
          if (typeof cfg.encryptTeam === 'function') {
            cfg.encryptTeam(histObj).then(enc => cfg.publish('chat/' + teamSlot, enc, { retain: true, live: false })).catch(() => {});
          } else {
            cfg.publish('chat/' + teamSlot, histObj, { retain: true, live: false });
          }
        }
      },
      destroy() {
        clearInterval(hbTimer);
        publishMember(false);
        drawer?.remove();
      }
    };
  };
})();
