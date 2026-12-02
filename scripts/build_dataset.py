#!/usr/bin/env python3
"""
Builds compact, structured Arknights Operators & Story NPCs datasets
from official ArknightsGameData + PRTS Wiki 剧情角色一览.
"""
import json
import os
import re
from html.parser import HTMLParser
from html import unescape

CACHE_DIR = "/Users/whaledolphin/.gemini/antigravity/scratch/arknights-1b-cards/scripts/.cache"
OUT_DIR = "/Users/whaledolphin/.gemini/antigravity/scratch/arknights-1b-cards/src/data"
os.makedirs(OUT_DIR, exist_ok=True)

PROF_MAP = {
    "PIONEER": "先锋",
    "WARRIOR": "近卫",
    "TANK": "重装",
    "SNIPER": "狙击",
    "CASTER": "术师",
    "MEDIC": "医疗",
    "SUPPORT": "辅助",
    "SPECIAL": "特种",
}

RARITY_MAP = {
    "TIER_1": 1,
    "TIER_2": 2,
    "TIER_3": 3,
    "TIER_4": 4,
    "TIER_5": 5,
    "TIER_6": 6,
}

# Normalize nations/factions into unified Terra region keys for themed packs
REGION_NORMALIZE = {
    "yan": "炎国",
    "lungmen": "龙门",
    "sui": "炎国",
    "kazdel": "卡兹戴尔",
    "babel": "卡兹戴尔",
    "kazimierz": "卡西米尔",
    "pinus": "卡西米尔",
    "egir": "阿戈尔",
    "abyssal": "阿戈尔",
    "iberia": "伊比利亚",
    "ursus": "乌萨斯",
    "student": "乌萨斯",
    "sami": "萨米",
    "victoria": "维多利亚",
    "glasgow": "维多利亚",
    "dublinn": "维多利亚",
    "columbia": "哥伦比亚",
    "rhine": "哥伦比亚",
    "blacksteel": "哥伦比亚",
    "kjerag": "谢拉格",
    "karlan": "谢拉格",
    "siracusa": "叙拉古",
    "chiave": "叙拉古",
    "laterano": "拉特兰",
    "leithanien": "莱塔尼亚",
    "rim": "雷姆必拓",
    "sargon": "萨尔贡",
    "higashi": "东国",
    "bolivar": "玻利瓦尔",
    "minos": "米诺斯",
    "siesta": "汐斯塔",
    "rhodes": "罗德岛",
    "sweep": "罗德岛",
    "elite": "罗德岛",
    "action4": "罗德岛",
    "reserve1": "罗德岛",
    "reserve4": "罗德岛",
    "reserve6": "罗德岛",
    "penguin": "龙门",
    "lgd": "龙门",
    "lee": "龙门",
    "followers": "卡兹戴尔",
    "reunion": "乌萨斯",
}

VALID_GRADES = ["缺陷", "普通", "标准", "优良", "卓越", "■■"]

def clean_grade(raw):
    if not raw:
        return "标准"
    s = raw.strip()
    if "■" in s or "缺失" in s or "无法" in s or "未知" in s or "加密" in s:
        return "■■"
    for g in ["卓越", "优良", "标准", "普通", "缺陷"]:
        if g in s:
            return g
    return "标准"

def parse_handbook_for_op(hb_entry):
    info = {
        "gender": "未知",
        "birthplace": "泰拉大陆",
        "race": "未知",
        "infected": "未知",
        "exams": None,
        "bio": "",
    }
    if not hb_entry:
        return info

    for section in hb_entry.get("storyTextAudio", []):
        title = section.get("storyTitle", "")
        text = "\n".join(st.get("storyText", "") for st in section.get("stories", []))
        if "基础档案" in title:
            m = re.search(r"【(?:性别|设定性别)】\s*([^\n【]+)", text)
            if m:
                info["gender"] = m.group(1).strip()
            m = re.search(r"【(?:出身地|产地)】\s*([^\n【]+)", text)
            if m:
                info["birthplace"] = m.group(1).strip()
            m = re.search(r"【种族】\s*([^\n【]+)", text)
            if m:
                info["race"] = m.group(1).strip()
            elif "制造商" in text:
                info["race"] = "机械"
            if "确认为感染者" in text or "感染者" in text and "非感染者" not in text:
                info["infected"] = "感染者"
            elif "非感染者" in text:
                info["infected"] = "非感染者"
            elif "机械" in info["race"] or "维护检测报告" in text:
                info["infected"] = "机械体"
            else:
                info["infected"] = "未知"
        elif "综合体检测试" in title or "综合性能检测" in title:
            keys = [
                ("物理强度", "最高速度"),
                ("战场机动", "爬坡能力"),
                ("生理耐受", "制动效能"),
                ("战术规划", "通过性"),
                ("战斗技巧", "续航"),
                ("源石技艺适应性", "结构稳定性"),
            ]
            exams = []
            for k1, k2 in keys:
                m = re.search(rf"【(?:{k1}|{k2})】\s*([^\n【]+)", text)
                exams.append(clean_grade(m.group(1) if m else "标准"))
            info["exams"] = exams
        elif "客观履历" in title and not info["bio"]:
            cleaned = re.sub(r"\s+", " ", text).strip()
            info["bio"] = cleaned[:130] + ("..." if len(cleaned) > 130 else "")
    return info

def normalize_region(nation_id, group_id, birthplace):
    for key in (nation_id, group_id):
        if key and key in REGION_NORMALIZE:
            return REGION_NORMALIZE[key]
    bp = birthplace or ""
    for kw, reg in [
        ("炎", "炎国"), ("龙门", "龙门"), ("大炎", "炎国"), ("岁", "炎国"),
        ("卡兹戴尔", "卡兹戴尔"), ("巴别塔", "卡兹戴尔"),
        ("卡西米尔", "卡西米尔"),
        ("阿戈尔", "阿戈尔"), ("深海", "阿戈尔"), ("伊比利亚", "伊比利亚"),
        ("乌萨斯", "乌萨斯"), ("切尔诺伯格", "乌萨斯"), ("萨米", "萨米"),
        ("维多利亚", "维多利亚"), ("伦蒂尼姆", "维多利亚"),
        ("哥伦比亚", "哥伦比亚"), ("莱茵", "哥伦比亚"), ("黑钢", "哥伦比亚"),
        ("谢拉格", "谢拉格"), ("喀兰", "谢拉格"),
        ("叙拉古", "叙拉古"), ("拉特兰", "拉特兰"), ("莱塔尼亚", "莱塔尼亚"),
        ("雷姆必拓", "雷姆必拓"), ("萨尔贡", "萨尔贡"), ("东国", "东国"),
        ("玻利瓦尔", "玻利瓦尔"), ("米诺斯", "米诺斯"), ("汐斯塔", "汐斯塔"),
        ("罗德岛", "罗德岛"),
    ]:
        if kw in bp:
            return reg
    return "罗德岛"

def build_operators():
    chars = json.load(open(os.path.join(CACHE_DIR, "character_table.json"), encoding="utf-8"))
    hb = json.load(open(os.path.join(CACHE_DIR, "handbook_info_table.json"), encoding="utf-8"))
    teams = json.load(open(os.path.join(CACHE_DIR, "handbook_team_table.json"), encoding="utf-8"))
    hb_dict = hb.get("handbookDict", {})

    operators = []
    for cid, c in chars.items():
        if not cid.startswith("char_"):
            continue
        if c.get("isNotObtainable"):
            continue
        prof = PROF_MAP.get(c.get("profession"), "特种")
        star = RARITY_MAP.get(c.get("rarity"), 4)
        hb_info = parse_handbook_for_op(hb_dict.get(cid))

        nation_id = c.get("nationId")
        group_id = c.get("groupId")
        team_id = c.get("teamId")
        faction_name = (
            (teams.get(group_id) or {}).get("powerName")
            or (teams.get(team_id) or {}).get("powerName")
            or (teams.get(nation_id) or {}).get("powerName")
            or "罗德岛"
        )
        region = normalize_region(nation_id, group_id, hb_info["birthplace"])

        talents = []
        for t in (c.get("talents") or []):
            cands = t.get("candidates") or []
            if cands:
                tname = cands[-1].get("name")
                if tname and tname not in talents:
                    talents.append(tname)

        exams = hb_info["exams"]
        if not exams:
            default_g = "优良" if star >= 6 else ("标准" if star >= 4 else "普通")
            exams = [default_g] * 6

        bio = hb_info["bio"] or c.get("itemUsage") or c.get("itemDesc") or c.get("description") or ""
        bio = re.sub(r"<[^>]+>", "", bio)
        bio = re.sub(r"\s+", " ", bio).strip()
        if len(bio) > 130:
            bio = bio[:128] + "…"

        operators.append({
            "k": cid,
            "n": c["name"],
            "en": c.get("appellation") or "",
            "s": star,
            "p": prof,
            "r": region,
            "f": faction_name,
            "bp": hb_info["birthplace"],
            "rc": hb_info["race"],
            "g": hb_info["gender"],
            "inf": hb_info["infected"],
            "ex": exams,
            "t": talents[:2],
            "b": bio,
        })

    # Sort deterministically by star desc, then charId
    operators.sort(key=lambda x: (-x["s"], x["k"]))
    return operators

class PRTSNPCParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.in_h = False
        self.h_buf = ""
        self.current_section = "泰拉大陆"
        self.current_arc = ""
        self.in_row = False
        self.in_cell = False
        self.cells = []
        self.cur_cell = []
        self.rows = []

    def handle_starttag(self, tag, attrs):
        if tag in ("h2", "h3"):
            self.in_h = True
            self.h_buf = ""
        if tag == "table":
            self.depth += 1
        if self.depth == 1:
            if tag == "tr":
                self.in_row = True
                self.cells = []
            elif tag in ("td", "th") and self.in_row:
                self.in_cell = True
                self.cur_cell = []

    def handle_endtag(self, tag):
        if tag in ("h2", "h3") and self.in_h:
            self.in_h = False
            txt = re.sub(r"\[编辑\]", "", self.h_buf).strip()
            if txt and txt != "目录":
                self.current_section = txt
        if self.depth == 1:
            if tag in ("td", "th") and self.in_cell:
                self.in_cell = False
                self.cells.append(re.sub(r"\s+", " ", "".join(self.cur_cell)).strip())
            elif tag == "tr" and self.in_row:
                self.in_row = False
                if len(self.cells) == 1 and self.cells[0]:
                    self.current_arc = self.cells[0]
                elif len(self.cells) >= 3 and self.cells[0] != "名称/代号":
                    self.rows.append((self.current_section, self.current_arc, self.cells[0], self.cells[1], self.cells[2]))
        if tag == "table":
            self.depth = max(0, self.depth - 1)

    def handle_data(self, data):
        if self.in_h:
            self.h_buf += data
        elif self.in_cell and self.depth == 1:
            self.cur_cell.append(data)

# Curated lore power tier hints for iconic Arknights NPCs (tier 6 = legendary/UR-capable, 5 = elite/SSR-capable, 4 = notable/SR)
ICONIC_NPCS = {
    "特蕾西娅": (6, "卡兹戴尔", "巴别塔", "萨卡兹", ["普通", "标准", "标准", "卓越", "优良", "■■"]),
    "普瑞赛斯": (6, "罗德岛", "前文明", "人类", ["普通", "普通", "■■", "■■", "标准", "■■"]),
    "爱国者": (6, "乌萨斯", "整合运动", "萨卡兹·温迪戈", ["■■", "优良", "■■", "卓越", "■■", "缺陷"]),
    "霜星": (6, "乌萨斯", "雪怪小队", "卡特斯", ["标准", "优良", "普通", "卓越", "卓越", "■■"]),
    "塔露拉": (6, "乌萨斯", "整合运动", "德拉克", ["卓越", "卓越", "卓越", "卓越", "卓越", "■■"]),
    "特雷西斯": (6, "卡兹戴尔", "军事委员会", "萨卡兹", ["卓越", "卓越", "卓越", "■■", "■■", "卓越"]),
    "魏彦吾": (6, "龙门", "龙门近卫局", "龙", ["优良", "优良", "优良", "■■", "卓越", "卓越"]),
    "文月": (5, "龙门", "龙门", "沃尔珀", ["普通", "优良", "标准", "卓越", "优良", "卓越"]),
    "克丽斯腾·莱特": (6, "哥伦比亚", "莱茵生命", "黎博利", ["标准", "标准", "标准", "■■", "优良", "卓越"]),
    "科西切": (6, "乌萨斯", "乌萨斯公爵", "斐迪亚", ["优良", "优良", "■■", "■■", "卓越", "■■"]),
    "克丽斯腾": (6, "哥伦比亚", "莱茵生命", "黎博利", ["标准", "标准", "标准", "■■", "优良", "卓越"]),
    "弗莱蒙特": (6, "卡兹戴尔", "巫妖王庭", "萨卡兹·巫妖", ["普通", "标准", "卓越", "■■", "优良", "■■"]),
    "食腐者之王": (6, "卡兹戴尔", "卡兹戴尔王庭", "萨卡兹", ["卓越", "卓越", "■■", "卓越", "卓越", "卓越"]),
    "血魔大君": (6, "卡兹戴尔", "血魔大君", "萨卡兹·血魔", ["卓越", "卓越", "■■", "卓越", "卓越", "■■"]),
    "Ace": (5, "罗德岛", "罗德岛精英干员", "斐迪亚", ["卓越", "优良", "卓越", "卓越", "卓越", "标准"]),
    "Scout": (5, "罗德岛", "罗德岛精英干员", "萨卡兹", ["优良", "卓越", "优良", "卓越", "卓越", "优良"]),
    "Outcast": (6, "罗德岛", "罗德岛精英干员", "萨科塔", ["优良", "优良", "优良", "卓越", "卓越", "■■"]),
    "可露希尔": (5, "罗德岛", "罗德岛工程部", "萨卡兹·血魔", ["普通", "普通", "标准", "卓越", "标准", "优良"]),
    "PRTS": (6, "罗德岛", "罗德岛中枢", "前文明AI", ["缺陷", "缺陷", "■■", "■■", "■■", "■■"]),
    "安多恩": (5, "拉特兰", "寻路者", "萨科塔", ["优良", "卓越", "优良", "卓越", "卓越", "卓越"]),
    "鼠王": (5, "龙门", "龙门贫民窟", "札拉克", ["优良", "优良", "优良", "卓越", "卓越", "卓越"]),
    "大帝": (6, "龙门", "企鹅物流", "黎博利", ["普通", "优良", "■■", "卓越", "优良", "■■"]),
    "梅菲斯特": (5, "乌萨斯", "整合运动", "黎博利", ["普通", "普通", "标准", "优良", "普通", "卓越"]),
    "浮士德": (5, "乌萨斯", "整合运动", "斐迪亚", ["标准", "优良", "标准", "优良", "卓越", "优良"]),
    "碎骨": (4, "乌萨斯", "整合运动", "乌萨斯", ["优良", "优良", "优良", "标准", "优良", "普通"]),
    "大骑士领": (5, "卡西米尔", "卡西米尔", "库兰塔", None),
    "耀骑士": (6, "卡西米尔", "卡西米尔", "库兰塔", None),
    "黑蛇": (6, "乌萨斯", "科西切", "德拉克", ["优良", "优良", "■■", "■■", "卓越", "■■"]),
    "巫王": (6, "莱塔尼亚", "莱塔尼亚", "卡普里尼", ["优良", "优良", "卓越", "■■", "卓越", "■■"]),
    "教皇": (6, "拉特兰", "拉特兰教廷", "萨科塔", ["标准", "标准", "优良", "■■", "优良", "卓越"]),
    "圣徒卡门": (6, "伊比利亚", "审判庭", "黎博利", ["优良", "卓越", "优良", "卓越", "■■", "优良"]),
    "乌尔比安": (6, "阿戈尔", "深海猎人", "阿戈尔", None),
    "望": (6, "炎国", "岁兽代理", "龙", ["优良", "优良", "■■", "■■", "卓越", "■■"]),
    "易": (6, "炎国", "岁兽代理", "龙", ["优良", "优良", "■■", "■■", "卓越", "■■"]),
    "司岁台": (5, "炎国", "司岁台", "炎国", None),
    "大祭司": (5, "萨尔贡", "阿卡胡拉", "黎博利", ["普通", "优良", "■■", "卓越", "标准", "优良"]),
    "拉普兰德之父": (5, "叙拉古", "萨卢佐家族", "鲁珀", None),
    "阿尔贝托": (5, "叙拉古", "萨卢佐家族", "鲁珀", ["优良", "优良", "优良", "卓越", "卓越", "标准"]),
    "贝洛内": (5, "叙拉古", "贝洛内家族", "鲁珀", ["标准", "标准", "优良", "卓越", "优良", "标准"]),
    "曼弗雷德": (5, "卡兹戴尔", "军事委员会", "萨卡兹", ["卓越", "优良", "卓越", "卓越", "卓越", "优良"]),
    "变形者集群": (6, "卡兹戴尔", "变形者王庭", "萨卡兹", ["优良", "卓越", "■■", "卓越", "卓越", "■■"]),
    "费斯特": (4, "维多利亚", "自救军", "菲林", None),
    "凯文": (4, "乌萨斯", "整合运动", "乌萨斯", ["标准", "卓越", "卓越", "普通", "标准", "普通"]),
}

RACE_KEYWORDS = [
    "萨卡兹", "卡特斯", "菲林", "黎博利", "库兰塔", "乌萨斯", "鲁珀", "沃尔珀",
    "佩洛", "阿戈尔", "萨科塔", "瓦伊凡", "德拉克", "龙", "麒麟", "丰蹄",
    "卡普里尼", "埃拉菲亚", "札拉克", "斐迪亚", "萨弗拉", "阿纳缇", "阿达克利斯",
    "阿斯兰", "瑞柏巴", "匹特拉姆", "鬼", "安努拉", "奇美拉", "温迪戈", "血魔", "巫妖",
    "机械", "人工智能", "巨兽", "神民",
]

REGION_KEYWORDS = [
    ("炎国", "炎国"), ("大炎", "炎国"), ("司岁台", "炎国"), ("岁", "炎国"), ("玉门", "炎国"), ("尚蜀", "炎国"), ("大荒城", "炎国"),
    ("龙门", "龙门"), ("近卫局", "龙门"), ("企鹅物流", "龙门"),
    ("卡兹戴尔", "卡兹戴尔"), ("巴别塔", "卡兹戴尔"), ("军事委员会", "卡兹戴尔"), ("王庭", "卡兹戴尔"), ("萨卡兹", "卡兹戴尔"),
    ("卡西米尔", "卡西米尔"), ("大骑士领", "卡西米尔"), ("商业联合会", "卡西米尔"), ("无胄盟", "卡西米尔"),
    ("阿戈尔", "阿戈尔"), ("深海", "阿戈尔"), ("海嗣", "阿戈尔"), ("深海教会", "阿戈尔"),
    ("伊比利亚", "伊比利亚"), ("审判庭", "伊比利亚"),
    ("乌萨斯", "乌萨斯"), ("切尔诺伯格", "乌萨斯"), ("整合运动", "乌萨斯"), ("雪怪", "乌萨斯"), ("内卫", "乌萨斯"),
    ("萨米", "萨米"), ("邪魔", "萨米"),
    ("维多利亚", "维多利亚"), ("伦蒂尼姆", "维多利亚"), ("公爵", "维多利亚"), ("深池", "维多利亚"), ("塔拉", "维多利亚"),
    ("哥伦比亚", "哥伦比亚"), ("莱茵生命", "哥伦比亚"), ("黑钢", "哥伦比亚"), ("特里蒙", "哥伦比亚"), ("总统", "哥伦比亚"),
    ("谢拉格", "谢拉格"), ("喀兰", "谢拉格"), ("银灰", "谢拉格"), ("蔓珠院", "谢拉格"),
    ("叙拉古", "叙拉古"), ("沃尔西尼", "叙拉古"), ("家族", "叙拉古"),
    ("拉特兰", "拉特兰"), ("教廷", "拉特兰"), ("公证所", "拉特兰"), ("萨科塔", "拉特兰"),
    ("莱塔尼亚", "莱塔尼亚"), ("双子女皇", "莱塔尼亚"), ("选帝侯", "莱塔尼亚"), ("巫王", "莱塔尼亚"),
    ("萨尔贡", "萨尔贡"), ("王酋", "萨尔贡"), ("阿卡胡拉", "萨尔贡"),
    ("玻利瓦尔", "玻利瓦尔"), ("多索雷斯", "玻利瓦尔"),
    ("雷姆必拓", "雷姆必拓"), ("东国", "东国"), ("米诺斯", "米诺斯"), ("汐斯塔", "汐斯塔"),
    ("罗德岛", "罗德岛"),
]

def infer_region(section, arc, bio):
    combo = f"{section} {arc} {bio}"
    for kw, reg in REGION_KEYWORDS:
        if kw in combo:
            return reg
    return "泰拉大陆"

def infer_race(bio):
    for r in RACE_KEYWORDS:
        if r in bio:
            return r
    return "泰拉住民"

def infer_infected(bio):
    if "非感染者" in bio:
        return "非感染者"
    if "感染者" in bio or "矿石病" in bio:
        return "感染者"
    if "人工智能" in bio or "机械" in bio or "机器人" in bio:
        return "机械体"
    return "未登记"

def build_npcs(operator_names):
    html = open(os.path.join(CACHE_DIR, "prts_npcs.html"), encoding="utf-8", errors="replace").read()
    parser = PRTSNPCParser()
    parser.feed(html)

    seen = set()
    npcs = []
    # Exclude Doctor (handled as ultra-secret hidden entity, NEVER in public dataset!)
    # Exclude generic placeholder names or already-playable operators with identical names
    skip_exact = {"博士", "Doctor", "？？？", "???", "无名", "市民", "士兵", "村民"}

    for idx, (sec, arc, raw_name, bio, source) in enumerate(parser.rows):
        name = re.sub(r"\[.*?\]", "", raw_name).strip()
        if not name or len(name) > 22:
            continue
        if name in skip_exact or "博士" == name:
            continue
        if name in seen:
            continue
        # Skip if already a playable operator by exact same name (e.g., some NPCs later became operators)
        if name in operator_names:
            continue
        # Skip ultra-empty generic entries
        if len(bio.strip()) < 6:
            continue

        seen.add(name)
        clean_bio = re.sub(r"\s+", " ", bio).strip()
        if len(clean_bio) > 130:
            clean_bio = clean_bio[:128] + "…"

        iconic = ICONIC_NPCS.get(name)
        if iconic:
            tier, region, faction, race, exams = iconic
        else:
            region = infer_region(sec, arc, clean_bio)
            faction = arc.split(" ")[0][:14] if arc else region
            race = infer_race(clean_bio)
            exams = None
            # Infer lore prominence tier (3..5) from bio keywords
            if any(k in clean_bio for k in ["首领", "领袖", "大君", "公爵", "女皇", "王庭", "真龙", "教皇", "总督", "内卫", "干部", "精英干员", "前文明", "神", "巨兽", "巫王", "大骑士"]):
                tier = 5
            elif any(k in clean_bio for k in ["队长", "骑士", "干员", "家族", "博士", "学者", "主任", "主任", "将军", "议员", "主教", "审判官", "执政官", "成员"]):
                tier = 4
            else:
                tier = 3

        npcs.append({
            "k": f"npc_{len(npcs)+1:04d}",
            "n": name,
            "s": tier,
            "r": region,
            "f": faction,
            "arc": (arc or sec)[:22],
            "rc": race,
            "inf": infer_infected(clean_bio),
            "ex": exams,  # None means deterministically derived from ID/tier in JS
            "b": clean_bio,
        })

    # Supplement iconic story NPCs that have standalone PRTS pages and thus aren't in the table
    EXTRA_CANON_NPCS = [
        ("塔露拉", 6, "乌萨斯", "整合运动", "主题曲·觉醒/怒号光明", "德拉克", "感染者",
         ["卓越", "卓越", "卓越", "卓越", "卓越", "■■"],
         "整合运动的创始人与前领袖，维多利亚德拉克后裔，拥有毁灭性的炎系源石技艺，在理想与黑蛇意志的撕扯中重塑了泰拉感染者的命运。"),
        ("可露希尔", 5, "罗德岛", "罗德岛工程部", "罗德岛常驻", "萨卡兹·血魔", "非感染者",
         ["普通", "普通", "标准", "卓越", "标准", "优良"],
         "罗德岛工程部负责人兼采购中心主管，天才机械工程师与商业奇才，负责本舰所有基础设施维护与PRTS终端软硬件支持。"),
        ("巫王·赫尔昏佐伦", 6, "莱塔尼亚", "莱塔尼亚高塔", "尘影余音/崔林特尔梅之金", "卡普里尼", "感染者",
         ["优良", "优良", "卓越", "■■", "卓越", "■■"],
         "莱塔尼亚历史上最令泰拉战栗的法术暴君，以高塔与尘世之音触及源石本质，至今仍以回响震慑着整个帝国的术师。"),
        ("九", 5, "乌萨斯", "新整合运动", "主题曲·怒号光明", "斐迪亚", "感染者",
         ["优良", "卓越", "优良", "卓越", "卓越", "优良"],
         "前龙门近卫局高级警司，陈的旧友，后加入整合运动并在切尔诺伯格事件后率领残部劫狱救出塔露拉，成为新整合运动领袖。"),
        ("望", 6, "炎国", "岁兽代理", "怀黍离/将进酒", "龙", "非感染者",
         ["优良", "优良", "■■", "■■", "卓越", "■■"],
         "岁兽十二代理人之二哥，执掌棋局与谋算，在大炎朝野与岁兽苏醒的漫长布局中与诸位弟妹周旋对弈。"),
        ("拉特兰教皇·伊万杰利斯塔十一世", 6, "拉特兰", "拉特兰教廷", "吾导先路", "萨科塔", "非感染者",
         ["标准", "标准", "优良", "■■", "优良", "卓越"],
         "拉特兰现任教皇，以温和而深邃的洞察直面律法与圣城千年的秘密，推动萨科塔与泰拉诸国展开前所未有的对话。"),
    ]
    for name, tier, region, faction, arc, race, inf, exams, bio in EXTRA_CANON_NPCS:
        if name not in seen and name not in operator_names:
            seen.add(name)
            npcs.append({
                "k": f"npc_{len(npcs)+1:04d}",
                "n": name,
                "s": tier,
                "r": region,
                "f": faction,
                "arc": arc,
                "rc": race,
                "inf": inf,
                "ex": exams,
                "b": bio,
            })

    npcs.sort(key=lambda x: (-x["s"], x["k"]))
    return npcs

def main():
    ops = build_operators()
    op_names = {o["n"] for o in ops}
    npcs = build_npcs(op_names)

    ops_path = os.path.join(OUT_DIR, "operators.json")
    npcs_path = os.path.join(OUT_DIR, "npcs.json")

    with open(ops_path, "w", encoding="utf-8") as f:
        json.dump(ops, f, ensure_ascii=False, separators=(",", ":"))
    with open(npcs_path, "w", encoding="utf-8") as f:
        json.dump(npcs, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Generated {len(ops)} operators -> {ops_path} ({os.path.getsize(ops_path)//1024} KB)")
    print(f"Generated {len(npcs)} story NPCs -> {npcs_path} ({os.path.getsize(npcs_path)//1024} KB)")

    # Print region breakdown
    from collections import Counter
    print("Operator regions:", Counter(o["r"] for o in ops).most_common(12))
    print("NPC regions:", Counter(n["r"] for n in npcs).most_common(12))
    print("NPC tiers:", Counter(n["s"] for n in npcs))
    print("Top NPCs:", [n["n"] for n in npcs[:20]])

if __name__ == "__main__":
    main()
