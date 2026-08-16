# 좀보이드 G-Portal 서버 모드 세팅 — 작업 노트 (2026-08-16)

## 배경
숨고 견적 의뢰: Project Zomboid 서버에 지도/무기/차량/편의성/번역 모드 전체 카테고리 설치, 충돌 정리,
서버 설정 적용. 새로 세팅하는 서버, G-Portal 호스팅 사용 예정.
견적 80,000원 / 2~3일 이내.

## ⚠️ 현재 세션에서 발생한 차단 사항
이 작업 환경(Claude Code 원격 세션)의 네트워크 egress 정책이 Steam 관련 도메인을 전부 차단하고 있습니다.

- `steamcommunity.com` → 프록시 403 (org egress policy denial)
- `api.steampowered.com` (ISteamRemoteStorage/GetCollectionDetails) → 프록시 403 (동일)

즉 이 세션에서는 Steam Workshop 컬렉션 페이지나 Steam Web API에 직접 접근해서
개별 모드의 Workshop ID를 수집할 수 없습니다. 정책성 차단이라 우회 시도는 하지 않았습니다
(우회하면 잘못된/추측성 Workshop ID가 서버 설정에 들어가 실제 서버가 깨질 위험이 있음).

**아래 4개 컬렉션은 이번 세션에서 내용 확인·재검증을 못 했습니다:**
- 무기: https://steamcommunity.com/sharedfiles/filedetails/?id=3504737000
- 차량: https://steamcommunity.com/sharedfiles/filedetails/?id=3504706911
- 편의성: https://steamcommunity.com/sharedfiles/filedetails/?id=3504744877
- 번역: https://steamcommunity.com/sharedfiles/filedetails/?id=3505131639

지도 컬렉션(143개 확인됨, id=3504656247)도 이전 세션에서 "존재/개수"만 확인되었을 뿐,
개별 모드의 Workshop ID / Mod ID 목록 자체는 이번 대화 기록에 남아있지 않습니다.

### 진행을 위해 필요한 것 (택1)
1. 이 세션에 대해 steamcommunity.com / api.steampowered.com 아웃바운드를 허용해 주시거나,
2. 각 컬렉션 페이지를 브라우저에서 열어 모드 목록(이름 + Workshop ID)을 텍스트/스크린샷으로 전달,
3. Steam에서 컬렉션을 구독한 뒤 로컬 클라이언트의 `mods` 폴더 또는 워크샵 구독 목록을 export해서 전달.

## 확인된 사실 (의뢰인 제공, 검증 불필요)
- 원본 "통합본" 컬렉션(480개, id=3499887328)은 Steam 커뮤니티 가이드라인 위반으로 삭제되어
  사용 불가 (제작자 본인에게만 보임).
- 제작자가 멀티플레이용으로 분리한 서브 컬렉션 5개 (위 링크들) — 존재 여부는 무기/차량/편의성/번역
  4개는 재확인 필요, 지도는 143개 확인됨.

## 필수 유틸 모드 (확정)
| 이름 | Workshop ID | Mod ID |
|---|---|---|
| Mod Manager | 2694448564 | ModManager |
| Mod Manager: Server | 2725216703 | ModManagerServer |
| Mod Manager: Load From Collection | 3112199765 | ModManagerLoadFromCollection |

## 권장 로드 순서
모드 매니저 → 타일/지도 → 무기 → 차량 → 편의성 → 번역

## 알려진 충돌과 해결 규칙
1. Cedar Hill ↔ Overlook Hotel: Overlook Hotel을 Cedar Hill보다 위로 배치, 또는 Cedar Hill B41 구독 해제
2. 배드폴즈 ↔ 뉴터시: 뉴터시 → 뉴터시 커넥션 로드 → 배드폴즈 순서
3. 코라이어돈 ↔ 더커담: 코라이어돈을 더커담보다 위로 배치
4. 그린포트 ↔ 더커담: 더커담을 그린포트보다 위로 배치
5. 포트 녹스 가는 길 ↔ 배드폴즈: 포트 녹스 가는 길을 배드폴즈보다 위로 배치
6. 소닉 메가몰 ↔ 차이나타운: 차이나타운을 메가몰보다 위로 배치 (완전 해결은 어려움)
7. 선셋 레이크(Tile 2 item convertor): 제외 시 정수기 관련 경미한 에러 발생 가능

## servertest.ini 목표 형식 (지도/무기/차량/편의성/번역 ID는 아직 미확정)
```ini
WorkshopItems=2694448564;2725216703;3112199765;<지도모드ID들>;<무기모드ID들>;<차량모드ID들>;<편의성모드ID들>;<번역모드ID들>
Mods=ModManager;ModManagerServer;ModManagerLoadFromCollection;<지도ModID들>;<무기ModID들>;<차량ModID들>;<편의성ModID들>;<번역ModID들>
```

## 준비된 산출물 (이번 세션에서 작성)
- `scripts/fetch_workshop_collections.py` — Steam이 열려 있는 환경(본인 PC 등)에서 실행하면
  5개 컬렉션의 Workshop ID/제목/Mod ID를 자동 수집하고, 알려진 충돌 규칙에 따라 카테고리 내
  순서를 재배치해서 `output/servertest_fragment.ini` (WorkshopItems=/Mods= 완성본)까지 생성함.
  Mod ID를 못 찾은 항목은 `output/manual_check.md`에 목록화됨 — 워크샵 페이지에서 직접 확인 필요.
- `config/servertest.ini.template` — WorkshopItems/Mods 자리 표시자 + 흔히 쓰는 일반 서버 설정
  초안(PVP, 세이프하우스, 인원수 등). 실제 값은 의뢰인 요구사항과 대조해서 확정 필요.
- `notes/gportal-deploy-guide.md` — G-Portal 패널의 모드 전용 UI / 파일 관리자 / FTP 세 가지
  경로로 servertest.ini를 반영하는 절차와 반영 후 점검 항목.

## 남은 작업 (블로킹 해제 후 진행)
1. `scripts/fetch_workshop_collections.py`를 Steam 접근 가능한 환경에서 실행 (또는 컬렉션
   페이지를 직접 열어 무기/차량/편의성/번역 링크 생존 여부와 모드 목록을 수동 확인)
2. `output/manual_check.md`에 남은 Mod ID 수동 채워 넣기
3. `output/servertest_fragment.ini`의 UNKNOWN_MODID_* 항목 제거 확인 후
   `config/servertest.ini.template`의 WorkshopItems=/Mods= 줄 교체
4. G-Portal 접속 정보(계정 또는 FTP) 전달받으면 `notes/gportal-deploy-guide.md` 절차로 반영
5. 충돌 목록 기준으로 최종 로드 순서 서버 재시작 후 실사용 검증
