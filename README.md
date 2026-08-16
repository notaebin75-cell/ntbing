# ntbing

외주 작업물과 학습 자료를 모아 둔 저장소입니다.

## 처음 오셨다면

프로그래밍이 처음이라면 **[docs/START-HERE.md](docs/START-HERE.md)** 부터
보세요. 파일·터미널·HTML·CSS·자바스크립트·파이썬 기초를 실습 파일과 함께
다루고, 4주 학습 계획이 들어 있습니다.

## 새 웹사이트 만들기

`site/` 가 **모든 웹사이트의 표준 기본틀**입니다. 처음부터 만들지 않고
항상 여기서 복제해 시작합니다.

```bash
./new-site.sh haneul-cafe "하늘카페"   # → clients/haneul-cafe/ 생성
cd clients/haneul-cafe
./run.sh                              # http://localhost:4173
```

`site/` 폴더 자체에는 고객사 내용을 쓰지 않습니다. 작업 규칙은
[CLAUDE.md](CLAUDE.md) 에 정리돼 있습니다.

## 폴더 안내

| 경로 | 내용 |
| --- | --- |
| `site/` | **웹사이트 표준 기본틀** (템플릿 — 고객사 내용 금지) |
| `clients/<슬러그>/` | 고객사별 사이트 (기본틀 복제본) |
| `new-site.sh` | 새 고객사 사이트 생성 스크립트 |
| `docs/` | 코딩 입문 학습 자료 + 실습 파일 |
| `notes/` | 좀보이드 G-Portal 서버 모드 세팅 작업 노트 |
| `scripts/` | 좀보이드 Steam Workshop 컬렉션 수집 스크립트 (파이썬) |
| `config/` | 좀보이드 `servertest.ini` 템플릿 |

## 학습 자료

| 문서 | 대상 | 내용 |
| --- | --- | --- |
| [docs/START-HERE.md](docs/START-HERE.md) | 완전 입문 | 코딩 자체가 처음일 때 |
| [site/docs/LEARN.md](site/docs/LEARN.md) | 위를 끝낸 뒤 | 실제 프로젝트 코드의 원리와 실습 과제 |

## 웹사이트 실행

```bash
cd site
./run.sh          # http://localhost:4173
./run.sh seo      # 메타 태그 · robots.txt · sitemap.xml 재생성
./run.sh check    # 배포 전 점검
```

자세한 사용법은 [site/README.md](site/README.md) 를 보세요.
