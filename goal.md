# Goal

## 작업
- 한 문장으로 설명: 아이 상세 비활동 저장 오류의 원인을 확인하고 누락된 운영 스키마 적용으로 복구한다.
- 사용자에게 주는 가치: 비활동 체크/해제를 저장할 수 있다.

## 범위
### 포함
- 읽기 전용 운영 스키마 진단, 기존 migration 검증과 적용 안내.
### 제외
- 운영 아이 상태 임의 변경, 데이터 초기화, 앱 기능 및 권한 변경.

## 현재 상태
- 관련 화면/경로: 아이 상세, lib/family/supabase-store.ts.
- 관련 테이블/마이그레이션: children, 20260909000200_child_inactive.sql.
- 관련 테스트: tests/db/long-absence.test.ts, tests/db/child-inactive.sql.

## 가정과 결정 기록
- [2026-09-10] 운영 children?select=is_inactive&limit=0은 HTTP 400 / 42703(column children.is_inactive does not exist). long_absence_manual 조회는 HTTP 200. 아이 데이터 읽기/쓰기는 하지 않았다.
- [2026-09-10] 현재 publishable key만 있으며 관리자 DB 연결 또는 Supabase SQL 도구가 없다. 앱 코드 변경 대신 이미 준비된 migration 적용이 필요하다.

## 완료 조건
- [x] 실제 운영 응답으로 원인을 확인한다.
- [ ] 기존 migration의 비활동 변경, 과거 기록 보존, 조직/AWANA 접근 차단 테스트가 통과한다.
- [ ] 운영에 비활동 migration을 적용한다.
- [ ] 운영 상세에서 체크/해제와 새로고침 유지가 확인된다.
- [ ] 진행 기록에 증거와 후속 절차를 기록한다.

## 테스트 계획
- 정적 검사: 코드 변경 없음, git diff --check.
- 단위 테스트: 기존 저장 helper 테스트.
- 데이터베이스/RLS 테스트: pnpm run test:db, 격리 로컬 PostgreSQL만 사용.
- E2E 테스트: 운영 적용 후 원래 변경하려던 아이에서 저장과 새로고침 확인. 운영 초기화 테스트 금지.
- 수동 확인 화면 크기: UI 변경 없음.

## 위험과 되돌리기
- 위험: 운영 적용 전까지 오류가 계속된다.
- 롤백 방법: migration은 기존 아이/출석을 삭제하지 않는다. 문제가 있으면 기능 사용을 중단하고 상태 열은 임의 삭제하지 않는다.

## 검증 결과
- 실행한 명령: REST limit=0 스키마 조회.
- 결과: 비활동 열 누락, 장결 열 존재 확인. OpenAPI 조회는 401로 RPC 존재 여부 확인 불가.
- 남은 문제: 관리자 권한을 가진 Supabase SQL Editor에서 기존 비활동 migration 적용 후 저장 확인 필요.
- 추가 검증: pnpm exec vitest run tests/unit/supabase-store.test.ts 25/25 통과, git diff --check 통과. 앱 코드 변경 없음.

## 2026-09-10 문서 인코딩 복구
- 목표/범위: 이전 진단에서 추가한 PROGRESS.md와 goal.md의 손상된 한글을 복구하고 기존 기록을 보존한다.
- 완료 조건: 추가 기록 한글 정상, 기존 진행 기록과 Git 원본의 줄바꿈 정규화 후 일치, UTF-8 엄격 디코딩 성공.
- 테스트 계획: 저장 후 파일 재조회, 기존 본문 비교, git diff --check.