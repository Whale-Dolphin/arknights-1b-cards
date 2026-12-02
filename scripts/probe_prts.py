#!/usr/bin/env python3
import json
import os
import urllib.request
import urllib.parse

CACHE_DIR = "/Users/whaledolphin/.gemini/antigravity/scratch/arknights-1b-cards/scripts/.cache"
os.makedirs(CACHE_DIR, exist_ok=True)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}

def fetch_to_file(url, fname):
    out_path = os.path.join(CACHE_DIR, fname)
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=45) as resp:
            raw = resp.read()
        with open(out_path, "wb") as f:
            f.write(raw)
        print(f"OK {fname}: {len(raw)} bytes from {url}")
        return True
    except Exception as e:
        print(f"FAIL {fname}: {e} ({url})")
        return False

def main():
    gh_base = "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/master/zh_CN/gamedata/excel"
    fetch_to_file(f"{gh_base}/character_table.json", "character_table.json")
    fetch_to_file(f"{gh_base}/handbook_info_table.json", "handbook_info_table.json")
    fetch_to_file(f"{gh_base}/handbook_team_table.json", "handbook_team_table.json")
    # Also try ArknightsGameData_YoStar or PRTS wiki direct page for NPC list
    fetch_to_file("https://prts.wiki/w/%E5%89%A7%E6%83%85%E8%A7%92%E8%89%B2%E4%B8%80%E8%A7%88", "prts_npcs.html")
    fetch_to_file("https://prts.wiki/w/%E5%B9%B2%E5%91%98%E4%B8%80%E8%A7%88", "prts_ops.html")

if __name__ == "__main__":
    main()
