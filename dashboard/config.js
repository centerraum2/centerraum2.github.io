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
  version: 1,
  title: '라움의 대시보드',
  profile: { name: '윤희정', role: '라움 센터장' },
  modules: [
    {
      id: 'weather',
      on: true,
      size: 'full',
      settings: {
        places: [
          { name: '화성 동탄', lat: 37.168, lon: 127.1058 },
          { name: '경남 김해', lat: 35.2348, lon: 128.8424 }
        ]
      }
    },
    { id: 'calendar', on: true, size: 'full' },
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
