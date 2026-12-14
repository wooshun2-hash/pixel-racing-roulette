# PIXEL GRAND PRIX — 도트 자동차 레이싱 룰렛

16비트 아케이드 도트 그래픽 컨셉의 자동차 레이싱 룰렛 웹 앱입니다.

## 주요 기능
- **5종 도트 서킷** (그랑프리 서킷, 네온 시티 나이트, 캐니언 더스트, 아이스 피크 랠리, 볼케이노 칼데라) — 기본 약 1분 주행
- **랜덤 돌발 이벤트 3종**: 🚀 부스터(`BOOST!`), 💥 엔진 폭발(`BOOM!`), 🌀 트랙 밖 미끄러지기(`SLIP!`)
- **최대 99명 동시 출전**: 줄바꿈 또는 콤마(`,`)로 입력, 8/20/50/99명 프리셋, 섞기·중복제거 지원
- **100% 공정한 완전 랜덤 우승 확률**: 매 경기 시작 그리드 Fisher-Yates 셔플 + 참가자별 동일 분포 난수 페이스/이벤트 + 서브프레임 결승 통과 보간
- **아케이드 UI & 16비트 칩튠 사운드**: 실시간 99명 리더보드, 차량 클릭 추적, 레이더 미니맵, 스마트 이름표, 1등 우승/꼴찌 당첨 모드, 당첨자 제외 연속 라운드

## 라이브 데모
- 한국어: https://race.chubbyedu.com
- English: https://race.chubbyedu.com/en/
- https://pixel-racing-roulette.wooshun2-classroom.workers.dev

## 영어판
`public/src/*.js`의 화면 문구는 `L("한국어", "English")`로 두 언어가 함께 들어 있고 `<html lang>`에 따라 바뀝니다. 영어판 `public/en/index.html`은 한국어판을 고친 뒤 `python3 scripts/make-en.py`로 다시 만듭니다.

## 로컬 실행
```bash
node server.js
# http://127.0.0.1:4173
```
또는 `public/index.html`을 브라우저에서 바로 열어 실행할 수 있습니다.
