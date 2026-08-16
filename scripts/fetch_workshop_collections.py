#!/usr/bin/env python3
"""
좀보이드 G-Portal 서버 모드 세팅 - Steam Workshop 컬렉션 수집 스크립트

이 스크립트는 steamcommunity.com / api.steampowered.com 이 차단된 환경(Claude Code
원격 세션 등)에서는 동작하지 않습니다. 본인 PC 또는 Steam API가 열려 있는 환경에서
직접 실행한 뒤, 결과 파일(output/*.json, output/servertest_fragment.ini)을 확인하세요.

사용법:
    pip install requests
    python fetch_workshop_collections.py

출력:
    output/<category>.json           카테고리별 원본 모드 정보 (Workshop ID, 제목, 추출된 Mod ID)
    output/manual_check.md           Mod ID를 자동으로 못 찾은 모드 목록 (수동 확인 필요)
    output/servertest_fragment.ini   WorkshopItems= / Mods= 완성본 (충돌 규칙 자동 반영 시도)

주의:
    - Steam Web API는 인증 키 없이도 GetCollectionDetails / GetPublishedFileDetails를
      호출할 수 있지만, Valve 정책이 바뀌면 실패할 수 있습니다. 실패 시 이 스크립트는
      각 컬렉션 URL을 안내하니 브라우저에서 직접 확인하세요.
    - 'Mod ID'는 Workshop 설명(description)에 작성자가 적어둔 "Mod ID: XXX" 같은
      텍스트를 정규식으로 추출합니다. 작성자가 형식을 안 지켰으면 못 찾을 수 있으니
      manual_check.md에 나온 항목은 워크샵 페이지에서 직접 확인해서 채워 넣어야 합니다.
    - 충돌 규칙 자동 재배치는 제목에 아래 키워드가 포함된 경우에만 동작합니다.
      정확히 안 맞으면 output/servertest_fragment.ini 의 순서를 수동으로 조정하세요.
"""

import json
import re
import sys
import time
from pathlib import Path

import requests

API_BASE = "https://api.steampowered.com/ISteamRemoteStorage"

# 로드 순서: 모드 매니저 -> 지도 -> 무기 -> 차량 -> 편의성 -> 번역
COLLECTIONS = {
    "map": "3504656247",
    "weapons": "3504737000",
    "vehicles": "3504706911",
    "convenience": "3504744877",
    "translation": "3505131639",
}

UTILITY_MODS = [
    ("2694448564", "ModManager"),
    ("2725216703", "ModManagerServer"),
    ("3112199765", "ModManagerLoadFromCollection"),
]

# 충돌 규칙: (제목에 포함된 키워드, 우선순위 그룹). 숫자가 작을수록 먼저 로드됨.
# 같은 카테고리 내에서만 재정렬합니다 (카테고리 간 순서는 고정: map -> weapons -> vehicles -> convenience -> translation).
CONFLICT_PRIORITY = {
    "map": [
        (["overlook hotel", "오버룩"], 0),
        (["cedar hill", "시더힐", "시더 힐"], 1),
        (["뉴터시", "newtersity"], 0),
        (["뉴터시 커넥션", "newtersity connection"], 1),
        (["배드폴즈", "bedford falls"], 2),
        (["코라이어돈", "coryeadon"], 0),
        (["더커담", "dukedom", "the dukedom"], 1),
        (["그린포트", "greenport"], 0),
        (["포트 녹스", "route to fort knox", "port knox"], 0),
        (["차이나타운", "chinatown"], 0),
        (["소닉 메가몰", "sonic megamall", "megamall"], 1),
    ],
}

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "output"


def get_collection_children(collection_id: str) -> list[str]:
    resp = requests.post(
        f"{API_BASE}/GetCollectionDetails/v1/",
        data={"collectioncount": 1, "publishedfileids[0]": collection_id},
        timeout=30,
    )
    resp.raise_for_status()
    data = resp.json()["response"]
    details = data.get("collectiondetails", [])
    if not details or details[0].get("result") != 1:
        raise RuntimeError(
            f"컬렉션 {collection_id} 조회 실패 (삭제/비공개 가능성). "
            f"https://steamcommunity.com/sharedfiles/filedetails/?id={collection_id} 에서 직접 확인하세요."
        )
    return [child["publishedfileid"] for child in details[0].get("children", [])]


def get_file_details(publishedfileids: list[str]) -> list[dict]:
    results = []
    # Steam API는 한 번에 너무 많은 ID를 보내면 실패할 수 있어 50개씩 나눠 호출
    chunk_size = 50
    for i in range(0, len(publishedfileids), chunk_size):
        chunk = publishedfileids[i : i + chunk_size]
        form = {"itemcount": len(chunk)}
        for idx, fid in enumerate(chunk):
            form[f"publishedfileids[{idx}]"] = fid
        resp = requests.post(f"{API_BASE}/GetPublishedFileDetails/v1/", data=form, timeout=30)
        resp.raise_for_status()
        results.extend(resp.json()["response"].get("publishedfiledetails", []))
        time.sleep(0.5)  # 레이트리밋 방지
    return results


MOD_ID_PATTERN = re.compile(r"mod\s*id\s*[:：]\s*([A-Za-z0-9_\-\. ]+)", re.IGNORECASE)


def extract_mod_id(description: str) -> str | None:
    if not description:
        return None
    match = MOD_ID_PATTERN.search(description)
    if not match:
        return None
    return match.group(1).strip().splitlines()[0].strip()


def reorder_for_conflicts(category: str, items: list[dict]) -> list[dict]:
    rules = CONFLICT_PRIORITY.get(category)
    if not rules:
        return items

    def priority(item):
        title = (item.get("title") or "").lower()
        for keywords, prio in rules:
            if any(kw.lower() in title for kw in keywords):
                return prio
        return 99  # 규칙에 안 걸리면 원래 순서 유지 (안정 정렬)

    return sorted(items, key=priority)


def main():
    OUTPUT_DIR.mkdir(exist_ok=True)
    all_manual_check = []
    category_results: dict[str, list[dict]] = {}

    for category, collection_id in COLLECTIONS.items():
        print(f"[{category}] 컬렉션 {collection_id} 조회 중...")
        try:
            child_ids = get_collection_children(collection_id)
        except Exception as exc:  # noqa: BLE001
            print(f"  실패: {exc}", file=sys.stderr)
            category_results[category] = []
            continue

        print(f"  하위 항목 {len(child_ids)}개 발견, 상세 정보 조회 중...")
        details = get_file_details(child_ids)

        items = []
        for d in details:
            title = d.get("title", "(제목 없음)")
            workshop_id = d.get("publishedfileid")
            desc = d.get("file_description", "")
            mod_id = extract_mod_id(desc)
            items.append({"workshop_id": workshop_id, "title": title, "mod_id": mod_id})
            if not mod_id:
                all_manual_check.append({"category": category, **items[-1]})

        items = reorder_for_conflicts(category, items)
        category_results[category] = items

        with open(OUTPUT_DIR / f"{category}.json", "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
        print(f"  -> output/{category}.json 저장 완료 ({len(items)}개)")

    # manual_check.md
    with open(OUTPUT_DIR / "manual_check.md", "w", encoding="utf-8") as f:
        f.write("# 자동으로 Mod ID를 못 찾은 모드 목록\n\n")
        f.write("워크샵 페이지 설명란에서 'Mod ID:' 표기를 직접 확인해서 채워 넣으세요.\n\n")
        for entry in all_manual_check:
            url = f"https://steamcommunity.com/sharedfiles/filedetails/?id={entry['workshop_id']}"
            f.write(f"- [{entry['category']}] {entry['title']} — {url}\n")
    print(f"\nMod ID 수동 확인 필요: {len(all_manual_check)}개 -> output/manual_check.md")

    # servertest.ini fragment
    workshop_ids = [w for w, _ in UTILITY_MODS]
    mod_ids = [m for _, m in UTILITY_MODS]
    for category in COLLECTIONS:
        for item in category_results.get(category, []):
            workshop_ids.append(item["workshop_id"])
            mod_ids.append(item["mod_id"] or f"UNKNOWN_MODID_{item['workshop_id']}")

    with open(OUTPUT_DIR / "servertest_fragment.ini", "w", encoding="utf-8") as f:
        f.write(f"WorkshopItems={';'.join(workshop_ids)}\n")
        f.write(f"Mods={';'.join(mod_ids)}\n")
    print("-> output/servertest_fragment.ini 저장 완료")
    print("\nUNKNOWN_MODID_* 로 표시된 항목은 manual_check.md 확인 후 직접 교체하세요.")


if __name__ == "__main__":
    main()
