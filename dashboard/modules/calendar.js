/* 월간 달력, 센터/개인 일정, 구글 캘린더 삽입, ICS 가져오기. */
(function () {
  'use strict';

  var viewMonth = null;
  var selected = null;

  function monthCells(ym) {
    var parts = ym.split('-');
    var firstDow = new Date(Date.UTC(+parts[0], +parts[1] - 1, 1)).getUTCDay();
    var lead = firstDow;
    var start = Raum.addDays(ym + '-01', -lead);
    var cells = [];
    for (var i = 0; i < 42; i++) cells.push(Raum.addDays(start, i));
    var month = parts[1];
    var tail = cells.slice(35);
    if (tail.every(function (day) { return day.slice(5, 7) !== month; })) cells = cells.slice(0, 35);
    return cells;
  }

  function googleEmbedSrc(input) {
    var raw = String(input || '').trim();
    if (!raw) return '';
    var iframe = raw.match(/src\s*=\s*["']([^"']+)["']/i);
    if (iframe) raw = iframe[1].replace(/&amp;/g, '&').trim();
    if (/^[^\s/]+@[^\s/]+$/.test(raw)) return buildEmbed(raw);
    var url;
    try { url = new URL(raw); } catch (err) { return ''; }
    if (url.protocol !== 'https:' || url.hostname !== 'calendar.google.com') return '';
    if (url.pathname.indexOf('/calendar/embed') !== -1 && url.searchParams.get('src')) {
      url.searchParams.set('mode', 'MONTH');
      url.searchParams.set('ctz', 'Asia/Seoul');
      url.searchParams.set('hl', 'ko');
      url.searchParams.set('showTitle', '0');
      url.searchParams.set('showPrint', '0');
      url.searchParams.set('wkst', '1');
      return url.toString();
    }
    var src = url.searchParams.get('src');
    if (!src) {
      var ical = url.pathname.match(/\/calendar\/ical\/([^/]+)/);
      if (ical) {
        try { src = decodeURIComponent(ical[1]); } catch (err) { src = ical[1]; }
      }
    }
    if (src) return buildEmbed(src);
    return '';
  }

  function defaultEmbedSrc(settings) {
    var list = settings && settings.calendars;
    if (!list || !list.length) return '';
    var query = [
      'mode=MONTH',
      'ctz=Asia%2FSeoul',
      'hl=ko',
      'showTitle=0',
      'showPrint=0',
      'wkst=1'
    ];
    list.forEach(function (cal) {
      if (!cal || !cal.id) return;
      query.push('src=' + encodeURIComponent(cal.id));
      if (cal.color) query.push('color=' + encodeURIComponent('#' + String(cal.color).replace(/^#/, '')));
    });
    return 'https://calendar.google.com/calendar/embed?' + query.join('&');
  }

  function activeEmbed(data, settings) {
    if (data.embedHidden) return { src: '', kind: 'off' };
    var custom = String(data.embed || '').trim();
    if (custom) {
      var parsed = googleEmbedSrc(custom);
      if (parsed) return { src: parsed, kind: 'custom' };
    }
    var fallback = defaultEmbedSrc(settings);
    return fallback ? { src: fallback, kind: 'default' } : { src: '', kind: 'off' };
  }

  function buildEmbed(id) {
    var url = new URL('https://calendar.google.com/calendar/embed');
    url.searchParams.set('src', id);
    url.searchParams.set('mode', 'MONTH');
    url.searchParams.set('ctz', 'Asia/Seoul');
    url.searchParams.set('hl', 'ko');
    url.searchParams.set('showTitle', '0');
    url.searchParams.set('showPrint', '0');
    url.searchParams.set('wkst', '1');
    return url.toString();
  }

  function unescapeIcs(value) {
    return String(value || '')
      .replace(/\\n/gi, ' ')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\');
  }

  function icsDate(left, value) {
    var match = String(value).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
    if (!match) return null;
    var date = match[1] + '-' + match[2] + '-' + match[3];
    var time = match[4] ? match[4] + ':' + match[5] : '';
    if (/Z$/i.test(value) && match[4]) {
      var dt = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]));
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }).formatToParts(dt);
      var o = {};
      parts.forEach(function (p) { o[p.type] = p.value; });
      if (o.hour === '24') o.hour = '00';
      date = o.year + '-' + o.month + '-' + o.day;
      time = o.hour + ':' + o.minute;
    }
    return { date: date, time: time, left: left };
  }

  function parseIcs(text) {
    var lines = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    var events = [];
    var cur = null;
    lines.forEach(function (line) {
      if (line === 'BEGIN:VEVENT') { cur = {}; return; }
      if (line === 'END:VEVENT') {
        if (cur && cur.date && cur.title) events.push(cur);
        cur = null;
        return;
      }
      if (!cur) return;
      var idx = line.indexOf(':');
      if (idx < 0) return;
      var left = line.slice(0, idx);
      var value = line.slice(idx + 1);
      var key = left.split(';')[0].toUpperCase();
      if (key === 'SUMMARY') cur.title = unescapeIcs(value).trim();
      if (key === 'DTSTART') {
        var parsed = icsDate(left, value);
        if (parsed) { cur.date = parsed.date; cur.time = parsed.time; }
      }
    });
    return events;
  }

  function dayEvents(data, date) {
    var list = [];
    (data.events || []).forEach(function (ev) {
      if (ev.date === date) list.push({ src: 'manual', ev: ev });
    });
    (data.ics || []).forEach(function (ev, index) {
      if (ev.date === date) list.push({ src: 'ics', ev: ev, index: index });
    });
    list.sort(function (a, b) {
      var ta = a.ev.time || '99:99';
      var tb = b.ev.time || '99:99';
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });
    return list;
  }

  Raum.register({
    id: 'calendar',
    title: '캘린더',
    description: '한 달 일정입니다. 김해·동탄·개인을 색으로 구분하고, 구글 캘린더와 ics 파일도 붙일 수 있습니다.',
    defaults: function () {
      var today = Raum.today();
      return {
        embed: '',
        ics: [],
        events: [
          { id: 'ex-cal-1', date: today, time: '11:00', title: '사례회의 (예시)', tag: 'gimhae' },
          { id: 'ex-cal-2', date: Raum.addDays(today, 1), time: '19:00', title: '개인 일정 (예시)', tag: 'personal' },
          { id: 'ex-cal-3', date: Raum.addDays(today, 2), time: '14:00', title: '동탄 슈퍼비전 (예시)', tag: 'dongtan' }
        ]
      };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      var today = ctx.today();
      if (!viewMonth) viewMonth = today.slice(0, 7);
      if (!selected) selected = today;
      if (!d.events) d.events = [];
      if (!d.ics) d.ics = [];
      var cells = monthCells(viewMonth);
      var byDay = {};
      function push(date, tag) {
        if (!byDay[date]) byDay[date] = [];
        if (byDay[date].length < 4) byDay[date].push(tag);
      }
      d.events.forEach(function (ev) { if (ev.date) push(ev.date, ev.tag || 'personal'); });
      d.ics.forEach(function (ev) { if (ev.date) push(ev.date, 'ics'); });
      var parts = viewMonth.split('-');
      var title = parts[0] + '년 ' + Number(parts[1]) + '월';
      var labels = [
        { name: '일', cls: 'sun' },
        { name: '월', cls: '' },
        { name: '화', cls: '' },
        { name: '수', cls: '' },
        { name: '목', cls: '' },
        { name: '금', cls: '' },
        { name: '토', cls: 'sat' }
      ];
      var grid = cells.map(function (date) {
        var inMonth = date.slice(0, 7) === viewMonth;
        var list = (byDay[date] || []);
        var dow = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8))).getUTCDay();
        var weekend = dow === 0 ? ' sun' : dow === 6 ? ' sat' : '';
        var cls = 'cal-day' + weekend + (inMonth ? '' : ' out') + (date === today ? ' is-today' : '') + (date === selected ? ' selected' : '');
        var dots = list.map(function (tag) { return '<i class="dot" data-tag="' + ctx.h(tag) + '"></i>'; }).join('');
        var names = dayEvents(d, date).slice(0, 2).map(function (row) {
          return '<span class="cal-label">' + (row.ev.time ? ctx.h(row.ev.time) + ' ' : '') + ctx.h(row.ev.title) + '</span>';
        }).join('');
        return '<button type="button" class="' + cls + '" data-action="pick" data-date="' + date + '" aria-label="' + ctx.h(ctx.formatFull(date)) + '">' +
          '<span class="cal-num">' + Number(date.slice(8)) + '</span><span class="dots">' + dots + '</span>' + names + '</button>';
      }).join('');
      var chosen = dayEvents(d, selected);
      var rows = chosen.map(function (row) {
        if (row.src === 'ics') {
          return '<div class="item"><div class="item-main"><p class="item-title">' +
            ctx.h(row.ev.time || '종일') + '  ' + ctx.h(row.ev.title) +
            '</p><p class="item-meta">가져온 일정</p></div></div>';
        }
        var ev = row.ev;
        return '<div class="item"><div class="item-main"><p class="item-title">' +
          ctx.h(ev.time || '시간 미정') + '  ' + ctx.h(ev.title) +
          ' <span class="tag" data-tag="' + ctx.h(ev.tag || 'personal') + '">' + ctx.h(ctx.tagName(ev.tag || 'personal')) + '</span></p>' +
          '<div class="item-actions"><button type="button" class="btn quiet small" data-action="edit" data-id="' + ctx.h(ev.id) + '">고치기</button>' +
          '<button type="button" class="btn quiet small" data-action="delete" data-id="' + ctx.h(ev.id) + '">지우기</button></div>' +
          '<form class="form-line" data-form="edit" data-id="' + ctx.h(ev.id) + '" hidden>' +
          '<input type="text" name="title" value="' + ctx.h(ev.title) + '" aria-label="일정 이름">' +
          '<input type="time" name="time" value="' + ctx.h(ev.time || '') + '" aria-label="시간">' +
          '<select name="tag" aria-label="구분">' +
          ['gimhae', 'dongtan', 'personal'].map(function (tag) {
            return '<option value="' + tag + '"' + (ev.tag === tag ? ' selected' : '') + '>' + ctx.tagName(tag) + '</option>';
          }).join('') +
          '</select><button type="submit" class="btn small">저장</button></form></div></div>';
      }).join('');
      var embed = activeEmbed(d, ctx.settings);
      var src = embed.src;
      el.innerHTML =
        '<div class="cal-head"><h3>' + title + '</h3><div class="actions">' +
        '<button type="button" class="btn small" data-action="prev">이전 달</button>' +
        '<button type="button" class="btn small" data-action="today">오늘</button>' +
        '<button type="button" class="btn small" data-action="next">다음 달</button></div></div>' +
        '<div class="cal-grid">' + labels.map(function (day) { return '<div class="cal-dow ' + day.cls + '">' + day.name + '</div>'; }).join('') + '</div>' +
        '<div class="cal-grid days">' + grid + '</div>' +
        '<p class="src-note">날짜를 누르면 그 날의 일정이 열립니다. 김해·동탄은 센터, 개인은 따로 표시합니다.</p>' +
        '<section class="block"><h3>' + ctx.h(ctx.formatMD(selected)) + ' 일정</h3>' +
        (rows || '<p class="empty">이 날짜에 적은 일정이 없습니다.</p>') +
        '<form class="form-line" data-form="add">' +
        '<label class="field"><span>일정</span><input type="text" name="title" maxlength="80" placeholder="예: 슈퍼비전"></label>' +
        '<label class="field"><span>날짜</span><input type="date" name="date" value="' + selected + '"></label>' +
        '<label class="field"><span>시간</span><input type="time" name="time"></label>' +
        '<label class="field"><span>구분</span><select name="tag"><option value="gimhae">김해</option><option value="dongtan">동탄</option><option value="personal">개인</option></select></label>' +
        '<button type="submit" class="btn solid">일정 추가</button></form></section>' +
        '<section class="block"><h3>구글 캘린더</h3>' +
        (src
          ? '<iframe class="gcal" title="구글 캘린더 월간 보기" src="' + ctx.h(src) + '" loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
            '<p class="hint">비공개 캘린더는 centerraum2 구글 계정으로 로그인한 브라우저에서만 보여요.</p>' +
            '<div class="actions"><button type="button" class="btn quiet" data-action="clear-embed">연결 지우기</button></div>' +
            '<details><summary>다른 캘린더로 바꾸기</summary>' +
            '<form data-form="embed"><label class="field"><span>삽입 코드, 주소, 또는 캘린더 ID</span>' +
            '<input type="text" name="embed" placeholder="iframe 코드나 calendar.google.com 주소"></label>' +
            '<button type="submit" class="btn">이 주소로 바꾸기</button></form></details>'
          : '<p class="hint">비공개 캘린더는 centerraum2 구글 계정으로 로그인한 브라우저에서만 보여요.</p>' +
            '<form data-form="embed"><label class="field"><span>삽입 코드, 주소, 또는 캘린더 ID</span>' +
            '<input type="text" name="embed" placeholder="iframe 코드나 calendar.google.com 주소"></label>' +
            '<button type="submit" class="btn">연결</button></form>' +
            '<div class="actions"><button type="button" class="btn quiet" data-action="restore-embed">기본 캘린더 다시 보기</button></div>') +
        '</section>' +
        '<section class="block"><h3>ics 가져오기</h3>' +
        '<p class="hint">구글 캘린더에서 내려받은 .ics 파일을 읽습니다. 반복 일정은 첫 일정만 가져옵니다. 가져온 일정 ' + d.ics.length + '개.</p>' +
        '<div class="actions"><label class="btn" for="ics-file">파일 선택<input id="ics-file" type="file" accept=".ics,text/calendar" hidden></label>' +
        (d.ics.length ? '<button type="button" class="btn quiet" data-action="clear-ics">가져온 일정 지우기</button>' : '') +
        '</div></section>';

      ctx.handle({
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn) return;
          var action = btn.dataset.action;
          if (action === 'pick') {
            selected = btn.dataset.date;
            if (selected.slice(0, 7) !== viewMonth) viewMonth = selected.slice(0, 7);
            ctx.rerender();
          } else if (action === 'prev') {
            viewMonth = ctx.shiftMonth(viewMonth, -1);
            ctx.rerender();
          } else if (action === 'next') {
            viewMonth = ctx.shiftMonth(viewMonth, 1);
            ctx.rerender();
          } else if (action === 'today') {
            viewMonth = today.slice(0, 7);
            selected = today;
            ctx.rerender();
          } else if (action === 'edit') {
            var form = el.querySelector('form[data-form="edit"][data-id="' + btn.dataset.id + '"]');
            if (form) form.hidden = !form.hidden;
          } else if (action === 'delete') {
            if (!window.confirm('이 일정을 지울까요?')) return;
            d.events = d.events.filter(function (ev) { return String(ev.id) !== btn.dataset.id; });
            ctx.save(d);
          } else if (action === 'clear-embed') {
            d.embed = '';
            d.embedHidden = true;
            ctx.save(d);
            ctx.toast('구글 캘린더를 숨겼습니다.');
          } else if (action === 'restore-embed') {
            d.embed = '';
            d.embedHidden = false;
            ctx.save(d);
            ctx.toast('기본 캘린더를 다시 열었습니다.');
          } else if (action === 'clear-ics') {
            if (!window.confirm('가져온 일정을 모두 지울까요?')) return;
            d.ics = [];
            ctx.save(d);
          }
        },
        submit: function (event) {
          var form = event.target;
          if (!form || !form.dataset || !form.dataset.form) return;
          event.preventDefault();
          if (form.dataset.form === 'add') {
            var title = form.title.value.trim();
            if (!title) { ctx.toast('일정 이름을 적어 주세요.'); return; }
            var date = form.date.value || selected;
            d.events.push({
              id: ctx.uid(),
              date: date,
              time: form.time.value || '',
              title: title,
              tag: form.tag.value || 'personal'
            });
            selected = date;
            viewMonth = date.slice(0, 7);
            ctx.save(d);
            ctx.toast('일정을 더했습니다.');
          } else if (form.dataset.form === 'edit') {
            var found = null;
            d.events.forEach(function (ev) { if (String(ev.id) === form.dataset.id) found = ev; });
            if (!found) return;
            var nextTitle = form.title.value.trim();
            if (!nextTitle) { ctx.toast('일정 이름을 적어 주세요.'); return; }
            found.title = nextTitle;
            found.time = form.time.value || '';
            found.tag = form.tag.value || 'personal';
            ctx.save(d);
          } else if (form.dataset.form === 'embed') {
            var raw = form.embed.value.trim();
            if (!googleEmbedSrc(raw)) {
              ctx.toast('구글 캘린더 주소로 보이지 않습니다. 삽입 코드나 캘린더 ID를 확인해 주세요.');
              return;
            }
            d.embed = raw;
            d.embedHidden = false;
            ctx.save(d);
            ctx.toast('캘린더를 연결했습니다. 월간 보기로 엽니다.');
          }
        },
        change: function (event) {
          var input = event.target;
          if (!input || input.id !== 'ics-file') return;
          var file = input.files && input.files[0];
          input.value = '';
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            var parsed = parseIcs(String(reader.result));
            if (!parsed.length) { ctx.toast('일정을 찾지 못했습니다. ics 파일이 맞는지 확인해 주세요.'); return; }
            var seen = {};
            d.ics.forEach(function (ev) { seen[ev.date + '|' + (ev.time || '') + '|' + ev.title] = true; });
            var added = 0;
            parsed.forEach(function (ev) {
              var key = ev.date + '|' + (ev.time || '') + '|' + ev.title;
              if (seen[key] || d.ics.length >= 400) return;
              seen[key] = true;
              d.ics.push({ date: ev.date, time: ev.time || '', title: ev.title });
              added += 1;
            });
            ctx.save(d);
            ctx.toast(added + '개 일정을 가져왔습니다.');
          };
          reader.readAsText(file);
        }
      });
    }
  });
})();
