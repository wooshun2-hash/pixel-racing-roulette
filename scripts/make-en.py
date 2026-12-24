#!/usr/bin/env python3
"""Generate public/en/index.html from the Korean page (public/index.html).

Text inside public/src/*.js is already bilingual (L("한국어", "English")) and
switches on <html lang>. This script only translates the static HTML.

Edit the Korean page, then run:  python3 scripts/make-en.py
Every phrase below must appear exactly once, and no Hangul may remain
(the language switch label 한국어 is allowed).
"""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent / "public"
s = (root / "index.html").read_text(encoding="utf-8")

PAIRS = [
    ('<html lang="ko">', '<html lang="en">'),
    ('<title>도트 레이싱 룰렛 — PIXEL GRAND PRIX</title>', '<title>Pixel Racing Roulette — PIXEL GRAND PRIX</title>'),
    ('content="최대 99명이 도트 자동차로 달리는 레이싱 룰렛. 부스터·폭발·트랙 이탈 돌발 이벤트 속에서 1등 우승 또는 꼴찌 당첨자를 공정하게 뽑아요."',
     'content="A pixel-art car racing roulette for up to 99 names. Boosts, explosions and spin-outs keep it wild while the winner or last place is picked fairly at random."'),
    ('<meta name="copyright" content="Chubbyedu의 저작물입니다.">', '<meta name="copyright" content="This is a copyrighted work of Chubbyedu.">'),
    ('<p hidden>Chubbyedu의 저작물입니다.</p>', '<p hidden>This is a copyrighted work of Chubbyedu.</p>'),
    ('href="styles.css"', 'href="../styles.css"'),
    ('title="ChubbyEdu의 다른 학급 도구 둘러보기">', 'title="Explore more ChubbyEdu classroom tools">'),
    ('href="https://chubbyedu.com/"', 'href="https://chubbyedu.com/en/"'),
    ('<nav class="langs" aria-label="언어"><a href="./" aria-current="page" hreflang="ko">한국어</a><a href="en/" hreflang="en">EN</a></nav>',
     '<nav class="langs" aria-label="Language"><a href="../" hreflang="ko">한국어</a><a href="./" aria-current="page" hreflang="en">EN</a></nav>'),
    ('도트 자동차 레이싱 룰렛 · MAX 99 RACERS', 'PIXEL CAR RACING ROULETTE · MAX 99 RACERS'),
    ('title="CRT 스캔라인 효과"', 'title="CRT scanline effect"'),
    ('id="btn-lobby-sfx" class="px-btn px-btn-sm active" title="효과음"', 'id="btn-lobby-sfx" class="px-btn px-btn-sm active" title="Sound effects"'),
    ('id="btn-lobby-bgm" class="px-btn px-btn-sm active" title="배경음악"', 'id="btn-lobby-bgm" class="px-btn px-btn-sm active" title="Music"'),
    ('🏁 참가자 입력 (ENTRANT GRID)', '🏁 ENTRANT GRID'),
    ('이름이나 룰렛 항목을 <strong>줄바꿈</strong> 또는 <strong>콤마(,)</strong>로 구분해 입력하세요. (최소 2명 ~ 최대 99명) 입력한 명단은 이 브라우저에 저장돼 다음에도 그대로 떠요.',
     'Enter names or roulette items separated by <strong>new lines</strong> or <strong>commas (,)</strong>. (2 to 99 racers) Your list is saved in this browser for next time.'),
    ('placeholder="예시:&#10;민수, 지영, 철수, 영희&#10;호진&#10;서연, 도윤, 하은"', 'placeholder="Example:&#10;Liam, Olivia, Noah, Emma&#10;Ava&#10;Mia, Lucas, Zoe"'),
    ('⚠ 99명을 초과한 항목은 자동으로 제외되어 상위 99명만 출전합니다!', '⚠ Only the first 99 entries race. The rest are left out.'),
    ('<span class="quick-label">프리셋:</span>', '<span class="quick-label">Presets:</span>'),
    ('data-preset="8">8명<', 'data-preset="8">8<'),
    ('data-preset="20">20명<', 'data-preset="20">20<'),
    ('data-preset="50">50명<', 'data-preset="50">50<'),
    ('data-preset="99">99명 풀그리드<', 'data-preset="99">Full grid 99<'),
    ('🔀 섞기', '🔀 Shuffle'),
    ('✨ 중복제거', '✨ Remove duplicates'),
    ('🗑 초기화', '🗑 Clear'),
    ('<span>출전 명단 미리보기</span>', '<span>Starting lineup</span>'),
    ('랜덤 도트 머신 자동 배정', 'Each racer gets a random pixel car'),
    ('🗺️ 트랙 선택 (5 CIRCUITS)', '🗺️ PICK A TRACK (5 CIRCUITS)'),
    ('class="map-meta-badge">그랑프리 서킷<', 'class="map-meta-badge">Grand Prix Circuit<'),
    ('class="preview-map-name">그랑프리 서킷<', 'class="preview-map-name">Grand Prix Circuit<'),
    ('클래식 F1 아스팔트와 고속 시케인', 'Classic F1 tarmac and fast chicanes'),
    ('⚙️ 레이스 규칙 (RACE RULES)', '⚙️ RACE RULES'),
    ('부스터 · 폭발 · 트랙이탈 랜덤 발생', 'Random boosts, booms and spin-outs'),
    ('<label class="setting-label">당첨 기준</label>', '<label class="setting-label">Who gets picked</label>'),
    ('data-value="first">🏆 1등 우승<', 'data-value="first">🏆 1st place wins<'),
    ('data-value="last">💀 꼴찌 당첨<', 'data-value="last">💀 Last place picked<'),
    ('<label class="setting-label">당첨 인원</label>', '<label class="setting-label">How many picked</label>'),
    ('aria-label="당첨 인원 줄이기"', 'aria-label="Pick fewer"'),
    ('aria-label="당첨 인원 늘리기"', 'aria-label="Pick more"'),
    ('<strong id="pick-count-val">1</strong>명</span>', '<strong id="pick-count-val">1</strong></span>'),
    ('<label class="setting-label">목표 주행 시간</label>', '<label class="setting-label">Race length</label>'),
    ('⚡ 35초', '⚡ 35s'), ('⏱ 1분', '⏱ 1 min'), ('🔥 90초', '🔥 90s'),
    ('<label class="setting-label">돌발 이벤트 강도</label>', '<label class="setting-label">Chaos level</label>'),
    ('data-value="normal">보통<', 'data-value="normal">Normal<'),
    ('data-value="high">광란<', 'data-value="high">Wild<'),
    ('data-value="insane">대혼란<', 'data-value="insane">Mayhem<'),
    ('<strong>부스터 (BOOST)</strong>', '<strong>BOOST</strong>'),
    ('니트로 점화! 초고속 질주', 'Nitro on! A burst of top speed'),
    ('<strong>폭발 (BOOM)</strong>', '<strong>BOOM</strong>'),
    ('엔진 폭파! 스핀 후 재시동', 'Engine blows! Spin out, then restart'),
    ('<strong>트랙 이탈 (SLIP)</strong>', '<strong>SLIP</strong>'),
    ('접지력 상실! 코스 밖으로 미끄러짐', 'Lost grip! Slides off the track'),
    ('class="start-sub">8명 · 1명 당첨 · 약 1분<', 'class="start-sub">8 racers · pick 1 · about 1 min<'),
    ('◀ 로비', '◀ Lobby'),
    ('class="hud-map-name">그랑프리 서킷<', 'class="hud-map-name">Grand Prix Circuit<'),
    ('class="hud-pill">🏆 1등 우승<', 'class="hud-pill">🏆 Winner<'),
    ('title="선두권 추적">선두<', 'title="Follow the leaders">Leaders<'),
    ('title="전체 트랙 보기">전체맵<', 'title="Show the whole track">Full map<'),
    ('title="하위권 추적">꼴찌<', 'title="Follow the back of the pack">Last<'),
    ('title="이름표 표시 모드">이름:전체<', 'title="Name tag mode">Names: all<'),
    ('title="이름 글자 크기">글자:크게<', 'title="Name text size">Aa L<'),
    ('title="배속 전환"', 'title="Toggle speed"'),
    ('id="btn-race-sfx" class="px-btn px-btn-xs active" title="효과음"', 'id="btn-race-sfx" class="px-btn px-btn-xs active" title="Sound effects"'),
    ('id="btn-race-bgm" class="px-btn px-btn-xs active" title="배경음악"', 'id="btn-race-bgm" class="px-btn px-btn-xs active" title="Music"'),
    ('title="CRT 효과"', 'title="CRT effect"'),
    ('title="즉시 재시작"', 'title="Restart now"'),
    ('🎯 추적 중: 민수', '🎯 Following: Liam'),
    ('class="px-btn px-btn-xs">해제<', 'class="px-btn px-btn-xs">Stop<'),
    ('title="클릭하여 전체맵/추적 전환"', 'title="Click to switch between full map and follow"'),
    ('placeholder="참가자 검색 / 클릭 추적..."', 'placeholder="Search racers / click to follow..."'),
    ('민수 우승!', 'Liam wins!'),
    ('그랑프리 서킷 · 완주 시간 01:00.4', 'Grand Prix Circuit · Race time 01:00.4'),
    ('<th>순위</th>', '<th>Rank</th>'),
    ('<th>참가자</th>', '<th>Racer</th>'),
    ('<th>기록 / 진행</th>', '<th>Time / progress</th>'),
    ('🔄 같은 멤버로 재경기', '🔄 Rematch, same racers'),
    ('✂️ 당첨자 제외하고 다음 라운드', '✂️ Next round without the pick'),
    ('⚙️ 설정으로 돌아가기', '⚙️ Back to settings'),
]

for ko, en in PAIRS:
    n = s.count(ko)
    if n != 1:
        sys.exit(f"expected 1 match, found {n}: {ko!r}")
    s = s.replace(ko, en)

s = re.sub(r'<script src="src/', '<script src="../src/', s)

left = [l.strip() for l in s.splitlines() if re.search("[가-힣]", l) and "한국어" not in l]
if left:
    sys.exit("untranslated Korean left:\n" + "\n".join(left))

(root / "en").mkdir(exist_ok=True)
(root / "en" / "index.html").write_text(s, encoding="utf-8")
print("wrote public/en/index.html")
