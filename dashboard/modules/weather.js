/* 동탄·김해 날씨. Open-Meteo, 키 없음. */
(function () {
  'use strict';

  var FALLBACK = [
    { name: '화성 동탄', lat: 37.168, lon: 127.1058 },
    { name: '경남 김해', lat: 35.2348, lon: 128.8424 }
  ];
  var memory = {};
  var token = 0;

  function sky(code) {
    if (code === 0) return '맑음';
    if (code <= 2) return '구름 조금';
    if (code === 3) return '흐림';
    if (code === 45 || code === 48) return '안개';
    if (code >= 51 && code <= 57) return '이슬비';
    if (code >= 61 && code <= 67) return '비';
    if (code >= 71 && code <= 77) return '눈';
    if (code >= 80 && code <= 82) return '소나기';
    if (code >= 85 && code <= 86) return '눈 소나기';
    if (code >= 95) return '뇌우';
    return '—';
  }

  function grade(value, kind) {
    var cuts = kind === 'pm10' ? [30, 80, 150] : [15, 35, 75];
    var names = ['좋음', '보통', '나쁨', '매우 나쁨'];
    var i = value <= cuts[0] ? 0 : value <= cuts[1] ? 1 : value <= cuts[2] ? 2 : 3;
    return names[i];
  }

  function note(cur, daily, pm25) {
    var bits = [];
    if ((daily.precipitation_probability_max[0] || 0) >= 50) bits.push('비가 올 확률이 높습니다');
    if (cur.apparent_temperature <= 0) bits.push('체감 기온이 영하입니다');
    else if (cur.apparent_temperature >= 30) bits.push('더운 날씨입니다');
    if (pm25 != null && pm25 > 35) bits.push('초미세먼지가 나쁩니다');
    if (daily.temperature_2m_max[0] - daily.temperature_2m_min[0] >= 10) bits.push('일교차가 큽니다');
    return bits.length ? bits.join('. ') + '.' : '무난한 날씨입니다.';
  }

  function fetchJson(url) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 12000) : null;
    return fetch(url, ctrl ? { signal: ctrl.signal } : undefined).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('weather');
      return res.json();
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function load(place) {
    var key = place.lat + ',' + place.lon;
    var hit = memory[key];
    if (hit && Date.now() - hit.at < 10 * 60 * 1000) return Promise.resolve(hit.data);
    var forecast = 'https://api.open-meteo.com/v1/forecast?latitude=' + place.lat +
      '&longitude=' + place.lon +
      '&current=temperature_2m,apparent_temperature,weather_code,relative_humidity_2m,wind_speed_10m' +
      '&hourly=temperature_2m,precipitation_probability,weather_code' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
      '&timezone=Asia%2FSeoul&forecast_days=3';
    var air = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + place.lat +
      '&longitude=' + place.lon + '&current=pm10,pm2_5&timezone=Asia%2FSeoul';
    return Promise.all([
      fetchJson(forecast),
      fetchJson(air).catch(function () { return null; })
    ]).then(function (pair) {
      var data = { forecast: pair[0], air: pair[1] };
      memory[key] = { at: Date.now(), data: data };
      return data;
    });
  }

  function seoulHour() {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(new Date());
    var h = '0';
    parts.forEach(function (p) { if (p.type === 'hour') h = p.value; });
    var n = parseInt(h, 10);
    if (h === '24' || isNaN(n)) n = 0;
    return (n < 10 ? '0' : '') + n;
  }

  function weekday(ymd, index, today) {
    if (ymd === today) return '오늘';
    if (ymd === Raum.addDays(today, 1)) return '내일';
    var names = ['일', '월', '화', '수', '목', '금', '토'];
    var p = ymd.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return names[dt.getUTCDay()] + '요일';
  }

  function placeHtml(place, pack, today) {
    if (!pack) {
      return '<section class="place"><p class="place-name">' + Raum.h(place.name) +
        '</p><p class="empty">이 지역의 날씨를 불러오지 못했습니다.</p></section>';
    }
    var cur = pack.forecast && pack.forecast.current;
    var hourly = pack.forecast && pack.forecast.hourly;
    var daily = pack.forecast && pack.forecast.daily;
    if (!cur || !hourly || !daily) return '<section class="place"><p class="place-name">' + Raum.h(place.name) + '</p><p class="empty">날씨 형식을 읽지 못했습니다.</p></section>';
    var key = today + 'T' + seoulHour();
    var start = 0;
    for (var s = 0; s < hourly.time.length; s++) {
      if (hourly.time[s].slice(0, 13) >= key) { start = s; break; }
    }
    var hours = '';
    for (var h = 0; h < 8; h++) {
      var i = start + h;
      if (i >= hourly.time.length) break;
      var pop = hourly.precipitation_probability[i] || 0;
      hours += '<div class="hour"><span>' + hourly.time[i].slice(11, 13) + '시</span><b>' +
        Math.round(hourly.temperature_2m[i]) + '°</b><span>' + sky(hourly.weather_code[i]) +
        (pop >= 20 ? ' ' + pop + '%' : '') + '</span></div>';
    }
    var days = '';
    for (var d = 0; d < daily.time.length && d < 3; d++) {
      days += '<div class="day3"><span>' + weekday(daily.time[d], d, today) + '</span><span>' +
        sky(daily.weather_code[d]) + '  ' + Math.round(daily.temperature_2m_min[d]) + '° / ' +
        Math.round(daily.temperature_2m_max[d]) + '°</span><span>강수 ' +
        (daily.precipitation_probability_max[d] || 0) + '%</span></div>';
    }
    var pm10 = pack.air && pack.air.current ? pack.air.current.pm10 : null;
    var pm25 = pack.air && pack.air.current ? pack.air.current.pm2_5 : null;
    var airLine = (pm10 == null && pm25 == null)
      ? '공기질 자료를 가져오지 못했습니다.'
      : (pm10 != null ? '미세먼지 ' + grade(pm10, 'pm10') + ' ' + Math.round(pm10) : '') +
        (pm25 != null ? (pm10 != null ? ' · ' : '') + '초미세먼지 ' + grade(pm25, 'pm25') + ' ' + Math.round(pm25) : '') +
        ' ㎍/㎥';
    return '<section class="place"><p class="place-name">' + Raum.h(place.name) + '</p>' +
      '<p class="temp">' + Math.round(cur.temperature_2m) + '°</p>' +
      '<p class="meta">' + sky(cur.weather_code) + ' · 체감 ' + Math.round(cur.apparent_temperature) +
      '° · 습도 ' + cur.relative_humidity_2m + '% · 바람 ' + Math.round(cur.wind_speed_10m) + 'km/h</p>' +
      '<p class="meta">' + airLine + '</p>' +
      '<p class="meta">' + Raum.h(note(cur, daily, pm25)) + '</p>' +
      '<div class="hours">' + hours + '</div>' + days + '</section>';
  }

  Raum.register({
    id: 'weather',
    title: '날씨',
    description: '동탄과 김해의 지금 기온, 시간별 흐름, 사흘 예보, 공기질입니다.',
    render: function (el, ctx) {
      var mine = ++token;
      var places = (ctx.settings.places && ctx.settings.places.length) ? ctx.settings.places : FALLBACK;
      var today = ctx.today();
      el.innerHTML = '<p class="empty">날씨를 불러오는 중입니다.</p>';
      ctx.handle({
        click: function (event) {
          if (event.target.closest('[data-reload]')) ctx.rerender();
        }
      });
      Promise.all(places.map(function (place) {
        return load(place).then(function (data) {
          return { place: place, data: data };
        }, function () {
          return { place: place, data: null };
        });
      })).then(function (rows) {
        if (mine !== token) return;
        var any = rows.some(function (row) { return row.data; });
        if (!any) {
          el.innerHTML = '<p class="empty">날씨를 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.</p>' +
            '<button type="button" class="btn" data-reload>다시 시도</button>';
          return;
        }
        el.innerHTML = '<div class="weather-grid">' + rows.map(function (row) {
          return placeHtml(row.place, row.data, today);
        }).join('') + '</div><p class="src-note">자료: Open-Meteo · 서울 기준 시각</p>';
      }).catch(function () {
        if (mine !== token) return;
        el.innerHTML = '<p class="empty">날씨를 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.</p>' +
          '<button type="button" class="btn" data-reload>다시 시도</button>';
      });
    }
  });
})();
