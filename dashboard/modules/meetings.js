/* 회의 노트. 유형, 참석, 목적, 결정, 이어질 일. */
(function () {
  'use strict';

  var types = ['센터 운영', '사례회의', '슈퍼비전', '외부 미팅', '기타'];
  var filter = 'all';
  var opened = {};

  function find(items, id) {
    var found = null;
    items.forEach(function (item) { if (String(item.id) === String(id)) found = item; });
    return found;
  }

  Raum.register({
    id: 'meetings',
    title: '회의 노트',
    description: '회의의 목적과 결정, 이어질 일을 한곳에 남깁니다.',
    defaults: function () {
      return {
        items: [{
          id: 'ex-meet',
          title: '주간 운영 회의 (예시)',
          type: '센터 운영',
          date: Raum.addDays(Raum.today(), -1),
          attendees: '센터장, 김해 상담사, 동탄 상담사 (예시)',
          purpose: '두 지점의 이번 주 예약과 특강 준비',
          decisions: '특강 자료는 목요일까지 맞추기로 했습니다. (예시)',
          actions: [
            { id: 'ex-a1', text: '특강 슬라이드 초안 (예시)', done: false },
            { id: 'ex-a2', text: '김해점 예약 문자 점검 (예시)', done: true }
          ]
        }]
      };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      if (!d.items) d.items = [];
      var rows = d.items.filter(function (item) {
        return filter === 'all' || item.type === filter;
      }).slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      var cards = rows.map(function (item) {
        var openLeft = (item.actions || []).filter(function (action) { return !action.done; }).length;
        var actions = (item.actions || []).map(function (action) {
          return '<label class="check"><input type="checkbox" data-action="act" data-mid="' + ctx.h(item.id) + '" data-aid="' + ctx.h(action.id) + '"' + (action.done ? ' checked' : '') + '>' +
            '<span>' + ctx.h(action.text) + '</span></label>' +
            '<button type="button" class="btn quiet small" data-action="del-act" data-mid="' + ctx.h(item.id) + '" data-aid="' + ctx.h(action.id) + '">지우기</button>';
        }).join('');
        return '<details class="block" data-mid="' + ctx.h(item.id) + '"' + (opened[item.id] ? ' open' : '') + '>' +
          '<summary>' + ctx.h(item.title || '제목 없음') + ' · ' + ctx.h(item.type) + ' · ' + ctx.h(ctx.formatMD(item.date || ctx.today())) +
          (openLeft ? ' · 남은 일 ' + openLeft : ' · 남은 일 없음') + '</summary>' +
          '<div class="fields">' +
          '<label class="field"><span>제목</span><input type="text" data-mid="' + ctx.h(item.id) + '" data-key="title" value="' + ctx.h(item.title || '') + '"></label>' +
          '<label class="field"><span>유형</span><select data-mid="' + ctx.h(item.id) + '" data-key="type">' + types.map(function (type) {
            return '<option' + (item.type === type ? ' selected' : '') + '>' + type + '</option>';
          }).join('') + '</select></label>' +
          '<label class="field"><span>날짜</span><input type="date" data-mid="' + ctx.h(item.id) + '" data-key="date" value="' + ctx.h(item.date || '') + '"></label>' +
          '<label class="field"><span>참석</span><input type="text" data-mid="' + ctx.h(item.id) + '" data-key="attendees" value="' + ctx.h(item.attendees || '') + '" placeholder="역할만 적어도 됩니다"></label>' +
          '<label class="field"><span>목적</span><textarea data-mid="' + ctx.h(item.id) + '" data-key="purpose">' + ctx.h(item.purpose || '') + '</textarea></label>' +
          '<label class="field"><span>결정</span><textarea data-mid="' + ctx.h(item.id) + '" data-key="decisions">' + ctx.h(item.decisions || '') + '</textarea></label>' +
          '<div class="checks">' + (actions || '<p class="empty">이어질 일이 없습니다.</p>') + '</div>' +
          '<form data-form="act" data-mid="' + ctx.h(item.id) + '"><label class="field"><span>이어질 일</span><input type="text" name="text" placeholder="다음에 할 일"></label><button type="submit" class="btn small">추가</button></form>' +
          '<button type="button" class="btn quiet" data-action="del-meet" data-id="' + ctx.h(item.id) + '">이 노트 지우기</button></div></details>';
      }).join('');
      el.innerHTML =
        '<label class="field"><span>유형</span><select data-action="filter"><option value="all">모든 유형</option>' +
        types.map(function (type) { return '<option value="' + type + '"' + (filter === type ? ' selected' : '') + '>' + type + '</option>'; }).join('') +
        '</select></label>' +
        (cards || '<p class="empty">회의 노트가 없습니다.</p>') +
        '<form class="fields block" data-form="new"><h3>새 회의 노트</h3>' +
        '<label class="field"><span>제목</span><input type="text" name="title"></label>' +
        '<label class="field"><span>유형</span><select name="type">' + types.map(function (type) { return '<option>' + type + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>날짜</span><input type="date" name="date" value="' + ctx.today() + '"></label>' +
        '<label class="field"><span>참석</span><input type="text" name="attendees" placeholder="역할만 적어도 됩니다"></label>' +
        '<label class="field"><span>목적</span><input type="text" name="purpose"></label>' +
        '<button type="submit" class="btn solid">노트 만들기</button></form>' +
        '<p class="src-note">예시로 둔 노트는 지우고 실제 회의로 바꿔 쓰세요. 전화번호는 적지 않는 편이 안전합니다.</p>';

      ctx.handle({
        toggle: function (event) {
          var node = event.target;
          if (!node.dataset || !node.dataset.mid) return;
          opened[node.dataset.mid] = node.open;
        },
        change: function (event) {
          var t = event.target;
          if (t.dataset && t.dataset.action === 'filter') {
            filter = t.value;
            ctx.rerender();
            return;
          }
          if (t.dataset && t.dataset.action === 'act') {
            var meet = find(d.items, t.dataset.mid);
            if (!meet) return;
            (meet.actions || []).forEach(function (action) {
              if (String(action.id) === t.dataset.aid) action.done = t.checked;
            });
            ctx.save(d);
            return;
          }
          if (t.dataset && t.dataset.mid && t.dataset.key) {
            var item = find(d.items, t.dataset.mid);
            if (!item) return;
            item[t.dataset.key] = t.value;
            ctx.saveQuiet(d);
          }
        },
        input: function (event) {
          var t = event.target;
          if (!t.dataset || !t.dataset.mid || !t.dataset.key) return;
          var item = find(d.items, t.dataset.mid);
          if (!item) return;
          item[t.dataset.key] = t.value;
          ctx.saveQuiet(d);
          if (t.dataset.key === 'title') {
            var summary = el.querySelector('details[data-mid="' + t.dataset.mid + '"] summary');
            if (summary) {
              var openLeft = (item.actions || []).filter(function (action) { return !action.done; }).length;
              summary.textContent = (item.title || '제목 없음') + ' · ' + (item.type || '') + ' · ' + ctx.formatMD(item.date || ctx.today()) +
                (openLeft ? ' · 남은 일 ' + openLeft : ' · 남은 일 없음');
            }
          }
        },
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn) return;
          if (btn.dataset.action === 'del-act') {
            var meet = find(d.items, btn.dataset.mid);
            if (!meet) return;
            meet.actions = (meet.actions || []).filter(function (action) { return String(action.id) !== btn.dataset.aid; });
            ctx.save(d);
          } else if (btn.dataset.action === 'del-meet') {
            if (!window.confirm('이 회의 노트를 지울까요?')) return;
            d.items = d.items.filter(function (item) { return String(item.id) !== btn.dataset.id; });
            ctx.save(d);
          }
        },
        submit: function (event) {
          var form = event.target;
          if (!form.dataset || !form.dataset.form) return;
          event.preventDefault();
          if (form.dataset.form === 'act') {
            var text = form.text.value.trim();
            if (!text) return;
            var meet = find(d.items, form.dataset.mid);
            if (!meet) return;
            if (!meet.actions) meet.actions = [];
            meet.actions.push({ id: ctx.uid(), text: text, done: false });
            opened[meet.id] = true;
            ctx.save(d);
          } else if (form.dataset.form === 'new') {
            var title = form.title.value.trim();
            if (!title) { ctx.toast('회의 이름을 적어 주세요.'); return; }
            var id = ctx.uid();
            d.items.push({
              id: id,
              title: title,
              type: form.type.value,
              date: form.date.value || ctx.today(),
              attendees: form.attendees.value.trim(),
              purpose: form.purpose.value.trim(),
              decisions: '',
              actions: []
            });
            opened[id] = true;
            ctx.save(d);
          }
        }
      });
    }
  });
})();
