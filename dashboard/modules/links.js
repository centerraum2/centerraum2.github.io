/* 자주 여는 링크. */
(function () {
  'use strict';

  var editing = null;

  function tidyUrl(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    try {
      var url = new URL(raw);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
      return url.toString();
    } catch (err) {
      return '';
    }
  }

  Raum.register({
    id: 'links',
    title: '즐겨찾기',
    description: '자주 여는 페이지를 버튼처럼 모아 둡니다.',
    defaults: function () {
      return {
        items: [
          { id: 'ex-link-1', label: '라움 홈페이지', url: 'https://centerraum2.github.io/' },
          { id: 'ex-link-2', label: '김해점 예약', url: 'https://map.naver.com/p/entry/place/1258207146?placePath=/ticket' },
          { id: 'ex-link-3', label: '동탄점 예약', url: 'https://map.naver.com/p/entry/place/2028753732?placePath=/ticket' },
          { id: 'ex-link-4', label: '동탄 블로그', url: 'https://blog.naver.com/raum_dt' }
        ]
      };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      if (!d.items) d.items = [];
      var rows = d.items.map(function (item) {
        if (editing === item.id) {
          return '<form class="fields" data-form="edit" data-id="' + ctx.h(item.id) + '">' +
            '<label class="field"><span>이름</span><input type="text" name="label" value="' + ctx.h(item.label) + '"></label>' +
            '<label class="field"><span>주소</span><input type="text" name="url" value="' + ctx.h(item.url) + '"></label>' +
            '<div class="actions"><button type="submit" class="btn small">저장</button><button type="button" class="btn quiet small" data-action="cancel">취소</button></div></form>';
        }
        return '<div class="link-row"><a href="' + ctx.h(item.url) + '" target="_blank" rel="noopener noreferrer">' + ctx.h(item.label) + '</a>' +
          '<span class="url">' + ctx.h(item.url) + '</span>' +
          '<div class="actions"><button type="button" class="btn quiet small" data-action="edit" data-id="' + ctx.h(item.id) + '">고치기</button>' +
          '<button type="button" class="btn quiet small" data-action="delete" data-id="' + ctx.h(item.id) + '">지우기</button></div></div>';
      }).join('');
      el.innerHTML = (rows || '<p class="empty">아직 링크가 없습니다.</p>') +
        '<form class="fields block" data-form="add"><h3>링크 추가</h3>' +
        '<label class="field"><span>이름</span><input type="text" name="label" placeholder="바로가기 이름"></label>' +
        '<label class="field"><span>주소</span><input type="text" name="url" placeholder="https://"></label>' +
        '<button type="submit" class="btn solid">추가</button></form>';

      ctx.handle({
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn) return;
          if (btn.dataset.action === 'edit') { editing = btn.dataset.id; ctx.rerender(); }
          else if (btn.dataset.action === 'cancel') { editing = null; ctx.rerender(); }
          else if (btn.dataset.action === 'delete') {
            if (!window.confirm('이 링크를 지울까요?')) return;
            d.items = d.items.filter(function (item) { return String(item.id) !== btn.dataset.id; });
            if (editing === btn.dataset.id) editing = null;
            ctx.save(d);
          }
        },
        submit: function (event) {
          var form = event.target;
          if (!form.dataset || !form.dataset.form) return;
          event.preventDefault();
          var label = form.label.value.trim();
          var url = tidyUrl(form.url.value);
          if (!label) { ctx.toast('이름을 적어 주세요.'); return; }
          if (!url) { ctx.toast('http 또는 https 주소로 적어 주세요.'); return; }
          if (form.dataset.form === 'add') d.items.push({ id: ctx.uid(), label: label, url: url });
          else {
            d.items.forEach(function (item) {
              if (String(item.id) !== form.dataset.id) return;
              item.label = label;
              item.url = url;
            });
            editing = null;
          }
          ctx.save(d);
        }
      });
    }
  });
})();
