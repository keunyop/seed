# Progress
## 2026-11-28 QT 참여 명단·관리 화면·14종 연출

- 교사 관리 화면을 상태 요약 4개, 날짜 목록 사이드바, 한·영 원문 접기, 문항별 탭, 저장/상영 도구로 정리했다. 모바일에서는 한 열로 표시한다. 저장 후 해결된 파싱 경고를 지워 불필요한 안내를 줄였다.
- 상영 열기 전에 학년별 체크박스 명단을 보여준다. 대상은 기존 학생 ID/교회/초등부/학년/재적/비활동/장결 기준이다. 참여 가능한 아이는 기본 체크되고 지난주 정답자는 사유와 함께 선택 해제·잠금 상태다. 이름 검색, 학년별 전체 선택, 인원 수, 서버 저장·재조회, 빈 목록/오류/재시도를 제공한다.
- 새 qt_participants는 회차와 학생 ID만 연결한다. 공식 출석과 다음 주 체크 기본값은 바꾸지 않는다. 시작 전 명단 확정 필수, 시작 후 고정, 리셋 시 선택 초기화. 기존 진행 회차는 명단을 소급 작성하지 않고 계속 진행한다. 오답은 같은 문항에만 제한되고 다음 대상 문항/다음 주는 참여 가능하다.
- 서버는 선택 자격을 다시 검증하고 중복 ID를 한 번만 저장한다. 선택 저장/시작/추첨/리셋이 같은 행 잠금과 revision을 공유한다. 빈 선택은 전체 명단으로 되돌아가지 않는다. 서비스 전용 RPC/SECURITY INVOKER/search_path 고정/RLS/복합 FK를 유지한다.
- 스피너, 주사위, 동전, 슬롯머신, 윷놀이, 직접 그린 공룡/판다/로봇 행진을 추가해 14종으로 확장했다. 서로 다른 이동/회전/공개 순간과 2.7초 길이, 동작 줄이기 페이드, 서버 확정 순서를 사용한다. 기존 효과 bag은 소진 뒤 14종으로 전환한다.
- 음향은 테마별 멜로디, 벨 배음/잔향, 베이스, 부드러운 타악 리듬, 공개 화음을 겹친다. 게인 합 상한과 길이를 테스트했고 기존 느린 resume/음소거/취소/확인음 동작을 유지한다.
- 검증: 단위 140개, 격리 DB 9개 통과. 실제 Route→Supabase client→SQL 명단 확정/4문제 진행, 동시 명단 저장/추첨/채점/리셋, 중복·부적격 ID, 전주 정답/오답 구분, 미체크 출석 포함, 빈 명단, 구버전 진행 이어하기, 공식 출석 불변을 확인했다. lint/typecheck 통과.
- 브라우저: Chromium 데스크톱/모바일, WebKit 모바일의 12개 시나리오가 각각 통과했다. WebKit 최초 실행의 전환/새로고침 5초 대기 실패 2건은 별도 추적 실행에서 코드 변경 없이 통과했다. 원인을 제품 오류로 단정하지 않는다. 28명 합성 명단의 내부 스크롤/고정 확인 버튼, 체크 해제와 재조회, 14종/음소거/정답 축하/전체 해설을 검증했다. Chromium에서 실제 Web Audio 파형 출력을 확인했고 Windows WebKit은 미지원 안내를 확인했다.
- 화면: 새 6종 효과와 모바일 명단을 시각 검토했다. 결과 test-results/qt-participants, qt-participants-mobile, qt-participants-webkit-recheck. 최종 데스크톱 도구 배치/28명 명단/14종 720p 재검증 2개도 통과했고 qt-participants-final에 보존했다. production build 컴파일/타입/12개 정적 페이지 생성 통과. 생성된 next-env 경로 변화는 원래대로 복원했다.
- 최종 검토: 새 참여 테이블의 quiz PK/학생 FK 인덱스, 명시적 최소 권한, 원격 쓰기 없음, 편집기 진단 없음, diff 공백 검사 통과. 물리 스피커·프로젝터 출력은 직접 확인하지 않았다.
- 배포: 새 20261129053647_quiz_participants_show.sql과 코드 배포가 필요하다. 운영 SQL/데이터/배포는 변경하지 않았다. README에 새 파일 1개 적용과 기존 탭 새로고침을 안내했다. 기존 migration 3개는 재실행하지 않는다. 기존 goal의 별도 원본 프로젝트 정리 미확인 기록은 유지한다.

## 2026-11-28 교사 퀴즈 목록·진행 리셋과 소리 재생 보완

- 교사 화면 상단에 날짜순 등록 퀴즈 카드와 시작 전/진행 중·순번/완료 상태, 선택 및 목록 새로고침을 추가했다. 저장/열기/리셋 후 목록을 갱신하고 늦은 목록 응답이 최신 결과를 덮어쓰지 않게 처리했다.
- 진행 중/완료 퀴즈는 삭제 범위를 확인한 후 리셋할 수 있다. 해당 예배의 추첨·응답·결석 제외 기록을 지우고 문제를 유지한 채 1번 시작 전으로 돌아간다. 정답 기록 삭제에 따른 다음 주 제외 취소를 확인창에 명시했다. revision은 증가하며 같은 행 잠금으로 중복 리셋/늦은 채점 요청을 차단한다. 상영 화면도 리셋 상태를 수신하면 이전 연출/해설/축하를 닫는다.
- 새 migration 20261129050244_quiz_library_reset.sql: 교사 범위를 검증하는 SECURITY INVOKER/search_path 고정 qt_list/qt_reset, 서버 전용 실행, 필요한 qt_draws DELETE 권한. 운영 적용 완료(원격 20261129051009/quiz_library_reset). 현재 완료된 퀴즈를 목록에서 조회했으며 운영 리셋은 호출하지 않았다. 학생 144명/출석 1339건의 전체 행 해시와 건수가 전후 동일하다.
- 소리 문제: AudioContext.resume이 늦으면 효과음이 즉시 버려지는 결함을 실패 테스트로 재현하고 수정했다. 사용자 기기에서 제보된 무음의 정확한 원인은 아직 확인하지 못했으며 브라우저 정보 질문에는 답변이 없었다. 준비 Promise를 기다려 재생하고 음소거/새 조작/화면 종료 시 대기 소리를 취소한다. legacy webkitAudioContext도 지원한다.
- 소리 켜기/끄기는 실제 브라우저 상태를 반영한다. 켜기를 누르면 확인음이 나며 미지원/거절 상태에 짧은 안내를 보이고 켜짐으로 오표시하지 않는다. 효과음 게인을 조정했다. Chromium 모바일/데스크톱에서 실제 gain 뒤 파형의 비영(peak > .01) 출력과 음소거/확인음을 검증했다. 이는 물리적 스피커나 프로젝터 음량 확인을 대신하지 않는다.
- 검증: 단위 137개, 격리 DB 8개, lint 경고 0/typecheck 통과. HTTP Route→실제 Supabase client→격리 SQL에서 목록/완료 리셋 확인. DB에서 진행/완료 리셋, 원문 보존, 다음 주 자격 복구, 타 교회·교사/anon 차단, 실제 두 연결 동시 리셋/오래된 채점 거부, 공식 출석 불변을 확인했다.
- 브라우저 9개 시나리오 검증: 4문항/목록 선택/완료 리셋·취소·새로고침/진행 중 리셋/8종 연출·PCM 신호·음소거/모달/동작 줄이기. WebKit 테스트의 Next.js 자체 alert와 겹친 선택자를 좁힌 후 해당 케이스도 통과했다. 결과는 test-results/qt-library-audio 및 qt-library-audio-webkit에 있다.
- 최종 production build/typecheck/lint(경고 0)/diff check 통과. 목록 요청 순서 보완 후 Chromium 모바일·데스크톱의 목록 선택/완료 리셋 흐름 2개도 재검증했고 test-results/qt-library-layout의 실제 교사 목록 캡처를 시각 검토했다.
- 새 목록·리셋 UI/API와 소리 변경은 코드 재배포 대기다. DB 쿼리는 이미 적용했으므로 추가 수동 SQL 실행은 필요 없다. README/spec/DESIGN/goal을 갱신했고 이전 원본 프로젝트 정리 미확인 기록을 보존한다.

## 2026-11-28 배포 후 8종 효과 migration 운영 적용 완료

- 사용자 배포 완료 후 main/403d540, production dpl_4MY2w5xqumMA5HtU7YXG6aGogxrR READY 및 운영 도메인 연결을 확인했다.
- 미적용이던 20261129043230_quiz_projection_effects.sql을 공유 Quizeey의 seed에 적용했다. 원격 이력은 20261129045654/quiz_projection_effects. 8종 CHECK와 함수 목록, SECURITY INVOKER, service_role 전용 실행/anon·authenticated 거부 및 RLS를 검증했다. 재실행은 필요 없다.
- 학생 144명/공식 출석 1339건의 전체 행 해시와 건수가 적용 전후 동일하다. 시험 추첨이나 학생/출석/문제/진행 상태 변경 요청을 보내지 않았다.
- 확인 중 퀴즈가 draft/revision 21에서 presenter/1번/revision 23, 질문 4개/추첨 1건/남은 효과 7개로 진행됐다. 운영 API HTTP 200에서 같은 상태를 확인했다. 퀴즈 행 해시 차이는 관측된 동시 진행과 함께 기록하며, 기존 상태를 덮어쓰거나 추가 초기화하지 않았다.
- README/goal을 현재 적용 상태로 갱신했다. 앱 코드 변경/재배포는 없고 기존 검증 결과를 유지한다.

## 2026-11-28 퀴즈 8종 연출·사운드·스크롤 없는 진행

- 별/양/보물상자/풍선에 로켓/꽃/파도/무지개를 추가했다. 8종 목록을 서버에서 섞어 저장하며 결석 재추첨도 다음 효과를 쓰고 한 바퀴 경계의 연속 중복을 피한다. 추가 migration `20261129043230_quiz_projection_effects.sql`은 기존 추첨/채점/후보 로직을 보존한다.
- Web Audio로 추첨·정답 효과음을 생성하고 소리 켜기/끄기를 제공한다. 사용자 조작 이후에만 시작하며 오디오 미지원 환경은 무음으로 진행한다. 외부 오디오 다운로드나 라이브러리 추가 없음. 정답 시 72개 색종이와 축하 소리 후 해설 모달이 열린다.
- 질문/보기/발표자/버튼을 viewport 안에 배치했다. 해설은 native dialog에서 한·영 동시 또는 개별로 표시하고 실제 글꼴/화면 크기로 측정해 페이지를 나눈다. 전체 원문과 줄바꿈을 보존하며 Escape/문제 보기/말씀 보기 및 포커스 복귀를 제공한다. 다음 문제는 수동이다.
- 편집 화면의 긴 안내, 시작 전 중복 설명과 발표자/오답/빈 후보 문구를 줄였다. 오류·입력 검증에 필요한 안내는 유지했다. 동작 줄이기에서는 추첨 페이드와 정적인 정답 표시를 사용한다.
- 사용자 요청에 따라 유일한 2026-11-29 테스트 퀴즈의 추첨 9건(정답 3건 포함)을 삭제하고 draft/1번/revision 21로 초기화했다. 문제 4개 보존, 남은 추첨 0건 확인. 공식 학생/출석 테이블에는 쓰지 않았으며 학생 144명/출석 1339건 유지.
- 운영 읽기 전용 API도 HTTP 200, draft/1번/revision 21/발표자 없음 확인. 이전 서버 설정 오류는 해결됐다. 비밀키를 읽거나 출력하지 않았다.
- 검증: lint(경고 0)/typecheck/단위 130개/격리 PostgreSQL 7개/production build 통과. DB에서 8회 서로 다른 효과와 9번째 경계, 재추첨·동시 요청·공식 출석 불변 등 기존 규칙을 검증했다.
- 브라우저: Chromium 모바일·데스크톱/WebKit 모바일의 기존 흐름 6개와 확장 연출·오디오·모달 테스트 3개 통과. 4문항 입력→저장→정답→종료, 더블 클릭/새로고침, 실제 8종 렌더, 음소거, 해설 전체 페이지 연결 결과와 원문 일치, 390px/1280×720/1920×1080 배치 확인. Windows 테스트 WebKit에는 AudioContext/OscillatorNode가 없어 무음 fallback을 검증했고, 실제 소리 스케줄은 Chromium 2종에서 검증했다. 물리적 프로젝터/스피커 출력은 검증 대상이 아니었다.
- 화면 증거: `test-results/qt-quiz-effects-final`, 보완 검증 `test-results/qt-quiz-audio-final`. 추가 네 효과·색종이·720p 긴 보기를 시각 검토했다. 초기 WebKit 오디오 실패는 미지원 API를 확인한 뒤 fallback 검증으로 분리했으며 최종 3개 모두 통과했다.
- 운영 적용 대기: 새 UI를 배포한 뒤 추가 migration만 적용해야 한다. 구 UI는 새 효과를 지원하지 않으므로 DB부터 바꾸지 않는다. 이번 작업에서 코드 배포/새 migration 적용은 하지 않았다. README/DESIGN/spec/goal 갱신, 기존 원본 프로젝트 정리 미확인 기록 보존.

## 2026-11-28 배포 퀴즈 설정 오류 — DB 적용 완료, 서버 키 설정 대기

- 사용자가 배포한 b9bee60 / dpl_HdxjwsVh8i45YGR46xARyuVidrsn은 READY이나 Vercel에 SUPABASE_SECRET_KEY가 없고 운영 퀴즈 schema도 미적용이었다. 오류 문구는 서버 키 부재에서 발생한다.
- 연결된 Quizeey seed에 검증된 weekly_qt_quiz migration을 적용했다. 새 테이블 2개 RLS/anon 직접 접근 차단, 함수 6개 INVOKER/server_role 실행 권한 확인. 실제 service_role 주간 조회는 정상 null(등록된 문제 없음), security advisor의 seed 지적 없음.
- 기존 학생 144 / 세션 36 / 출석 1339건 전후 동일. 운영 퀴즈/추첨/정답은 생성하지 않았다.
- 남은 조치: 사용자가 Supabase secret key를 Vercel Seed Production의 SUPABASE_SECRET_KEY로 직접 설정한 뒤 재배포. 연결 도구는 secret key를 제공하지 않고 브라우저 호스트도 연결 불가여서 키를 확보하지 못했다. 채팅에 비밀키를 요청하지 않는다. 운영 API 성공은 아직 미검증이다.

## 2026-11-28 초등부 주간 QT 퀴즈 — 추가 인증 없이 기존 교사 선택 연결

- 초등부 출석 → 주간 QT 퀴즈 메뉴, `/quiz` 교사 편집과 `/quiz/play` 상영 화면을 추가했다. 한·영 붙여넣기, 반복/명확한 무번호 블록, 누락 위치 보존, 정답 충돌/보기 누락 검증, 첫 주 예시, 직접 수정/저장을 구현했다.
- 기존 `seed.children.id`, 기본 교회/elementary, `classes.name` 1–6학년, is_active/is_inactive와 기존 장결 RPC를 추적·재사용한다. 학생/출석 복제나 공식 출결 변경은 없다.
- 추가 migration `20261129024542_weekly_qt_quiz.sql`: 주간 상태/문제와 ID 기반 추첨·응답, RLS/서버 전용 ACL, 고정 search_path/SECURITY INVOKER, 복합 FK, 행 잠금/revision, 단일 pending/정답 unique index.
- 결석은 해당 예배 전체, 오답은 해당 문항, 정답은 해당 예배 및 바로 다음 달력 주에 제외한다. 미체크 출석은 참여 가능하고 휴회로 제외 기간을 이월하지 않는다. 서버 확정 결과를 별빛/양 떼/보물상자/풍선으로 공개하며 동작 줄이기는 짧은 페이드로 대체한다.
- 전체 단위 129/129, 격리 PostgreSQL 6/6 통과. 명단 자격, 후보 0·1명, 결석/오답/정답/다음 주·다다음 주, 출석 원본 불변, 실제 두 DB 연결의 동시 추첨·채점, 예시 원문 보존을 검증했다.
- 퀴즈 Playwright mock 6/6 통과: Chromium 모바일/데스크톱, WebKit 모바일. 4문항 진행, double-click/reload, 재추첨/오답/동작 줄이기, 390px/1280×720/1920×1080 overflow 및 보기/버튼 화면 내 배치 확인. test-results/qt-quiz-verified의 네 연출과 긴 보기·구절 캡처를 시각 검토했다.
- 최종 lint/typecheck/production build 통과. 초기 입력 hydration 경합, 720p 하단 버튼 잘림, 테스트 stdout UTF-8 청크 디코딩 문제를 수정하고 재검증했다.
- 사용자가 추가 인증 생략을 확정했다. API의 인증 대기 차단을 제거하고 기존 TeacherAuthProvider의 선택 ID를 헤더로 연결했다. 모든 RPC에서 활성 초등부/기본 교회 교사 범위를 확인하며, 신원 인증으로 표현하지 않는다. 편집 원본은 공유 접근이고 상영 정답 숨김·DB 직접 접근 제한은 유지한다.
- 후속 검증: 전체 단위 130/130, 격리 DB 7/7, 브라우저 mock 6/6 통과. 실제 이름 선택→붙여넣기→저장→4문항 진행/새로고침과 선택 ID 헤더를 검증했다. Route/교사 선택 검사/Supabase client의 실제 요청을 로컬 SQL로 연결한 통합 테스트도 4문항 종료까지 통과했다. 이 테스트의 HTTP transport는 로컬 DB adapter이며 운영 PostgREST 연결 검증은 아니다.
- 후속 최종 ESLint와 production build(TypeScript 검사 포함), diff check도 통과했다. 운영 DB/migration/환경/배포 변경 없음. 운영 적용 시 새 migration, 서버 SUPABASE_SECRET_KEY 설정과 배포 후 실제 연결 확인이 남아 있다. 사용/적용 안내는 README에 기록했고 이전 원본 프로젝트 정리 미완료 기록 때문에 goal.md를 보존한다.

## 2026-10-25 초등부 아이 명단 CSV

- 운영 seed 스키마의 기본 조직 elementary/is_active=true 68명을 가나다순으로 추출했다. 비활동 2명과 장결은 포함하고 삭제/보관 기록 및 AWANA는 제외했다.
- 이름, 생년월일, 성별, 부모님 성함 4열만 포함한다. 날짜는 YYYY-MM-DD, 성별은 남자/여자, 부모 여러 명은 한 셀에서 쉼표로 연결한다. 미입력은 빈칸이다. 생년월일 미입력 10명, 부모 이름 미입력 67명이다.
- 개인정보 CSV는 Git 제외 test-results/exports/seed-elementary-children-2026-10-25.csv에 UTF-8 BOM/CRLF로 저장했다. 실제 이름/생일/보호자 이름은 진행 문서에 기록하지 않았다.
- 검증: 별도 DB COUNT 68명 일치, Import-Csv로 68행/4열/원본 모든 셀 일치, BOM/CRLF/복수 보호자 쉼표 재파싱 및 git check-ignore 통과. 앱 코드/DB 쓰기/스키마/배포 변경 없음.
- 현재 CSV 작업은 완료했다. 기존 원본 프로젝트 삭제 확인 대기 기록을 보존하므로 goal.md는 유지한다.

## 2026-10-20 초등부 월별 큐티 명단 복사 문구 정리

- 초등부 월별 큐티 완료자 명단 복사 제목을 YYYY년 M월 큐티 완료자 (총 N명)으로 변경했다. N은 해당 월의 실제 완료자 수다.
- 복사된 개별 줄에는 이름 - 반만 출력하고 아이별 n회 완료 문구는 넣지 않는다. 화면의 완료자 기준/상세 횟수 및 AWANA·다른 통계 복사는 유지한다.
- 기존 reports mock E2E에서 clipboard 문자열 자체와 기존 목록 상세를 검증했다. fixture는 실제로 4회 완료이므로 초기 추가 assertion의 3회를 바로잡아 최종 통과했다.
- 검증: 관련 ESLint/TypeScript, report 컴포넌트 4개, Chromium 모바일/데스크톱·WebKit 통계 mock E2E 3개, production build 통과.
- 운영 배포 dpl_5vLFrnWdc8VMKBFTWKKmumcSmDRs READY. https://seed-six-pearl.vercel.app 에 반영했다. 배포된 실제 앱 코드에서도 REST mock을 사용한 모바일 통계/clipboard E2E 1개 통과했다.
- DB·권한·환경변수 변경과 운영 데이터 쓰기는 없다. 검증 결과/스크린샷은 test-results/qt-copy-final, test-results/qt-copy-production에 있다.
- 현재 큐티 복사 작업은 완료했으며, 이전 원본 DB 삭제의 사용자 담당/미확인 기록이 있어 goal.md는 보존한다.


## 2026-10-20 원본 Seed 삭제 승인 — 사용자 직접 처리

- 사용자는 백업 없이도 원본 Supabase seed 프로젝트 삭제를 명시 승인했다. 원본 ID는 rwkoxxdmfuscmxufuqvt다.
- 연결 도구에 프로젝트 삭제 기능이 없어 공식 CLI 인증을 준비했으나, 사용자가 대시보드에서 직접 삭제하고 Codex는 직접 가능한 작업만 수행하도록 요청했다. 인증 세션을 취소했으며 추가 로그인/토큰을 요청하지 않는다.
- 삭제 직전 검증: 목적지 9개 테이블의 전체 행 정렬 해시가 최종 이전 snapshot과 계속 일치한다. 운영 배포는 READY다.
- 마지막 읽기 전용 운영 확인: HTTP 200, REST 8건 모두 Quizeey의 seed schema로 조회, 쓰기 0건, 런타임 오류 0건, 모바일 390px overflow 없음.
- 마지막 프로젝트 목록에는 원본 seed가 ACTIVE_HEALTHY로 남아 있었다. Codex는 원본 삭제를 실행하지 않았고 비용 종료 완료로 기록하지 않는다. 사용자 삭제 후 실제 목록에서 사라지는 확인이 남아 goal.md를 유지한다.
- README/검증 증거에 최종 선택과 사용자 담당을 반영했다. 추가 백업/운영 데이터 변경은 없다.


## 2026-10-20 Supabase DB를 Quizeey로 통합 — 원본 비용 종료 대기

### 완료와 결정
- 세 프로젝트 실제 용량·동일 24시간 요청·주일 사용·연결·Auth/Storage·지역과 공식 과금을 비교했다. 비교와 운영/복구 절차는 README의 DB 통합 절에 있다.
- 원본 Seed 27.35MB, Rubricheck 13.95MB, Quizeey 47.39MB. 두 후보 모두 작지만 Quizeey는 기존 Seed와 같은 us-west-2이며 Rubricheck의 결제/크레딧 업무를 분리 유지할 수 있어 선택했다.
- Quizeey에 seed 전용 schema, 9개 RLS 테이블, 60개 제약, 26개 독립 index, 10개 trigger, 장결/비활동 RPC를 구축했다. 기존 Quizeey public/업무 schema에 migration을 재실행하지 않았다.
- 새 누적 migration: 20261020212525_consolidate_seed_schema.sql. 과거 public migration은 단독 프로젝트의 이력이며 공유 목적지에는 새 누적 파일만 적용한다.
- 기존 노출 public, graphql_public을 확인하고 seed를 추가했다. authenticator의 PostgREST 역할 override이므로 향후 목록을 SQL로 관리한다.
- 원본은 Windows DPAPI CurrentUser로 암호화하여 Git 제외 경로 test-results/operations/seed-1792531798228.dpapi에 보존했다. 복호화와 전체 필드 비교를 검증했다.
- 최종 복사와 검증 뒤 원본에 write fence를 적용했다. in-flight 작업 종료를 위한 테이블 잠금을 먼저 얻고 anon/authenticated 신규 쓰기를 회수했다. 읽기 true, update/insert false를 실제 권한 쿼리로 확인했다.
- 운영 환경과 workspace의 Supabase URL/공개 키를 Quizeey로 바꾸고 브라우저/서버 client의 schema를 seed로 지정했다.
- 운영 배포 dpl_H8YdCUUakUPL62BuuumngxL2ufgm READY. https://seed-six-pearl.vercel.app 에 반영됐다. 검증한 workspace 소스를 직접 업로드했으며 Git commit/push는 하지 않았다. 다음 Git 배포에는 이번 변경을 반드시 포함해야 한다.

### 검증
- ESLint, TypeScript, 단위/컴포넌트 12 files / 117 tests 통과.
- 격리 PostgreSQL 2 files / 4 tests 통과: 전체 migration, 기존 장결/비활동, seed RLS·타조직 차단·AWANA RPC 거부·TRUNCATE 불가·기존 public 데이터/함수 보존.
- 처음 스키마 추출에서 FK가 참조하는 독립 unique index가 빠지는 문제를 로컬 테스트가 검출했다. 인덱스 추출과 생성 순서를 수정하고 최종 전체 테스트를 통과한 후에만 원격에 적용했다.
- REST mock E2E Chromium 모바일/데스크톱·WebKit 모바일 30/30 통과. 출석 요청의 accept-profile/content-profile=seed도 검증했다.
- production build 통과.
- 실제 새 DB에 연결한 로컬 production 앱과 운영 앱 각각에서 390px 모바일, 1280px 데스크톱, 390px WebKit의 비활동 체크/해제·새로고침 유지·AWANA 전환·가로 overflow 없음을 확인했다. 합성 출석/큐티/메모 저장·재조회도 확인하고 ID를 한정해 모든 합성 자료를 정리했다.
- 9개 테이블의 전체 행·모든 필드·사진·연락처·타임스탬프 SHA-256 비교 및 독립 DB 측 정렬 해시 비교 일치. 정확한 행 수: 조직 1, 교사 24, 반 18, 아이 142, 보호자 5, 세션 25, 출석 913, 메모 12, legacy JSON 1.
- 현재 원본에는 비활동 열/함수가 이미 존재했다. 9/10 미완료 진단은 현재 상태와 다르며, 새 운영 앱에서 해당 기능의 실제 저장/재조회를 검증해 기존 비활동 문제도 확인 완료했다.
- Quizeey 기존 함수·관계 ACL·RLS 정책 fingerprint 일치, 기존 18개 테이블 중 16개의 전체 해시 일치. admin_sessions/rate_windows는 운영 중 각각 1행 증가했다. 이전 작업은 이 테이블들에 쓰지 않았고 그 값을 되돌리지 않았다.
- Quizeey 홈페이지 HTTP 200. security advisor에서 seed 관련 지적 없음. 다른 schema 기존 지적은 수정 범위에서 제외했다.
- 스크린샷과 비공개 검증 자료는 test-results/operations, mock 결과는 test-results/db-consolidation에 있다.

### 남은 작업과 위험
- **원본 비용 종료는 미완료다.** 공식 정책상 Pro 프로젝트는 pause할 수 없고 먼저 Free 조직으로 옮기거나 삭제해야 한다. 초기 중지 계획은 이 정책을 확인한 후 정정했다.
- 연결 Supabase 도구에는 프로젝트 이동/삭제가 없고, 공식 CLI는 Access token not provided를 반환했다. 사용자의 원본 정리 방식과 필요한 대시보드 작업 또는 CLI 로그인을 기다린다. 현재 원본 ACTIVE_HEALTHY이므로 기존 compute 비용이 계속 발생한다.
- Micro 기준 원본 종료 후 월 약 US$10 절감 예상. 실제 compute 등급/부가 비용/월 청구서는 도구에서 확인하지 못했으므로 확정 청구액으로 표현하지 않는다.
- 공유 schema는 독립 프로젝트 보안 경계가 아니다. 기존 기본 조직 공개 접근과 프로젝트 역할/키·관리자·compute·장애·백업은 공유한다.
- 목적지 저장이 시작된 이후 원본이나 예전 Vercel 배포로 단순 rollback하지 않는다. 목적지 쓰기를 잠그고 최신 데이터를 역동기화/검증한 후 환경/권한/배포를 복원한다.
- 원본 삭제는 별도 확인 사항이다. 비용 종료 조건이 남아 goal.md를 유지한다.


## 2026-09-10 비활동 저장 오류 진단 — 운영 migration 적용 대기

- 운영 DB에 비활동 열이 누락되어 있다. 읽기 전용 GET children?select=is_inactive&limit=0이 HTTP 400 / PostgreSQL 42703 (column children.is_inactive does not exist)을 반환했다. 장결 long_absence_manual의 같은 조회는 HTTP 200이다.
- 이전 작업에서 운영에 적용하지 않은 비활동 스키마가 필요하다. 앱 저장 경로는 set_child_inactive RPC를 사용한다. OpenAPI 조회는 401이어서 그 응답으로 RPC 존재 여부를 판정하지 않았다.
- pnpm run test:db: 격리 PostgreSQL에서 전체 migration 적용 및 비활동/장결/RLS 검증 2 files / 3 tests 통과.
- pnpm exec vitest run tests/unit/supabase-store.test.ts: 저장 helper 회귀 25/25 통과. git diff --check 통과.
- 앱 코드, 운영 아이 데이터, 권한 정책, 배포는 변경하지 않았다. 환경에 publishable key만 있고 관리자 DB 연결 또는 Supabase SQL 도구가 없어 운영 migration을 적용할 수 없다.
- 다음 단계: Supabase SQL Editor에서 supabase/migrations/20260909000200_child_inactive.sql 전체를 실행한다. 이 파일은 비활동 열/초등부 제약/전용 저장 함수 및 실행 권한을 추가하며 기존 아이와 출석을 삭제하지 않는다. 이후 앱을 새로고침하고 원래 변경하려던 아이의 비활동 저장과 다시 조회한 상태를 확인한다.
- 운영 적용과 실제 저장 검증이 남아 goal.md를 유지한다.
- 문서 복구: 위 진단 기록을 추가할 때 PowerShell → Node 표준입력 인코딩으로 한글이 물음표로 변환됐다. 해당 기록을 명시적 UTF-8로 다시 저장하고 기존 진행 기록 보존을 검증했다.

## 2026-09-09 초등부 비활동·장결 UI 후속 작업

### 구현과 제품 기준

- 초등부 출석 일별/월간 및 아이들 목록의 장결 체크박스를 인원 행 우측에 정렬했다. 전체 라벨 터치 높이는 44px 이상이다.
- 상세의 `장기결석 (장결)`을 `장기결석`으로 바꾸고 초기화 설명을 제거했다. 옆에 `비활동` 박스와 `출석부에서 제외됩니다.` 설명을 배치했다. 360px에서도 두 박스를 나란히 두고 자연스러운 한글 줄바꿈을 적용했다.
- 비활동 체크/해제는 다른 작성 중인 상세정보와 독립적으로 즉시 저장한다. 저장 실패 시 체크 draft를 유지하고 전용 재시도를 제공한다.
- 비활동 아이는 장결포함 여부와 관계없이 일별/월간 출석부에서 제외한다. 모든 아이가 비활동이면 출석 대상 없음과 아이 목록 보기 링크를 표시한다.
- 아이 목록은 비활동 아이를 포함하고 `비활동` 태그와 함께 가장 아래 정렬한다. 반/이름/장결 필터 결과의 등록 인원에서는 제외한다.
- 통계 도넛은 `활동`/`장결`로 표시하고 클릭 안내를 제거했다. 현재 전체/활동/장결 인원과 장결 명단은 비활동을 제외한다. 기존 주별 출석/큐티 등 과거 통계는 유지한다.
- 별도 `is_inactive` 필드는 기존 삭제/보관 `is_active` 및 장결 상태와 독립적이다. 비활동 중에도 장결 계산은 계속되며 출석 이력을 보존한다. AWANA 기능은 변경하지 않는다.
- 전용 `set_child_inactive` RPC는 기본 조직 초등부 미삭제 아이만 수정하며 SECURITY INVOKER/기존 RLS/AWANA check 제약을 사용한다. 일반 관리 저장은 비활동 필드를 보내지 않는다.
- 아이별 중복 저장을 막고, 그룹 전환/재조회 뒤 늦게 도착한 비활동 응답을 무효화한다. 다른 아이의 저장은 병행할 수 있다.

### 운영 등록일 보완 완료

- 사용자 명시 요청에 따라 기본 조직 초등부 72명 중 등록일 null인 4명만 `2026-01-01`로 저장했다.
- 저장 후 재조회: 대상 4명 모두 일치, 남은 초등부 null 0명, 기존 날짜와 AWANA 등 대상 외 날짜 변경 0명.
- 아이 이름/연락처는 조회하지 않았다. 대상 ID와 기존 null 값의 비공개 복원 자료는 ignored `test-results/operations/registration-backfill-1788985916585.json`에 보존했다.
- 재현 가능한 일회성 SQL은 `20260909000300_elementary_registration_backfill.sql`이다. 이미 보완한 값은 재실행해도 바뀌지 않는다. 이후 새 아이는 기존처럼 등록 시 오늘 날짜를 기본으로 사용한다.

### 검증

- `pnpm run lint`, `pnpm run typecheck`: 최종 코드 통과.
- `pnpm run test`: 12 files / 117 tests 통과. 전용 저장 범위, 오류/재시도, 다른 상세정보 draft 보존, 그룹 왕복 지연 응답 및 아이별 중복 저장 방어를 포함한다.
- `pnpm run test:db`: 2 files / 3 tests 통과. 격리 PostgreSQL에 전체 migration 적용, 기존 장결 회귀, 비활동 독립성·과거 기록 보존·AWANA/타조직/미권한 요청 차단, 등록일 null 보완 범위를 실제 검증했다. 초기 병렬 부하로 initdb timeout 1회 발생해 초기화 대기를 늘린 뒤 최종 통과했고 임시 DB를 종료·정리했다.
- `pnpm exec playwright test tests/e2e/attendance-mock.spec.ts tests/e2e/reports-mock.spec.ts tests/e2e/child-photo-mock.spec.ts tests/e2e/long-absence-mock.spec.ts --output test-results/inactive`: 30/30 통과. 장결/비활동 21개와 기존 회귀 9개, Chromium 모바일/데스크톱/WebKit 모바일 각 10개.
- 360/390/1280px overflow 없음, 체크박스 우측 좌표와 최소 44px 터치 영역, 실패/재시도/새로고침, 목록 하단/등록 인원, 일별/월간 제외, 전원 비활동 빈 상태, 현재 도넛/명단 제외, 과거 출석 보존 및 복귀 저장을 확인했다.
- 최종 360px 상세와 1280px 도넛, 360px 아이 목록/출석 화면을 직접 시각 검토했다. 스크린샷은 `test-results/inactive/`에 있다. 예비 E2E의 라우트 전환 직후 reload 경합은 URL 도착을 기다리도록 보완해 최종 통과했다.
- `pnpm run build`: 최종 production build 통과.
- `git diff --check`: 공백 오류 없음. goal.md의 모든 완료 조건을 실제 검증 결과와 대조한 뒤 종료했다. 검증용 개발 서버와 자식 프로세스, 임시 DB 및 개발 로그를 정리했다.

### 다음 적용 순서

1. 이전 장결 migration이 미적용이면 `20260909000100_child_long_absence.sql`부터 적용한다.
2. `20260909000200_child_inactive.sql`, `20260909000300_elementary_registration_backfill.sql` 순서로 적용한다. 새 비활동 스키마는 아직 운영에 적용하지 않았다. 등록일 4건의 실제 보완은 위와 같이 이미 완료됐다.
3. 앱을 배포하고 기존 브라우저를 새로고침한 뒤 상세 비활동 체크/해제와 명단·인원을 확인한다.

새 환경변수·패키지·외부 서비스는 없다. 앱 배포와 운영 스키마 변경은 이번 코드 작업에서 실행하지 않았다. 적용 순서는 README에도 기록했다.


## 2026-09-09 초등부 장기결석 자동 판정·수동 변경·필터·통계

### 제품 결정

- 등록일 이후 이미 지난 주일에 기록이 없어도 결석 1주로 센다. 8주 연속 결석이면 장결이며 오늘/미래 주일을 미리 결석 처리하지 않는다.
- 출석 기록으로 연속 결석이 초기화되고, 수동 해제도 해당 시점부터 0주로 다시 센다. 두 기준 모두 사용자가 이번 대화에서 확정했다.
- 조직 시간대와 현재 활성 초등부 아이 기준으로 적용한다. 등록일 미입력은 DB 생성일을 사용한다. AWANA는 이번 기능에서 제외한다.

### 구현

- 아이 상세정보에서 장기결석 체크/해제를 즉시 저장한다. 이름·보호자 등 작성 중인 다른 필드를 저장하지 않으며 실패 시 draft와 재시도를 제공한다.
- 출석 일별·월간 명단은 기본 장결 제외, `장결포함` 체크 시 포함한다. 표시 인원과 월간 요약은 동일 필터 명단 기준이다.
- 아이 목록은 기본 전체 활성 아이를 표시하고, `장결` 체크 시 기존 반/이름 필터와 함께 장결만 표시한다. 이름 옆에 장결 배지를 추가했다.
- 통계에 전체 활성 아이/장결 도넛을 추가했다. 장결 영역과 키보드 접근 가능한 인원 버튼은 기존 주별 출석자와 같은 아바타/목록/복사 모달을 연다.
- 새 migration은 수동 결정용 children 3필드, 현재 주수·장결 계산 RPC, 수동 변경 RPC, 출석 전환 trigger를 추가한다. 자동 상태는 조회 시 계산하므로 별도 cron이 필요 없다.
- SQL은 SECURITY INVOKER 및 기존 조직 RLS를 사용한다. AWANA 수동 변경과 다른 조직 접근을 DB에서도 차단한다.
- 초기 로드, 출석/관리 저장 뒤, 탭 복귀와 보이는 화면의 60초 간격에 서버 장결 상태를 조회한다. 조회 오류를 표시하고 늦은 응답이 최신 상태를 덮어쓰지 않도록 보호한다.
- 초기 데이터 조회 실패 시 isReady를 완료로 바꾸지 않고 관리/출석/장결 mutation을 막는다.
- 일반 관리 저장이 과거 출석을 전부 삭제·재삽입하던 경로를 제거했다. 장결 전용 필드도 일반 저장 payload에 포함하지 않는다. 격리 테스트 초기화에만 명시적 출석 교체 옵션을 사용한다.
- 등록일 없는 기존 아이의 일반 정보 수정이 등록일을 오늘로 바꾸어 장결을 초기화하지 않도록 보완했다.
- MVP 설계서, DESIGN.md, README와 테스트 환경변수 설명을 갱신했다.

### 검증

- `pnpm run lint`: 통과.
- `pnpm run typecheck`: 통과.
- `pnpm run test`: 12 files / 101 tests 통과. 전용 저장 범위, 오류/재시도, 조회 실패 쓰기 차단, 응답 경합, 등록일 보존, 도넛 접근성을 포함한다.
- `pnpm run test:db`: 2 files / 2 tests 통과. 격리된 PostgreSQL 18에 모든 migration을 적용하고 7/8주, 등록일 경계, 미기록, 출석/취소, 미래 날짜, 수동 해제, 큐티/메모 독립성, AWANA/다른 조직/RLS를 실제 검증했다. 테스트 DB 종료·정리도 완료했다.
- `pnpm run build`: 최종 production build 통과.
- `.\node_modules\.bin\playwright.cmd test tests/e2e/long-absence-mock.spec.ts`: Chromium mobile/desktop, WebKit mobile 12/12 통과. 일별/월간/아이 필터, 전원 장결 반, 수동 변경 실패/재시도/새로고침, 출석 복귀, 도넛 영역/명단/복사/focus, AWANA 제외 검증.
- `pnpm exec playwright test tests/e2e/attendance-mock.spec.ts tests/e2e/reports-mock.spec.ts tests/e2e/child-photo-mock.spec.ts --output test-results/regression`: 기존 기능 9/9 통과. 총 REST mock 21개 통과.
- `git diff --check`: 공백 오류 없음.
- 초기 E2E의 mock 조직 저장 누락과 화면 전환 선택자 경합은 테스트를 수정해 최종 통과했다. 개발 중 Fast Refresh 경고는 최종 실행 및 production build에 영향을 주지 않았다.
- 360/390px 모바일과 1280px 데스크톱에서 가로 overflow 없음 검증. 360px 출석/상세/도넛과 1280px 명단 모달 스크린샷을 직접 검토했다. 산출물은 `test-results/long-absence-mock-*`에 보존했다.
- 모든 goal.md 완료 조건을 검증하고 진행 기록을 남긴 뒤 goal.md를 삭제했다. 검증용 개발 서버와 임시 PostgreSQL은 종료·정리했다.

### 데이터/배포 영향과 다음 단계

1. 운영 Supabase에 `supabase/migrations/20260909000100_child_long_absence.sql`을 먼저 적용한다.
2. 앱을 배포하고 열려 있는 기존 브라우저를 새로고침한다. 이전 앱에는 관리 저장 시 출석을 다시 쓰는 경로가 남아 있다.
3. 운영 화면에서 상세 장결 해제/복귀 출석/필터/도넛을 확인한다. 코드 작업 중 운영 DB 조회·변경, 초기화 E2E, 배포는 하지 않았다.

- 기존 아이·출석 데이터를 삭제하지 않는 추가 migration이다. 새 런타임 환경변수/외부 서비스/패키지는 없다.
- 현재 패밀리 오픈의 기본 조직 공개 접근 정책은 유지된다. 교사별 인증/권한 도입은 별도 작업이다.
- 자동 판정은 적용 직후 기존 출석 이력으로 계산된다. 따라서 오래된 미기록 아이가 처음부터 장결 목록에 포함될 수 있다.


## 2026-09-06 AWANA 다이아몬드 진행도 hover·탭 안내

### 완료

- 다이아몬드 4개 묶음을 최소 44px 높이의 버튼으로 제공한다. 작은 아이콘을 따로 조준할 필요 없이 전체 영역으로 진행도를 확인한다.
- 마우스 hover 및 키보드 focus로 안내를 열고, 클릭·모바일 탭으로 고정한다. 재탭, 바깥 누르기, Escape 및 focus 이탈로 닫는다.
- 네 다이아몬드 각각의 x/7과 완성·진행 중·대기 상태, 다음 완성까지 필요한 출석 횟수를 표시한다. 28회에는 네 개 모두 완성 문구를 표시한다.
- hover 중 안내 위로 마우스를 이동해도 유지하고, 열린 상태에서 출석 횟수가 갱신되면 안내 내용도 갱신한다.
- portal을 사용해 카드 경계 밖에서도 표시하고 화면 경계 안으로 위치를 보정한다. 스크롤과 창 크기 변경 시 위치를 갱신한다.
- 전체 현황 summary 안에서 클릭·Enter로 안내를 열어도 카드 펼침이 발생하지 않는다. 안내 조회에는 출석 저장 요청이 없다.
- DESIGN.md와 제품 설계서에 상호작용 및 접근성 기준을 반영했다.

### 검증

- pnpm run lint, pnpm run typecheck: 통과.
- pnpm run test: 10 files, 82 tests 통과. 진행도 경계값과 열린 안내 갱신, hover 이동/종료, focus/Enter/Escape, touch 토글/외부 닫기, 여러 아이의 독립 안내 검증.
- pnpm run test:db: 1 file, 1 test 통과.
- pnpm run build: production build 통과.
- pnpm run test:e2e:mock: 사진·통계 6개와 출석 desktop/WebKit 2개 통과. Chromium mobile은 마지막 페이지 평가 중 execution context 교체로 1회 실패했다.
- pnpm exec playwright test tests/e2e/attendance-mock.spec.ts: 키보드 summary 충돌 검사까지 추가한 최종 재실행에서 Chromium mobile/desktop, WebKit mobile 3개 모두 통과. 최종적으로 mock 9개 시나리오를 모두 검증했다.
- E2E에서 hover/focus/탭/재탭/바깥 닫기, 조회 시 mutation 없음, summary가 펼쳐지지 않음, 44px 터치 영역과 360px 팝오버의 화면 내 위치를 확인했다.
- 360px 모바일과 1280px 데스크톱 진행도 팝오버 스크린샷을 직접 확인했다. 산출물: test-results의 attendance-mock 프로젝트별 awana-progress-tooltip*.png.

### 데이터/배포 영향

- 운영 DB, 스키마, 권한, 환경변수, 패키지 변경 없음. 원격 초기화 테스트와 운영 배포는 실행하지 않았다.
- 운영 사이트 반영에는 앱 배포가 필요하다.

## 2026-09-06 AWANA 다이아몬드 4개·7회 규칙과 완성 표시

### 완료

- 공용 출석 다이아몬드를 총 4개, 각 7회 출석으로 변경했다. 7/14/21/28회에서 각각 1/2/3/4개 완성하며 28회 이후에는 4개 완성을 유지한다.
- 출석 1회마다 다음 다이아몬드를 1/7씩 파란색으로 채우고 완성된 다이아몬드에는 진한 파란 체크를 표시한다. 접근성 이름도 n/7 진행과 완성 개수를 제공한다.
- 일별 체크와 전체 현황에 같은 규칙을 적용하고 출석 취소 시 완성 체크와 진행도를 되돌린다. 2026-09-04 시작일 제외 및 날짜 중복 제거 기준은 유지한다.
- 360px에서 카드가 최소 콘텐츠 너비 때문에 잘리는 문제를 grid-cols-1과 이름/다이아몬드 줄바꿈으로 해결했다. 출석·암송 버튼 크기는 유지한다.
- 제품 설계서와 DESIGN.md를 새 규칙에 맞춰 갱신했다.

### 검증

- pnpm run lint, pnpm run typecheck: 통과.
- pnpm run test: 10 files, 77 tests 통과. 0/1/6/7/8/14/21/27/28/35회 표시, 완성 체크, 출석 취소, 같은 날짜 중복 및 시작일 이전 제외 검증.
- pnpm run test:db: 1 file, 1 test 통과.
- pnpm run build: production build 통과.
- pnpm run test:e2e:mock: 최종 Chromium mobile/desktop, WebKit mobile 총 9 tests 통과.
- E2E에서 일별 6→7회 완성, 전체 현황 출석 취소·복원, 시작일 제외, 360/390px 모바일과 실제 1280px 데스크톱을 확인했다. 360px에서는 버튼과 다이아몬드의 실제 bounding box도 화면 안에 있음을 확인했다.
- 모바일 일별·전체 현황과 데스크톱 일별 스크린샷을 직접 확인했다. 이미지 산출물은 test-results의 attendance-mock 프로젝트별 폴더에 저장했다.
- 중간 실행의 모바일 overflow는 수정 후 통과했다. 다른 검사와 병행하던 실행에서 메모·사진 시나리오의 5초 대기시간 초과가 있었고, 단독 최종 실행은 9개 모두 통과했다.

### 데이터/배포 영향

- 운영 데이터, DB 스키마, 권한 정책, 환경변수, 패키지 변경은 없다.
- 운영 DB 초기화 E2E와 배포는 실행하지 않았다. 서비스 반영에는 앱 배포가 필요하다.

## 2026-09-01 초등부 사진으로 AWANA 아이 사진 동기화

### 안전 기준

- 운영 DB에 저장된 이름 문자열이 초등부와 AWANA에 각각 정확히 1행씩 존재할 때만 같은 아이로 간주했다.
- 어느 그룹에서든 같은 이름이 2행 이상이면 동명이인으로 보고 해당 이름 전체를 제외했다.
- 초등부 사진이 null·빈 값이거나 이미지 Data URL이 아니면 AWANA의 기존 사진을 지우지 않고 제외했다.
- PATCH는 기본 조직, `ministry_group = awana`, 대상 ID, 이름, 실행 직전 `updated_at`을 모두 조건으로 걸고 `photo_data_url` 한 필드만 변경했다.

### 운영 데이터 변경

- 변경 전 전체 조회: 초등부 71행, AWANA 53행, 두 그룹 공통 이름 32개를 확인했다.
- `김엘리`는 초등부 2행·AWANA 2행의 동명이인이어서 4행 모두 변경하지 않았다.
- 초등부 사진이 없는 공통 이름 8명(`김도완`, `김선우`, `변시원`, `송리유`, `송지아`, `정시아`, `조샤론`, `조의겸`)은 변경하지 않았다.
- 안전 조건을 충족한 23명의 AWANA `children.photo_data_url`만 초등부 사진으로 갱신했다.
- 23명 중 22명은 기존 AWANA 사진이 비어 있었고, `김태오` 1명은 기존 AWANA 사진을 초등부 사진으로 교체했다.
- 이름, 반, 보호자, 출석, 활성 상태와 다른 테이블은 변경하지 않았다.

### 검증

- 실행 전 dry-run: 갱신 후보 23명, 동명이인 제외 1개 이름, 초등부 사진 없음 제외 8명 확인.
- 제한된 PATCH: 23건 모두 예상한 정확히 1행을 반환했고 대상 ID·이름·그룹·사진 일치를 확인했다.
- 실행 직후 전체 재조회: 23명의 초등부/AWANA 사진 값이 모두 일치하고 대상 외 기존 행의 사진 SHA-256이 변경되지 않았음을 확인했다.
- 독립 후속 dry-run: `alreadyMatchingNames` 23명, `updateCandidates` 0명, 동명이인·사진 없음 제외 목록이 변경 전과 같음을 확인했다.
- `node --check tmp\sync-awana-photos-by-unique-name.mjs`: 통과.

### 데이터/배포 영향

- 운영 Supabase 데이터에 즉시 반영됐다. 앱을 이미 열어 둔 경우 새로고침하면 AWANA 아바타에 반영된다.
- 앱 코드, migration, 환경변수, 패키지와 배포 변경은 없다.
- 실행 중 검증 실패 시 메모리에 보관한 직전 사진으로 자동 롤백하도록 했으며 실제 실행은 롤백 없이 성공했다.

## 2026-08-31 AWANA 2026-09-04 시작일 적용

### 제품 결정

- AWANA 시작일은 2026년 9월 4일로 고정하고, 그 이전 출석 세션은 운영 DB에서 삭제하지 않은 채 화면과 보상 집계에서 제외한다.
- 초등부 날짜·월간 현황은 기존 동작을 유지한다.

### 완료

- 공용 AWANA 시작일 상수와 그룹별 기본 출석 날짜 helper를 추가했다. 현재 날짜의 가장 가까운 금요일이 시작일보다 이르면 2026-09-04를 사용한다.
- AWANA 일별 날짜 입력에 2026-09-04 하한을 적용하고 시작일 전 입력을 시작일로 보정했다.
- AWANA `전체 현황`의 날짜 목록과 아이별 출석·암송 합계에서 2026-08-28을 포함한 시작일 이전 세션을 제외했다.
- AWANA 다이아몬드 진행도 시작일 이후의 서로 다른 `present` 날짜만 계산하도록 조정했다.
- 시작일 전 fixture와 시작일 이후 출석을 함께 둔 단위·mock E2E로 날짜 목록, 합계, 다이아몬드 경계를 검증했다.

### 검증

- `pnpm run typecheck`: 통과
- `pnpm run lint`: 통과
- `pnpm run test`: 10 files, 68 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `pnpm run test:e2e:mock`: Chromium mobile/desktop, WebKit mobile 총 9 tests 통과
- mock E2E에서 AWANA 일별 기본 날짜와 최소 날짜가 2026-09-04이고, 전체 현황에 2026-08-28이 없으며 9월 4일이 표시되는 것을 확인했다.
- 같은 E2E에서 시작일 이후 출석 3회→9월 4일 출석 체크 후 4회·다이아몬드 1개 완성과 390px 모바일 가로 overflow 없음도 확인했다.

### 데이터/배포 영향

- Supabase 스키마, 환경 변수, 패키지와 운영 데이터 변경은 없다. 기존 2026-08-28 row가 있다면 그대로 보존된다.
- UI와 집계 변경 반영을 위해 앱 배포가 필요하다.

## 2026-08-31 최초 로그인 부서 선택과 AWANA 다이아몬드 3개

### 제품 결정

- 최초 선생님 로그인 모달에서 `초등부`/`AWANA` 부서를 먼저 선택하고 해당 그룹의 활성 선생님을 선택한다. 모달의 부서 선택은 상단 전역 그룹 선택과 같은 상태를 사용한다.
- AWANA 출석 다이아몬드는 모바일 가독성을 위해 20px 크기 3개로 표시한다. 출석 1회당 다음 다이아몬드 1/4, 4회당 1개 완성 규칙은 유지하고 12회에서 3개 완성 상태로 고정한다.

### 완료

- 로그인 모달에 최소 44px 높이의 부서 선택기를 추가하고 현재 선택 상태를 `aria-pressed`와 색상으로 구분했다.
- 모달에서 부서를 바꾸면 선택 그룹 store와 활성 선생님 목록을 다시 불러오며, 로딩·선생님 없음 상태에서도 로그인 흐름이 유지되도록 했다.
- 그룹별 마지막 로그인 교사 캐시와 비밀번호 없는 기존 로그인 흐름을 유지했다.
- AWANA 일별 체크와 전체 현황의 공용 다이아몬드 컴포넌트를 3개·20px·12회 상한으로 조정했다.
- 다이아몬드 컴포넌트·통계 단위 테스트와 최초 로그인 그룹 전환 mock E2E를 갱신했다.

### 검증

- `pnpm run typecheck`: 통과
- `pnpm run lint`: 통과
- `pnpm run test`: 10 files, 67 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `pnpm run test:e2e:mock`: Chromium mobile/desktop, WebKit mobile 총 9 tests 통과
- mock E2E에서 최초 로그인 모달의 초등부→AWANA 선생님 목록 교체, 모달 유지, 초등부 복귀 로그인과 390px 모바일 가로 overflow 없음을 확인했다.

### 데이터/배포 영향

- Supabase 스키마, 환경 변수, 패키지와 운영 데이터 변경은 없다.
- UI 변경 반영을 위해 앱 배포가 필요하다.

## 2026-08-31 AWANA 원아 등록, 금요일 출석, 다이아몬드 진행

### 제품 결정

- AWANA 일별 출석 기본 날짜는 가장 가까운 금요일로 설정하고, 초등부는 기존 가장 가까운 일요일을 유지한다.
- AWANA에서는 출석 아이 한 줄 메모, 이번 주 메모, 통계 통합 메모를 표시하지 않는다. 기존 메모 데이터와 초등부 메모 기능은 보존한다.
- 서로 다른 날짜의 출석 1회마다 아이 이름 옆 다음 다이아몬드를 1/4씩 Sky Blue로 채운다. 4회에 1개가 완성되고 16회 이상은 4개 완성 상태로 유지하며, 현재 편집 중인 날짜의 상태도 즉시 반영한다.

### 운영 데이터 등록

- 쓰기 전 조회에서 요청 명단 48명, 대상 반 9개 유일성, 명단 내부 중복 없음, 기존 반·이름 충돌 0명을 확인했다.
- 운영 Supabase 기본 조직의 AWANA `children`에 `child-awana-20260831-001`~`child-awana-20260831-048` 48명만 추가했다.
- 반별 등록 결과: 스팍스-이근엽 5명, 스팍스-김민소 5명, 스팍스-백선희 4명, 스팍스-나준호 4명, 티앤티 5개 반 각 6명이다.
- 기존 `스팍스 - 유미미` 5명을 유지해 AWANA 활성 아이 총원은 53명이다.
- 제공되지 않은 생년월일·보호자·연락처·특이사항은 생성하지 않았고, `child_parents`와 기존 출석 데이터는 변경하지 않았다.

### 완료

- 사역 그룹별 출석 날짜 상태를 분리하고 AWANA는 금요일, 초등부는 일요일로 초기화했다.
- AWANA 주간 통계의 최근 4주와 전체 52주도 금요일 버킷을 사용하도록 일반화했다.
- AWANA 일별 카드의 아이 메모·이번 주 메모와 통계 통합 메모를 조건부로 숨겼다.
- 일별 체크와 AWANA 전체 현황에 4개 출석 다이아몬드를 추가하고, 각 다이아몬드가 4회 출석으로 1/4씩 채워지도록 했다. 접근성 이름에는 출석 횟수·완성 개수·현재 분기 진행을 제공한다.
- 날짜별 출석 진행 계산에 현재 화면의 출석 토글을 합쳐 저장 응답을 기다리는 동안에도 즉시 채움 상태가 보이게 했다.

### 검증

- 등록 후 별도 원격 재조회: 명단 48명의 반·성별·활성 상태가 모두 정확하고 ID 001~048이 모두 존재함을 확인했다.
- 등록 후 원격 총원/반별 재조회: AWANA 활성 53명, 기존 반 5명과 대상 반별 5·5·4·4·6·6·6·6·6명 확인.
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm run test`: 10 files, 67 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `pnpm run test:e2e:mock`: Chromium mobile/desktop, WebKit mobile 총 9 tests 통과
- mock E2E에서 AWANA 기본 금요일, 출석 3회 첫 다이아몬드 3/4→출석 4회 다이아몬드 1개 완성, 출석·통계 메모 미표시, 390px 모바일 가로 overflow 없음과 초등부 메모 회귀를 확인했다.

### 데이터/배포 영향

- 원아 48명 등록은 운영 데이터에 즉시 반영됐다. 앱 UI 변경은 배포 후 적용되며 새 migration·환경변수·패키지는 없다.
- 등록 롤백이 필요하면 이번 작업의 결정적 ID 범위 `child-awana-20260831-001`~`048`만 대상으로 삼을 수 있다.

## 2026-08-31 AWANA 홈 반 등록 순서 정리

### 제품 결정

- AWANA 홈 화면의 반은 이름 접두어 기준으로 `커비스 → 스팍스 → 티앤티` 묶음 순서로 표시한다.
- 같은 묶음 안에서는 기존 등록 상대 순서를 유지한다.

### 완료

- 운영 Supabase 기본 조직의 AWANA `classes.sort_order`만 조정했다.
- `커비스 - 김영혜`, `커비스 - 이은정`을 0~1번으로, `스팍스 - 유미미`를 2번으로 옮겼다.
- 나머지 스팍스와 티앤티 반은 기존 상대 순서와 3~11번 값을 유지했다.
- 반 이름, 담임, 아이 배정, 출석 데이터와 초등부 반 순서는 변경하지 않았다.

### 검증

- 변경 전 원격 조회: AWANA 첫 순서가 `스팍스 - 유미미`, 이후 커비스 2개로 섞여 있음을 확인했다.
- `organization_id + ministry_group + id + 기존 sort_order`로 제한한 PATCH: 대상 3행만 각각 1행 갱신됨을 확인했다.
- 변경 후 원격 전체 조회: AWANA 12개 반이 `커비스 2개 → 스팍스 5개 → 티앤티 5개`, `sort_order` 0~11로 중복 없이 연속됨을 확인했다.
- 초등부 1~6학년의 ID와 `sort_order` 0~5가 변경 전과 같음을 확인했다.
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm test`: 9 files, 62 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `pnpm run test:e2e:mock`: 직접 기동한 로컬 서버를 재사용해 Chromium mobile/desktop, WebKit mobile 총 9 tests 통과

### 데이터/배포 영향

- 운영 데이터에 즉시 반영했으며 코드, migration, 환경변수 변경은 없다.
- 이미 열려 있는 앱은 새로고침하면 변경된 홈 반 순서를 불러온다.

## 2026-08-31 초등부/AWANA 그룹 분리

### 제품 결정

- 기존 정규화 row는 `20260831000100_ministry_groups.sql` 적용 시 모두 `elementary`로 유지한다.
- 모든 업무 테이블은 `ministry_group`으로 분리하고, 클라이언트의 모든 읽기·쓰기·삭제 요청은 `organization_id + ministry_group` 범위를 사용한다.
- `attendance_records.qt_completed`는 초등부에서는 큐티, AWANA에서는 암송 완료 boolean으로 해석한다.
- AWANA 출석의 두 번째 보기는 월 선택 없이 저장된 모든 날짜를 최신순으로 보여주는 `전체 현황`이다.

### 완료

- 모든 화면 상단 Seed 타이틀 옆에 44px 이상 `초등부`/`AWANA` 토글을 추가하고 선택을 새로고침 뒤에도 유지한다.
- 대시보드, 아이, 선생님, 반, 출석, 메모, 통계, 설정 store를 선택 그룹별로 다시 로드하고 저장하도록 분리했다.
- 교사 로그인 선택도 그룹별 localStorage 키로 분리하고 기존 초등부 캐시를 호환한다.
- 그룹 컬럼, 기존 row 초등부 backfill, 그룹별 출석 날짜 unique, 그룹 일치 복합 FK/index를 포함한 migration과 generated type을 추가했다.
- 초등부는 큐티·월간 현황을 유지하고, AWANA는 암송·전체 현황을 제공한다.
- AWANA 통계에서 월별 생일자 카드를 숨기고 활동 통계 문구를 암송으로 변경했다.
- 초등부 월별 큐티와 생일 통계의 최근 창을 현재 월 이전 1개월부터 이후 2개월까지 총 4개월로 변경했다.
- 그룹 전환 중 이전 요청 응답이 새 그룹 store를 덮어쓰지 않도록 요청 그룹과 현재 그룹을 비교한다.
- README와 MVP 설계서, 저장소·통계·DB·mock E2E 테스트를 실제 구현에 맞게 갱신했다.

### 검증

- `pnpm run typecheck`: 통과
- `pnpm run lint`: 통과
- `pnpm test`: 9 files, 62 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `pnpm run test:e2e:mock`: Chromium mobile/desktop, WebKit mobile 총 9 tests 통과
- `git diff --check`: 오류 없음(LF/CRLF 안내만 출력)

### 다음 단계

- 운영 Supabase에 `20260831000100_ministry_groups.sql`을 앱 배포 전에 적용해야 한다.
- 이번 작업은 운영 DB를 변경하지 않았으며 원격 초기화 E2E도 실행하지 않았다.

## 2026-07-19 월간 출석 확인, 아이별 날짜 메모, 통계 상세 정리

### 제품 기준
- 월간 현황은 선택 월의 모든 주일을 보여주고, 현재 선택 반에 소속된 활성 아이 기준으로 출석·큐티 횟수를 계산한다.
- 현재 DB에는 반 이동 당시의 반 snapshot이 없으므로 과거 소속 반 기준 집계는 이번 범위에서 제공하지 않는다.
- 아이별 날짜 메모는 100자 이하 최신값 하나만 유지하며, 댓글형 `이번 주 메모`와 별도로 저장한다.

### 완료
- `/attendance`에 `일별 체크`/`월간 현황` 전환과 월 선택을 추가했다.
- 전체 반에서 월간 현황으로 진입할 때 로그인 선생님의 담임 반이 있으면 해당 반을 우선 선택한다.
- 선택 월의 모든 주일을 2열 요약으로 표시하고 기록이 전혀 없는 날짜는 `기록 없음`으로 구분했다. 날짜를 누르면 해당 일별 체크로 이동한다.
- 아이별 월간 카드에 출석 횟수와 큐티 횟수를 표시하고, 펼친 날짜별 출석·큐티 버튼으로 과거 기록을 즉시 수정할 수 있게 했다.
- 일별 아이 카드에 한 줄 메모와 독립 저장/실패/재시도 상태를 추가했다. 입력 실패 시 내용을 유지한다.
- `attendance_records.note` 컬럼과 100자 DB 제약을 추가하는 `20260719000100_attendance_record_notes.sql` migration 및 generated type을 추가했다.
- 아이 메모는 note-only upsert, 출석·큐티는 해당 두 열만 upsert하도록 분리해 동시 요청이 서로의 최신값을 덮어쓰지 않게 했다.
- 통계 상세의 아바타 모드에서 사각 카드 래퍼를 제거하고 원형 아바타만 표시했다.
- 큐티 완료자 상세의 `총 N회 완료` 요약 문구를 제거하고 목록/복사의 아이별 완료 횟수는 유지했다.

### 검증
- 전체 ESLint: 통과
- `tsc --noEmit`: 통과
- 전체 단위/컴포넌트 테스트: 9 files, 60 tests 통과
- 출석 월간 계산·Supabase 저장 helper 집중 테스트: 2 files, 30 tests 통과
- DB migration 테스트: 1 file, 1 test 통과
- 통계 컴포넌트 테스트: 1 file, 4 tests 통과
- production build: 통과
- REST mock E2E: Chromium mobile/desktop, WebKit mobile에서 출석·통계 6 tests 통과
- E2E에서 아이 메모 note-only 요청, 첫 실패 후 입력 유지·재시도, 월간 과거 날짜 수정, 일별 이동, 390px 가로 overflow 없음, 통계 아바타 사각 카드 부재를 확인했다.

### 데이터/배포 영향과 사용자 작업
- 앱 배포 전에 `supabase/migrations/20260719000100_attendance_record_notes.sql`을 운영 Supabase에 먼저 적용해야 한다. Codex는 migration 파일만 만들었으며 운영 DB에는 적용하지 않았다.
- 새 환경변수와 외부 패키지는 없다.
- 운영 반영에는 앱 재배포가 필요하다.

### 남은 위험
- 월간 집계는 현재 반 소속 기준이다. 반 이동 당시 반을 기준으로 보려면 `attendance_records.class_id` snapshot과 기존 데이터 backfill 정책을 별도 설계해야 한다.
- 현재 공개 anon DB와 localStorage 선생님 로그인 구조의 권한 한계는 유지된다. 실제 반별 접근 제한은 Supabase Auth/RLS 전환이 필요하다.

## 2026-07-15 아이 사진 즉시 저장과 전 화면 모바일 UX 감사

### 제품 기준
- 기존 아이의 새 사진은 촬영 또는 앨범 선택 후 이미지 처리가 끝나면 사진 한 필드만 즉시 저장한다. 모달의 이름·보호자·반 등 다른 미저장 입력은 자동 저장하지 않는다.
- 신규 아이는 DB 식별자가 없으므로 기존 전체 등록 시 사진을 함께 저장하고, 기존 사진 삭제와 선생님 사진도 기존 폼 저장 흐름을 유지한다.
- 사진 저장 중에는 중복 선택과 폼 제출을 막지만, 네트워크가 오래 걸려도 모달 닫기·취소·Escape는 허용한다.

### 완료
- `children.photo_data_url`만 `organization_id + child id`로 제한해 PATCH하는 사진 전용 Supabase 저장 helper와 store action을 추가했다.
- PATCH 응답에서 실제 갱신 행을 확인해 대상 없음/RLS 차단으로 0행이 갱신된 경우 거짓 성공을 표시하지 않게 했다.
- `/children`, `/attendance`, `/reports`에서 여는 기존 아이 상세 모달에 사진 자동 저장을 연결했다.
- 이미지 처리 후 미리보기를 즉시 갱신하고 `사진 저장 중`, `사진만 바로 저장됨`, 실패 안내와 `사진 다시 저장` 상태를 모달 안에 표시한다.
- 실패 시 선택 사진과 다른 폼 입력을 유지하며 DB 원문 오류는 화면에 노출하지 않는다. 성공한 경우에만 전역 store의 해당 아이 사진만 갱신한다.
- 신규 아이 사진, 기존 사진 삭제, 선생님 사진은 기존 폼 저장 흐름을 유지하도록 분리했다.
- 아이 상세 모달에 초기 focus, focus trap, Escape, 호출 요소 focus 복원과 모바일 safe-area 하단 여백을 추가했다.
- 하단 탭, 홈의 반 선택, 출석 빈 상태의 아이 추가 링크를 Next.js `Link`로 바꿔 전체 문서 재로딩과 store 재조회 비용을 줄였다.
- 모바일 날짜 input을 16px로 보정하고, 큐티 선택 상태의 글자 대비를 어두운 색으로 높였다.
- 출석 상세 버튼, 저장 실패 재시도, 메모 페이지 버튼을 44px 이상으로 키웠다.
- 출석·아이·선생님·반 목록이 초기 로딩과 실제 빈 상태를 구분하도록 보강했다.
- 원격 DB를 초기화하는 `app-shell` E2E는 `E2E_ALLOW_REMOTE_RESET=1` 없이는 skip하고, 운영 데이터에 접근하지 않는 `test:e2e:mock` 명령을 추가했다.

### 검증
- `tsc --noEmit`: 통과
- 전체 ESLint: 통과
- 전체 단위/컴포넌트 테스트: 9 files, 58 tests 통과
- DB migration 테스트: 1 file, 1 test 통과
- production build: 통과
- `tests/e2e/child-photo-mock.spec.ts`: Chromium mobile, Chromium desktop, WebKit mobile 3 tests 통과
- `tests/e2e/attendance-mock.spec.ts --project=webkit-mobile`: 1 test 통과
- `tests/e2e/reports-mock.spec.ts`: Chromium mobile, WebKit mobile 2 tests 통과
- 전체 `playwright test`: REST mock 9 tests 통과, 원격 초기화 `app-shell` 9 tests 안전하게 skip
- mock E2E에서 사진 단독 PATCH body·조직/아이 필터, 첫 실패 후 draft 유지·재시도, 다른 테이블 mutation 0건, 44px 터치 높이, 390px 가로 overflow 없음 확인

### 데이터/배포 영향
- DB migration, 환경변수, 외부 패키지 변경은 없다.
- 운영 반영에는 앱 재배포가 필요하다.
- 실제 운영 Supabase 데이터는 읽거나 수정하지 않았다.

### 남은 확인과 다음 우선순위
- 실제 iPhone Safari/홈 화면 앱의 카메라 확인 화면은 데스크톱 WebKit으로 완전히 재현할 수 없다. 배포 후 기존 아이에서 `사진 찍기 → 사용/확인 → 사진만 바로 저장됨 → 새로고침 유지`를 실제 기기로 확인해야 한다.
- 다른 브라우저의 오래된 전체 store 저장이 새 사진을 덮어쓸 수 있는 last-write-wins 위험과 공개 anon RLS의 권한 한계는 남아 있다.
- 전 화면 감사의 다음 최우선 작업은 아이·선생님·반 일반 저장을 실제 원격 결과까지 기다리는 async 저장/실패 재시도 흐름으로 바꾸는 것이다. 현재 일반 관리 저장은 fire-and-forget 전체 store 저장이라 원격 실패가 모달 닫힘 뒤 숨겨질 수 있다.
- 후속 UX 묶음은 선생님/반/로그인 모달 focus trap 통일, 현재 선생님 전환 UI, 로드 실패 재시도, 실제 브랜드 폰트 로딩 순이다.

## 2026-07-12 사진 큰보기, 최근/전체 통계, 관리자 메모 확인

### 제품 기준
- 출석 화면은 초록색 반 선택 select만 유지하고 별도 `현재 선택 반` 영역은 표시하지 않는다.
- 각 통계 카드는 독립적으로 `최근/전체`를 전환한다. 최근은 출석 최근 4주와 큐티·생일 최근 4개월, 전체는 2026년 7월~2027년 6월 고정 범위다.
- 전체 출석은 기간 안의 52개 일요일, 큐티·생일은 12개월을 라인그래프로 표시하며 전체 그래프에서는 상세 모달을 열지 않는다.
- 월 큐티 완료자는 해당 월 큐티 기록이 3회 이상인 활성 아이로 정의한다.
- 통계 비밀 메모 본문은 관리자만 보고, 메모 확인 상태는 모든 관리자가 공유하는 체크 상태로 저장한다.

### 완료
- `/attendance`에서 별도 `현재 선택 반` 배지를 제거하고 초록색 select 강조는 유지했다. 전체 반에서 하단 메모를 숨기는 기존 동작도 유지했다.
- 아이·선생님 상세의 공통 사진 UI에서 `사진`, `현재 사진 미리보기`, `등록된 사진 없음`과 바깥 삭제 버튼을 제거했다.
- 저장된 사진을 누르면 body portal 큰보기가 열리고, 큰보기 안에서 사진 삭제·닫기를 할 수 있게 했다. 큰보기 focus trap·Escape·부모 모달 비활성화·닫은 뒤 focus 복원도 적용했다.
- 통계의 설명 문구를 줄이고 각 카드에 독립 `최근/전체` 토글을 추가했다.
  - 최근: 4개 클릭형 막대그래프
  - 전체: 2026-07~2027-06 비클릭 SVG 라인그래프
- 통계 상세 아바타 보기에는 사진/기본 아바타만 표시하고 목록 보기에는 이름과 세부 정보를 유지했다.
- 월 큐티 완료자 집계를 3회 이상으로 변경하고, 원시 월별 상세 helper와 대시보드의 기존 1회 기준은 회귀를 피하도록 유지했다.
- 월별 생일 카드에 생일 미입력 활성 아이 수·목록을 추가하고 목록에서 아이 상세 수정 모달을 열 수 있게 했다.
- 통계 통합 메모의 비밀 본문은 관리자만 보도록 분리했다.
- 관리자용 메모 확인 체크와 미확인 개수를 추가했다. 확인/해제는 `organization_id + memo id`로 제한된 별도 PATCH를 사용한다.
- `attendance_memos`에 `acknowledged_at`, `acknowledged_by_teacher_id`와 미확인 partial index를 추가하는 `20260712000100_attendance_memo_acknowledgements.sql` migration 및 generated type을 추가했다.
- 전체 store 메모 upsert에는 확인 필드를 넣지 않아 오래된 브라우저 상태가 최신 확인 상태를 덮어쓰지 않게 했다.

### 검증
- `tsc --noEmit`: 통과
- 전체 ESLint: 통과
- 전체 단위/컴포넌트 테스트: 8 files, 50 tests 통과
- DB migration 테스트: 1 file, 1 test 통과
- production build: 통과
- `tests/e2e/attendance-mock.spec.ts --project=webkit-mobile`: 1 test 통과
- `tests/e2e/reports-mock.spec.ts --project=chromium-mobile`: 1 test 통과
- `tests/e2e/reports-mock.spec.ts --project=webkit-mobile`: 1 test 통과
- `git diff --check`: 통과

### 데이터/배포 영향과 사용자 작업
- 앱 배포 전에 `supabase/migrations/20260712000100_attendance_memo_acknowledgements.sql`을 운영 Supabase에 먼저 적용해야 한다. Codex는 현재 작업공간의 migration 파일만 만들었으며 운영 DB에는 직접 적용하지 않았다.
- migration 전에 새 클라이언트를 배포하면 메모 목록은 읽을 수 있어도 관리자 확인 저장 PATCH가 실패한다.
- 실제 iPhone Safari/홈 화면 앱의 카메라 호출은 데스크톱 WebKit으로 완전히 재현할 수 없다. 배포 후 아이·선생님 각각 `사진 찍기 → 미리보기 → 저장 → 새로고침 유지`를 실제 기기에서 확인해야 한다.
- 현재 공개 anon DB와 localStorage 선생님 로그인 구조에서는 비밀 본문과 관리자 확인 권한이 서버/RLS로 완전히 강제되지 않는다. 실제 보안 경계는 Supabase Auth/RLS 전환 작업이 필요하다.

## 2026-07-11 출석 반 강조, iPhone 사진 촬영, 통계 그래프·통합 메모 개편

### 제품 기준
- 필터 없는 통계의 주간 범위는 현재 예배 주를 포함한 최근 8개 일요일로 정했고, 기록이 없는 주도 0명으로 표시한다.
- 월별 통계는 현재 연도 1~12월을 표시한다.
- 큐티 막대 값은 해당 월에 한 번 이상 완료한 활성 아동의 중복 제거 인원이며, 상세에는 아동별 완료 횟수와 월 총 완료 횟수를 함께 표시한다.
- 통합 메모는 전체 이력을 최신 작성순으로 5개씩 표시하고 기존 비밀 메모 UI 가림 규칙을 유지한다.

### 완료
- `/attendance`의 반 select를 초록 테두리·연한 초록 배경으로 강조하고, 바로 아래에 `현재 선택 반` 배지를 추가했다.
- 전체 반 선택에서는 출석 명단만 유지하고 하단의 메모 작성·목록 섹션을 숨겼다.
- 출석 메모 draft를 날짜·반별 map으로 보관해 여러 반에서 작성 중인 내용이 서로 따라가거나 유실되지 않게 했다.
- 아이·선생님 사진 입력을 공통 `ProfilePhotoPicker`로 묶고 `사진 찍기`와 `앨범에서 선택`을 분리했다.
  - `사진 찍기`는 실제 native file input에 `accept="image/*"`, `capture="environment"`를 사용한다.
  - `display:none` input의 programmatic click을 제거하고, label 안의 투명 input을 사용자가 직접 누르는 구조로 바꿨다.
  - MIME이 비어 있거나 HEIC/HEIF인 사진은 크기와 관계없이 브라우저 디코딩 후 JPEG 변환을 거친다.
  - object URL은 canvas 처리가 끝난 뒤 해제하고, 디코딩 실패·160KB 축소 실패는 picker 안에서 안내한다.
  - 이미지 디코딩 이벤트가 멈추면 15초 후 timeout 오류로 해제해 저장 버튼이 계속 잠기지 않게 했다.
- `/reports`의 주간 기준일·생일/큐티 월 필터와 숫자 카드 3개를 제거하고 다음 클릭형 막대그래프로 교체했다.
  - 최근 8주 출석자 수
  - 현재 연도 1~12월 큐티 완료 아동 수
  - 1~12월 생일자 수
- 막대를 누르면 해당 아동의 아바타 grid 모달이 열리고, 아바타/목록 보기 토글과 명단 복사를 사용할 수 있게 했다.
- 통계 상세 모달에 focus trap, 닫은 뒤 원래 막대로 focus 복원, Escape 닫기, 44px 이상 보기 토글과 iPhone safe-area 하단 여백을 적용했다.
- 통계에 모든 반 선생님 메모를 최신순으로 모아 표시하고 5개씩 페이지 처리했다. 비밀 메모는 작성자·관리자 외에는 본문 대신 비밀 처리 문구를 표시한다.
- 아이·반·선생님 전체 저장이 `attendance_memos`를 전량 삭제하지 않고 현재 store 메모만 ID 기준 upsert하도록 바꿔, 다른 교사가 동시에 추가한 메모를 보존했다.
- 사진 input 추가로 DOM 순서가 바뀌어도 깨지지 않도록 기존 원격 E2E의 아이 입력 선택자를 접근성 label 기준으로 보강했다.
- `README.md`와 `docs/MVP_DESIGN_SPEC.md`를 새 동작 기준으로 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 8 files, 43 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `.\node_modules\.bin\playwright.cmd test tests/e2e/attendance-mock.spec.ts --project=webkit-mobile`: 반 강조·전체 반 메모 숨김을 포함한 REST mock 1 test 통과. 이후 반별 복수 draft 보존 assertion을 추가했으며 현재 파일 재실행은 아래 권한 제한으로 남아 있다.
- `git diff --check`: 통과
- 통계 REST mock E2E와 최종 확장한 attendance mock E2E는 테스트를 추가했으나 sandbox에서 Next dev server 시작이 `Access is denied`로 실패했고, 권한 재요청은 현재 사용량 한도로 거절되어 최종 파일 상태로 재실행하지 못했다.

### 데이터/배포 영향
- DB migration, 외부 패키지, 환경변수 변경은 없다.
- 운영 반영에는 재배포가 필요하다.

- 전체 store 저장의 메모 동작은 전량 교체에서 ID upsert로 바뀌며 기존 메모를 삭제하지 않는다.

### 남은 확인과 위험
- 실제 iPhone Safari/홈 화면 앱의 카메라는 데스크톱 WebKit으로 재현할 수 없다. 배포 후 아이·선생님 각각 `사진 찍기 → 미리보기 → 저장 → 새로고침 유지`를 실제 기기에서 확인해야 한다.
- 구형 iOS가 HEIC 웹 디코딩을 지원하지 않으면 picker에 JPG/PNG 재선택 안내가 표시된다.
- `tests/e2e/reports-mock.spec.ts`와 최종 `tests/e2e/attendance-mock.spec.ts`는 권한/사용량 제한이 풀린 뒤 WebKit mobile에서 실행하고, reports는 Chromium desktop도 확인해야 한다.
- 비밀 메모는 현재도 공개 anon DB 응답을 UI에서 가리는 수준이다. 실제 비밀 보장은 Supabase Auth/RLS 또는 서버 권한 경계를 정하는 별도 작업이 필요하다.
- 위 두 검증이 남아 있어 루트 `goal.md`를 유지한다.

## 2026-07-04 선생님/반 UX와 초기 로딩 성능 개선

### 완료
- 선생님이 조회되는 주요 목록과 선택 UI를 가나다순으로 정렬했다.
  - 선생님 로그인 선택 목록
  - `/teachers` 등록된 선생님 목록
  - `/settings` 반 등록/수정의 담임 선생님 선택 목록
- `/settings`의 등록된 반 카드에서 별도 `수정` 버튼을 제거하고, 반 카드 전체 클릭으로 상세/수정 모달을 열도록 변경했다.
- 선생님 로그인 모달의 비밀번호 입력은 비활성화하고, 선생님 선택 후 바로 로그인되도록 변경했다.
- 성능 조사 결과, 서버 하드웨어보다 앱 구조와 사진 전송량이 더 직접적인 병목으로 판단했다.
  - 기존 구조는 전역 로그인 provider와 각 페이지가 `useFamilyOpenStore()`를 따로 실행해 같은 화면에서 Supabase 전체 데이터를 중복 로드했다.
  - `FamilyOpenStoreProvider`를 추가해 Supabase store를 앱에서 한 번만 로드하고, 로그인 모달과 각 화면이 같은 context를 공유하도록 바꿨다.
  - 사진은 Data URL로 DB에 저장되므로 아이/선생님 사진이 많아질수록 초기 응답이 커진다. 새로 저장되는 프로필 사진 한도를 500KB에서 160KB로 낮췄고, 선생님 목록 사진에도 lazy loading/async decoding을 적용했다.
- `docs/MVP_DESIGN_SPEC.md`와 `README.md`를 비밀번호 없는 로그인, 단일 store provider, 가나다순 선생님 목록, 160KB 사진 한도 기준으로 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 5 files, 25 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\playwright.cmd test tests/e2e/attendance-mock.spec.ts --project=webkit-mobile`: 1 test 통과. sandbox에서 Next dev server 시작이 `Access is denied`로 실패해 권한 상승 후 forward-slash 경로로 재실행했다.
- `pnpm run build`: 통과

### 데이터/배포 영향
- DB migration과 환경변수 변경은 없다.
- 운영 반영에는 재배포가 필요하다.
- 기존 DB에 이미 저장된 큰 Data URL 사진은 자동으로 작아지지 않는다. 기존 사진까지 줄이려면 운영 데이터 변환 작업 또는 사진 Storage 이전을 별도 승인 후 진행해야 한다.

### 남은 위험
- 전체 `tests/e2e/app-shell.spec.ts`는 원격 Supabase 상태를 초기화할 수 있어 실행하지 않았다.
- 현재 선생님 로그인은 편의용 선택 UI이며, 비밀번호 제거 후에도 서버/RLS 보안 경계는 아니다. 공개 운영 전에는 Supabase Auth/RLS 또는 공유 코드 기반 권한 전환이 필요하다.

## 2026-07-02 원본 명단 기반 2~6학년 보호자 정보 복원

### 완료
- 사용자가 제공한 원본 명단 52행을 운영 Supabase의 기존 아이와 `이름 + 반` 기준으로 매칭했다.
- dry-run 결과:
  - 원본 행: 52건
  - 기존 아이 매칭: 52건
  - 누락 반/아이/중복 매칭: 0건
  - 보호자 후보: 82건
  - 대상 아이에 기존 보호자 row: 0건
- 복원 실행 결과:
  - `children` 상세정보 upsert: 52건
  - `child_parents` 보호자 row insert: 82건
  - 아이 필드 검증 불일치: 0건
  - 보호자 검증 누락: 0건
- 최종 SELECT 검증:
  - 전체 `child_parents`: 94건
  - 이번 원본 명단에서 복원한 `parent-roster-*`: 82건
  - 전체 아이 63명 중 생년월일 전체 blank 처리 아이: 7명

### 보정 규칙
- 생년월일이 비어 있거나 `00` 월/일처럼 실제 날짜가 아니면 `birth_date`, `birth_year`, `birth_month`, `birth_day`를 모두 비웠다.
- 등록일이 `YYYY.MM` 또는 `YYYY.MM.` 형식이면 해당 월 1일로 저장했다. 이번 명단에서는 41건이 해당한다.
- 등록일 `2011/2002`는 유효한 날짜로 해석하지 않고 비웠다.

### 롤백 참고
- 이번 복원 보호자 row id는 `parent-roster-{child_id}-{mother|father}` 패턴이다.
- 필요 시 별도 승인 후 이번 대상 52명 child id 범위의 `parent-roster-*` row를 삭제할 수 있다.
- 아이 상세정보는 원본 명단 기준으로 덮어썼으므로 롤백하려면 복원 전 백업 또는 이전 DB snapshot이 필요하다.

### 남은 위험
- 재발 방지 코드 수정 전에는 원격 E2E 실행과 아이/선생님/반 전체 저장 계열 작업을 피해야 한다.

## 2026-07-02 legacy 부모 연락처 11건 우선 복원

### 완료
- 사용자가 승인한 범위대로 `family_open_app_state` legacy JSON 백업의 부모 연락처 11건을 운영 Supabase `child_parents`에 우선 복원했다.
- 복원 전 dry-run 결과:
  - 현재 `child_parents`: 1건
  - legacy 후보: 11건
  - 현재 row와 정확히 같은 연락처 중복: 0건
  - id 충돌: 0건
  - 삽입 대상: 11건
- 복원 실행 결과:
  - 삽입: 11건
  - 복원 후 `child_parents`: 12건
  - legacy 연락처 존재 검증: 11/11건
- 기존에 남아 있던 1건은 삭제하지 않고 보존했다. 그래서 총 row 수는 11건이 아니라 12건이다.

### 롤백 참고
- 이번 복원으로 삽입된 parent id:
  - `parent-0b3583b8-8fdc-4633-afca-251421dbd3ca`
  - `parent-35824766-b390-4818-a2c1-32861dc49947`
  - `parent-5b532a24-2b8b-4ac5-85bf-9d146a05ee50`
  - `parent-683cf1bd-89b7-4df8-b17c-028a5398a25e`
  - `parent-84da34d5-f569-4cc1-9f5b-e2d2001e0dc3`
  - `parent-85b04901-257c-4daf-86b8-8b27e0610b58`
  - `parent-8be71ef0-0914-41ac-a24a-9b84cbcafbc2`
  - `parent-9584e5fc-dc00-4fb0-a1c9-a583c73dd3d1`
  - `parent-bd06a015-054f-4eca-ae74-b028b7dbaba9`
  - `parent-c08980eb-42ed-44d3-92fe-fd8c9881373e`
  - `parent-f41fe022-2b73-4a7d-9a7b-e23a0b550143`

### 남은 위험
- 2026-06-27에 등록된 보호자 82건 전체 복구에는 Supabase 백업/PITR 또는 원본 명단 파일이 필요하다.
- 재발 방지 코드 수정 전에는 원격 E2E 실행과 아이/선생님/반 전체 저장 계열 작업을 피해야 한다.

## 2026-07-02 부모님 정보 손실 조사

### 확인
- 운영 Supabase를 읽기 전용으로 조회했다. `children` 63명 중 `child_parents`는 1건만 남아 있고, 그 1건도 2026-07-02 17:25:40 UTC에 생성된 기록이다.
- `teachers`, `classes`, `children`, `child_parents`, `attendance_sessions`, `attendance_records`, `attendance_memos`의 `updated_at`이 모두 2026-07-02 17:25:39~40 UTC 한 시점으로 맞춰져 있었다. 개별 아이 수정이 아니라 전체 store 저장 경로가 실행된 흔적으로 판단한다.
- 코드상 직접 원인은 `lib/family/supabase-store.ts`의 `replaceChildParents`다. 이 함수는 `child_parents`를 조직 단위로 전체 삭제한 뒤 현재 store의 `children[*].parents`만 다시 insert한다. 부모 배열이 비어 있거나 일부만 있는 store가 저장되면 기존 부모 정보가 사라진다.
- `tests/e2e/app-shell.spec.ts`의 `resetRemoteStore()`도 `.env.local`의 Supabase에 `createDefaultFamilyOpenStore()`를 저장한다. 기본 store의 아이들은 `parents: []`라서 이 E2E가 운영 DB에 연결되면 부모 테이블을 비울 수 있다.
- 현재 DB에는 E2E에서 만든 것으로 보이는 테스트 아이 이름과 기본 더미 아이가 남아 있어, 원격 DB에 테스트/전체 저장 계열 작업이 실행된 정황이 있다.

### 복원 가능성
- `family_open_app_state` legacy JSON 백업에는 2026-06-26 21:39:07 UTC 기준 7명/11건의 부모 연락처가 남아 있다. 이 11건은 승인 후 복원 스크립트로 `child_parents`에 재삽입 가능하다.
- 진행 기록상 2026-06-27에 45명/77건, 이후 7명/5건의 보호자 정보가 등록됐지만, 개인정보 원본이 담긴 임시 스크립트는 검증 후 삭제됐다. 현재 repo 안에서는 그 82건의 전체 원본을 찾지 못했다.
- 전체 복원을 하려면 Supabase 프로젝트의 백업/PITR, DB 관리자 권한으로 보는 삭제 전 시점 복구, 또는 사용자가 가진 원본 명단 파일이 필요하다. 현재 Codex가 가진 publishable key만으로는 삭제된 row 이력을 조회할 수 없다.

### 즉시 피해야 할 작업
- `pnpm run test:e2e` 또는 `tests/e2e/app-shell.spec.ts` 실행 금지. 이 테스트는 원격 Supabase를 초기화할 수 있다.
- 운영 Supabase에 `saveFamilyOpenStoreWithClient(...createDefaultFamilyOpenStore())` 또는 전체 store 저장 스크립트 실행 금지.
- 부모 정보 복원 전/보호 로직 반영 전에는 운영 화면에서 아이, 선생님, 반 정보를 수정하는 전체 저장 계열 작업을 피한다. 출석/큐티 개별 저장과 메모 전용 저장은 별도 경로지만, 의심되는 브라우저 세션은 새로고침 후 사용한다.

### 다음 단계
- 사용자가 승인하면 먼저 legacy JSON의 11건만 복원할 수 있다.
- 82건 전체 복원을 원하면 Supabase 대시보드에서 2026-07-02 17:25:39 UTC 직전 백업/PITR 가능 여부를 확인하거나, 원본 명단 파일을 제공해야 한다.
- 재발 방지를 위해 `replaceChildParents`를 전체 삭제 방식에서 아이 단위/부모 행 단위 upsert-delete로 바꾸고, E2E가 운영 `.env.local`에 연결되면 중단되도록 보호 장치를 추가해야 한다.

## 2026-07-02 선생님 로그인, 관리자 지정, 댓글형 비밀 메모

### 완료
- 전역 `TeacherAuthProvider`를 추가해 활성 선생님 목록과 기본 비밀번호 `1234`로 로그인하도록 했다.
- 로그인 성공 시 `seed-current-teacher-v1` localStorage 키에 선생님 ID를 저장해 같은 브라우저에서 재로그인을 생략한다.
- `teachers.is_admin` 필드와 선생님 상세 모달의 관리자 체크박스를 추가했다. 관리자 체크박스는 현재 로그인 선생님이 관리자일 때만 보인다.
- 기존 데이터에 관리자가 없으면 첫 활성 선생님을 초기 관리자로 지정하는 migration과 정규화 fallback을 추가했다.
- `attendance_memos` 테이블을 추가하고, 기존 `attendance_sessions.note` 값은 migration에서 댓글형 메모로 1회 복사하도록 했다.
- 출석 화면의 `전도사님 공유` 라벨을 `비밀`로 변경하고, 메모 저장 시 기존 내용을 덮어쓰지 않고 새 댓글형 메모로 추가하게 했다.
- 메모 목록은 선택 반 기준으로 필터링하고, 전체 선택 시 전체 메모를 표시하며, 5개씩 페이지 처리한다.
- 비밀 메모는 작성자와 관리자만 내용을 볼 수 있고, 권한이 없으면 비밀 처리 문구만 보인다.
- 특정 반의 비밀 메모는 해당 반 담임 선생님만 작성할 수 있게 막았다.
- MVP 설계 문서에 로그인/관리자/댓글형 메모 기준을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `pnpm run lint`: PowerShell `pnpm.exe` 접근 거부로 실패
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 5 files, 24 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `.\node_modules\.bin\playwright.cmd test tests/e2e/attendance-mock.spec.ts --project=webkit-mobile`: 통과. sandbox에서는 Next dev server 시작이 `Access is denied`로 실패해 권한 상승으로 재실행했다.
- `pnpm run build`: 통과

### 데이터/배포 영향
- 새 migration `20260702000100_teacher_auth_and_attendance_memos.sql` 적용이 필요하다.
- migration 적용 전 배포본은 `attendance_memos` 또는 `teachers.is_admin` 조회/저장에서 실패할 수 있다.

### 남은 위험
- 전체 `playwright test`는 테스트 초기화가 설정된 원격 Supabase 데이터를 덮어쓰는 구조라 승인 검토에서 차단되어 실행하지 않았다.
- 현재 앱은 공개 Supabase anon 쓰기 구조를 유지하므로, localStorage 기반 로그인과 관리자 체크는 완전한 서버/RLS 보안 경계가 아니다. 공개 운영 전에는 Supabase Auth/RLS 또는 서버 검증 경로로 전환해야 한다.

## 2026-06-29 출석/큐티 개별 저장과 메모 전용 저장

### 완료
- `/attendance`의 하단 전체 저장 바를 제거하고, 출석/큐티 토글을 누를 때마다 해당 아이의 현재 날짜 record만 즉시 저장하도록 변경했다.
- 출석/큐티 저장은 `attendance_sessions`를 upsert해 session id를 보장한 뒤 `attendance_records`의 `session_id + child_id` 1행만 upsert한다.
- 저장 중에는 해당 아이의 출석/큐티 토글만 잠시 비활성화하고, row 안에 `저장 중`, `저장됨`, `저장 실패` 상태를 표시한다.
- 출석/큐티 저장 실패 시 체크한 값은 화면에 유지하고, row 안의 `다시 저장` 버튼으로 같은 값을 재시도할 수 있게 했다.
- 저장 버튼을 `이번 주 메모` 카드 안으로 옮기고, 메모와 전도사님 공유 여부만 저장하도록 분리했다.
- 메모 저장은 `attendance_sessions`의 `note`, `share_with_pastor`, `saved_at`만 upsert하고 `attendance_records`를 변경하지 않는다.
- 저장 성공으로 `savedAt`이 바뀌어도 현재 출석 draft가 다시 초기화되지 않도록 출석 화면 draft key를 날짜/로드상태 기준으로 조정했다.
- WebKit mock E2E와 Supabase helper 단위 테스트를 새 저장 단위에 맞춰 갱신했다.
- MVP 설계서에 출석/큐티 즉시 개별 저장, 메모 전용 저장, row별 실패 재시도 기준을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 5 files, 22 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `.\node_modules\.bin\playwright.cmd test tests/e2e/attendance-mock.spec.ts --project=webkit-mobile`: 1 test 통과. sandbox에서 Next dev server 실행이 `Access is denied`로 실패해 권한 상승으로 재실행했다.
- `pnpm run build`: 통과

### 데이터/배포 영향
- DB migration과 환경변수 변경은 없다.
- 운영 반영에는 재배포가 필요하다.

### 남은 위험
- 전체 원격 Supabase E2E는 실제 원격 상태를 초기화/변경하는 테스트라 이번 작업에서는 실행하지 않았다.
- 공개 운영 전에는 현재 패밀리 오픈의 anon 쓰기 정책을 공유 코드 또는 Auth/RLS 기반으로 다시 설계해야 한다.

## 2026-06-28 Vercel Speed Insights 추가

### 완료
- `@vercel/speed-insights` 패키지를 dependency로 추가했다.
- Next.js 루트 레이아웃 `app/layout.tsx`에 `<SpeedInsights />`를 추가해 배포 후 Vercel에서 실제 사용자 성능 데이터를 수집할 수 있게 했다.
- MVP 설계서 기술 기준에 Vercel Speed Insights를 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `pnpm run build`: 통과

### 데이터/배포 영향
- DB migration과 환경변수 변경은 없다.
- 운영 반영에는 재배포가 필요하다.

## 2026-06-28 iPhone 출석 조회/저장 안정성 개선

### 확인
- iPhone Safari에서 저장이 느리거나 간헐적으로 실패할 수 있는 주요 원인은 `/attendance` 저장 버튼이 현재 출석 세션만 저장하지 않고 전체 store 저장 경로를 타는 구조였다.
- 기존 전체 저장 경로는 선생님, 반, 아이, 보호자, 모든 출석 세션/기록을 순서대로 다시 쓰며, 특히 `attendance_records` 전체 삭제 후 재삽입을 수행했다.
- 모바일 네트워크나 WebKit 환경에서는 이 요청량이 커져 저장 완료가 늦고, 중간 실패 시 사용자가 저장 여부를 믿기 어려운 문제가 생길 수 있었다.

### 완료
- `/attendance` 저장을 현재 날짜의 `attendance_sessions` 1건과 해당 세션의 `attendance_records`만 저장하는 scoped 저장 경로로 분리했다.
- 전체 store 저장 경로는 아이/반/선생님 관리처럼 전체 동기화가 필요한 작업에만 유지했다.
- 저장 중에는 날짜, 반, 출석/큐티 토글, 전도사님 공유 체크, 메모 입력과 저장 버튼을 비활성화해 중복 제출을 막았다.
- 저장 실패 시 `저장하지 못했습니다. 변경 내용은 남아 있습니다.`를 보여주고, 체크한 출석/큐티/메모 draft를 유지해 같은 저장 버튼으로 재시도할 수 있게 했다.
- 최신 저장 요청만 공통 저장 상태를 갱신하도록 해 느린 응답이 뒤늦게 도착해 상태를 덮어쓰는 위험을 줄였다.
- 아이 아바타 사진에 `loading="lazy"`와 `decoding="async"`를 적용해 긴 명단에서 iPhone Safari 초기 렌더링 부담을 줄였다.
- E2E 저장 버튼 선택자를 DOM 순서 의존에서 접근성 이름 기반으로 바꿨다.
- WebKit 모바일 mock E2E를 추가해 원격 Supabase를 변경하지 않고 저장 실패 후 입력 유지와 재시도 성공, 현재 세션만 저장하는 요청 범위를 검증했다.
- MVP 설계서에 scoped 출석 저장, 저장 실패 재시도, WebKit 회귀 기준을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 5 files, 20 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `.\node_modules\.bin\playwright.cmd test tests/e2e/attendance-mock.spec.ts --project=webkit-mobile`: 1 test 통과. sandbox에서 Next dev server 실행이 `Access is denied`로 실패해 권한 상승으로 재실행했다.

### 남은 위험
- 기존 전체 E2E는 원격 Supabase 상태 초기화/변경 위험이 있어 이번 작업에서는 실행하지 않았다.
- 공개 운영 전에는 현재 패밀리 오픈의 anon 쓰기 정책을 공유 코드 또는 Auth/RLS 기반으로 다시 설계해야 한다.

## 2026-06-27 상단 배지 제거와 모바일 입력 폭 정리

### 완료
- 홈 화면 헤더에서 `Sunday School` 보조 문구를 제거하고 `Seed`만 남겼다.
- `/attendance`, `/children`, `/teachers`, `/settings` 페이지 상단의 `저장됨` 상태 배지를 제거했다.
- `/attendance` 모바일 날짜 input에 좁은 화면용 padding/font-size와 전역 `input[type="date"]` 폭 제한을 적용해 카드 오른쪽 overflow를 막았다.
- 모바일 출석 저장 영역의 카드 테두리와 radius를 제거해 웹 화면처럼 별도 카드로 보이지 않게 했다.
- 출석 체크 아이 이름 옆 상세정보 info 버튼의 border를 제거하고 아이콘 버튼만 남겼다.
- 저장되지 않은 새 출석 세션의 `전도사님 공유` 기본값이 unchecked임을 명시적으로 유지하도록 draft 값을 정리했다.
- 아이 상세 모달과 선생님 상세 모달을 모바일에서도 2열 grid 기반으로 바꾸고, 긴 필드는 전체 폭을 쓰도록 조정했다.
- E2E 기대값에서 상단 `저장됨` 대기 로직을 제거하고, `Sunday School` 미표시와 `전도사님 공유` 기본 unchecked 확인을 추가했다.
- MVP 설계서에 상단 저장 배지 제거, 모바일 저장 영역 borderless 기준, 상세 모달 2열 기준을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `pnpm run lint`: PowerShell `pnpm.exe` 접근 거부로 실패
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 4 files, 18 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- 임시 Playwright 스크립트로 Supabase REST 요청을 mock하고 production 서버를 띄워 390×844 모바일 viewport 확인:
  - `/dashboard`: `Sunday School` 미표시, `documentScrollWidth = 390`
  - `/attendance`: 상단 `저장됨` 미표시, 날짜 input `34..356`, 저장 영역 border/radius `0px`, info 버튼 border `0px`, `전도사님 공유` unchecked, `documentScrollWidth = 390`
  - `/children` 상세 모달: 날짜 input 2개가 각각 `16..189`, `201..374`, 폭 173px로 동일, 2열 grid, `documentScrollWidth = 390`
  - `/teachers` 상세 모달: 2열 grid, input/select viewport 내부, `documentScrollWidth = 390`
  - `/settings`: 상단 `저장됨` 미표시, `documentScrollWidth = 390`
- Playwright E2E 전체 스위트는 원격 Supabase 상태 초기화 위험 때문에 실행하지 않았다.

## 2026-06-27 선생님 카드 클릭과 사진 메뉴 UI 정리

### 완료
- `/teachers` 선생님 목록 카드의 `수정` 버튼을 제거하고, 카드 전체를 클릭하면 상세/수정 모달이 열리도록 변경했다.
- 아이 상세/등록 모달과 선생님 등록/수정 모달에서 native file input의 `Choose file` 문구가 보이지 않도록 숨김 input으로 전환했다.
- 사진이 없을 때는 사진 영역 클릭으로 바로 사진 선택을 열고, 사진이 있을 때는 사진 영역 클릭으로 `수정`/`삭제` 메뉴를 표시한다.
- 사진 삭제는 모달 안의 현재 입력값에서 사진을 비우며, 기존처럼 저장 버튼을 눌러 최종 반영한다.
- 큰 사진 자동 축소 완료 안내 문구를 제거하고, 처리 중 안내와 오류 안내만 유지했다.
- E2E 기대값을 선생님 카드 클릭 접근성 이름(`상세정보 열기`)에 맞게 갱신했다.
- MVP 설계서에 사진 영역 클릭/사진 메뉴 방식과 선생님 카드 클릭 진입을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `pnpm run lint`: PowerShell `pnpm.exe` 접근 거부로 실패
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 4 files, 18 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- 임시 Playwright 스크립트로 Supabase REST 요청을 mock하고 production 서버를 띄워 390×844 모바일 viewport 확인:
  - `/teachers`: 선생님 카드 클릭으로 모달 열림, 사진 메뉴의 `수정`/`삭제` 표시, file input `display = none`, `documentScrollWidth = 390`
  - `/children`: 아이 카드 클릭으로 모달 열림, 사진 메뉴의 `수정`/`삭제` 표시, file input `display = none`, `documentScrollWidth = 390`
- Playwright E2E 전체 스위트는 원격 Supabase 상태 초기화 위험 때문에 실행하지 않았다.

## 2026-06-27 휴대폰 사진 자동 축소 저장

### 완료
- 아이 상세/등록 모달에서 500KB를 넘는 사진을 바로 거절하지 않고 브라우저 canvas로 프로필용 JPEG Data URL로 자동 축소하도록 변경했다.
- 선생님 등록/수정 모달에도 같은 자동 축소 흐름을 적용했다.
- 저장되는 사진 Data URL은 500KB 이하로 제한하고, 축소할 수 없는 이미지에는 재선택 안내를 표시한다.
- 사진 처리 중에는 저장 버튼을 비활성화하고, 처리 중/자동 축소 완료 상태 메시지를 표시한다.
- 모바일 390px 모달에서 native file input이 카드 밖으로 밀리지 않도록 `w-0 min-w-0 flex-1`로 폭을 고정했다.
- MVP 설계서와 README의 사진 정책을 "500KB 이하만 선택"에서 "큰 사진 자동 축소 후 500KB 이하 저장"으로 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `pnpm run lint`: PowerShell `pnpm.exe` 접근 거부로 실패
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 4 files, 18 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- 임시 Playwright 스크립트로 Supabase REST 요청을 빈 배열로 가로채고 production 서버를 띄워 390×844 모바일 viewport 확인:
  - `/children` 사진 모달: `documentScrollWidth = 390`, `innerWidth = 390`, 사진 input `92..374`, overflow 없음
  - `/teachers` 사진 모달: `documentScrollWidth = 390`, `innerWidth = 390`, 사진 input `92..374`, overflow 없음
- Playwright E2E 전체 스위트는 원격 Supabase 상태 초기화 위험 때문에 실행하지 않았다.

## 2026-06-27 출석 전체 정렬과 모바일 날짜 입력 폭 보정

### 완료
- `/attendance`에서 반이 `전체`일 때 출석 명단을 반 목록 순서로 묶고, 각 반 안에서는 가나다순으로 정렬하도록 변경했다.
- 특정 반을 선택했을 때는 기존처럼 해당 반 안에서 가나다순으로 표시한다.
- `/attendance`, `/reports`의 날짜 입력과 같은 필터 컨트롤에 `min-width: 0`과 `max-width: 100%`를 적용해 모바일 카드 영역을 벗어나지 않도록 보정했다.
- MVP 설계 문서에 전체 반 출석 정렬 기준과 모바일 날짜 입력 폭 기준을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 14 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- production 서버를 임시로 띄워 390×844 모바일 viewport에서 `/attendance`, `/reports` 확인:
  - `/attendance`: `documentScrollWidth = 390`, `innerWidth = 390`, 날짜 input `34..356`, 카드 `16..374`, overflow 없음.
  - `/reports`: `documentScrollWidth = 390`, `innerWidth = 390`, 날짜 input `34..356`, 카드 `16..374`, overflow 없음.
- Playwright E2E 전체 스위트는 원격 Supabase 상태 초기화 위험 때문에 실행하지 않았다.

## 2026-06-27 출석 체크 모바일 UI와 성능 보강

### 완료
- `/attendance` 출석 체크 명단을 선택된 반 또는 전체 범위 안에서 가나다순으로 표시하도록 변경했다.
- 출석/큐티 토글의 미선택 상태를 회색 배경/회색 border로 바꾸고, 선택 상태에서만 초록/파랑 강조색과 눌림 shadow가 보이도록 정리했다.
- 전체 반 보기에서는 아이 이름 아래에 반 이름을 표시해 모바일에서 아이 소속을 구분하기 쉽게 했다.
- 모바일에서 저장 버튼을 하단 내비게이션 위 sticky action bar로 이동해 긴 명단을 체크한 뒤에도 저장 액션에 접근하기 쉽게 했다.
- 공통 `PressableButton` disabled 상태를 회색 계열로 바꿔 저장할 변경이 없을 때 비활성 느낌이 명확하게 보이도록 했다.
- 출석 화면 draft 동기화에서 렌더 중 `setState` 패턴을 제거하고, 현재 세션 key에 맞는 draft를 파생해 사용하는 구조로 바꿔 불필요한 렌더 위험을 줄였다.
- 출석 명단 정렬 helper와 단위 테스트를 추가했다.
- MVP 설계 문서에 출석 명단 가나다순, 토글 미선택 회색 상태, 모바일 sticky 저장 액션 기준을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 14 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- production 서버를 임시로 띄워 390×844 모바일 viewport에서 `/attendance` 확인: `scrollWidth = 390`, `innerWidth = 390`, 가로 스크롤 없음.
- 로컬 확인 환경에서는 원격 데이터가 로드되지 않아 실제 아이 토글 DOM 색상은 화면에서 직접 확인하지 못했고, 코드/테스트로 회귀를 확인했다.

## 2026-06-27 초기 렌더링 샘플 데이터 제거

### 완료
- 홈 화면 로딩 중 잠깐 보이던 예전 테스트 반명(`유치부 믿음반`, `초등부 소망반`)의 원인을 코드에서 확인했다.
- 원인은 로컬 DB나 캐시 조회가 아니라 런타임 초기 상태와 빈 Supabase fallback에 테스트용 기본 store가 사용되던 경로였다.
- 앱 런타임 초기값을 빈 store로 바꾸고, Supabase 정규화 테이블이 비어 있을 때 테스트 샘플 데이터를 자동 저장하지 않도록 변경했다.
- 원격 로드 실패/환경변수 누락/보정 fallback도 샘플 store 대신 빈 store를 사용하도록 변경했다.
- 홈 화면은 Supabase 로딩 중 반 목록 대신 로딩 상태를 표시하고, 로드 실패와 로드 후 빈 상태를 구분해 표시한다.
- 테스트 fixture의 예전 반명도 `테스트 1반`, `테스트 2반`으로 바꿔 E2E helper가 예전 반명을 원격 DB에 다시 심지 않도록 정리했다.
- README와 MVP 설계 문서에 런타임 샘플 데이터 미사용 정책을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 13 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `rg "createDefaultFamilyOpenStore" app components lib`: 런타임 import 없음. 정의 파일만 남음.
- E2E는 원격 Supabase 상태를 초기화하는 테스트라 이번 작업에서는 실행하지 않았다.

## 2026-06-27 남은 7명 등록과 아이 목록 정렬

### 완료
- 사용자가 원격 Supabase에서 `children.birth_month`/`birth_day` NOT NULL 제약을 제거한 뒤, 보류된 7명을 다시 등록했다.
  - 노찬아
  - 박로빈
  - 이정우
  - 송리유
  - 이한나
  - 김도완
  - 김라온
- 원격 DB 조회로 7명 모두 `birth_month = null`, `birth_day = null` 상태로 저장된 것을 확인했다.
- 보호자 정보 5행을 `child_parents`에 등록했다.
- `/children` 아이 목록에 정렬 선택을 추가했다.
  - 기본값: 가나다
  - 선택값: 반별
- 가나다 정렬은 이름순, 반별 정렬은 현재 반 목록 순서 후 이름순으로 동작한다.
- 전체 개인정보 원본이 포함된 임시 등록 스크립트는 검증 후 삭제했다.

### 검증
- `node tmp\register_missing_birth_children.mjs`: dry-run 7명/보호자 5행 확인
- `node tmp\register_missing_birth_children.mjs --execute`: 7명 upsert, 보호자 5행 insert 성공
- `node tmp\register_missing_birth_children.mjs --verify`: 원격 DB에서 아이 7명, 보호자 5행, null 생일 7명 확인
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 12 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과

### 다음 단계
- 운영 반영에는 재배포가 필요하다.

## 2026-06-27 생년월일 미상 아이 등록 준비

### 제품 결정
- 생년월일을 모르는 아이도 등록할 수 있도록 아이 생일 월/일을 nullable로 변경한다.
- 생일 월/일이 없는 아이는 월간 생일자 통계에서 제외한다.
- `16.00.00`, `15.00.00`처럼 연도만 있는 값은 출생연도만 보존하고 생일 월/일은 비운다.

### 완료
- `supabase/migrations/20260627000100_nullable_child_birth.sql` 추가.
  - `children.birth_month` NOT NULL 제거
  - `children.birth_day` NOT NULL 제거
- 앱 타입과 Supabase 타입 정의에서 아이 `birthMonth`/`birthDay`를 optional/null로 변경했다.
- 아이 추가/수정 저장 로직이 생년월일 빈 값을 허용하도록 변경했다.
- 아이 목록/통계 생일 표시가 생년월일 미입력과 출생연도만 있는 상태를 처리하도록 변경했다.
- 월간 생일자 통계는 생일 월/일이 없는 아이를 제외하도록 변경했다.
- 문서에 생년월일 미상 아이 등록 정책을 반영했다.

### 원격 등록 시도
- 보류된 7명 등록을 시도했으나, 원격 DB의 기존 NOT NULL 제약 때문에 실패했다.
- 실패 메시지: `null value in column "birth_month" of relation "children" violates not-null constraint`
- 현재 `.env.local`에는 Supabase publishable key만 있고 schema migration을 적용할 service role/DB 권한이 없어 Codex가 원격 schema를 직접 변경할 수 없다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 11 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과

### 다음 단계
- Supabase SQL Editor 또는 migration 적용 도구에서 아래 SQL을 먼저 적용해야 한다.
  - `alter table public.children alter column birth_month drop not null, alter column birth_day drop not null;`
- 원격 DB schema 변경 후 보류된 7명을 다시 등록한다.

## 2026-06-27 2학년~6학년 아이 명단 등록

### 완료
- 사용자가 제공한 52명 명단을 대량 등록 전 검증했다.
- 원격 Supabase의 기존 반/아이 상태를 확인했다.
  - 반은 이미 1학년~6학년이 존재해 새 반을 만들지 않았다.
  - 기존 활성 아이는 1학년 6명이라 이번 2학년~6학년 명단과 충돌하지 않았다.
- 생년월일이 유효한 45명을 Supabase 정규화 테이블에 등록했다.
  - 2학년 9명
  - 3학년 11명
  - 4학년 8명
  - 5학년 6명
  - 6학년 11명
- 보호자 정보 77행을 `child_parents`에 등록했다.
- 등록일이 월까지만 있는 39건은 해당 월 1일로 저장된 것을 원격 DB 조회로 확인했다.
- 정채원의 등록일 `2011/2002`는 유효한 날짜로 해석하지 않고 비워 저장했다.
- 전체 개인정보 원본이 포함된 임시 등록 스크립트는 검증 후 삭제했다.

### 보류
- 현재 DB 스키마는 아이 생일 월/일이 필수라 생년월일이 비었거나 `00.00`인 7명은 임의 날짜로 왜곡하지 않고 보류했다.
  - 노찬아: 생년월일 비어 있음
  - 박로빈: 생년월일 비어 있음
  - 이정우: 생년월일 비어 있음
  - 송리유: `16.00.00`
  - 이한나: 생년월일 비어 있음
  - 김도완: `15.00.00`
  - 김라온: 생년월일 비어 있음
- 등록일이 생년월일보다 빠른 6건은 사용자가 제공한 값 그대로 저장했다. 필요하면 별도 정정이 필요하다.

### 검증
- `node tmp\register_children_roster.mjs`: dry-run 파싱 검증 통과
- `node tmp\register_children_roster.mjs --inspect`: 원격 반 6개, 기존 아이 11명 확인
- `node tmp\register_children_roster.mjs --execute`: 새 아이 45명, 보호자 77행 등록
- `node tmp\register_children_roster.mjs --verify`: 원격 DB에서 45명/77행 확인, 월 단위 등록일 39/39건 1일 보정 확인
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과

### 다음 단계
- 보류된 7명은 실제 생년월일을 확인한 뒤 추가 등록한다.
- 생년월일을 모르는 아이도 앱에 등록해야 한다면, `children.birth_month`/`birth_day`를 nullable로 바꾸고 생일 통계에서 제외하는 schema/UI 변경이 먼저 필요하다.

## 2026-06-26 legacy localStorage 정리

### 확인
- 앱 런타임은 Supabase 정규화 테이블을 읽고 쓰며, 브라우저 localStorage를 상태 저장소로 사용하지 않는다.
- 코드에 남은 localStorage 접근은 E2E 검증과 legacy 키 삭제 목적뿐이다.
- Supabase `family_open_app_state` 단일 JSON 테이블은 로컬 DB가 아니라 원격 DB의 이관 원본/백업 테이블이다. 운영 정규화 migration이 끝나기 전 삭제하면 데이터 손실 위험이 있어 삭제하지 않았다.

### 완료
- legacy localStorage 키 `seed-family-open-store-v1`를 상수화했다.
- 앱 시작 시 해당 키가 남아 있으면 삭제하도록 `useFamilyOpenStore`에 best-effort cleanup을 추가했다.
- E2E 회귀 테스트가 legacy localStorage 키를 심은 뒤 앱이 제거하는지 확인하도록 갱신했다.
- README와 MVP 설계 문서에 localStorage 미사용 및 legacy 키 삭제 정책을 반영했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 10 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- Playwright E2E는 원격 Supabase 상태를 초기화하는 테스트라 운영 데이터 변경 위험 때문에 실행하지 않았다.

## 2026-06-23

### 완료
- Phase 0 저장소 기준선 구축
- Next.js 16 App Router, React 19, TypeScript strict, pnpm lockfile 구성
- Tailwind CSS v4 디자인 토큰과 모바일 우선 앱 셸 구현
- `/dashboard`와 `/login` placeholder 구현
- Supabase local `config.toml`, `seed.sql`, `.env.example` 추가
- Vitest 단위 테스트, DB 기준선 테스트, Playwright Chromium/WebKit smoke test 추가

### 검증
- `pnpm lint`: 통과
- `pnpm typecheck`: 통과
- `pnpm test`: 2 files, 4 tests 통과
- `pnpm test:db`: 1 file, 1 test 통과
- `pnpm test:e2e`: Chromium mobile/desktop, WebKit mobile 6 tests 통과
- `pnpm build`: 통과

### 다음 단계
- Phase 1: Supabase Auth SSR, profiles/organizations/memberships migration, 기본 RLS 정책과 권한 테스트
- 현재 환경에는 `supabase` CLI와 Docker가 PATH에 없어 local Supabase를 시작할 수 없음
- 실제 초대/로그인 흐름 구현 전 Docker Desktop + Supabase CLI 설치 또는 원격 Supabase 프로젝트 정보 필요

## 2026-06-25

### 제품 결정
- MVP 범위가 로그인 없는 패밀리 오픈으로 변경됨
- 이번 MVP는 중앙 DB 공개 쓰기를 열지 않고 브라우저 `localStorage` 저장을 사용하기로 함
- Supabase Auth/RLS는 여러 기기 공유나 운영 권한이 필요해지는 다음 단계로 이동

### 완료
- `instruction.md`, `docs/MVP_DESIGN_SPEC.md`, `README.md`를 로그인 없는 패밀리 오픈 MVP 기준으로 갱신
- `/login`은 `/dashboard`로 리다이렉트하도록 정리하고, `/dashboard`, `/attendance`, `/children`, `/reports`를 로그인 없이 접근 가능한 앱 흐름으로 구현
- 브라우저 `localStorage` 기반 반/아이/출석/큐티/메모 저장소와 기본 샘플 데이터를 추가
- 아이 추가, 날짜/반별 출석 체크, 전체 출석/결석 처리, 큐티 체크, 주간 출석과 월간 큐티/생일 통계를 구현
- 모바일 하단 내비게이션, 저장 상태, 로딩/빈 상태 메시지를 추가
- no-login/local-first 범위에 맞춰 단위 테스트와 E2E 테스트를 갱신

### 검증
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm run test`: 3 files, 6 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run test:e2e`: Chromium mobile/desktop, WebKit mobile 9 tests 통과
- `pnpm run build`: 통과

### 다음 단계
- 실제 여러 기기에서 같은 데이터를 공유해야 하면 Supabase Auth/RLS 복귀 또는 공유 키 기반 저장 방식을 별도 결정
- localStorage 데이터 백업/내보내기, 반 관리, 아이 비활성화 UI는 MVP 이후 개선 후보
- 현재 `.git` 디렉터리가 비어 있어 로컬 Git 상태 확인이나 커밋 작업은 불가

## 2026-06-26

### 제품 결정
- 홈 화면은 반 선택만 남기는 단순 진입 화면으로 정리
- 아이 상세 정보 범위를 이름, 사진, 성별, 생년월일, 보호자 여러 명, 주소, 이메일, 등록일, 반, 특이사항까지 확장
- 확장 개인정보와 사진은 서버 업로드 없이 현재 MVP의 `localStorage`에만 저장

### 완료
- `/dashboard`에서 통계와 저장 안내 설명을 제거하고 반 선택 카드만 남김
- `/attendance`에서 설명성 문구를 줄이고 기존 날짜/반 선택, 전체 출석/결석, 출석·큐티 토글, 메모 저장 흐름을 유지
- `/children`에 반별 필터와 이름 필터 추가
- 아이 추가를 팝업 모달로 변경하고 요청된 상세 입력 필드와 보호자 여러 명 입력을 구현
- `/reports`에서 주간 출석, 월간 큐티, 월간 생일 카드를 클릭하면 상세 명단 모달이 열리도록 구현
- 통계 상세 명단 모달에 복사 아이콘 버튼과 클립보드 fallback을 추가
- `docs/MVP_DESIGN_SPEC.md`와 `README.md`를 확장된 localStorage 개인정보 범위에 맞게 갱신

### 검증
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm run test`: 3 files, 6 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run test:e2e`: Chromium mobile/desktop, WebKit mobile 9 tests 통과
- `pnpm run build`: 통과

### 다음 단계
- 여러 기기 공유가 필요해지면 개인정보 범위 확장에 맞춘 Supabase Auth/RLS 또는 공유 코드 저장 방식을 별도 설계
- 사진은 500KB 이하 Data URL로 제한되어 있으므로 실제 운영 전 외부 스토리지 또는 사진 URL 방식 검토 필요
- 아이 정보 수정/삭제, 반 관리, 데이터 백업/내보내기는 이후 개선 후보

## 2026-06-26 추가

### 제품 결정
- Supabase DB 전환은 보류하고 UI와 localStorage 저장 흐름만 먼저 진행
- 출석/결석은 새 세션에서 기본 미선택 상태로 시작
- 출석 화면은 행별 즉시 저장이 아니라 메모 아래 `전체 저장` 버튼으로 한 번에 저장

### 완료
- 홈 화면 상단에 `밴쿠버한인침례교회`와 `초등부` 표시 추가
- 출석 화면에서 `전체 출석`, `전체 결석` 버튼 제거
- 출석 화면에서 출석/결석/큐티를 draft로 편집하고 `전체 저장`으로 저장하도록 변경
- 출석 화면의 아이 이름 클릭 시 상세정보 보기/수정 모달 표시
- 아이들 화면의 아이 카드 클릭 시 상세정보 보기/수정 모달 표시
- 아이 상세 모달을 공통 컴포넌트로 분리해 추가/수정 필드가 동일하게 유지되도록 정리
- `docs/MVP_DESIGN_SPEC.md`와 테스트를 새 출석 저장 흐름에 맞게 갱신

### 검증
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm run test`: 3 files, 7 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run test:e2e`: Chromium mobile/desktop, WebKit mobile 9 tests 통과
- `pnpm run build`: 통과

### 다음 단계
- Supabase 전환 시 Auth/RLS 또는 공유 코드 방식 결정 필요
- localStorage 기존 세션에 이미 저장된 결석 기록은 그대로 유지되며, 새 세션부터 미선택 기본값이 적용됨

## 2026-06-26 반/선생님 관리

### 제품 결정
- 반과 아이 관계는 아이 정보에 현재 반(`classId`)을 선택하는 방식으로 유지
- 반에는 담임 선생님(`teacherId`)을 연결
- 반 등록은 홈 화면, 선생님 등록은 새 `선생님` 화면에서 처리
- 이번 작업도 Supabase DB 없이 `localStorage` 저장 유지

### 완료
- 선생님 데이터 모델과 기본 선생님 데이터를 추가
- 하단 메뉴에 `선생님` 탭과 `/teachers` 화면 추가
- 선생님 등록 UI 추가
- 홈 화면에 반 등록 폼 추가: 반 이름과 담임 선생님 선택
- 홈 반 목록에서 인원 수를 제거하고 담임 선생님 이름 표시
- 출석 화면 반 드롭다운에 담임 선생님 이름 표시
- 출석 카드에서 생일 표시 제거
- 아이 이름 옆 상세정보 아이콘으로 상세정보/수정 모달 열기
- 결석 버튼 제거
- 출석/큐티 토글 선택 상태를 더 강하게 표시
- 이번 주 메모 카드에 `전도사님 공유` 체크박스 추가
- 메모 textarea placeholder 제거
- `전체 저장`을 `저장`으로 변경하고 메모 카드 밖으로 이동
- `docs/MVP_DESIGN_SPEC.md`와 테스트를 새 흐름에 맞게 갱신

### 검증
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm run test`: 3 files, 8 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run test:e2e`: Chromium mobile/desktop, WebKit mobile 9 tests 통과
- `pnpm run build`: 통과

### 다음 단계
- 선생님/반 수정과 삭제, 아이 반 이동 이력 보존은 이후 개선 후보
- Supabase 전환 시 `teachers`, `classes.teacher_id`, `children.class_id`, `attendance_sessions.share_with_pastor` 스키마를 반영해야 함

## 2026-06-26 설정 분리와 선생님 모달

### 제품 결정
- 홈 화면은 교회 이름, 부서, 반 선택만 유지하고 반 등록은 `/settings`로 이동
- 하단 메뉴에 `설정` 탭 추가
- 출석이 저장되지 않은 아이는 기본적으로 출석하지 않은 상태로 표시
- 선생님 등록은 아이 등록과 같은 모달 방식으로 처리
- 선생님 등록 시 선택한 반의 담임을 새 선생님으로 갱신

### 완료
- `/settings` 화면 추가: 반 이름과 담임 선생님 선택으로 반 등록, 등록된 반 목록 표시
- 홈 화면 반 등록 폼 제거
- 하단 메뉴를 홈, 출석, 아이들, 선생님, 통계, 설정 6개로 확장
- 선생님 데이터 모델에 사진, 생일, 전화번호 필드 추가
- `/teachers` 화면에서 선생님 등록 모달 추가: 이름, 생일, 반, 전화번호, 사진 입력
- 선생님 목록에 사진, 이름, 담당 반, 생일, 전화번호 표시
- `/children` 반 필터 드롭다운에 반 이름과 담임 선생님 이름 표시
- `/attendance` 미저장 기본 상태 문구를 `미출석`으로 변경하고 출석/큐티 토글 기본 미선택 상태 검증
- `docs/MVP_DESIGN_SPEC.md`와 E2E/단위 테스트 갱신

### 검증
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm run test`: 3 files, 8 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run test:e2e`: Chromium mobile/desktop, WebKit mobile 9 tests 통과
- `pnpm run build`: 통과

### 다음 단계
- 선생님 정보 수정/삭제는 아직 없음
- 설정 화면의 반 수정/삭제는 이후 개선 후보
- Supabase 전환 시 선생님 사진은 Storage 또는 URL 방식 결정 필요

## 2026-06-26 Supabase 단일 JSON 저장 전환

### 제품 결정
- 가장 간단한 방식으로 기존 `FamilyOpenStore` 전체를 Supabase `jsonb` 단일 행에 저장
- 로그인 없는 패밀리 오픈이므로 publishable key 기반 공개 읽기/쓰기를 허용
- `localStorage`는 원격 저장 실패 시 백업/fallback으로 유지

### 완료
- `family_open_app_state` 테이블 migration 추가: `supabase/migrations/20260626000100_family_open_app_state.sql`
- Supabase 타입 정의에 `family_open_app_state` 추가
- 기존 저장 훅을 Supabase load/upsert 경로로 전환
- 원격 데이터 보정과 localStorage fallback 유틸 추가
- `.env.local`에 제공받은 Supabase URL과 publishable key 설정
- `.env.example`, `README.md`, `docs/MVP_DESIGN_SPEC.md`를 Supabase 원격 저장 기준으로 갱신
- E2E 테스트가 원격 상태 행을 기본 데이터로 초기화하도록 갱신

### 검증
- `pnpm run lint`: 통과
- `pnpm run typecheck`: 통과
- `pnpm run test`: 3 files, 8 tests 통과
- `pnpm run test:db`: 1 file, 1 test 통과
- `pnpm run test:e2e`: Chromium mobile/desktop, WebKit mobile 9 tests 통과
- `pnpm run build`: 통과
- 원격 Supabase 조회: `family_open_app_state` 테이블 접근 가능 확인

### 완료 확인
- 사용자가 Supabase에 테이블을 생성한 뒤 원격 저장 E2E 검증 완료
- 클라이언트 env를 Next.js 브라우저 번들에서 직접 참조하도록 `lib/env.ts` 수정
- E2E는 Supabase 상태 행을 기본 데이터로 초기화한 뒤 저장/새로고침 유지까지 검증

### 다음 단계
- 외부 공개 전에는 public anon write를 공유 코드 또는 Auth/RLS로 교체 필요
- 단일 JSON 행은 동시 편집 시 마지막 저장이 이기는 구조이므로, 여러 교사가 동시에 사용할 단계에서는 revision/충돌 처리 필요

## 2026-06-26 선생님/반 수정 삭제와 저장 상태 정리

### 제품 결정
- 선생님 삭제는 실제 배열 제거가 아니라 `isActive: false`로 숨기는 soft delete로 처리한다.
- 선생님 삭제 시 해당 선생님이 담임인 반의 `teacherId`는 비운다.
- 반 삭제는 활성 아이가 배정되어 있거나 마지막 남은 반이면 막는다.
- 선생님 생일은 새 등록/수정부터 연도 없이 월/일만 입력하고 저장한다.

### 완료
- `/teachers`에서 등록된 선생님 카드에 수정과 삭제 버튼을 추가했다.
- 선생님 등록/수정 모달을 공통화하고 생일 입력을 월/일 선택으로 변경했다.
- `/settings`에서 등록된 반 카드에 수정과 삭제 버튼을 추가했다.
- 반 삭제 실패 조건을 화면 안의 오류 메시지로 안내한다.
- 공통 저장 상태 배지에서 저장 시각 표시를 제거하고 `저장됨`, `저장 중`, `저장 실패`만 남겼다.
- Supabase 단일 JSON 저장 흐름은 유지했다.
- E2E를 선생님 수정/삭제, 반 수정/삭제, 삭제 차단, 새로고침 후 Supabase 유지 검증까지 확장했다.

### 검증
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 8 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `.\node_modules\.bin\playwright.cmd test`: 9 tests 통과. 원격 Supabase 접근 때문에 권한 상승으로 재실행함.
- `.\node_modules\.bin\next.cmd build`: 통과

### 다음 단계
- `pnpm run lint`, `pnpm run test`, `pnpm run test:db`는 PowerShell에서 `pnpm.exe` 접근 거부가 반복되어 동일 바이너리를 직접 실행해 검증했다.
- 단일 JSON 행은 동시 편집 시 마지막 저장이 이기는 구조이므로, 가족 외 공개 전에는 Auth/RLS 또는 revision 충돌 처리가 필요하다.

## 2026-06-26 반/담임 미지정 등록 허용

### 제품 결정
- 아이는 반 선택 없이 등록/수정할 수 있고, 미지정 상태는 `classId: ""`로 저장한다.
- 반 미지정 아이는 아이들 전체 목록에는 남기되 특정 반 출석 화면에는 포함하지 않는다.
- 선생님은 반 선택 없이 등록/수정할 수 있고, 미지정 상태에서는 어떤 반의 `teacherId`도 차지하지 않는다.
- 반은 담임 선생님 선택 없이 등록/수정할 수 있고, 미지정 상태는 `teacherId`를 비워 저장한다.

### 완료
- 아이 상세 모달 반 드롭다운에 `반 미지정` 선택지를 추가하고 기본값을 미지정으로 변경했다.
- 선생님 등록/수정 모달 반 드롭다운에 `반 미지정` 선택지를 추가하고 반 선택 없이 저장 가능하게 했다.
- 설정 화면 반 등록/수정 드롭다운에 `담임 미지정` 선택지를 추가하고 담임 없이 저장 가능하게 했다.
- 저장 훅 validation을 실제 ID가 들어온 경우에만 존재 여부를 확인하도록 완화했다.
- E2E에 담임 미지정 반 등록/새로고침/삭제와 반 미지정 아이 등록/새로고침 유지 검증을 추가했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 8 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `.\node_modules\.bin\playwright.cmd test`: 9 tests 통과. 원격 Supabase 접근 때문에 권한 상승으로 실행함.
- `.\node_modules\.bin\next.cmd build`: 통과

### 다음 단계
- 반 미지정 아이를 별도 필터로 보고 싶으면 `아이들` 화면 필터에 `반 미지정` 옵션을 추가하는 개선이 가능하다.

## 2026-06-26 상세 모달 삭제 confirm 정리

### 제품 결정
- 아이 삭제는 출석 기록 참조를 보존하기 위해 실제 배열 삭제가 아니라 `isActive: false` soft delete로 처리한다.
- 선생님 삭제는 기존처럼 `isActive: false`로 숨기고, 담임으로 연결된 반의 `teacherId`를 비운다.
- 반 삭제는 실제 반 배열에서 제거하고, 해당 반에 연결된 아이의 `classId`를 `""`로 비워 반 미지정 상태로 남긴다.
- MVP 범위에서는 별도 커스텀 삭제 다이얼로그 대신 브라우저 기본 `window.confirm`을 사용한다.

### 완료
- 아이 상세 모달에 `아이 삭제` 버튼을 추가했고, `/children` 및 `/attendance`에서 열린 상세 모달 모두 삭제를 실행할 수 있게 했다.
- 선생님 카드의 직접 삭제 버튼을 제거하고, 선생님 수정 모달 안에 `선생님 삭제` 버튼과 confirm 흐름을 추가했다.
- 설정 화면 반 카드의 직접 삭제 버튼을 제거하고, 반 수정 모달 안에 `반 삭제` 버튼과 confirm 흐름을 추가했다.
- `useFamilyOpenStore`에 `deleteChild` 액션을 추가하고, `deleteClass`가 연결 아이를 반 미지정으로 전환하도록 변경했다.
- Playwright 시나리오를 카드 직접 삭제 대신 모달 삭제 및 confirm 수락 흐름으로 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 8 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `.\node_modules\.bin\next.cmd build`: 통과
- `.\node_modules\.bin\playwright.cmd test`: 미실행. 원격 Supabase 상태 초기화/검증을 위해 네트워크 권한이 필요했으나, 권한 요청이 사용량 제한으로 거절되었다.

### 다음 단계
- 사용량 제한이 풀리면 `.\node_modules\.bin\playwright.cmd test`를 네트워크 권한으로 실행해 모달 삭제 confirm과 새로고침 유지 E2E를 완료한다.
- E2E가 통과하면 `goal.md`의 남은 검증 조건을 체크하고 삭제한다.

## 2026-06-26 Supabase DB 기준 저장 정리

### 확인
- 운영 배포 `https://seed-six-pearl.vercel.app`의 새 브라우저 세션에서 Supabase `family_open_app_state` 읽기 요청은 200으로 성공했다.
- 이전 `저장 실패`의 직접 원인은 Vercel `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 오입력으로 확인됐고, 이후 읽기 요청 기준으로는 환경변수 반영이 정상화됐다.
- 운영 저장 버튼 클릭 검증은 공유 Supabase 상태를 변경할 수 있어 실행하지 않았다.

### 완료
- 앱 초기 로딩에서 localStorage 선반영을 제거하고 Supabase `family_open_app_state` 읽기 결과만 상태 기준으로 사용하도록 변경했다.
- 앱 저장 시 localStorage 백업 쓰기를 제거하고 Supabase 저장 요청만 수행하도록 변경했다.
- Supabase 브라우저 클라이언트에서 Auth 세션 저장, 자동 갱신, URL 세션 감지를 비활성화했다.
- localStorage 읽기/쓰기 헬퍼와 저장 키 상수를 제거했다.
- E2E에 앱 상태 localStorage 키가 다시 생성되지 않는 회귀 확인을 추가했다.
- `instruction.md`, `docs/MVP_DESIGN_SPEC.md`, `README.md`를 Supabase DB 기준 저장 방식으로 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 8 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- `pnpm run lint`, `pnpm run test`, `pnpm run test:db`는 PowerShell에서 `pnpm.exe` 접근 거부가 발생해 동일 바이너리를 직접 실행했다.

### 다음 단계
- 이 변경은 로컬 저장소에만 적용되어 있으므로 운영 반영에는 재배포가 필요하다.
- 배포 후 새 브라우저 또는 기존 브라우저에서 새로고침하여 localStorage 없이 Supabase 읽기/저장이 되는지 확인해야 한다.
- 운영 저장 버튼 검증은 실제 DB 상태를 바꾸므로, 필요하면 제품 책임자 승인 후 짧은 테스트 데이터를 만들어 확인한다.

## 2026-06-26 통계 테스트 데이터 확인과 UI 보강

### 확인
- 운영 Supabase `family_open_app_state`를 읽기 전용으로 조회했다.
- 월간 큐티 1명은 2026-06-28 세션의 비활성 테스트 아이 `테스트아이1782461318678` 기록(`qtCompleted: true`) 때문에 발생했다.
- 운영 DB에는 비활성 테스트 선생님/아이 기록이 남아 있다. 삭제 또는 초기화는 운영 데이터 변경이므로 실행하지 않았다.

### 완료
- 월간 큐티 집계에서 활성 아이의 기록만 계산하도록 수정했다. 비활성 아이의 과거 테스트 큐티 기록은 통계에 포함되지 않는다.
- 출석 체크 화면의 반 드롭다운에 `전체` 옵션을 추가했고, 선택 시 반 미지정 포함 모든 활성 아이를 보여준다.
- 아이 등록/수정 모달의 부모님 정보에 관계 드롭다운을 추가했다: 아빠, 엄마, 기타.
- 기존 부모 데이터는 관계 값이 없으면 `기타`로 보정한다.
- 선생님 화면의 `등록된 선생님` 제목 옆에 활성 선생님 수를 표시한다.
- 홈 화면 상단에 `Seed` 타이틀과 초록색 풀잎 로고를 추가했다.
- `docs/MVP_DESIGN_SPEC.md`의 부모 데이터 모델에 관계 필드를 반영했다.

### 검증
- 운영 Supabase 읽기 전용 조회: 테스트 큐티 기록 원인 확인
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 10 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과

### 다음 단계
- 운영 DB에 남은 비활성 테스트 데이터 삭제/초기화가 필요하면 제품 책임자 승인 후 별도 작업으로 수행한다.
- E2E는 원격 Supabase 상태를 초기화하는 테스트라 운영 데이터 변경 위험 때문에 이번 작업에서 실행하지 않았다..

## 2026-06-26 아이 목록 보호자 표시 정리

### 완료
- `/children` 등록 아이 목록 카드에서 보호자 수와 등록일 대신 등록된 보호자 이름을 표시하도록 변경했다.
- 보호자 이름이 없으면 `미입력`으로 표시한다.
- 아이 상세 모달의 등록일 입력과 기존 저장 데이터는 유지해 데이터 호환성을 보존했다.
- E2E 기대값과 `docs/MVP_DESIGN_SPEC.md`의 아이 목록 표시 설명을 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 10 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- Playwright E2E는 원격 Supabase 상태를 초기화하는 테스트라 운영 데이터 변경 위험 때문에 실행하지 않았다.

### 다음 단계
- 운영 반영에는 재배포가 필요하다.

## 2026-06-26 정규화 DB 스키마 개편

### 제품 결정
- 기존 `family_open_app_state` 단일 JSON 저장은 이관 원본과 백업 용도로 유지한다.
- 앱의 주 저장 기준은 정규화 테이블로 전환한다: `organizations`, `teachers`, `classes`, `children`, `child_parents`, `attendance_sessions`, `attendance_records`.
- 로그인 없는 패밀리 오픈 UX는 유지하되, 모든 업무 테이블에 `organization_id`와 RLS를 둔다.
- 이번 단계의 RLS는 기본 조직 1개에 대해 `anon`/`authenticated` 읽기·쓰기를 허용한다. 공개 운영 수준의 권한 분리는 Auth 또는 공유 코드 결정 후 별도 작업으로 진행한다.

### 완료
- `supabase/migrations/20260626000200_normalized_family_schema.sql` 추가.
- 새 migration에 정규화 테이블, 인덱스, updated_at trigger, RLS 정책, grant를 포함했다.
- 기존 `family_open_app_state` JSON 데이터를 새 테이블로 이관하는 SQL을 migration에 포함했다.
- Supabase 타입 정의를 신규 테이블 기준으로 갱신했다.
- 앱 저장 어댑터를 단일 JSON upsert에서 정규화 테이블 읽기/쓰기 방식으로 교체했다.
- 저장 어댑터가 현재 store에 없는 반, 선생님, 아이 행을 정리하도록 해 테스트 초기화와 상태 덮어쓰기가 새 테이블 기준으로 동작하게 했다.
- Playwright 원격 초기화 helper도 새 저장 어댑터를 사용하도록 갱신했다.
- `README.md`, `instruction.md`, `docs/MVP_DESIGN_SPEC.md`, DB 테스트를 정규화 DB 기준으로 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 10 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- Playwright E2E는 원격 Supabase 상태를 초기화하는 테스트라 운영 데이터 변경 위험 때문에 실행하지 않았다.

### 다음 단계
- 운영 Supabase에 `20260626000200_normalized_family_schema.sql` migration을 적용해야 배포본이 새 테이블을 사용할 수 있다.
- migration 적용 전 이 코드가 먼저 배포되면 신규 테이블이 없어 `저장 실패`가 표시될 수 있다.
- 공개 운영 전에는 로그인 또는 공유 코드 기반 권한 정책을 결정하고 RLS를 기본 조직 공개 쓰기에서 교체해야 한다.

## 2026-06-26 아이 아바타 표시 정리

### 완료
- `/children` 등록 아이 목록에서 보호자 이름 앞 `보호자` 접두어를 제거했다.
- 사진이 없는 아이 아바타를 공통 컴포넌트로 분리하고, 남자/여자/미입력 성별에 따라 다른 색상을 적용했다.
- `/attendance` 출석 체크 행의 아이 이름 앞에도 아이 목록과 같은 아바타를 추가했다.
- 아이 상세 모달의 사진 미입력 상태도 같은 성별별 아바타 색상을 따른다.
- E2E 기대값과 `docs/MVP_DESIGN_SPEC.md`의 화면 설명을 갱신했다.

### 검증
- `pnpm run typecheck`: 통과
- `.\node_modules\.bin\eslint.cmd .`: 통과
- `.\node_modules\.bin\vitest.cmd run`: 3 files, 10 tests 통과
- `.\node_modules\.bin\vitest.cmd run --config vitest.db.config.ts`: 1 file, 1 test 통과
- `pnpm run build`: 통과
- Playwright E2E는 원격 Supabase 상태를 초기화하는 테스트라 운영 데이터 변경 위험 때문에 실행하지 않았다.

### 다음 단계
- 운영 반영에는 재배포가 필요하다.

## 2026-10-25 CSV 학년 추가 검증 완료
- [x] 이름 다음 학년 열을 추가한 68행/5열 CSV를 생성했다. 학년은 같은 조직/그룹의 등록 반 이름 1~6학년으로 확인했고 생년월일로 추정하지 않았다.
- 기존 임시 파일이 현재 작업공간에 없어 동일 대상/가나다순으로 운영 DB를 읽기 전용 재조회해 재생성했다. 이전 파일과 직접 셀 비교는 불가했으며, 현재 DB 원본과 모든 셀을 대조했다.
- Import-Csv로 전 셀/헤더/행 수 검증, 별도 DB 학년별 인원 7/12/15/10/9/15명 일치, UTF-8 BOM/CRLF/Git 제외 검증 통과.
- 산출물: test-results/exports/seed-elementary-children-2026-10-25.csv. DB 쓰기/앱/배포 변경 없음. 기존 미완료 목표는 보존한다.
