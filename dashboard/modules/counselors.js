/* 상담사별 주간 일정. 내담자 실명은 적지 않습니다. */
(function () {
  'use strict';

  var weekMonday = null;
  var selected = null;
  var editing = null;

  function sessionsOf(d, monday) {
    if (!d.weeks) d.weeks = {};
    if (!d.weeks[monday]) d.weeks[monday] = [];
    return d.weeks[monday];
  }

  Raum.register({
    id: 'counselors',
    title: '상담사별 일정',
    description: '상담사와 요일을 맞춰 근무·상담 시간을 적습니다.',
    defaults: function () {
      var monday = Raum.mondayOf(Raum.today());
      var weeks = {};
      weeks[monday] = [
        { id: 'ex-s1', personId: 'p1', weekday: 0, time: '10:00', branch: 'gimhae', memo: '오전 (예시)' },
        { id: 'ex-s2', personId: 'p2', weekday: 2, time: '14:00', branch: 'dongtan', memo: '오후 (예시)' }
      ];
      return {
        people: [
          { id: 'p1', name: '상담사 A (예시)', branch: 'gimhae' },
          { id: 'p2', name: '상담사 B (예시)', branch: 'dongtan' },
          { id: 'p3', name: '상담사 C (예시)', branch: 'gimhae' }
        ],
        weeks: weeks
      };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      if (!d.people) d.people = [];
      var today = ctx.today();
      if (!weekMonday) weekMonday = ctx.mondayOf(today);
      var list = sessionsOf(d, weekMonday);
      var days = Raum.MON;
      var end = ctx.addDays(weekMonday, 6);
      var peopleHtml = d.people.map(function (person, index) {
        return '<form class="person-row" data-form="person" data-id="' + ctx.h(person.id) + '">' +
          '<label class="field"><span>이름</span><input type="text" name="name" value="' + ctx.h(person.name) + '"></label>' +
          '<label class="field"><span>소속</span><select name="branch">' +
          '<option value="gimhae"' + (person.branch === 'gimhae' ? ' selected' : '') + '>김해점</option>' +
          '<option value="dongtan"' + (person.branch === 'dongtan' ? ' selected' : '') + '>동탄점</option></select></label>' +
          '<button type="submit" class="btn small">저장</button>' +
          '<button type="button" class="btn small" data-action="up" data-id="' + ctx.h(person.id) + '"' + (index === 0 ? ' disabled' : '') + '>위</button>' +
          '<button type="button" class="btn small" data-action="down" data-id="' + ctx.h(person.id) + '"' + (index === d.people.length - 1 ? ' disabled' : '') + '>아래</button>' +
          '<button type="button" class="btn quiet small" data-action="delete-person" data-id="' + ctx.h(person.id) + '">지우기</button></form>';
      }).join('');
      var header = '<div class="corner">상담사</div>' + days.map(function (name, index) {
        return '<div class="hd">' + name + '<br>' + Number(ctx.addDays(weekMonday, index).slice(8)) + '</div>';
      }).join('');
      var body = d.people.map(function (person) {
        var nameCell = '<div class="name">' + ctx.h(person.name) + '<br><span class="meta">' + ctx.h(ctx.branchName(person.branch)) + '</span></div>';
        var cells = days.map(function (name, index) {
          var mine = list.filter(function (session) { return session.personId === person.id && session.weekday === index; });
          var on = selected && selected.personId === person.id && selected.weekday === index;
          var lines = mine.map(function (session) {
            return '<span class="cell-line">' + ctx.h(session.time || '') + ' ' + ctx.h(session.memo || ctx.branchName(session.branch)) + '</span>';
          }).join('');
          return '<button type="button" class="cell' + (on ? ' is-on' : '') + '" data-action="cell" data-person="' + ctx.h(person.id) + '" data-day="' + index + '" aria-label="' + ctx.h(person.name) + ' ' + name + '">' +
            (lines || '<span class="meta">비어 있음</span>') + '</button>';
        }).join('');
        return nameCell + cells;
      }).join('');
      var editor = '<p class="empty">칸을 누르면 그 자리의 시간을 적습니다.</p>';
      if (selected) {
        var person = null;
        d.people.forEach(function (item) { if (item.id === selected.personId) person = item; });
        if (!person) {
          selected = null;
          editor = '<p class="empty">칸을 누르면 그 자리의 시간을 적습니다.</p>';
        } else {
          var mine = list.filter(function (session) { return session.personId === person.id && session.weekday === selected.weekday; });
          var rows = mine.map(function (session) {
            if (editing === session.id) {
              return '<form class="fields" data-form="session" data-id="' + ctx.h(session.id) + '">' +
                '<label class="field"><span>시간</span><input type="time" name="time" value="' + ctx.h(session.time || '') + '"></label>' +
                '<label class="field"><span>지점</span><select name="branch"><option value="gimhae"' + (session.branch === 'gimhae' ? ' selected' : '') + '>김해점</option>' +
                '<option value="dongtan"' + (session.branch !== 'gimhae' ? ' selected' : '') + '>동탄점</option></select></label>' +
                '<label class="field"><span>메모</span><input type="text" name="memo" value="' + ctx.h(session.memo || '') + '" placeholder="이니셜·코드만"></label>' +
                '<div class="actions"><button type="submit" class="btn small">저장</button><button type="button" class="btn quiet small" data-action="cancel">취소</button></div></form>';
            }
            return '<div class="item"><div class="item-main"><p class="item-title">' + ctx.h(session.time || '시간 미정') +
              ' · ' + ctx.h(ctx.branchName(session.branch)) + (session.memo ? ' · ' + ctx.h(session.memo) : '') + '</p>' +
              '<div class="item-actions"><button type="button" class="btn quiet small" data-action="edit-session" data-id="' + ctx.h(session.id) + '">고치기</button>' +
              '<button type="button" class="btn quiet small" data-action="delete-session" data-id="' + ctx.h(session.id) + '">지우기</button></div></div></div>';
          }).join('');
          editor = '<h3>' + ctx.h(person.name) + ' · ' + days[selected.weekday] + '요일</h3>' +
            (rows || '<p class="empty">이 칸은 비어 있습니다.</p>') +
            '<form class="fields" data-form="add-session"><label class="field"><span>시간</span><input type="time" name="time"></label>' +
            '<label class="field"><span>지점</span><select name="branch"><option value="gimhae"' + (person.branch !== 'dongtan' ? ' selected' : '') + '>김해점</option>' +
            '<option value="dongtan"' + (person.branch === 'dongtan' ? ' selected' : '') + '>동탄점</option></select></label>' +
            '<label class="field"><span>메모</span><input type="text" name="memo" maxlength="40" placeholder="이니셜·코드만"></label>' +
            '<button type="submit" class="btn solid">이 칸에 추가</button></form>';
        }
      }
      el.innerHTML =
        '<p class="hint">내담자 이름은 적지 마세요. 이니셜이나 코드만 적어 주세요.</p>' +
        '<div class="cal-head"><h3>' + ctx.formatMD(weekMonday) + ' – ' + ctx.formatMD(end) + '</h3>' +
        '<div class="actions"><button type="button" class="btn small" data-action="prev">이전 주</button>' +
        '<button type="button" class="btn small" data-action="current">이번 주</button>' +
        '<button type="button" class="btn small" data-action="next">다음 주</button></div></div>' +
        (d.people.length
          ? '<div class="week-scroll"><div class="week" role="grid">' + header + body + '</div></div>'
          : '<p class="empty">상담사를 먼저 추가해 주세요.</p>') +
        '<section class="block" id="cell-editor">' + editor + '</section>' +
        '<section class="block"><h3>상담사</h3>' + peopleHtml +
        '<form class="person-row" data-form="add-person"><label class="field"><span>이름</span><input type="text" name="name" placeholder="상담사 D (예시)"></label>' +
        '<label class="field"><span>소속</span><select name="branch"><option value="gimhae">김해점</option><option value="dongtan">동탄점</option></select></label>' +
        '<button type="submit" class="btn">상담사 추가</button></form></section>';

      ctx.handle({
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn) return;
          var action = btn.dataset.action;
          if (action === 'prev') { weekMonday = ctx.addDays(weekMonday, -7); editing = null; ctx.rerender(); }
          else if (action === 'next') { weekMonday = ctx.addDays(weekMonday, 7); editing = null; ctx.rerender(); }
          else if (action === 'current') { weekMonday = ctx.mondayOf(today); editing = null; ctx.rerender(); }
          else if (action === 'cell') {
            selected = { personId: btn.dataset.person, weekday: Number(btn.dataset.day) };
            editing = null;
            ctx.rerender();
            var box = el.querySelector('#cell-editor input[name="time"]');
            if (box) box.focus();
          } else if (action === 'cancel') { editing = null; ctx.rerender(); }
          else if (action === 'edit-session') { editing = btn.dataset.id; ctx.rerender(); }
          else if (action === 'delete-session') {
            if (!window.confirm('이 시간을 지울까요?')) return;
            d.weeks[weekMonday] = sessionsOf(d, weekMonday).filter(function (session) { return String(session.id) !== btn.dataset.id; });
            editing = null;
            ctx.save(d);
          } else if (action === 'up' || action === 'down') {
            var index = -1;
            d.people.forEach(function (person, i) { if (person.id === btn.dataset.id) index = i; });
            var next = index + (action === 'up' ? -1 : 1);
            if (index < 0 || next < 0 || next >= d.people.length) return;
            var tmp = d.people[index];
            d.people[index] = d.people[next];
            d.people[next] = tmp;
            ctx.save(d);
          } else if (action === 'delete-person') {
            if (!window.confirm('이 상담사와 칸에 적힌 시간을 지울까요?')) return;
            var id = btn.dataset.id;
            d.people = d.people.filter(function (person) { return person.id !== id; });
            Object.keys(d.weeks || {}).forEach(function (key) {
              d.weeks[key] = (d.weeks[key] || []).filter(function (session) { return session.personId !== id; });
            });
            if (selected && selected.personId === id) selected = null;
            ctx.save(d);
          }
        },
        submit: function (event) {
          var form = event.target;
          if (!form.dataset || !form.dataset.form) return;
          event.preventDefault();
          if (form.dataset.form === 'add-person' || form.dataset.form === 'person') {
            var name = form.name.value.trim();
            if (!name) { ctx.toast('이름을 적어 주세요.'); return; }
            if (form.dataset.form === 'add-person') {
              d.people.push({ id: ctx.uid(), name: name, branch: form.branch.value });
            } else {
              d.people.forEach(function (person) {
                if (person.id !== form.dataset.id) return;
                person.name = name;
                person.branch = form.branch.value;
              });
            }
            ctx.save(d);
            ctx.toast('상담사 목록을 저장했습니다.');
            return;
          }
          if (!selected) return;
          var time = form.time.value;
          var branch = form.branch.value;
          var memo = form.memo.value.trim();
          if (!time) { ctx.toast('시간을 적어 주세요.'); return; }
          var sessions = sessionsOf(d, weekMonday);
          if (form.dataset.form === 'add-session') {
            sessions.push({
              id: ctx.uid(),
              personId: selected.personId,
              weekday: selected.weekday,
              time: time,
              branch: branch,
              memo: memo
            });
          } else if (form.dataset.form === 'session') {
            sessions.forEach(function (session) {
              if (String(session.id) !== form.dataset.id) return;
              session.time = time;
              session.branch = branch;
              session.memo = memo;
            });
            editing = null;
          }
          ctx.save(d);
        }
      });
    }
  });
})();
