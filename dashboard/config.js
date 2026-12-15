/*
 * 라움의 대시보드 설정.
 * 화면 순서는 이 목록의 위→아래입니다.
 *   on: true 보이기 / false 숨기기
 *   size: 'full' 한 줄 / 'half' 반 칸
 * 고친 뒤 version 숫자를 1 올리면, 이미 열어 본 브라우저에도 새 배치가 적용됩니다.
 * 그때 모듈 안에서 적어 둔 기록은 지워지지 않습니다.
 * 화면의 [모듈]에서 바꾼 순서·크기·끄기는 그 브라우저에만 저장됩니다.
 */
window.DASHBOARD_CONFIG = {
  version: 3,
  title: '라움의 대시보드',
  profile: { name: '윤희정', role: '라움 센터장' },
  modules: [
    {
      id: 'calendar',
      on: true,
      size: 'full',
      settings: {
        // 브라우저에 따로 저장한 연결이 없으면 이 캘린더들을 한 달력에 함께 보여 줍니다.
        calendars: [
          { id: 'centerraum2@gmail.com', color: '7A6A4F' },
          { id: '39ca81b095e39c90e720d3551773c3a0b2b233eb0c24b5eb6772b374c0f0c5bf@group.calendar.google.com', color: 'A0703C' },
          { id: 'ko.south_korea#holiday@group.v.calendar.google.com', color: '6E8B74' }
        ]
      }
    },
    { id: 'daily', on: true, size: 'full' },
    { id: 'weekly', on: true, size: 'full' },
    { id: 'todo', on: true, size: 'half' },
    { id: 'counselors', on: true, size: 'full' },
    { id: 'meetings', on: true, size: 'half' },
    { id: 'revenue', on: true, size: 'full' },
    { id: 'lectures', on: true, size: 'half' },
    { id: 'links', on: true, size: 'half' },
    { id: 'memo', on: true, size: 'half' }
  ]
};
