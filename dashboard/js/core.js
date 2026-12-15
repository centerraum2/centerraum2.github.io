/* 라움 대시보드 엔진. 모듈은 Raum.register 로 붙입니다.
   기록은 이 브라우저의 localStorage, 키 접두사 raum-dash: 에만 둡니다. */
(function () {
  'use strict';

  var PREFIX = 'raum-dash:';
  var registry = {};
  var cache = {};
  var layoutCache = null;
  var toastTimer = null;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function ymdToUtc(ymd) {
    var p = String(ymd).split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function lsGet(key) {
    try { return localStorage.getItem(key); } catch (err) { return null; }
  }

  function lsSet(key, value) {
    try { localStorage.setItem(key, value); return true; }
    catch (err) { toast('이 브라우저에 저장하지 못했습니다.'); return false; }
  }

  function lsRemove(key) {
    try { localStorage.removeItem(key); } catch (err) { /* 저장소를 쓸 수 없는 경우 */ }
  }

  function lsEachKey(fn) {
    try {
      for (var i = 0; i < localStorage.length; i++) fn(localStorage.key(i));
    } catch (err) { /* ignore */ }
  }

  function seoulToday() {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    var o = {};
    parts.forEach(function (p) { o[p.type] = p.value; });
    return o.year + '-' + o.month + '-' + o.day;
  }

  function seoulHM() {
    var parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(new Date());
    var h = '00';
    var m = '00';
    parts.forEach(function (p) {
      if (p.type === 'hour') h = p.value;
      if (p.type === 'minute') m = p.value;
    });
    if (h === '24') h = '00';
    return h + ':' + m;
  }

  function addDays(ymd, n) {
    var d = ymdToUtc(ymd);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function mondayOf(ymd) {
    var dow = ymdToUtc(ymd).getUTCDay();
    var delta = dow === 0 ? -6 : 1 - dow;
    return addDays(ymd, delta);
  }

  function shiftMonth(ym, delta) {
    var p = String(ym).split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1 + delta, 1));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1);
  }

  function formatFull(ymd) {
    var p = String(ymd).split('-');
    var names = ['일', '월', '화', '수', '목', '금', '토'];
    var w = names[ymdToUtc(ymd).getUTCDay()];
    return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일 ' + w + '요일';
  }

  function formatMD(ymd) {
    var p = String(ymd).split('-');
    return Number(p[1]) + '월 ' + Number(p[2]) + '일';
  }

  function won(n) {
    var v = Math.round(Number(n) || 0);
    return v.toLocaleString('ko-KR') + '원';
  }

  function uid() {
    return 'id' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
  }

  function config() {
    return window.DASHBOARD_CONFIG || { version: 1, title: '라움의 대시보드', modules: [] };
  }

  function settingsFor(id) {
    var mods = config().modules || [];
    for (var i = 0; i < mods.length; i++) {
      if (mods[i].id === id) return mods[i].settings || {};
    }
    return {};
  }

  function cloneDefaults(mod) {
    if (!mod || mod.defaults == null) return {};
    var data = typeof mod.defaults === 'function' ? mod.defaults() : mod.defaults;
    return JSON.parse(JSON.stringify(data || {}));
  }

  function getData(id) {
    if (cache[id]) return cache[id];
    var raw = lsGet(PREFIX + 'mod:' + id);
    if (raw) {
      try { cache[id] = JSON.parse(raw); return cache[id]; }
      catch (err) { /* 깨진 값은 처음 값으로 */ }
    }
    cache[id] = cloneDefaults(registry[id]);
    lsSet(PREFIX + 'mod:' + id, JSON.stringify(cache[id]));
    return cache[id];
  }

  function persist(id, data) {
    if (data) cache[id] = data;
    if (cache[id] == null) return;
    lsSet(PREFIX + 'mod:' + id, JSON.stringify(cache[id]));
  }

  function defaultLayout() {
    var list = [];
    (config().modules || []).forEach(function (m) {
      if (!registry[m.id]) return;
      list.push({ id: m.id, on: m.on !== false, size: m.size === 'full' ? 'full' : 'half' });
    });
    return list;
  }

  function ensureLayout() {
    var verKey = PREFIX + 'layoutVersion';
    var layKey = PREFIX + 'layout';
    var storedVer = null;
    try { storedVer = JSON.parse(lsGet(verKey)); } catch (err) { storedVer = null; }
    var raw = lsGet(layKey);
    lsRemove(PREFIX + 'mod:weather');
    if (storedVer !== config().version || !raw) {
      var fresh = defaultLayout();
      lsSet(layKey, JSON.stringify(fresh));
      lsSet(verKey, JSON.stringify(config().version));
      return fresh;
    }
    var layout = [];
    try { layout = JSON.parse(raw) || []; } catch (err) { layout = []; }
    var known = {};
    var clean = [];
    layout.forEach(function (item) {
      // 예전에 저장한 배치에 빠진 모듈(날씨 등)이 남아 있어도 그리지 않습니다.
      if (!item || !registry[item.id] || known[item.id]) return;
      known[item.id] = true;
      clean.push({ id: item.id, on: !!item.on, size: item.size === 'full' ? 'full' : 'half' });
    });
    (config().modules || []).forEach(function (m) {
      if (!registry[m.id] || known[m.id]) return;
      clean.push({ id: m.id, on: m.on !== false, size: m.size === 'full' ? 'full' : 'half' });
    });
    lsSet(layKey, JSON.stringify(clean));
    return clean;
  }

  function getLayout() {
    if (!layoutCache) layoutCache = ensureLayout();
    return layoutCache;
  }

  function toast(message) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function tagName(tag) {
    if (tag === 'gimhae') return '김해';
    if (tag === 'dongtan') return '동탄';
    if (tag === 'personal') return '개인';
    return '';
  }

  function branchName(id) {
    if (id === 'gimhae') return '김해점';
    if (id === 'dongtan') return '동탄점';
    return '';
  }

  function paintDate() {
    var el = document.getElementById('today-date');
    if (!el) return;
    var today = seoulToday();
    el.dateTime = today;
    el.textContent = formatFull(today);
  }

  function paintChrome() {
    var cfg = config();
    if (cfg.title) document.title = cfg.title;
    var site = document.getElementById('site-name');
    if (site && cfg.title) site.textContent = cfg.title;
    var profile = cfg.profile || {};
    var name = document.getElementById('profile-name');
    var role = document.getElementById('profile-role');
    if (name && profile.name) name.textContent = profile.name;
    if (role && profile.role) role.textContent = profile.role;
    paintDate();
  }

  function relativeWhen(date, time) {
    var stamp = date + 'T' + (time || '00:00') + ':00+09:00';
    var diff = new Date(stamp).getTime() - Date.now();
    if (isNaN(diff) || diff < 0) return '';
    var mins = Math.round(diff / 60000);
    if (mins < 1) return '곧';
    if (mins < 60) return mins + '분 후';
    var hours = Math.round(mins / 60);
    if (hours < 24) return hours + '시간 후';
    return Math.round(hours / 24) + '일 후';
  }

  function paintNext() {
    var el = document.getElementById('next-event');
    if (!el || !registry.calendar) return;
    var data = getData('calendar');
    var today = seoulToday();
    var hm = seoulHM();
    var items = [];
    (data.events || []).forEach(function (ev) {
      if (ev && ev.date && ev.title) items.push(ev);
    });
    (data.ics || []).forEach(function (ev) {
      if (ev && ev.date && ev.title) items.push({ date: ev.date, time: ev.time || '', title: ev.title, tag: 'ics' });
    });
    var upcoming = items.filter(function (ev) {
      if (ev.date > today) return true;
      if (ev.date < today) return false;
      if (!ev.time) return true;
      return ev.time >= hm;
    }).sort(function (a, b) {
      var ka = a.date + 'T' + (a.time || '99:99') + a.title;
      var kb = b.date + 'T' + (b.time || '99:99') + b.title;
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    var next = upcoming[0];
    if (!next) {
      el.textContent = '가까운 일정이 없습니다.';
      return;
    }
    var when = next.date === today
      ? (next.time ? '오늘 ' + next.time : '오늘')
      : formatMD(next.date) + (next.time ? ' ' + next.time : '');
    var tag = next.tag === 'ics' ? ' · 가져온 일정' : (tagName(next.tag) ? ' · ' + tagName(next.tag) : '');
    var rel = relativeWhen(next.date, next.time);
    el.textContent = when + '  ' + next.title + tag + (rel ? ' · ' + rel : '');
  }

  function wireSlot(slot) {
    if (slot._wired) return;
    slot._wired = true;
    ['click', 'submit', 'change', 'input', 'toggle'].forEach(function (type) {
      slot.addEventListener(type, function (event) {
        var fn = slot._handlers && slot._handlers[type];
        if (fn) fn(event);
      });
    });
  }

  function makeCtx(id) {
    return {
      get data() { return getData(id); },
      settings: settingsFor(id),
      h: escapeHtml,
      today: seoulToday,
      nowHM: seoulHM,
      addDays: addDays,
      mondayOf: mondayOf,
      shiftMonth: shiftMonth,
      formatFull: formatFull,
      formatMD: formatMD,
      won: won,
      uid: uid,
      tagName: tagName,
      branchName: branchName,
      read: function (other) { return getData(other); },
      toast: toast,
      save: function (data) {
        persist(id, data || getData(id));
        renderModule(id);
        if (id === 'calendar') paintNext();
        if (id === 'daily' && document.querySelector('[data-module="weekly"]')) renderModule('weekly');
      },
      saveQuiet: function (data) { persist(id, data || getData(id)); },
      rerender: function () { renderModule(id); },
      handle: function (map) {
        var slot = document.querySelector('[data-module="' + id + '"] .card-body');
        if (slot) slot._handlers = map || {};
      }
    };
  }

  function renderModule(id) {
    var slot = document.querySelector('[data-module="' + id + '"] .card-body');
    var mod = registry[id];
    if (!slot || !mod) return;
    wireSlot(slot);
    slot._handlers = {};
    try {
      mod.render(slot, makeCtx(id));
    } catch (err) {
      slot.innerHTML = '<p class="empty">이 카드를 열지 못했습니다. 새로고침해 주세요.</p>';
    }
  }

  function paintGrid() {
    var root = document.getElementById('modules');
    if (!root) return;
    var layout = getLayout();
    var html = '';
    layout.forEach(function (item) {
      if (!item.on || !registry[item.id]) return;
      var mod = registry[item.id];
      html += '<article class="card" id="mod-' + escapeHtml(item.id) + '" data-module="' + escapeHtml(item.id) + '" data-size="' + (item.size === 'full' ? 'full' : 'half') + '">';
      html += '<header class="card-head"><h2>' + escapeHtml(mod.title) + '</h2>';
      if (mod.description) html += '<p>' + escapeHtml(mod.description) + '</p>';
      html += '</header><div class="card-body"></div></article>';
    });
    if (!html) html = '<p class="empty">켜 둔 모듈이 없습니다. 모듈에서 다시 켤 수 있습니다.</p>';
    root.innerHTML = html;
    layout.forEach(function (item) {
      if (item.on && registry[item.id]) renderModule(item.id);
    });
    paintNext();
  }

  function fillModuleDialog(focus) {
    var list = document.getElementById('module-list');
    if (!list) return;
    var layout = getLayout();
    list.innerHTML = layout.map(function (item, index) {
      var mod = registry[item.id];
      if (!mod) return '';
      return '<li class="mod-row">' +
        '<span class="mod-name">' + escapeHtml(mod.title) + '</span>' +
        '<span class="mod-controls">' +
        '<button type="button" class="btn small' + (item.on ? ' on' : '') + '" data-layout="toggle" data-id="' + escapeHtml(item.id) + '" aria-pressed="' + (item.on ? 'true' : 'false') + '">' + (item.on ? '켜짐' : '꺼짐') + '</button>' +
        '<button type="button" class="btn small" data-layout="size" data-id="' + escapeHtml(item.id) + '">' + (item.size === 'full' ? '한 줄' : '반 칸') + '</button>' +
        '<button type="button" class="btn small" data-layout="up" data-id="' + escapeHtml(item.id) + '"' + (index === 0 ? ' disabled' : '') + '>위로</button>' +
        '<button type="button" class="btn small" data-layout="down" data-id="' + escapeHtml(item.id) + '"' + (index === layout.length - 1 ? ' disabled' : '') + '>아래로</button>' +
        '</span></li>';
    }).join('');
    if (focus) {
      var again = list.querySelector('[data-layout="' + focus.op + '"][data-id="' + focus.id + '"]');
      if (again) again.focus();
    }
  }

  function updateLayout(mutator, focus) {
    var layout = getLayout().map(function (item) {
      return { id: item.id, on: !!item.on, size: item.size === 'full' ? 'full' : 'half' };
    });
    mutator(layout);
    layoutCache = layout;
    lsSet(PREFIX + 'layout', JSON.stringify(layout));
    var y = window.scrollY;
    paintGrid();
    window.scrollTo(0, y);
    if (document.getElementById('dlg-modules').open) fillModuleDialog(focus);
  }

  function exportAll() {
    var keys = {};
    lsEachKey(function (key) {
      if (!key || key.indexOf(PREFIX) !== 0) return;
      var raw = lsGet(key);
      try { keys[key] = JSON.parse(raw); } catch (err) { keys[key] = raw; }
    });
    return { app: 'raum-dashboard', format: 1, exportedAt: new Date().toISOString(), keys: keys };
  }

  function importAll(data) {
    var drop = [];
    lsEachKey(function (key) { if (key && key.indexOf(PREFIX) === 0) drop.push(key); });
    drop.forEach(lsRemove);
    Object.keys(data.keys || {}).forEach(function (key) {
      if (key.indexOf(PREFIX) !== 0) return;
      var value = data.keys[key];
      lsSet(key, typeof value === 'string' ? value : JSON.stringify(value));
    });
    cache = {};
    layoutCache = null;
    paintChrome();
    paintGrid();
  }

  function bindChrome() {
    document.getElementById('open-modules').addEventListener('click', function () {
      fillModuleDialog();
      var dlg = document.getElementById('dlg-modules');
      if (!dlg.open) dlg.showModal();
    });
    document.getElementById('open-backup').addEventListener('click', function () {
      var dlg = document.getElementById('dlg-backup');
      if (!dlg.open) dlg.showModal();
    });
    document.body.addEventListener('click', function (event) {
      var closer = event.target.closest('[data-close]');
      if (!closer) return;
      var dlg = closer.closest('dialog');
      if (dlg) dlg.close();
    });
    ['dlg-modules', 'dlg-backup'].forEach(function (id) {
      var dlg = document.getElementById(id);
      dlg.addEventListener('click', function (event) {
        if (event.target === dlg) dlg.close();
      });
    });
    document.getElementById('module-list').addEventListener('click', function (event) {
      var btn = event.target.closest('[data-layout]');
      if (!btn || btn.disabled) return;
      var id = btn.dataset.id;
      var op = btn.dataset.layout;
      updateLayout(function (layout) {
        var index = -1;
        layout.forEach(function (item, i) { if (item.id === id) index = i; });
        if (index < 0) return;
        if (op === 'toggle') layout[index].on = !layout[index].on;
        if (op === 'size') layout[index].size = layout[index].size === 'full' ? 'half' : 'full';
        if (op === 'up' && index > 0) {
          var prev = layout[index - 1];
          layout[index - 1] = layout[index];
          layout[index] = prev;
        }
        if (op === 'down' && index < layout.length - 1) {
          var next = layout[index + 1];
          layout[index + 1] = layout[index];
          layout[index] = next;
        }
      }, { id: id, op: op });
    });
    document.getElementById('reset-layout').addEventListener('click', function () {
      if (!window.confirm('모듈 배치를 config.js 내용으로 되돌릴까요? 적어 둔 기록은 그대로입니다.')) return;
      layoutCache = defaultLayout();
      lsSet(PREFIX + 'layout', JSON.stringify(layoutCache));
      var y = window.scrollY;
      paintGrid();
      window.scrollTo(0, y);
      fillModuleDialog();
      toast('배치를 되돌렸습니다.');
    });
    document.getElementById('do-export').addEventListener('click', function () {
      var payload = exportAll();
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'raum-dashboard-' + seoulToday() + '.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
      toast('백업 파일을 저장했습니다.');
    });
    document.getElementById('do-import').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var data;
        try { data = JSON.parse(String(reader.result)); }
        catch (err) { toast('JSON 파일이 아닙니다.'); return; }
        if (!data || data.app !== 'raum-dashboard' || !data.keys || typeof data.keys !== 'object') {
          toast('라움 대시보드 백업 파일이 아닙니다.');
          return;
        }
        if (!window.confirm('이 브라우저의 기록을 파일 내용으로 바꿀까요?')) return;
        importAll(data);
        var dlg = document.getElementById('dlg-backup');
        if (dlg.open) dlg.close();
        toast('기록을 가져왔습니다.');
      };
      reader.readAsText(file);
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { paintDate(); paintNext(); }
    });
    setInterval(function () { paintDate(); paintNext(); }, 30000);
  }

  window.Raum = {
    register: function (def) {
      if (!def || !def.id || typeof def.render !== 'function') return;
      registry[def.id] = def;
    },
    today: seoulToday,
    addDays: addDays,
    mondayOf: mondayOf,
    shiftMonth: shiftMonth,
    formatFull: formatFull,
    formatMD: formatMD,
    uid: uid,
    h: escapeHtml,
    MON: ['월', '화', '수', '목', '금', '토', '일'],
    start: function () {
      paintChrome();
      Object.keys(registry).forEach(getData);
      layoutCache = ensureLayout();
      paintGrid();
      bindChrome();
    }
  };
})();
