/* 특강·워크숍. 준비 상태와 D-day. */
(function () {
  'use strict';

  var editing = null;
  var prepKeys = [
    ['materials', '자료'],
    ['slides', '슬라이드'],
    ['contact', '확인 연락']
  ];

  function dday(date, today) {
    var a = Date.parse(today + 'T00:00:00Z');
    var b = Date.parse(date + 'T00:00:00Z');
    if (isNaN(a) || isNaN(b)) return '';
    var days = Math.round((b - a) / 86400000);
    if (days === 0) return '오늘';
    if (days > 0) return 'D-' + days;
    return 'D+' + Math.abs(days);
  }

  function blankPrep() {
    return { materials: false, slides: false, contact: false };
  }

  Raum.register({
    id: 'lectures',
    title: '특강',
    description: '외부 강의와 준비 상태를 날짜와 함께 봅니다.',
    defaults: function () {
      return {
        items: [{
          id: 'ex-lec',
          title: '마음 돌봄 특강 (예시)',
          date: Raum.addDays(Raum.today(), 14),
          org: '○○도서관 (예시)',
          audience: '지역 주민 (예시)',
          prep: { materials: true, slides: false, contact: false }
        }]
      };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      if (!d.items) d.items = [];
      var today = ctx.today();
      var items = d.items.slice().sort(function (a, b) {
        var af = (a.date || '') >= today ? 0 : 1;
        var bf = (b.date || '') >= today ? 0 : 1;
        if (af !== bf) return af - bf;
        if (af === 0) return a.date < b.date ? -1 : 1;
        return a.date < b.date ? 1 : -1;
      });
      var cards = items.map(function (item) {
        var prep = item.prep || blankPrep();
        var checks = prepKeys.map(function (pair) {
          return '<label class="check"><input type="checkbox" data-action="prep" data-id="' + ctx.h(item.id) + '" data-key="' + pair[0] + '"' + (prep[pair[0]] ? ' checked' : '') + '><span>' + pair[1] + '</span></label>';
        }).join('');
        var editor = '';
        if (editing === item.id) {
          editor = '<form class="fields" data-form="edit" data-id="' + ctx.h(item.id) + '">' +
            '<label class="field"><span>제목</span><input type="text" name="title" value="' + ctx.h(item.title) + '"></label>' +
            '<label class="field"><span>날짜</span><input type="date" name="date" value="' + ctx.h(item.date || '') + '"></label>' +
            '<label class="field"><span>기관/장소</span><input type="text" name="org" value="' + ctx.h(item.org || '') + '"></label>' +
            '<label class="field"><span>대상</span><input type="text" name="audience" value="' + ctx.h(item.audience || '') + '"></label>' +
            '<div class="actions"><button type="submit" class="btn small">저장</button><button type="button" class="btn quiet small" data-action="cancel">취소</button></div></form>';
        }
        return '<article class="item"><div class="item-main"><p class="dday">' + ctx.h(dday(item.date, today)) + '</p>' +
          '<p class="item-title">' + ctx.h(item.title) + '</p>' +
          '<p class="item-meta">' + ctx.h(item.date ? ctx.formatFull(item.date) : '날짜 없음') +
          (item.org ? ' · ' + ctx.h(item.org) : '') + (item.audience ? ' · ' + ctx.h(item.audience) : '') + '</p>' +
          '<div class="checks">' + checks + '</div>' + editor +
          '<div class="item-actions"><button type="button" class="btn quiet small" data-action="edit" data-id="' + ctx.h(item.id) + '">고치기</button>' +
          '<button type="button" class="btn quiet small" data-action="delete" data-id="' + ctx.h(item.id) + '">지우기</button></div></div></article>';
      }).join('');
      el.innerHTML =
        '<form class="fields" data-form="add"><label class="field"><span>제목</span><input type="text" name="title" placeholder="특강 이름"></label>' +
        '<label class="field"><span>날짜</span><input type="date" name="date"></label>' +
        '<label class="field"><span>기관/장소</span><input type="text" name="org"></label>' +
        '<label class="field"><span>대상</span><input type="text" name="audience"></label>' +
        '<button type="submit" class="btn solid">특강 추가</button></form>' +
        '<div class="block">' + (cards || '<p class="empty">등록한 특강이 없습니다.</p>') + '</div>';

      function read(form) {
        return {
          title: form.title.value.trim(),
          date: form.date.value,
          org: form.org.value.trim(),
          audience: form.audience.value.trim()
        };
      }

      ctx.handle({
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn || btn.dataset.action === 'prep') return;
          if (btn.dataset.action === 'edit') { editing = btn.dataset.id; ctx.rerender(); }
          else if (btn.dataset.action === 'cancel') { editing = null; ctx.rerender(); }
          else if (btn.dataset.action === 'delete') {
            if (!window.confirm('이 특강을 지울까요?')) return;
            d.items = d.items.filter(function (item) { return String(item.id) !== btn.dataset.id; });
            if (editing === btn.dataset.id) editing = null;
            ctx.save(d);
          }
        },
        change: function (event) {
          var input = event.target;
          if (!input.dataset || input.dataset.action !== 'prep') return;
          d.items.forEach(function (item) {
            if (String(item.id) !== input.dataset.id) return;
            if (!item.prep) item.prep = blankPrep();
            item.prep[input.dataset.key] = input.checked;
          });
          ctx.save(d);
        },
        submit: function (event) {
          var form = event.target;
          if (!form.dataset || !form.dataset.form) return;
          event.preventDefault();
          var next = read(form);
          if (!next.title) { ctx.toast('제목을 적어 주세요.'); return; }
          if (!next.date) { ctx.toast('날짜를 적어 주세요.'); return; }
          if (form.dataset.form === 'add') {
            d.items.push({ id: ctx.uid(), title: next.title, date: next.date, org: next.org, audience: next.audience, prep: blankPrep() });
            ctx.save(d);
          } else {
            d.items.forEach(function (item) {
              if (String(item.id) !== form.dataset.id) return;
              item.title = next.title;
              item.date = next.date;
              item.org = next.org;
              item.audience = next.audience;
            });
            editing = null;
            ctx.save(d);
          }
        }
      });
    }
  });
})();
