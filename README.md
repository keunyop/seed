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

원격 프로젝트에는 `supabase/migrations`의 migration을 파일명 순서대로 모두 적용해야 합니다. 장결 기능을 사용하려면 최신 `20260909000300_elementary_registration_backfill.sql`까지 앱 배포 전에 적용해야 합니다. 현재 구현은 로그인 없는 패밀리 오픈을 위해 기본 조직 1개에 대해 publishable key 공개 읽기/쓰기를 허용하며, DB 복합 외래키가 서로 다른 그룹 row 연결을 거부합니다.


## 장결·비활동 기능 적용 순서

1. Supabase SQL Editor 또는 기존 migration 배포 도구로 `20260909000100_child_long_absence.sql`을 적용합니다. 수동 결정용 열과 조회/저장 함수·출석 trigger를 추가하며, 기존 출석·아이 데이터를 삭제하지 않습니다.
2. 이어서 `20260909000200_child_inactive.sql`과 `20260909000300_elementary_registration_backfill.sql`을 적용합니다. 비활동 상태/RPC를 추가하고, 초등부의 빈 등록일만 2026-01-01로 보완합니다. 사용자 요청으로 현재 운영 DB의 해당 4명은 2026-09-09에 이미 보완했으며, 날짜 migration은 다시 실행해도 기존 값을 바꾸지 않습니다.
3. 앱을 배포하고 기존에 열어 둔 브라우저를 새로고침합니다. 이전 앱은 관리 저장에서 출석을 다시 쓰므로 새 앱으로 전환해야 합니다.
4. 초등부 비활동 체크/해제·새로고침 유지·출석 제외·아이 목록 하단/인원 제외와 아이 상세 장결 체크/해제, 출석 후 장결 해제, 출석·아이 목록 필터, 통계 도넛 명단을 확인합니다.

자동 장결은 DB가 조직 시간대와 기존 출석 기록으로 조회 시 계산합니다. 앱이 닫혀 있어도 다음 조회에 기간 경과가 반영되며 cron/새 환경변수는 필요하지 않습니다. 등록일 미입력은 DB 생성일을 기준으로 계산합니다. 최초 조회 실패 시 쓰기를 막고 재시도 안내를 표시합니다. 이번 작업에서는 요청된 등록일 4건만 운영 데이터에 반영했으며, 비활동 스키마 적용과 앱 배포는 별도로 진행해야 합니다.

`pnpm test:db`는 PostgreSQL 15 이상 로컬 실행 파일이 있으면 workspace `tmp`의 독립 임시 클러스터와 포트 55432에서 전체 migration·장결·RLS를 실제 실행합니다. 운영 연결 설정과 기존 DB는 사용하지 않습니다. 필요하면 `TEST_POSTGRES_BIN`에 PostgreSQL bin 디렉터리를 지정합니다. 실행 파일이 없는 환경에서는 실제 DB 테스트가 skip되므로, 출시 검증에는 PostgreSQL을 설치한 환경에서 통과 결과가 필요합니다.
