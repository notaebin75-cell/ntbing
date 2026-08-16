# G-Portal에 servertest.ini 반영하는 방법

이 세션에는 실제 G-Portal 계정/서버 접속 정보가 없어서 자동으로 업로드하는 것은
불가능합니다. 접속 정보(계정, 서버 ID, FTP 정보)를 전달해 주시면 이어서 자동화를
시도할 수 있고, 그 전까지는 아래 절차를 직접 따라 하시면 됩니다.

## 방법 A — G-Portal 웹 패널의 "모드" 전용 탭 사용 (권장, 가장 안전)

Project Zomboid 서버는 G-Portal 패널에 Workshop Mods 전용 UI가 있는 경우가 많습니다.

1. https://www.g-portal.com 로그인 → 내 서버 목록에서 좀보이드 서버 선택
2. 좌측 메뉴에서 "설정(Settings)" 또는 "게임 설정(Game Settings)" 진입
3. "Mods" / "Workshop Mods" 섹션 확인
   - `Workshop Items` 칸에 세미콜론(;)으로 구분된 Workshop ID 목록 붙여넣기
   - `Mods` 칸에 세미콜론으로 구분된 Mod ID 목록 붙여넣기
   - `output/servertest_fragment.ini` (스크립트 실행 결과) 또는
     `config/servertest.ini.template` 완성본의 두 줄을 그대로 복사하면 됨
4. 저장 후 서버 재시작

## 방법 B — 설정 파일 직접 편집 (File Manager)

전용 Mods UI가 없는 플랜이거나 세부 설정을 직접 만지고 싶은 경우:

1. G-Portal 패널 → 서버 선택 → "파일 관리자(File Manager)" 진입
2. 서버 저장 경로 하위에서 `Zomboid/Server/<서버이름>.ini` (기본 서버명이면 `servertest.ini`) 탐색
3. 파일을 열어 `WorkshopItems=`, `Mods=` 줄을 완성된 값으로 교체
   - 다른 값(PVP, MaxPlayers 등)도 이 파일에서 같이 관리됨 — `config/servertest.ini.template` 참고
4. 저장
5. 패널의 "재시작(Restart)" 버튼으로 서버 재기동 (설정 변경은 재시작 후 적용)

## 방법 C — FTP/SFTP 클라이언트 사용

1. G-Portal 패널 → "FTP 액세스" 탭에서 호스트/포트/계정/비밀번호 확인
2. FileZilla, WinSCP 등으로 접속
3. `Zomboid/Server/<서버이름>.ini` 파일을 로컬로 다운로드 → 백업 보관
4. 로컬에서 `WorkshopItems=`, `Mods=` 줄 수정 (또는 완성된 템플릿으로 전체 교체)
5. 서버로 재업로드 (덮어쓰기)
6. 패널에서 서버 재시작

## 반영 후 확인할 것

1. 서버 콘솔/로그에서 다음 문구 확인
   - `Mod ID not found` / `Workshop item ... failed to download` → 해당 ID 오타 또는
     Mod ID와 Workshop ID 매칭 오류일 가능성 높음
   - 특정 지도가 로드 안 됨 → 로드 순서 문제 (노트의 충돌 규칙 참고)
2. 클라이언트에서 접속 후 지도/무기/차량/편의성/번역 모드가 실제로 동작하는지 표본 확인
   (예: 지도 하나 방문, 신규 무기 스폰 확인, 번역 텍스트 확인)
3. 문제 발생 시 `Mods=` 순서를 바꿔가며 재현 — 특히 지도 충돌 7건은 순서에 매우 민감함

## 백업 습관

설정을 바꾸기 전에는 항상 기존 `servertest.ini`를 다운로드해서 보관하세요.
문제가 생겼을 때 되돌릴 수 있어야 합니다.
