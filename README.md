# Seed Attendance

주일학교 교사가 모바일에서 초등부 출석·큐티와 AWANA 출석·암송을 분리해 빠르게 기록하는 패밀리 오픈 MVP 웹앱입니다.

## 현재 상태

- 로그인 없는 패밀리 오픈 MVP로 범위가 변경되었습니다.
- Next.js App Router, TypeScript strict, Tailwind CSS v4, pnpm 기반입니다.
- 데이터는 Supabase 정규화 업무 테이블(`organizations`, `teachers`, `classes`, `children`, `child_parents`, `attendance_sessions`, `attendance_records`, `attendance_memos`)에 저장합니다. 모든 업무 row는 `ministry_group`으로 초등부와 AWANA를 분리합니다.
- 업무 데이터는 브라우저 `localStorage`에 저장하지 않고 Supabase DB를 기준으로 읽고 씁니다. 현재 그룹과 그룹별 마지막 로그인 교사만 브라우저 UI 선택값으로 저장합니다.
- 앱 시작 시 이전 localStorage 저장 키(`seed-family-open-store-v1`)가 남아 있으면 삭제합니다.
- 앱 런타임은 테스트용 기본 샘플 데이터를 초기 화면이나 빈 DB fallback으로 표시하지 않습니다. Supabase 로딩 중에는 로딩 상태를, 데이터가 없으면 빈 상태를 표시합니다.
- 기존 `family_open_app_state` 단일 JSON 테이블은 이관 원본과 백업 용도로 유지합니다.
- 아이 상세 정보와 보호자 연락처, 선택한 사진 Data URL도 Supabase 정규화 테이블에 저장합니다. 아이·선생님 사진은 `사진 찍기`와 `앨범에서 선택`을 분리해 제공하고, 160KB를 넘는 휴대폰 사진은 브라우저에서 자동 축소합니다. 기존 아이의 새 사진은 처리 직후 사진 한 필드만 바로 저장하며 실패하면 모달에서 재시도할 수 있습니다.
- 생년월일을 모르는 아이는 생일 필드를 비워 등록할 수 있으며, 월간 생일자 통계에서는 제외됩니다.
- 모든 화면 상단의 Seed 타이틀 옆에서 `초등부`와 `AWANA`를 전환합니다. 명단·반·선생님·출석·메모·통계는 선택 그룹만 조회하고 저장합니다.
- 초등부 출석 화면은 큐티와 월간 현황을 제공합니다. AWANA는 큐티 대신 암송을 체크하고, 월 선택 없이 저장된 모든 날짜를 최신순으로 확인·수정하는 전체 현황을 제공합니다.
- 초등부는 기록 없는 지난 주일을 포함해 8주 연속 결석 시 장결로 표시합니다. 출석하거나 상세정보에서 직접 해제하면 0주부터 다시 계산합니다. 출석은 기본 장결 제외, 아이들 목록은 기본 전체이며 각 목록 체크박스로 바꿀 수 있습니다. 통계의 장결 도넛을 누르면 명단을 확인합니다.
- 초등부 상세의 비활동 체크는 출석부에서 항상 제외하되 아이 목록 맨 아래에 태그와 함께 남깁니다. 등록 인원과 현재 아이 현황 도넛은 비활동을 제외하며 과거 출석 이력과 장결 계산은 유지합니다.
- 일별 아이 카드의 한 줄 메모는 해당 날짜의 최신값만 저장되며, 댓글형 `이번 주 메모`와 별도로 관리됩니다.
- 통계는 최근 4주 출석자와 현재 월의 이전 1개월부터 이후 2개월까지의 활동 완료자를 막대그래프로 보여줍니다. 초등부는 같은 4개월 생일자를 표시하고, AWANA는 생일 카드를 숨깁니다. 2026년 7월~2027년 6월 전체 추이와 최근 막대별 상세, 선생님 통합 메모도 제공합니다.
- 현재는 로그인 없는 기본 조직 1개 공개 쓰기 방식이며, 공개 운영 전에는 Supabase Auth 또는 공유 코드 기반 권한을 별도 설계해야 합니다.

## 개발 명령

```bash
pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:db
pnpm test:e2e:mock
pnpm test:e2e
pnpm build
```

`test:e2e:mock`은 모든 Supabase REST 요청을 브라우저에서 가로채 운영 데이터를 변경하지 않습니다. 원격 Supabase 상태를 초기화하는 `app-shell` E2E는 `E2E_ALLOW_REMOTE_RESET=1`을 명시한 전용 테스트 프로젝트에서만 실행됩니다.

## 환경변수

실행에는 `.env.local`의 Supabase 공개 설정이 필요합니다.

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

현재 운영은 Quizeey의 seed 스키마를 사용합니다. 공유 프로젝트 구축에는 아래 DB 통합 절차의 누적 migration만 적용하며 과거 public migration을 일괄 적용하지 않습니다. 현재 구현은 로그인 없는 패밀리 오픈을 위해 기본 조직 1개에 대해 publishable key 공개 읽기/쓰기를 허용하며, DB 복합 외래키가 서로 다른 그룹 row 연결을 거부합니다.


## 이전 단독 프로젝트의 장결·비활동 적용 이력

아래 순서는 이전 전 public 스키마의 이력입니다. 현재 운영 seed 스키마에는 모두 포함되어 있으므로 Quizeey에서 아래 과거 파일을 다시 실행하지 않습니다.

1. Supabase SQL Editor 또는 기존 migration 배포 도구로 `20260909000100_child_long_absence.sql`을 적용합니다. 수동 결정용 열과 조회/저장 함수·출석 trigger를 추가하며, 기존 출석·아이 데이터를 삭제하지 않습니다.
2. 이어서 `20260909000200_child_inactive.sql`과 `20260909000300_elementary_registration_backfill.sql`을 적용합니다. 비활동 상태/RPC를 추가하고, 초등부의 빈 등록일만 2026-01-01로 보완합니다. 사용자 요청으로 현재 운영 DB의 해당 4명은 2026-09-09에 이미 보완했으며, 날짜 migration은 다시 실행해도 기존 값을 바꾸지 않습니다.
3. 앱을 배포하고 기존에 열어 둔 브라우저를 새로고침합니다. 이전 앱은 관리 저장에서 출석을 다시 쓰므로 새 앱으로 전환해야 합니다.
4. 초등부 비활동 체크/해제·새로고침 유지·출석 제외·아이 목록 하단/인원 제외와 아이 상세 장결 체크/해제, 출석 후 장결 해제, 출석·아이 목록 필터, 통계 도넛 명단을 확인합니다.

자동 장결은 DB가 조직 시간대와 기존 출석 기록으로 조회 시 계산합니다. 앱이 닫혀 있어도 다음 조회에 기간 경과가 반영되며 cron/새 환경변수는 필요하지 않습니다. 등록일 미입력은 DB 생성일을 기준으로 계산합니다. 최초 조회 실패 시 쓰기를 막고 재시도 안내를 표시합니다. 등록일 보완과 비활동 스키마는 현재 운영에 반영되어 있으며, 2026-10-20 새 DB에서 저장과 새로고침 유지까지 확인했습니다.

`pnpm test:db`는 PostgreSQL 15 이상 로컬 실행 파일이 있으면 workspace `tmp`의 독립 임시 클러스터와 포트 55432에서 전체 migration·장결·RLS를 실제 실행합니다. 운영 연결 설정과 기존 DB는 사용하지 않습니다. 필요하면 `TEST_POSTGRES_BIN`에 PostgreSQL bin 디렉터리를 지정합니다. 실행 파일이 없는 환경에서는 실제 DB 테스트가 skip되므로, 출시 검증에는 PostgreSQL을 설치한 환경에서 통과 결과가 필요합니다.

## 2026-10-20 Supabase DB 통합

운영 Seed는 **Quizeey 프로젝트의 전용 seed 스키마**를 사용한다.

- 목적지: tfkhnrbshvyfmrzxqfmq / us-west-2.
- 원본: rwkoxxdmfuscmxufuqvt. 최종 비교 후 anon/authenticated 쓰기를 차단했고 데이터는 보존했다.
- 운영 사이트: https://seed-six-pearl.vercel.app
- 최신 운영 배포: dpl_5vLFrnWdc8VMKBFTWKKmumcSmDRs / READY (초등부 큐티 명단 복사 문구 정리). DB 통합 최초 배포는 dpl_H8YdCUUakUPL62BuuumngxL2ufgm이다.
- 브라우저/서버 client는 모두 db.schema = "seed"를 명시한다. URL과 publishable key는 같은 목적지 프로젝트의 값이어야 한다.

### 선택 근거

2026-10-20 실제 PostgreSQL 크기와 API gateway 로그:

| 항목 | Seed | Rubricheck | Quizeey |
| --- | ---: | ---: | ---: |
| 전체 DB (10진 MB) | 27.35 | 13.95 | 47.39 |
| 앱 테이블·인덱스·TOAST (MB) | 15.51 | 1.24 | 35.54 |
| 10/19 21:00–10/20 21:00 UTC gateway 요청 | 0 | 215 | 7,309 |
| 10/18 Vancouver 주일 00:00–24:00 요청 | 475 | 241 | 2,792 |
| 조사 시 client 연결 / 최대 연결 | 7 / 60 | 7 / 60 | 10 / 60 |
| Supabase Auth 사용자 | 0 | 0 | 1 |
| 파일 Storage 객체 | 0 | 0 | 0 |
| 지역 | us-west-2 | us-east-1 | us-west-2 |

같은 24시간 범위와 주일 사용량을 비교했다. gateway 요청은 사용자 수나 SQL 실행 횟수가 아니며, 순간 연결에는 조사 연결도 포함된다. 누적 DB 통계는 초기화 시점이 달라 부하 순위에 사용하지 않았다. CPU/RAM 사용률·월 egress·실제 compute 등급·청구서는 연결 도구에서 제공하지 않아 확인하지 못했다.

두 후보 모두 용량은 충분하다. Quizeey는 Seed와 같은 지역이고 관측된 일일 요청량은 평균 초당 0.09건 미만이다. Rubricheck에는 결제·크레딧 원장이 있어 별도로 유지하기로 했다. 이는 관측량과 업무 영향도를 바탕으로 한 판단이며 부하 테스트 결과는 아니다. 이전 후 목적지 DB는 약 57.24MB, Seed 관계는 약 9.51MB다. 원본의 여유 페이지·bloat는 논리 복사에 포함되지 않는다.

### 비용과 원본 종료 — 남은 단계

세 프로젝트는 같은 Pro 조직이다. Pro 기본요금은 프로젝트마다 추가되는 금액이 아니다. 프로젝트별 compute를 줄이는 것이 절감 요인이다. Micro 공식 단가는 시간당 US$0.01344, 월 약 US$10이며, 실제 절감액은 원본 compute 등급·활성 시간·부가 옵션에 따라 달라진다. 통합 자체가 전체 egress를 줄이지는 않는다.

**현재 원본은 유료 조직에 남아 있어 비용 절감이 아직 시작되지 않았다.** Pro 프로젝트는 일시중지할 수 없다. 사용자는 원본 프로젝트 삭제를 명시 승인했으며 Supabase 대시보드에서 직접 처리하기로 했다. 연결 도구에는 프로젝트 삭제 기능이 없고, 사용자의 요청에 따라 CLI 로그인 시도를 취소했다. 마지막 조회에서 원본은 ACTIVE_HEALTHY였으며 삭제 완료는 아직 확인되지 않았다.

- 검토한 대안: Free 조직으로 원본을 옮겨 보관할 수 있다. 사용자의 최종 선택은 원본 삭제다.
- 사용자 선택: 이전 검증을 마친 원본 rwkoxxdmfuscmxufuqvt 삭제. 추가 백업은 요청하지 않았다. 삭제 완료 확인 전에는 비용 종료로 기록하지 않는다.
- 독립 Free 프로젝트를 운영 DB로 쓰는 방안도 현재 용량에는 맞지만, 낮은 활동량 자동 중지와 백업 조건을 감수해야 한다. 현재는 앱 재작성 없이 기존 Pro 프로젝트를 공유했다.

공식 근거: [Compute 과금](https://supabase.com/docs/guides/platform/manage-your-usage/compute), [조직 과금과 포함량](https://supabase.com/docs/guides/platform/billing-on-supabase), [유료 프로젝트 중지 제한](https://supabase.com/docs/guides/platform/free-project-pausing).

### 스키마·권한과 재현

공유 프로젝트의 새 구축에는 **20261020212525_consolidate_seed_schema.sql 한 파일**을 적용한다. 202606…~202609… migration은 이전 단독 프로젝트의 public 이력이다. 이들을 Quizeey에 일괄 적용하면 안 된다. 누적 migration은 새 seed 스키마만 구축하며 기존 public/quizeey_content/quizeey_private 객체·데이터를 변경하지 않는다. 실제 데이터는 별도 복사한다.

9개 테이블에 RLS와 기본 조직 범위를 유지했다. 제약 60개·독립 인덱스 26개·trigger 10개와 장결/비활동 RPC를 복제했다. RPC는 SECURITY INVOKER와 고정 search_path를 사용한다. anon/authenticated에는 CRUD만 주며 TRUNCATE/REFERENCES/TRIGGER는 허용하지 않는다.

스키마는 독립 프로젝트와 같은 보안 경계가 아니다. 기본 조직 공개 접근 정책, 프로젝트 API 역할·관리자·compute·장애·백업은 공유한다. Quizeey의 공개 키도 같은 anon 역할이므로 교사별 보호를 제공하지 않는다.

기존 노출 스키마가 public, graphql_public임을 확인하고 supabase/operations/expose-seed-api.sql로 seed를 추가했다. authenticator 역할의 PostgREST 설정 override이므로 향후 노출 목록도 기존 항목을 보존하며 SQL로 관리한다. 로컬 config.toml에도 seed를 추가했다.

일회성 도구와 SQL은 supabase/operations에 있다.

1. 비공개 test-results/operations/source.env에 원본 URL/공개 키, target-config.json에 목적지 URL/공개 키를 준비한다. 실제 값은 Git에 넣지 않는다.
2. transfer-seed.mjs backup으로 9개 테이블을 페이지 단위로 읽고 Windows DPAPI CurrentUser로 암호화한다. 개인정보는 로그에 출력하지 않는다.
3. 앱 연결 전 import-begin으로 user trigger만 잠시 끄고, 명시적 복사 허용 환경변수와 함께 copy를 실행한다. FK/RLS는 유지한다. 복사 후 import-finish로 trigger를 복원한다.
4. 모든 행의 필드·사진·타임스탬프를 비교한다. 이번 작업은 SHA-256 비교와 별도 DB 측 행 수/정렬 해시 비교가 모두 일치했다.
5. 원본 write-fence로 진행 중 작업 종료를 기다리고 새 쓰기를 막는다. 최종 해시가 다르면 최신 백업과 재동기화가 먼저다.
6. 앱 환경과 배포를 전환하고 실제 저장/새로고침을 확인한다. 구버전 브라우저는 원본에 저장할 수 없으므로 새로고침한다.

암호화 백업은 test-results/operations/seed-1792531798228.dpapi다. 같은 Windows 사용자로 복호화한다.

    node supabase/operations/transfer-seed.mjs inspect test-results/operations/seed-1792531798228.dpapi

copy는 운영 전환 전에만 source fence와 target import-begin을 확인한 뒤 실행한다. 허용값은 SEED_ALLOW_RESTORE = https://rwkoxxdmfuscmxufuqvt.supabase.co->https://tfkhnrbshvyfmrzxqfmq.supabase.co 이며, 작업 직후 환경변수를 제거한다.

### 검증과 복구

- ESLint·TypeScript·단위/컴포넌트 117개·격리 PostgreSQL 4개·mock E2E 30개·production build 통과.
- 실제 새 DB에 연결한 Chromium 390px/1280px·WebKit 390px에서 비활동 체크/해제·새로고침 유지·AWANA 이동·가로 overflow 없음을 확인했다. 같은 검증을 운영 사이트에서도 통과했다.
- 실제 출석·큐티·메모 합성 row 저장/재조회도 확인하고 합성 아이/출석/세션만 ID로 정리했다. 원본/목적지 9개 테이블 전체 행이 다시 일치했다.
- Quizeey 기존 함수·관계 ACL·RLS fingerprint가 동일하다. 기존 18개 테이블 중 16개는 전체 해시도 동일했다. admin_sessions와 rate_windows는 운영 중 각각 1행 늘었다. 이전 작업은 이 테이블에 쓰지 않았으며 해당 값을 복원/덮어쓰기 하지 않았다.
- Quizeey 홈페이지 HTTP 200. security advisor의 seed 관련 지적 없음. 다른 스키마의 기존 지적은 이번 범위에서 변경하지 않았다.

목적지에서 저장이 시작된 뒤 오래된 원본으로 바로 rollback하면 최신 데이터가 사라진다. 목적지 쓰기를 잠그고 최신 데이터를 백업/검증한 뒤 원본으로 역동기화하고, 원본 권한과 URL/키를 복원해 검증된 배포를 올린다. 이전 Vercel 배포만 되돌리지 않는다. source-write-unfence.sql은 최신 데이터 동기화 후에만 사용한다.

이번 배포는 검증한 workspace 소스를 직접 업로드했다. Git commit/push는 하지 않았다. **다음 Git 배포에도 이번 schema/client 변경이 반드시 포함되어야 한다.** 현재 운영 환경변수는 이미 Quizeey를 가리킨다.
# 초등부 주간 QT 퀴즈 (2026-11-28)

### 최신 변경 · 참여 명단과 14종 연출

- 교사 관리: 상태 요약, 날짜 목록, 1–4번 문항 탭, 원문 가져오기, 저장·상영 버튼.
- **상영 화면 열기**에서 학년별 참여 명단을 확인합니다. 참여 가능한 아이는 기본 체크되며 결석한 친구만 해제하면 됩니다. 지난주 **정답자**는 사유와 함께 체크 해제·선택 불가입니다. 오답만 냈던 아이는 선택됩니다.
- **참여 확정 · 상영하기**로 선택을 서버에 저장합니다. 당일 출석 체크는 필요 없으며 공식 출석부는 변경하지 않습니다. 선택은 해당 회차에만 적용됩니다. 시작 후에는 명단을 고정하고 진행 리셋 시 다시 선택합니다.
- 정답자는 해당 예배와 다음 달력 주에 제외됩니다. 오답자는 같은 문항 재추첨에서만 제외되고 다음 대상 문항과 다음 주에는 참여할 수 있습니다.
- 추첨은 14종이며 스피너·주사위·동전 던지기·슬롯머신·윷놀이·공룡/판다/로봇 캐릭터 행진이 추가됐습니다. 멜로디·화음·저음·리듬과 이름 공개 마무리음을 사용합니다. 소리 켜기/끄기와 동작 줄이기를 유지합니다.

**이번 변경은 코드 재배포와 새 SQL 1개 적용이 필요합니다.**
[20261129053647_quiz_participants_show.sql](./supabase/migrations/20261129053647_quiz_participants_show.sql)을 운영 Quizeey의 SQL Editor에서 한 번 실행하세요. 아직 운영에는 적용하지 않았습니다. 기존 migration 3개는 이미 적용되어 있으므로 다시 실행하지 않습니다. 예배 진행을 멈춘 상태에서 새 코드 배포와 이 migration을 함께 반영하고 기존 탭을 새로고침하세요. 구버전 화면은 새 효과를 지원하지 않습니다.

새 `qt_participants`는 학생 ID와 회차 연결만 저장하고 RLS/서버 전용 RPC를 사용합니다. 기존 문제·진행·학생·출석 데이터는 보존합니다. 기존 진행 중 회차는 계속 진행할 수 있으며, 리셋한 뒤에는 새 명단 확인을 거칩니다. 새 환경변수는 없습니다.

주간 편집, 상영 UI, 서버 RPC와 격리 테스트를 제공합니다. 사용자의 결정에 따라 **추가 비밀번호나 계정 인증 없이 기존 Seed 선생님 선택**을 사용합니다. 선택한 ID는 요청 헤더로 전달하고 모든 RPC에서 기본 교회·초등부·활성 교사인지 확인합니다. 이는 신원 인증이 아니며 편집 URL의 정답 원본은 공유 접근입니다. 상영 응답에서는 공개 단계 전까지 정답·해설을 제외합니다. 2026-11-28 새 UI 운영 배포(403d540)와 8종 효과 migration 적용을 완료했고 운영 API HTTP 200을 확인했습니다.

교사는 초등부 **출석 → 주간 QT 퀴즈**로 들어갑니다. `/quiz` 관리 화면의 **등록된 퀴즈**에서 날짜와 시작 전/진행 중/완료 상태를 보고 선택합니다. 새 주차는 예배 날짜 입력 후 **주간 퀴즈 열기**, 한국어·영어 원문 붙여넣기, **네 문항으로 미리보기**, 문항 탭에서 직접 수정, **네 문항 저장** 순서로 준비합니다. **첫 주 예시 불러오기**도 제공합니다. 질문·보기·해설 누락과 한·영 정답 충돌은 저장 전에 수정해야 합니다. 시작한 주차는 편집할 수 없으며 교회당 한 달력 주에 하나의 퀴즈를 저장합니다.

진행 중/완료 퀴즈를 선택하면 **진행 리셋**이 보입니다. 확인 후 해당 예배의 추첨·결석 건너뛰기·정답 기록을 지우고 문제 네 개를 보존한 채 1번 시작 전으로 돌아갑니다. 삭제된 정답자의 다음 주 제외도 취소됩니다. revision은 계속 증가하므로 오래된 상영 탭이나 중복 요청이 새 상태를 덮어쓰지 못합니다. 공식 출석에는 영향이 없습니다.

저장 후 **상영 화면 열기 → 참여 명단 확인 → 참여 확정 · 상영하기 → 전체화면 → 시작**을 누릅니다. 상영 경로는 `/quiz/play?date=YYYY-MM-DD`이며 정답표가 있는 편집 화면과 분리됩니다. 발표자 추첨, 결석 재추첨, 보기 선택, 수동 다음 문제/마치기를 제공합니다. 정답 시 색종이와 효과음으로 축하한 뒤 해설 모달이 열립니다. 한·영 동시/개별 표시와 페이지 넘김으로 긴 원문도 스크롤 없이 읽습니다. **문제 보기**나 Escape로 닫고 **말씀 보기**로 다시 열 수 있습니다. 상단 **소리 켜기**를 누르면 짧은 확인음이 나고, **소리 끄기**로 음소거합니다. 브라우저 오디오 준비가 늦어져도 효과음을 기다렸다 재생하며 미지원/실패 상태를 표시합니다. 새로고침과 연결 복구는 서버의 현재 상태를 이어 받으며 추첨이나 축하를 재실행하지 않습니다.

- 명단 기준: `seed.children.id`, 같은 기본 교회/`elementary`, `is_active=true`, `is_inactive=false`, 기존 `get_child_long_absence_states`가 장결 아님. 같은 교회/부서 반 이름이 `1학년`~`6학년`인 학생을 사용합니다. 반 미지정·학년 불명은 추측하지 않고 제외합니다. `children.name`만 발표자 이름으로 표시합니다.
- 1·3번은 1–3학년, 2·4번은 4–6학년입니다. 당일 출석 체크는 필요하지 않습니다. 퀴즈는 학생·공식 출석 테이블을 수정하지 않습니다.
- 결석 건너뛰기는 해당 예배 전체, 오답은 해당 문제, 정답은 해당 예배와 바로 다음 달력 주에만 제외됩니다. 예배 날짜는 교회 현지 달력 날짜이며 일요일 시작 주차입니다. 휴회 주를 건너 제외 기간을 연장하지 않습니다.
- 행 잠금과 revision 비교로 동시 조작/재시도를 직렬화합니다. 이미 사용된 revision은 현재 상태를 반환합니다. 서버가 균등 추첨한 학생 ID와 연출을 먼저 저장합니다. 별·양·보물상자·풍선·로켓·꽃·파도·무지개·스피너·주사위·동전·슬롯머신·윷놀이·캐릭터 행진 14종을 한 바퀴 동안 중복 없이 사용하며 순환 경계도 연속 중복하지 않습니다. 기존 예배에 남은 효과 목록은 먼저 소진한 뒤 14종으로 전환합니다.

추가 migration: [20261129024542_weekly_qt_quiz.sql](./supabase/migrations/20261129024542_weekly_qt_quiz.sql). 2026-11-28 공유 운영 프로젝트에 `weekly_qt_quiz`로 적용했습니다. 과거 `public` migration이나 이 파일을 공유 프로젝트에 중복 적용하지 마세요. 새 테이블은 `qt_quizzes`, `qt_draws`이며 RLS를 활성화하고 `anon`/`authenticated` 직접 접근을 금지합니다. RPC는 `SECURITY INVOKER`, 고정 search_path, 서버 전용 실행 권한을 사용하며 기존 학생 ID에 복합 FK로 연결합니다. 서버 역할의 주간 조회와 ACL을 실제 DB에서 검증했습니다.

8종 효과용 추가 migration: [20261129043230_quiz_projection_effects.sql](./supabase/migrations/20261129043230_quiz_projection_effects.sql). **운영 적용 완료**: 새 UI 배포 후 `quiz_projection_effects`로 적용했으며 원격 이력 버전은 `20261129045654`입니다. 다시 실행할 필요가 없습니다. 기존 추첨과 문제는 보존하며 효과 제약과 다음 추첨 목록만 확장합니다. 학생 144명/공식 출석 1339건의 전체 행 해시가 적용 전후 동일하며 RLS/서버 전용 실행 권한을 확인했습니다. 2026-11-29 테스트 예배는 앞선 요청에 따라 초기화했고, 이번 적용 중 새로 진행된 상태는 유지했습니다.

목록/리셋용 추가 migration: [20261129050244_quiz_library_reset.sql](./supabase/migrations/20261129050244_quiz_library_reset.sql). **운영 적용 완료**(`20261129051009/quiz_library_reset`)이며 재실행할 필요가 없습니다. 교사 범위를 확인하는 서버 전용 `qt_list`/`qt_reset`을 추가했고 실제 운영 퀴즈 리셋은 실행하지 않았습니다.

서버 DB 호출에는 `SUPABASE_SECRET_KEY` 설정이 필요합니다. 교사가 입력할 비밀번호가 아닌 서버 배포 설정이며 `NEXT_PUBLIC_` 변수에 넣지 마세요. 현재 기본 출석부의 공개 접근 정책은 유지합니다. 원격 초기화 E2E는 사용하지 않으며 퀴즈 테스트는 `pnpm exec vitest run tests/unit/quiz-parser.test.ts tests/unit/quiz-route.test.ts`, `pnpm run test:db`, `pnpm exec playwright test tests/e2e/quiz-mock.spec.ts`로 실행합니다. 브라우저 테스트는 API mock, DB 테스트는 임시 로컬 PostgreSQL입니다. HTTP 통합 테스트는 실제 Route와 Supabase client의 RPC 요청을 로컬 SQL로 연결합니다. 운영 API는 별도 읽기 요청으로 정상 연결과 초기화 상태를 확인했으며, 자동화된 전체 진행 테스트는 운영 데이터를 변경하지 않습니다.
