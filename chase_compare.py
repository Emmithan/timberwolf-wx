#!/usr/bin/env python3
"""
"Do the models agree?" for the Chase tab: today's (or tomorrow's) chase targets from HRRR, RRFS and RAP side by side.

Runs every hour after chase_data.py (light lane). Cheap on quiet days: when the HRRR shows no severe setup
for the next chase window (noon-10 PM Central), it writes a short note and downloads nothing.
Otherwise it grabs only the fields needed for STP / SCP from the newest RRFS and RAP runs, for the chase-window
hours, puts them on the same Plains + Midwest grid as the chase maps and ranks targets the same way.

Writes data/chase_cmp/:
  compare.json        window, each model's run and targets, and a one-line verdict
  stp_<MODEL>.png     each model's highest STP during the window (one frame, same encoding as the chase maps)
"""
from __future__ import annotations

import json
import logging
import math
import re
import shutil
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np

import chase_data as cd

log = logging.getLogger("chase_compare")
OUT = cd.HERE / "data" / "chase_cmp"
BUDGET_S = 300
REFRESH_H = 3            # re-download a model only when its newest run is this many hours newer than the one shown

MODELS = {
    "RRFS": {"kw": dict(model="rrfs", product="2dfld", domain="conus", priority=["aws", "nomads"]),
             "lead": lambda h: 84 if h % 6 == 0 else 18, "res": "3 km"},
    "RAP": {"kw": dict(model="rap", product="awp130pgrb", priority=["aws", "google", "nomads", "azure"]),
            "lead": lambda h: 51 if h in (3, 9, 15, 21) else 21, "res": "13 km"},
}
WANT = ["sbcape", "sbcin", "mlcape", "mlcin", "mucape", "srh1", "srh3", "us6", "vs6", "us1", "vs1", "ustm", "vstm",
        "t2", "td2", "u10", "v10", "u500", "v500", "refc", "land"]
RAWC = {k: cd.RAW[k] for k in WANT}
SEARCH = "|".join(RAWC.values())


def window(now: datetime | None = None):
    """The next chase window: noon-10 PM Central today, or tomorrow once it's past 9 PM."""
    from zoneinfo import ZoneInfo
    ct = ZoneInfo("America/Chicago")
    now = now or datetime.now(timezone.utc)
    loc = now.astimezone(ct)
    day = loc.date() if loc.hour < 21 else loc.date() + timedelta(days=1)
    hrs = [datetime(day.year, day.month, day.day, h, tzinfo=ct).astimezone(timezone.utc) for h in range(12, 23)]
    first = now.replace(minute=0, second=0, microsecond=0)
    hrs = [h for h in hrs if h >= first] or hrs[-3:]
    return ("today" if day == loc.date() else "tomorrow"), hrs


def hrrr_side(which: str, hrs: list[datetime]):
    """HRRR targets and highest STP in the window, from the chase maps chase_data.py just made."""
    from PIL import Image
    d = cd.OUT if which == "today" else cd.OUT2
    try:
        m = json.loads((d / "meta.json").read_text())
    except Exception:
        return None, None
    want = {h.strftime("%Y-%m-%dT%H:%MZ") for h in hrs}
    idx = [i for i, h in enumerate(m.get("hours", [])) if h["valid"] in want]
    stp = None
    if idx and (d / "stp.png").exists():
        g = m["grid"]
        a = np.array(Image.open(d / "stp.png")).reshape(-1, g["ny"], g["nx"]).astype(np.float32)
        a = np.where(a == 255, np.nan, m["fields"]["stp"]["o"] + m["fields"]["stp"]["s"] * a)
        stp = np.nanmax(a[idx], axis=0)
    t = [x for x in m.get("targets", []) if x.get("best") in want] or m.get("targets", [])
    return {"run": m["run"], "res": "3 km", "targets": t[:3]}, stp


def pick_run(name: str, hrs: list[datetime]):
    """Newest run of a model that already reaches the end of the window."""
    from herbie import Herbie
    cfg = MODELS[name]
    base = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    for back in range(1, 9):
        run = base - timedelta(hours=back)
        fmax = int((hrs[-1] - run).total_seconds() // 3600)
        if fmax > cfg["lead"](run.hour):
            continue
        try:
            H = Herbie(run.replace(tzinfo=None), fxx=fmax, verbose=False, **cfg["kw"])
            if H.grib and H.idx:
                return run
        except Exception as exc:
            log.debug("%s %s not ready: %s", name, run, exc)
    return None


def fetch_hour(name: str, run: datetime, f: int, tmp: Path):
    from herbie import Herbie
    H = Herbie(run.replace(tzinfo=None), fxx=f, verbose=False, save_dir=str(tmp), **MODELS[name]["kw"])
    inv = H.inventory(SEARCH)
    names = [next((k for k, pat in RAWC.items() if re.search(pat, s)), None) for s in inv["search_this"]]
    path = H.download(SEARCH, verbose=False) or H.get_localFilePath(SEARCH)
    return Path(path), names


def model_side(name: str, run: datetime, hrs: list[datetime], budget: float):
    t0 = time.time()
    fxx = [int((h - run).total_seconds() // 3600) for h in hrs]
    tmp = Path(tempfile.mkdtemp(prefix=f"cmp_{name}_"))
    hours, sampler, info0, note = {}, None, None, None
    ex = ThreadPoolExecutor(max_workers=4)
    futs = {f: ex.submit(fetch_hour, name, run, f, tmp) for f in fxx}
    try:
        for f in fxx:
            left = budget - (time.time() - t0)
            if left <= 0:
                break
            try:
                path, names = futs[f].result(timeout=left)
                raw, info = cd.read_grib(path, names, want_latlon=sampler is None)
                if sampler is None:
                    sampler, info0 = cd.build_sampler(info.pop("lat"), info.pop("lon")), info
                info = {**info0, "uvrel": info.get("uvrel", {})}
                if "us6" not in raw and all(k in raw for k in ("u500", "v500", "u10", "v10")):
                    raw["us6"], raw["vs6"] = raw["u500"] - raw["u10"], raw["v500"] - raw["v10"]     # 0-6 km shear stand-in
                    note = "0–6 km shear estimated from the 500 mb and surface winds"
                hours[f] = cd.derive(cd.sample(raw, sampler, info))
                path.unlink(missing_ok=True)
            except Exception as exc:
                log.warning("%s f%02d failed: %s", name, f, exc)
    finally:
        ex.shutdown(wait=False, cancel_futures=True)
        shutil.rmtree(tmp, ignore_errors=True)
    done = sorted(hours)
    if len(done) < 2:
        return None, None
    keys = sorted(set.union(*(set(hours[f]) for f in done)))
    blank = np.full((cd.NY, cd.NX), np.nan, dtype=np.float32)
    stack = {k: np.stack([hours[f].get(k, blank) for f in done]) for k in keys}
    if "stp" not in stack:
        return {"run": run.strftime("%Y-%m-%dT%H:%MZ"), "res": MODELS[name]["res"], "targets": [],
                "note": f"{name}'s files didn't have the fields needed for STP this hour"}, None
    valids = [run + timedelta(hours=f) for f in done]
    tg = cd.find_targets(stack, valids, cd.load_towns(), done)
    side = {"run": run.strftime("%Y-%m-%dT%H:%MZ"), "res": MODELS[name]["res"], "targets": tg["targets"]}
    if note:
        side["note"] = note
    log.info("%s %sZ: %d hours, %d target(s), %.0f s", name, run.strftime("%d/%H"), len(done), len(tg["targets"]), time.time() - t0)
    return side, np.nanmax(stack["stp"], axis=0)


def verdict(models: dict) -> str:
    tops = {n: m["targets"][0] for n, m in models.items() if m and m.get("targets")}
    if not tops:
        return "None of the models shows a clear target in the chase window."
    names = list(tops)
    if len(tops) == 1:
        return f"Only {names[0]} shows a target; the other models don't. Low confidence."
    far = max(math.hypot(tops[a]["lat"] - tops[b]["lat"], (tops[a]["lon"] - tops[b]["lon"]) * 0.8) * 69 for a in names for b in names)
    lead = tops.get("HRRR") or tops[names[0]]
    where = (lead.get("near") or {}).get("town") or f"{lead['lat']}, {lead['lon']}"
    missing = [n for n in models if n not in tops]
    tail = f" ({', '.join(missing)} show{'s' if len(missing) == 1 else ''} no target.)" if missing else ""
    if far <= 120:
        return f"Models agree: the best area is near {where}.{tail}"
    if far <= 250:
        return f"Models roughly agree (top targets within {round(far, -1):.0f} mi), centered near {where}.{tail}"
    return f"Models disagree: their top targets are up to {round(far, -1):.0f} mi apart. Treat any target as uncertain.{tail}"


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    t0 = time.time()
    which, hrs = window()
    win = [hrs[0].strftime("%Y-%m-%dT%H:%MZ"), hrs[-1].strftime("%Y-%m-%dT%H:%MZ")]
    try:
        old = json.loads((OUT / "compare.json").read_text())
    except Exception:
        old = {}
    hr_side, hr_stp = hrrr_side(which, hrs)
    out = {"day": which, "window": win, "made": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "grid":
           {"lat_n": cd.LAT_N, "lon_w": cd.LON_W, "d": cd.D, "nx": cd.NX, "ny": cd.NY}, "stp": {"o": 0, "s": 0.05}, "models": {}}
    quiet = hr_side is None or (not hr_side["targets"] and (hr_stp is None or np.nanmax(hr_stp) < 0.5))
    if quiet:
        out["note"] = "The HRRR shows no severe setup in the chase window, so there's nothing to compare."
        OUT.mkdir(parents=True, exist_ok=True)
        for p in OUT.glob("stp_*.png"):
            p.unlink()
        (OUT / "compare.json").write_text(json.dumps(out, separators=(",", ":")))
        log.info("compare: quiet window (%s), no model downloads", which)
        return 0
    new = OUT.with_name("chase_cmp_new")
    shutil.rmtree(new, ignore_errors=True)
    new.mkdir(parents=True)
    out["models"]["HRRR"] = hr_side
    stps = {"HRRR": hr_stp}
    same_win = old.get("window") == win
    for name in MODELS:
        left = BUDGET_S - (time.time() - t0)
        prev = (old.get("models") or {}).get(name) if same_win else None
        run = pick_run(name, hrs)
        if prev and prev.get("run") and (run is None or (run - datetime.fromisoformat(prev["run"].replace("Z", "+00:00"))).total_seconds() < REFRESH_H * 3600) \
                and (OUT / f"stp_{name}.png").exists():
            out["models"][name] = prev                                           # recent enough: keep it, save the download
            shutil.copy(OUT / f"stp_{name}.png", new / f"stp_{name}.png")
            continue
        if run is None or left < 60:
            out["models"][name] = {"targets": [], "note": f"No {name} run reaching the window was posted yet"} if run is None else prev or {"targets": [], "note": "Skipped (out of time)"}
            continue
        side, stp = model_side(name, run, hrs, left)
        out["models"][name] = side or {"targets": [], "note": f"Couldn't download the {name} files this hour"}
        if stp is not None:
            stps[name] = stp
    from PIL import Image
    for name, a in stps.items():
        if a is None:
            continue
        q = np.round(a / 0.05)
        Image.fromarray(np.where(np.isfinite(q), np.clip(q, 0, 254), 255).astype(np.uint8)).save(new / f"stp_{name}.png")
    out["verdict"] = verdict(out["models"])
    (new / "compare.json").write_text(json.dumps(out, separators=(",", ":")))
    shutil.rmtree(OUT, ignore_errors=True)
    new.rename(OUT)
    log.info("compare (%s): %s  [%.0f s]", which, out["verdict"], time.time() - t0)
    return 0


if __name__ == "__main__":
    sys.exit(main())
