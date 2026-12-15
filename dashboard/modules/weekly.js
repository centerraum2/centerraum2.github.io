/* 주간보고. 일별보고를 더하고, 성과·이슈·계획을 적습니다. */
(function () {
  'use strict';

  var weekMonday = null;
  var branches = ['gimhae', 'dongtan'];

  function emptyNote() {
    return { win: '', issue: '', plan: '' };
  }

  function bucket(d, monday) {
    if (!d.notes) d.notes = {};
    if (!d.notes[monday]) {
      d.notes[monday] = { gimhae: emptyNote(), dongtan: emptyNote() };
    }
    branches.forEach(function (branch) {
      if (!d.notes[monday][branch]) d.notes[monday][branch] = emptyNote();
    });
    return d.notes[monday];
  }

  function summarize(reports, monday) {
    var out = {
      gimhae: { sessions: 0, newcomers: 0, cancel: 0, days: 0 },
      dongtan: { sessions: 0, newcomers: 0, cancel: 0, days: 0 }
    };
    for (var i = 0; i < 7; i++) {
      var date = Raum.addDays(monday, i);
      var day = reports[date];
      if (!day || !day.saved) continue;
      branches.forEach(function (branch) {
        var rec = day[branch] || {};
        out[branch].sessions += Math.round(Number(rec.sessions) || 0);
        out[branch].newcomers += Math.round(Number(rec.newcomers) || 0);
        out[branch].cancel += Math.round(Number(rec.cancel) || 0);
        out[branch].days += 1;
      });
    }
    return out;
  }

  function plainText(monday, sums, notes) {
    var end = Raum.addDays(monday, 6);
    var lines = ['라움 주간보고', Raum.formatFull(monday) + ' – ' + Raum.formatFull(end), ''];
    branches.forEach(function (branch) {
      var sum = sums[branch];
      var note = notes[branch] || emptyNote();
      lines.push('[' + (branch === 'gimhae' ? '김해점' : '동탄점') + ']');
      lines.push('상담 ' + sum.sessions + '건');
      lines.push('신규 내담자 ' + sum.newcomers + '명');
      lines.push('취소·노쇼 ' + sum.cancel + '건');
      lines.push('일별보고 ' + sum.days + '/7일');
      lines.push('이번 주 성과: ' + (note.win || ''));
      lines.push('이슈: ' + (note.issue || ''));
      lines.push('다음 주 계획: ' + (note.plan || ''));
      lines.push('');
    });
    return lines.join('\n');
  }

  function copyWithSelection(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('aria-hidden', 'true');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    area.remove();
    return ok;
  }

  function copyText(text) {
    var selected = copyWithSelection(text);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        if (selected || copyWithSelection(text)) return;
        throw new Error('copy');
      });
    }
    return selected ? Promise.resolve() : Promise.reject(new Error('copy'));
  }

  Raum.register({
    id: 'weekly',
    title: '주간보고',
    description: '월요일부터 일요일까지, 일별보고를 더하고 한 주를 정리합니다.',
    defaults: function () { return { notes: {} }; },
    render: function (el, ctx) {
      var d = ctx.data;
      var today = ctx.today();
      if (!weekMonday) weekMonday = ctx.mondayOf(today);
      var notes = bucket(d, weekMonday);
      var reports = (ctx.read('daily') || {}).reports || {};
      var sums = summarize(reports, weekMonday);
      var end = ctx.addDays(weekMonday, 6);
      var text = plainText(weekMonday, sums, notes);
      var blocks = branches.map(function (branch) {
        var sum = sums[branch];
        var note = notes[branch];
        return '<div><h3>' + ctx.branchName(branch) + '</h3><div class="stats">' +
          '<p class="stat"><span>상담</span><b>' + sum.sessions + '<small>건</small></b></p>' +
          '<p class="stat"><span>신규 내담자</span><b>' + sum.newcomers + '<small>명</small></b></p>' +
          '<p class="stat"><span>취소·노쇼</span><b>' + sum.cancel + '<small>건</small></b></p>' +
          '<p class="stat"><span>일별보고</span><b>' + sum.days + '<small>/7일</small></b></p></div>' +
          '<label class="field"><span>이번 주 성과</span><textarea data-branch="' + branch + '" data-field="win">' + ctx.h(note.win) + '</textarea></label>' +
          '<label class="field"><span>이슈</span><textarea data-branch="' + branch + '" data-field="issue">' + ctx.h(note.issue) + '</textarea></label>' +
          '<label class="field"><span>다음 주 계획</span><textarea data-branch="' + branch + '" data-field="plan">' + ctx.h(note.plan) + '</textarea></label></div>';
      }).join('');
      el.innerHTML =
        '<div class="cal-head"><h3>' + ctx.formatMD(weekMonday) + ' – ' + ctx.formatMD(end) + '</h3>' +
        '<div class="actions"><button type="button" class="btn small" data-action="prev">이전 주</button>' +
        '<button type="button" class="btn small" data-action="current">이번 주</button>' +
        '<button type="button" class="btn small" data-action="next">다음 주</button></div></div>' +
        '<div class="split">' + blocks + '</div>' +
        '<div class="actions"><button type="button" class="btn solid" data-action="copy">텍스트로 복사</button>' +
        '<button type="button" class="btn quiet" data-action="clear">이 주 메모 지우기</button>' +
        '<span class="meta" data-status>입력하면 바로 저장됩니다.</span></div>' +
        '<details><summary>복사될 내용 보기</summary><pre class="plain">' + ctx.h(text) + '</pre></details>';

      ctx.handle({
        click: function (event) {
          var btn = event.target.closest('[data-action]');
          if (!btn) return;
          if (btn.dataset.action === 'prev') weekMonday = ctx.addDays(weekMonday, -7);
          if (btn.dataset.action === 'next') weekMonday = ctx.addDays(weekMonday, 7);
          if (btn.dataset.action === 'current') weekMonday = ctx.mondayOf(today);
          if (btn.dataset.action === 'prev' || btn.dataset.action === 'next' || btn.dataset.action === 'current') {
            ctx.rerender();
            return;
          }
          if (btn.dataset.action === 'clear') {
            if (!window.confirm('이 주의 성과·이슈·계획을 지울까요? 일별보고 숫자는 그대로입니다.')) return;
            d.notes[weekMonday] = { gimhae: emptyNote(), dongtan: emptyNote() };
            ctx.save(d);
            return;
          }
          if (btn.dataset.action === 'copy') {
            var live = bucket(d, weekMonday);
            branches.forEach(function (branch) {
              ['win', 'issue', 'plan'].forEach(function (field) {
                var area = el.querySelector('textarea[data-branch="' + branch + '"][data-field="' + field + '"]');
                if (area) live[branch][field] = area.value;
              });
            });
            ctx.saveQuiet(d);
            var latest = plainText(weekMonday, sums, live);
            copyText(latest).then(function () {
              ctx.toast('주간보고를 복사했습니다.');
            }, function () {
              ctx.toast('복사하지 못했습니다. 아래 글을 선택해 주세요.');
            });
          }
        },
        input: function (event) {
          var area = event.target;
          if (!area.dataset || !area.dataset.branch) return;
          var live = bucket(d, weekMonday);
          live[area.dataset.branch][area.dataset.field] = area.value;
          ctx.saveQuiet(d);
          var status = el.querySelector('[data-status]');
          if (status) status.textContent = '저장됨';
        }
      });
    }
  });
})();
