#!/usr/bin/env python3
"""
Builds 160x120 retro pixel-art portraits for all 438 Arknights operators
from PRTS Wiki Elite 2 illustrations (falling back to Elite 0/1 for 1*-3*).

Usage:
  python3 scripts/build_operator_pixels.py --fetch   # query PRTS & download 512px source PNGs
  python3 scripts/build_operator_pixels.py --render  # convert cached PNGs -> src/assets/operators/*.png
  python3 scripts/build_operator_pixels.py           # run both stages
"""
import argparse
import hashlib
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPS_JSON = os.path.join(REPO_ROOT, "src", "data", "operators.json")
DEFAULT_CACHE_DIR = os.path.join(REPO_ROOT, "scripts", ".cache", "operator_art")
DEFAULT_OUT_DIR = os.path.join(REPO_ROOT, "src", "assets", "operators")

TARGET_W = 160
TARGET_H = 120
SPRITE_COLORS = 48
FINAL_COLORS = 128

HEADERS = {"User-Agent": "curl/8.7.1"}

# Region backdrop palettes: (sky_top, sky_mid, sky_bot, ground, horizon_accent, glow_rgb)
REGION_THEMES = {
    "炎国": ("#191a2a", "#2e2230", "#4f3237", "#1c161e", "#dc2626", (251, 191, 36)),
    "龙门": ("#080d1d", "#101b36", "#182b4d", "#0c1322", "#38bdf8", (34, 211, 238)),
    "卡兹戴尔": ("#170610", "#2e0c1c", "#4a1428", "#150810", "#e11d48", (251, 113, 133)),
    "乌萨斯": ("#0d1526", "#19263c", "#293b54", "#1b2638", "#93c5fd", (226, 232, 240)),
    "萨米": ("#0a1624", "#122a3d", "#1c3e50", "#14232e", "#2dd4bf", (56, 189, 248)),
    "谢拉格": ("#0e172a", "#1b2a44", "#2c415e", "#1e2c40", "#e2e8f0", (186, 230, 253)),
    "卡西米尔": ("#101a13", "#1a2c1c", "#263f24", "#162013", "#facc15", (253, 224, 71)),
    "阿戈尔": ("#041320", "#06263b", "#0a3a52", "#051a28", "#22d3ee", (56, 189, 248)),
    "伊比利亚": ("#081421", "#0e2439", "#16354c", "#091826", "#38bdf8", (251, 191, 36)),
    "拉特兰": ("#1d293c", "#2d3f59", "#3f5675", "#243142", "#fbbf24", (253, 224, 71)),
    "维多利亚": ("#141424", "#231f38", "#362c44", "#161322", "#a78bfa", (251, 191, 36)),
    "叙拉古": ("#161321", "#271e30", "#3a293a", "#19141f", "#fb923c", (248, 113, 113)),
    "莱塔尼亚": ("#171528", "#292240", "#3e304d", "#1a1629", "#c084fc", (251, 191, 36)),
    "哥伦比亚": ("#081222", "#10243e", "#1a3656", "#111f32", "#38bdf8", (251, 191, 36)),
    "萨尔贡": ("#2c1510", "#542718", "#7a3e21", "#311911", "#fb923c", (253, 224, 71)),
    "玻利瓦尔": ("#281711", "#4d2a1c", "#6f4026", "#2d1b13", "#f59e0b", (253, 224, 71)),
    "雷姆必拓": ("#241914", "#422d21", "#5f422d", "#291d15", "#fb923c", (251, 191, 36)),
    "东国": ("#1c1629", "#32223a", "#4e2e43", "#1c1522", "#f43f5e", (253, 186, 116)),
    "罗德岛": ("#0b1320", "#122134", "#1b3148", "#0e1623", "#22d3ee", (34, 211, 238)),
}


def stable_seed(key: str) -> int:
    return int.from_bytes(hashlib.blake2b(key.encode("utf-8"), digest_size=4).digest(), "little")


def query_prts_urls(ops, manifest_path):
    if os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as f:
            existing = json.load(f)
        if len(existing) == len(ops):
            return existing

    def query_batch(titles):
        q = urllib.parse.urlencode(
            {
                "action": "query",
                "titles": "|".join(titles),
                "prop": "imageinfo",
                "iiprop": "url|size",
                "iiurlwidth": "512",
                "format": "json",
            }
        )
        req = urllib.request.Request("https://prts.wiki/api.php?" + q, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))

    found = {}

    def run_pass(items):
        missing = []
        for i in range(0, len(items), 40):
            chunk = items[i : i + 40]
            data = query_batch([t for _, _, t in chunk])
            norm = {n["from"]: n["to"] for n in data.get("query", {}).get("normalized", [])}
            pages = {p["title"]: p for p in data.get("query", {}).get("pages", {}).values()}
            for o, stage, orig_t in chunk:
                p = pages.get(norm.get(orig_t, orig_t))
                if p and p.get("imageinfo"):
                    ii = p["imageinfo"][0]
                    found[o["k"]] = {
                        "k": o["k"],
                        "n": o["n"],
                        "s": o["s"],
                        "r": o["r"],
                        "stage": stage,
                        "url": ii.get("url"),
                        "thumburl": ii.get("thumburl") or ii.get("url"),
                    }
                else:
                    missing.append((o, stage, orig_t))
            time.sleep(0.15)
        return missing

    pass1 = [(o, 2 if o["s"] >= 4 else 1, f"File:立绘_{o['n']}_{2 if o['s'] >= 4 else 1}.png") for o in ops]
    miss = run_pass(pass1)
    if miss:
        pass2 = [(o, 1, f"File:立绘_{o['n']}_1.png") for o, _, _ in miss]
        miss = run_pass(pass2)
    if miss:
        print(f"WARNING: {len(miss)} operators missing PRTS art:", [o["k"] for o, _, _ in miss])

    os.makedirs(os.path.dirname(manifest_path), exist_ok=True)
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(found, f, ensure_ascii=False, indent=2)
    return found


def download_one(entry, raw_dir):
    out_path = os.path.join(raw_dir, f"{entry['k']}.png")
    if os.path.exists(out_path) and os.path.getsize(out_path) > 1024:
        return entry["k"], "cached"
    urls = [entry["thumburl"]]
    if entry.get("url") and entry["url"] != entry["thumburl"]:
        urls.append(entry["url"])
    last_err = None
    for url in urls:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, headers=HEADERS)
                with urllib.request.urlopen(req, timeout=35) as resp:
                    raw = resp.read()
                if len(raw) < 512:
                    raise RuntimeError(f"Tiny payload ({len(raw)} bytes)")
                tmp = out_path + ".tmp"
                with open(tmp, "wb") as f:
                    f.write(raw)
                os.replace(tmp, out_path)
                return entry["k"], "ok"
            except Exception as e:
                last_err = e
                time.sleep(0.6 * (attempt + 1))
    return entry["k"], f"FAIL: {last_err}"


def fetch_all(ops, cache_dir, manifest_path, workers=10):
    os.makedirs(cache_dir, exist_ok=True)
    manifest = query_prts_urls(ops, manifest_path)
    entries = list(manifest.values())
    ok = cached = failed = 0
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futs = [ex.submit(download_one, e, cache_dir) for e in entries]
        for idx, fut in enumerate(as_completed(futs), 1):
            k, status = fut.result()
            if status == "ok":
                ok += 1
            elif status == "cached":
                cached += 1
            else:
                failed += 1
                print(f"  ERROR {k}: {status}", flush=True)
            if idx % 50 == 0 or idx == len(entries):
                print(f"Download progress: {idx}/{len(entries)} (ok={ok}, cached={cached}, failed={failed})", flush=True)
    return failed == 0


def _render_worker(args):
    import numpy as np
    from PIL import Image, ImageEnhance, ImageFilter

    k, region, star, src_path, dst_path = args

    bayer_4x4 = (
        np.array(
            [
                [0, 8, 2, 10],
                [12, 4, 14, 6],
                [3, 11, 1, 9],
                [15, 7, 13, 5],
            ],
            dtype=np.float32,
        )
        / 16.0
    )

    def hex_to_rgb(h):
        h = h.lstrip("#")
        return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.uint8)

    def make_backdrop(W, H, reg, s_star, seed):
        rng = np.random.default_rng(seed)
        t_top, t_mid, t_bot, t_gnd, t_acc, glow = REGION_THEMES.get(reg, REGION_THEMES["罗德岛"])
        c_top, c_mid, c_bot, c_gnd, c_acc = map(hex_to_rgb, (t_top, t_mid, t_bot, t_gnd, t_acc))
        c_hi = np.clip(c_bot.astype(np.float32) * 0.72 + np.array(glow, dtype=np.float32) * 0.28, 0, 255).astype(np.uint8)

        arr = np.zeros((H, W, 3), dtype=np.uint8)
        horizon = int(H * 0.85)
        bayer = np.tile(bayer_4x4, (H // 4 + 1, W // 4 + 1))[:H, :W]

        stops = [(0.00, c_top), (0.34, c_mid), (0.68, c_bot), (0.96, c_hi)]
        for y in range(horizon):
            frac = y / max(1, horizon - 1)
            for si in range(len(stops) - 1):
                f0, col0 = stops[si]
                f1, col1 = stops[si + 1]
                if frac <= f1 or si == len(stops) - 2:
                    t = np.clip((frac - f0) / max(1e-5, f1 - f0), 0.0, 1.0)
                    t_band = np.clip((t - 0.25) / 0.50, 0.0, 1.0)
                    m = (bayer[y] < t_band)[:, None]
                    arr[y] = np.where(m, col1, col0)
                    break

        sil_col = np.clip(c_top.astype(np.float32) * 0.76, 0, 255).astype(np.uint8)
        for x in range(W):
            if reg in ("龙门", "哥伦比亚", "罗德岛"):
                blk = x // max(5, W // 22)
                edge_w = abs(x / W - 0.5) * 2.0
                h_sil = int(
                    H * (0.04 + 0.14 * max(0.0, edge_w - 0.35))
                    + ((blk * 37 + (seed % 997)) % 9) * (H / 120.0) * edge_w
                )
            else:
                h_sil = int(
                    H * 0.07
                    + math.sin(x * 0.07 + (seed % 31)) * (H * 0.04)
                    + math.cos(x * 0.03) * (H * 0.025)
                )
            y_start = max(0, horizon - max(2, h_sil))
            arr[y_start:horizon, x] = sil_col

        if reg == "萨米":
            for x in range(8, W - 8):
                ay = int(H * 0.14 + math.sin(x * 0.09) * (H * 0.04))
                arr[ay : ay + 3, x] = np.clip(
                    arr[ay : ay + 3, x] * 0.65 + np.array([45, 212, 191]) * 0.35, 0, 255
                ).astype(np.uint8)
        elif reg in ("炎国", "卡兹戴尔"):
            mx, my, mr = int(W * 0.85), int(H * 0.16), max(4, int(H * 0.065))
            yy, xx = np.mgrid[0:H, 0:W]
            moon_m = ((xx - mx) ** 2 + (yy - my) ** 2) <= mr * mr
            moon_c = np.array([254, 240, 138], dtype=np.uint8) if reg == "炎国" else np.array([225, 29, 72], dtype=np.uint8)
            arr[moon_m] = np.clip(arr[moon_m] * 0.45 + moon_c * 0.55, 0, 255).astype(np.uint8)

        arr[horizon:] = c_gnd
        arr[horizon, :] = np.clip(
            c_acc.astype(np.float32) * 0.72 + c_gnd.astype(np.float32) * 0.28, 0, 255
        ).astype(np.uint8)
        step = max(10, W // 12)
        for x in range(4, W - 4, step):
            arr[horizon + 3 : horizon + 4, x : x + 4] = np.clip(
                c_acc.astype(np.float32) * 0.32 + c_gnd.astype(np.float32) * 0.68, 0, 255
            ).astype(np.uint8)

        n_motes = 20 if s_star >= 6 else (12 if s_star == 5 else 6)
        for _ in range(n_motes):
            mx = int(rng.integers(3, W - 3))
            my = int(rng.integers(3, horizon - 10))
            arr[my, mx] = (
                np.array(glow, dtype=np.uint8) if rng.random() < 0.65 else np.array([241, 245, 249], dtype=np.uint8)
            )
        return arr

    def find_core_bbox(alpha):
        H, W = alpha.shape
        solid = alpha >= 48
        if not solid.any():
            solid = alpha > 10
        if not solid.any():
            return 0, 0, W, H
        row_counts = solid.sum(axis=1)
        col_counts = solid.sum(axis=0)
        r_thr = max(2, int(row_counts.max() * 0.015))
        c_thr = max(2, int(col_counts.max() * 0.015))
        ys = np.where(row_counts >= r_thr)[0]
        xs = np.where(col_counts >= c_thr)[0]
        if len(ys) == 0 or len(xs) == 0:
            ys, xs = np.where(solid)
        return int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1

    W, H = TARGET_W, TARGET_H
    im = Image.open(src_path).convert("RGBA")
    arr = np.array(im)
    x0, y0, x1, y1 = find_core_bbox(arr[:, :, 3])
    crop = im.crop((x0, y0, x1, y1))
    cw, ch = crop.size
    aspect = cw / max(1, ch)

    avail_w = W - 2
    avail_h = H - 3

    # Only 1*-3* standing E0/E1 sprites get a gentle thigh/waist-up crop when tall & narrow;
    # 4*-6* E2 splash arts keep their full composition intact.
    if star <= 3 and aspect < 0.85:
        keep_frac = max(0.62, min(1.0, aspect / 0.92))
        crop = crop.crop((0, 0, cw, int(round(ch * keep_frac))))
        cw, ch = crop.size

    scale = min(avail_w / cw, avail_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    c_arr = np.array(crop, dtype=np.float32)
    mask_src = c_arr[:, :, 3] >= 64
    rgb_f = c_arr[:, :, :3] / 255.0
    if mask_src.any():
        lum = (0.299 * rgb_f[mask_src, 0] + 0.587 * rgb_f[mask_src, 1] + 0.114 * rgb_f[mask_src, 2]).mean()
        if lum < 0.36:
            gamma = max(0.80, 1.0 - (0.36 - lum) * 0.95)
            rgb_f = np.power(np.clip(rgb_f, 0.0, 1.0), gamma)

    rgb_im = Image.fromarray((np.clip(rgb_f, 0, 1) * 255).astype(np.uint8), "RGB")
    rgb_im = ImageEnhance.Color(rgb_im).enhance(1.18)
    rgb_im = ImageEnhance.Contrast(rgb_im).enhance(1.12)
    rgb_im = rgb_im.filter(ImageFilter.UnsharpMask(radius=1.1, percent=95, threshold=2))
    rgb_enh = np.array(rgb_im, dtype=np.float32)

    a_f = c_arr[:, :, 3:4] / 255.0
    premul = np.concatenate([rgb_enh * a_f, c_arr[:, :, 3:4]], axis=2)

    ds_channels = []
    for ch_i in range(4):
        ch_img = Image.fromarray(np.clip(premul[:, :, ch_i], 0, 255).astype(np.uint8), "L")
        ch_ds = ch_img.resize((nw, nh), Image.Resampling.HAMMING)
        ds_channels.append(np.array(ch_ds, dtype=np.float32))
    ds_a = ds_channels[3]
    ds_rgb = np.stack(ds_channels[:3], axis=2)
    nz = ds_a > 8.0
    ds_rgb[nz] = np.clip(ds_rgb[nz] / (ds_a[nz, None] / 255.0), 0, 255)
    ds_rgb[~nz] = 0

    canvas_rgb = np.zeros((H, W, 3), dtype=np.uint8)
    canvas_a = np.zeros((H, W), dtype=np.uint8)
    ox = (W - nw) // 2
    oy = H - nh - 1 if nh >= int(H * 0.78) else (H - nh) // 2
    oy = max(2, oy)
    h_fit = min(nh, H - oy)
    w_fit = min(nw, W - ox)
    canvas_rgb[oy : oy + h_fit, ox : ox + w_fit] = ds_rgb[:h_fit, :w_fit].astype(np.uint8)
    canvas_a[oy : oy + h_fit, ox : ox + w_fit] = ds_a[:h_fit, :w_fit].astype(np.uint8)

    solid_mask = canvas_a >= 112
    aura_mask = (canvas_a >= 34) & (~solid_mask)

    if solid_mask.any():
        solid_pixels = canvas_rgb[solid_mask]
        n_pix = len(solid_pixels)
        side = int(math.ceil(math.sqrt(n_pix)))
        pad = np.zeros((side * side, 3), dtype=np.uint8)
        pad[:n_pix] = solid_pixels
        pal_src = Image.fromarray(pad.reshape(side, side, 3), "RGB")
        q_im = pal_src.quantize(colors=SPRITE_COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        q_rgb = np.array(q_im.convert("RGB")).reshape(-1, 3)[:n_pix]
        quant_canvas = np.zeros_like(canvas_rgb)
        quant_canvas[solid_mask] = q_rgb
    else:
        quant_canvas = canvas_rgb.copy()

    bg = make_backdrop(W, H, region, star, stable_seed(k))

    if aura_mask.any():
        a_blend = (canvas_a[aura_mask].astype(np.float32) / 255.0)[:, None] * 0.68
        bg[aura_mask] = np.clip(
            bg[aura_mask].astype(np.float32) * (1.0 - a_blend) + canvas_rgb[aura_mask].astype(np.float32) * a_blend,
            0,
            255,
        ).astype(np.uint8)

    pad_m = np.pad(solid_mask, 1, mode="constant", constant_values=False)
    dilated = pad_m[:-2, 1:-1] | pad_m[2:, 1:-1] | pad_m[1:-1, :-2] | pad_m[1:-1, 2:]
    outline = dilated & (~solid_mask)
    bg[outline] = np.array([14, 17, 28], dtype=np.uint8)

    bg[solid_mask] = quant_canvas[solid_mask]

    border = np.array([6, 9, 15], dtype=np.float32)
    bg[0, :] = (bg[0, :].astype(np.float32) * 0.62 + border * 0.38).astype(np.uint8)
    bg[-1, :] = (bg[-1, :].astype(np.float32) * 0.62 + border * 0.38).astype(np.uint8)
    bg[:, 0] = (bg[:, 0].astype(np.float32) * 0.62 + border * 0.38).astype(np.uint8)
    bg[:, -1] = (bg[:, -1].astype(np.float32) * 0.62 + border * 0.38).astype(np.uint8)

    out_im = Image.fromarray(bg, "RGB").quantize(
        colors=FINAL_COLORS, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE
    )
    out_im.save(dst_path, optimize=True)
    return k, os.path.getsize(dst_path)


def render_all(ops, cache_dir, out_dir, workers=None):
    os.makedirs(out_dir, exist_ok=True)
    tasks = []
    missing = []
    for o in ops:
        src = os.path.join(cache_dir, f"{o['k']}.png")
        dst = os.path.join(out_dir, f"{o['k']}.png")
        if not os.path.exists(src):
            missing.append(o["k"])
        else:
            tasks.append((o["k"], o["r"], o["s"], src, dst))
    if missing:
        print(f"WARNING: {len(missing)} cached raw images missing:", missing[:10])

    total_bytes = 0
    done = 0
    with ProcessPoolExecutor(max_workers=workers or min(8, os.cpu_count() or 4)) as ex:
        for k, sz in ex.map(_render_worker, tasks):
            total_bytes += sz
            done += 1
            if done % 60 == 0 or done == len(tasks):
                print(f"Rendered {done}/{len(tasks)} ({total_bytes / 1024 / 1024:.2f} MB total)", flush=True)
    return done, total_bytes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch", action="store_true", help="Only fetch source illustrations from PRTS")
    ap.add_argument("--render", action="store_true", help="Only render pixel-art PNGs from cache")
    ap.add_argument("--cache-dir", default=DEFAULT_CACHE_DIR)
    ap.add_argument("--manifest", default=None)
    ap.add_argument("--out-dir", default=DEFAULT_OUT_DIR)
    ap.add_argument("--workers", type=int, default=10)
    args = ap.parse_args()

    with open(OPS_JSON, "r", encoding="utf-8") as f:
        ops = json.load(f)

    manifest_path = args.manifest or os.path.join(args.cache_dir, "prts_urls.json")
    do_fetch = args.fetch or (not args.fetch and not args.render)
    do_render = args.render or (not args.fetch and not args.render)

    if do_fetch:
        ok = fetch_all(ops, args.cache_dir, manifest_path, workers=args.workers)
        if not ok:
            sys.exit(1)
    if do_render:
        done, total_bytes = render_all(ops, args.cache_dir, args.out_dir)
        print(f"DONE: {done}/{len(ops)} operator pixel portraits -> {args.out_dir} ({total_bytes/1024/1024:.2f} MB)")


if __name__ == "__main__":
    main()
