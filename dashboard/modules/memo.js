/* 자유 메모. 입력하면 이 브라우저에 바로 저장됩니다. */
(function () {
  'use strict';

  Raum.register({
    id: 'memo',
    title: '메모',
    description: '자유롭게 적습니다. 잠깐 멈추면 이 브라우저에 저장됩니다.',
    defaults: function () { return { text: '' }; },
    render: function (el, ctx) {
      var d = ctx.data;
      if (typeof d.text !== 'string') d.text = '';
      el.innerHTML =
        '<label class="field"><span>메모</span><textarea rows="10" placeholder="센터 운영 메모. 내담자 정보는 적지 마세요.">' + ctx.h(d.text) + '</textarea></label>' +
        '<p class="meta" data-status>' + (d.text ? '저장되어 있습니다.' : '아직 비어 있습니다.') + '</p>';
      var area = el.querySelector('textarea');
      ctx.handle({
        input: function () {
          d.text = area.value;
          ctx.saveQuiet(d);
          var status = el.querySelector('[data-status]');
          if (status) status.textContent = '저장됨';
        }
      });
    }
  });
})();
