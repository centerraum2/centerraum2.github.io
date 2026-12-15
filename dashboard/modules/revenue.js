/* 지점별 월 매출. 처음 숫자는 예시입니다. */
(function () {
  'use strict';

  function monthsOf(today) {
    var ym = today.slice(0, 7);
    var list = [];
    for (var i = 5; i >= 0; i--) list.push(Raum.shiftMonth(ym, -i));
    return list;
  }

  function rowOf(map, ym) {
    var row = map && map[ym] ? map[ym] : {};
    function n(key) {
      var v = Math.round(Number(row[key]) || 0);
      return v < 0 ? 0 : v;
    }
    return { ym: ym, gimhae: n('gimhae'), dongtan: n('dongtan'), targetGimhae: n('targetGimhae'), targetDongtan: n('targetDongtan') };
  }

  function pct(part, whole) {
    if (!whole) return '—';
    return Math.round(part / whole * 100) + '%';
  }

  function mom(curr, prev) {
    if (!prev) return curr ? '전월이 0원입니다' : '전월과 같습니다';
    var diff = Math.round((curr - prev) / prev * 100);
    if (diff === 0) return '전월과 같습니다';
    return '전월 대비 ' + (diff > 0 ? '+' : '') + diff + '%';
  }

  Raum.register({
    id: 'revenue',
    title: '매출',
    description: '김해와 동탄의 월 매출, 목표, 전월 대비입니다.',
    defaults: function () {
      var months = monthsOf(Raum.today());
      var sample = [
        [4800000, 5100000, 5000000, 5300000],
        [4550000, 4900000, 5000000, 5300000],
        [5200000, 4700000, 5000000, 5300000],
        [5000000, 5400000, 5000000, 5300000],
        [4700000, 5600000, 5000000, 5300000],
        [5100000, 5300000, 5200000, 5500000]
      ];
      var byMonth = {};
      months.forEach(function (ym, i) {
        var s = sample[i] || sample[sample.length - 1];
        byMonth[ym] = { gimhae: s[0], dongtan: s[1], targetGimhae: s[2], targetDongtan: s[3] };
      });
      return { example: true, byMonth: byMonth };
    },
    render: function (el, ctx) {
      var d = ctx.data;
      if (!d.byMonth) d.byMonth = {};
      var months = monthsOf(ctx.today());
      var rows = months.map(function (ym) { return rowOf(d.byMonth, ym); });
      var last = rows[rows.length - 1];
      var prev = rows[rows.length - 2];
      var g = last.gimhae;
      var dt = last.dongtan;
      var total = g + dt;
      var target = last.targetGimhae + last.targetDongtan;
      var prevTotal = prev.gimhae + prev.dongtan;
      var max = 1;
      rows.forEach(function (row) { max = Math.max(max, row.gimhae, row.dongtan); });
      var sumG = 0;
      var sumD = 0;
      var front = 0;
      var back = 0;
      rows.forEach(function (row, i) {
        sumG += row.gimhae;
        sumD += row.dongtan;
        var both = row.gimhae + row.dongtan;
        if (i < 3) front += both;
        else back += both;
      });
      var methodA = sumG + sumD;
      var methodB = front + back;
      var monthCheck = total === g + dt;
      var ok = methodA === methodB && methodA === sumG + sumD && monthCheck;
      var bars = rows.map(function (row) {
        var hg = row.gimhae ? Math.max(4, Math.round(row.gimhae / max * 120)) : 0;
        var hd = row.dongtan ? Math.max(4, Math.round(row.dongtan / max * 120)) : 0;
        var label = Number(row.ym.slice(5)) + '월';
        return '<div class="chart-col"><div class="chart-bars"><i style="height:' + hg + 'px"></i><i class="alt" style="height:' + hd + 'px"></i></div><em>' + label + '</em></div>';
      }).join('');
      var editors = rows.map(function (row, i) {
        return '<div class="month-edit"><h3>' + row.ym.slice(0, 4) + '년 ' + Number(row.ym.slice(5)) + '월</h3><div class="nums">' +
          '<label class="field"><span>김해 매출</span><input type="number" min="0" step="10000" inputmode="numeric" name="g' + i + '" value="' + row.gimhae + '"></label>' +
          '<label class="field"><span>김해 목표</span><input type="number" min="0" step="10000" inputmode="numeric" name="tg' + i + '" value="' + row.targetGimhae + '"></label>' +
          '<label class="field"><span>동탄 매출</span><input type="number" min="0" step="10000" inputmode="numeric" name="d' + i + '" value="' + row.dongtan + '"></label>' +
          '<label class="field"><span>동탄 목표</span><input type="number" min="0" step="10000" inputmode="numeric" name="td' + i + '" value="' + row.targetDongtan + '"></label></div></div>';
      }).join('');
      el.innerHTML =
        (d.example ? '<p class="hint">처음 보이는 숫자는 <span class="badge">예시</span> 입니다. 실제 금액으로 바꾼 뒤 저장하세요. 공개된 페이지의 파일에는 실제 매출을 적지 마세요.</p>' : '<p class="hint">숫자는 이 브라우저에만 저장됩니다.</p>') +
        '<div class="stats four">' +
        '<p class="stat"><span>김해 이번 달' + (d.example ? ' (예시)' : '') + '</span><b>' + ctx.won(g) + '</b><em>목표 대비 ' + pct(g, last.targetGimhae) + ' · ' + mom(g, prev.gimhae) + '</em></p>' +
        '<p class="stat"><span>동탄 이번 달' + (d.example ? ' (예시)' : '') + '</span><b>' + ctx.won(dt) + '</b><em>목표 대비 ' + pct(dt, last.targetDongtan) + ' · ' + mom(dt, prev.dongtan) + '</em></p>' +
        '<p class="stat"><span>합계' + (d.example ? ' (예시)' : '') + '</span><b>' + ctx.won(total) + '</b><em>목표 대비 ' + pct(total, target) + ' · ' + mom(total, prevTotal) + '</em></p>' +
        '<p class="stat"><span>이번 달 목표 합</span><b>' + ctx.won(target) + '</b><em>김해 ' + ctx.won(last.targetGimhae) + ' · 동탄 ' + ctx.won(last.targetDongtan) + '</em></p></div>' +
        '<p class="legend"><i class="swatch"></i>김해<i class="swatch d"></i>동탄 · 최근 6개월</p>' +
        '<div class="chart" aria-hidden="true">' + bars + '</div>' +
        '<p class="checkline ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '검산 맞음' : '검산 안 맞음') +
        ' · 이번 달 ' + ctx.won(g) + ' + ' + ctx.won(dt) + ' = ' + ctx.won(total) +
        ' · 최근 6개월 합 ' + ctx.won(methodA) + ' = 김해 ' + ctx.won(sumG) + ' + 동탄 ' + ctx.won(sumD) +
        ' = 앞 3개월 ' + ctx.won(front) + ' + 뒤 3개월 ' + ctx.won(back) + '</p>' +
        '<details class="block"><summary>숫자 고치기</summary><form data-form="money">' + editors +
        '<div class="actions"><button type="submit" class="btn solid">매출 저장</button></div></form></details>';

      ctx.handle({
        submit: function (event) {
          if (event.target.dataset.form !== 'money') return;
          event.preventDefault();
          var form = event.target;
          months.forEach(function (ym, i) {
            function read(name) {
              var n = Math.round(Number(form.elements[name].value) || 0);
              return n < 0 || !isFinite(n) ? 0 : n;
            }
            d.byMonth[ym] = {
              gimhae: read('g' + i),
              dongtan: read('d' + i),
              targetGimhae: read('tg' + i),
              targetDongtan: read('td' + i)
            };
          });
          d.example = false;
          ctx.save(d);
          ctx.toast('매출을 저장했습니다.');
        }
      });
    }
  });
})();
