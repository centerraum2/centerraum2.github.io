/* 할 일. 기한과 김해·동탄·개인 구분. */
(function () {
  'use strict';

  var filter = 'all';
  var editing = null;
  var tags = ['gimhae', 'dongtan', 'personal'];

  function sortItems(items) {
    return items.slice().sort(function (a, b) {
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
      if (!a.due && !b.due) return 0;
      if (!a.due) return 1;
      if (!b.due) return -1;
      return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
    });
  }

  Raum.register({
    id: 'todo',
    title: '할 일',
    description: '해야 할 일을 기한과 함께 적습니다. 김해, 동탄, 개인으로 나눌 수 있습니다.',
    defaults: function () {
      var today = Raum.today();
      return {
        items: [
          { id: 'ex-todo-1', title: '김해점 예약 문자 확인 (예시)', done: false, due: today, tag: 'gimhae' },
          { id: 'ex-todo-2', title: '동탄 특강 자료 점검 (예시)', done: false, due: Raum.addDays(today, 3), tag: 'dongtan' }
        ]
      };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      if (!d.items) d.items = [];
      var today = ctx.today();
      var filters = [
        ['all', '전체'],
        ['open', '남은 일'],
        ['gimhae', '김해'],
        ['dongtan', '동탄'],
        ['personal', '개인']
      ];
      var rows = sortItems(d.items).filter(function (item) {
        if (filter === 'open') return !item.done;
        if (filter === 'all') return true;
        return item.tag === filter;
      });
      var list = rows.map(function (item) {
        var late = !item.done && item.due && item.due < today;
        if (editing === item.id) {
          return '<form class="item" data-form="edit" data-id="' + ctx.h(item.id) + '">' +
            '<label class="field"><span>할 일</span><input type="text" name="title" value="' + ctx.h(item.title) + '"></label>' +
            '<label class="field"><span>기한</span><input type="date" name="due" value="' + ctx.h(item.due || '') + '"></label>' +
            '<label class="field"><span>구분</span><select name="tag">' + tags.map(function (tag) {
              return '<option value="' + tag + '"' + (item.tag === tag ? ' selected' : '') + '>' + ctx.tagName(tag) + '</option>';
            }).join('') + '</select></label>' +
            '<div class="actions"><button type="submit" class="btn small">저장</button>' +
            '<button type="button" class="btn quiet small" data-action="cancel">취소</button></div></form>';
        }
        return '<div class="item' + (item.done ? ' is-done' : '') + (late ? ' is-late' : '') + '">' +
          '<input type="checkbox" data-action="check" data-id="' + ctx.h(item.id) + '" aria-label="완료 ' + ctx.h(item.title) + '"' + (item.done ? ' checked' : '') + '>' +
          '<div class="item-main"><p class="item-title">' + ctx.h(item.title) + '</p>' +
          '<p class="item-meta"><span class="tag" data-tag="' + ctx.h(item.tag || 'personal') + '">' + ctx.h(ctx.tagName(item.tag || 'personal')) + '</span> ' +
          '<span class="due">' + (item.due ? ctx.h(ctx.formatMD(item.due)) + (late ? ' · 지남' : '') : '기한 없음') + '</span></p>' +
          '<div class="item-actions"><button type="button" class="btn quiet small" data-action="edit" data-id="' + ctx.h(item.id) + '">고치기</button>' +
          '<button type="button" class="btn quiet small" data-action="delete" data-id="' + ctx.h(item.id) + '">지우기</button></div></div></div>';
      }).join('');
      el.innerHTML =
        '<form data-form="add" class="fields"><label class="field"><span>할 일</span><input type="text" name="title" maxlength="120" placeholder="할 일을 적습니다"></label>' +
        '<div class="nums"><label class="field"><span>기한</span><input type="date" name="due"></label>' +
        '<label class="field"><span>구분</span><select name="tag"><option value="gimhae">김해</option><option value="dongtan">동탄</option><option value="personal">개인</option></select></label></div>' +
        '<button type="submit" class="btn solid">추가</button></form>' +
        '<div class="toolbar" style="margin-top:14px">' + filters.map(function (pair) {
          return '<button type="button" class="btn small' + (filter === pair[0] ? ' on' : '') + '" data-action="filter" data-filter="' + pair[0] + '" aria-pressed="' + (filter === pair[0] ? 'true' : 'false') + '">' + pair[1] + '</button>';
        }).join('') + '</div>' +
        (list || '<p class="empty">해당하는 할 일이 없습니다.</p>');

      ctx.handle({
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn || btn.dataset.action === 'check') return;
          if (btn.dataset.action === 'filter') {
            filter = btn.dataset.filter;
            ctx.rerender();
            return;
          }
          if (btn.dataset.action === 'edit') { editing = btn.dataset.id; ctx.rerender(); return; }
          if (btn.dataset.action === 'cancel') { editing = null; ctx.rerender(); return; }
          if (btn.dataset.action === 'delete') {
            if (!window.confirm('이 할 일을 지울까요?')) return;
            d.items = d.items.filter(function (item) { return String(item.id) !== btn.dataset.id; });
            if (editing === btn.dataset.id) editing = null;
            ctx.save(d);
          }
        },
        change: function (event) {
          var input = event.target;
          if (!input.dataset || input.dataset.action !== 'check') return;
          d.items.forEach(function (item) {
            if (String(item.id) === input.dataset.id) item.done = input.checked;
          });
          ctx.save(d);
        },
        submit: function (event) {
          var form = event.target;
          if (!form.dataset || !form.dataset.form) return;
          event.preventDefault();
          var title = form.title.value.trim();
          if (!title) { ctx.toast('할 일을 적어 주세요.'); return; }
          if (form.dataset.form === 'add') {
            d.items.push({
              id: ctx.uid(),
              title: title,
              done: false,
              due: form.due.value || '',
              tag: form.tag.value || 'personal'
            });
            ctx.save(d);
          } else if (form.dataset.form === 'edit') {
            d.items.forEach(function (item) {
              if (String(item.id) !== form.dataset.id) return;
              item.title = title;
              item.due = form.due.value || '';
              item.tag = form.tag.value || 'personal';
            });
            editing = null;
            ctx.save(d);
          }
        }
      });
    }
  });
})();
