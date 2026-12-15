/* 지점별 일별 보고. */
(function () {
  'use strict';

  var viewDate = null;
  var branches = ['gimhae', 'dongtan'];

  function blank() {
    return { sessions: '', newcomers: '', cancel: '', note: '', next: '' };
  }

  function readBranch(form, branch) {
    function num(name) {
      var raw = form.elements[branch + '-' + name].value;
      if (raw === '') return 0;
      var n = Number(raw);
      if (!isFinite(n) || n < 0) return 0;
      return Math.round(n);
    }
    return {
      sessions: num('sessions'),
      newcomers: num('new'),
      cancel: num('cancel'),
      note: form.elements[branch + '-note'].value.trim(),
      next: form.elements[branch + '-next'].value.trim()
    };
  }

  function fieldNum(branch, key, label, value) {
    return '<label class="field"><span>' + label + '</span><input type="number" min="0" step="1" inputmode="numeric" name="' +
      branch + '-' + key + '" value="' + (value === '' || value == null ? '' : String(value)) + '"></label>';
  }

  Raum.register({
    id: 'daily',
    title: '일별보고',
    description: '김해점과 동탄점의 하루를 날짜마다 남깁니다.',
    defaults: function () {
      var y = Raum.addDays(Raum.today(), -1);
      var reports = {};
      reports[y] = {
        saved: true,
        gimhae: { sessions: 4, newcomers: 1, cancel: 0, note: '오후 한 팀이 시간을 옮겼습니다. (예시)', next: '예약 문자를 확인합니다. (예시)' },
        dongtan: { sessions: 5, newcomers: 2, cancel: 1, note: '첫 상담이 한 건 있었습니다. (예시)', next: '검사 도구를 준비합니다. (예시)' }
      };
      return { reports: reports };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      if (!d.reports) d.reports = {};
      var today = ctx.today();
      if (!viewDate) viewDate = today;
      var rec = d.reports[viewDate];
      var saved = !!(rec && rec.saved);
      function val(branch, key) {
        if (!saved || !rec[branch]) return '';
        return rec[branch][key];
      }
      var columns = branches.map(function (branch) {
        return '<div><h3>' + ctx.branchName(branch) + '</h3><div class="nums three">' +
          fieldNum(branch, 'sessions', '상담 건수', val(branch, 'sessions')) +
          fieldNum(branch, 'new', '신규 내담자 수', val(branch, 'newcomers')) +
          fieldNum(branch, 'cancel', '취소·노쇼', val(branch, 'cancel')) +
          '</div><label class="field"><span>특이사항</span><textarea name="' + branch + '-note">' + ctx.h(val(branch, 'note')) + '</textarea></label>' +
          '<label class="field"><span>내일 할 일</span><textarea name="' + branch + '-next">' + ctx.h(val(branch, 'next')) + '</textarea></label></div>';
      }).join('');
      var dates = Object.keys(d.reports).filter(function (date) {
        return d.reports[date] && d.reports[date].saved;
      }).sort().reverse().slice(0, 60);
      var history = dates.map(function (date) {
        var row = d.reports[date];
        var g = row.gimhae || {};
        var t = row.dongtan || {};
        return '<button type="button" data-action="open" data-date="' + date + '">' + ctx.h(ctx.formatFull(date)) +
          ' · 김해 ' + (g.sessions || 0) + ' · 동탄 ' + (t.sessions || 0) + '</button>';
      }).join('');
      el.innerHTML =
        '<form data-form="daily"><p class="hint">날짜를 바꾸면 그 날의 기록이 열립니다. 저장 전에 날짜를 바꾸면 적던 글은 내려가지 않습니다.</p><div class="toolbar"><label class="field"><span>날짜</span><input type="date" name="date" value="' + viewDate + '"></label>' +
        '<button type="button" class="btn small" data-action="jump-today">오늘</button></div>' +
        '<div class="split">' + columns + '</div>' +
        '<div class="actions"><button type="submit" class="btn solid">이 날짜 저장</button>' +
        (saved ? '<button type="button" class="btn quiet" data-action="remove">이 날짜 기록 지우기</button>' : '') +
        '</div></form>' +
        '<section class="block"><h3>지난 보고</h3>' +
        (history ? '<div class="history">' + history + '</div>' : '<p class="empty">아직 저장한 날이 없습니다.</p>') +
        '</section>';

      ctx.handle({
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn) return;
          if (btn.dataset.action === 'open') {
            viewDate = btn.dataset.date;
            ctx.rerender();
          } else if (btn.dataset.action === 'jump-today') {
            viewDate = today;
            ctx.rerender();
          } else if (btn.dataset.action === 'remove') {
            if (!window.confirm('이 날짜의 일별보고를 지울까요?')) return;
            delete d.reports[viewDate];
            ctx.save(d);
            ctx.toast('일별보고를 지웠습니다.');
          }
        },
        change: function (event) {
          if (event.target.name === 'date' && event.target.value) {
            viewDate = event.target.value;
            ctx.rerender();
          }
        },
        submit: function (event) {
          if (event.target.dataset.form !== 'daily') return;
          event.preventDefault();
          var form = event.target;
          viewDate = form.date.value || viewDate;
          d.reports[viewDate] = {
            saved: true,
            gimhae: readBranch(form, 'gimhae'),
            dongtan: readBranch(form, 'dongtan')
          };
          ctx.save(d);
          ctx.toast('일별보고를 저장했습니다.');
        }
      });
    }
  });
})();
