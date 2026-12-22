#!/usr/bin/env python3
"""
Storm chaser data for the Chase tab: HRRR severe-weather and winter maps over the lower 48,
and "today's target" areas.

Runs every hour in the cloud (light lane). Takes the newest HRRR run that already reaches 18 hours,
downloads only the fields it needs (Herbie byte ranges), and writes into data/chase/:

  (data/chase2/: the same for tomorrow's chase hours, from the newest 00/06/12/18Z run, which reach 48 hours)
  meta.json        run time, forecast hours, the grid, how to decode each field, and the targets
  <field>.png      one grayscale image per field: every forecast hour stacked top to bottom
                   (pixel value -> real value: o + s * value; 255 = no data)

The app decodes the images in the browser and draws the colors itself, so the time slider is instant.
STP and SCP are the fixed-layer versions (no effective inflow layer without the full profile).
If anything fails, the previous files are left in place.
"""
from __future__ import annotations

import json
import logging
import math
import os
import re
import shutil
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np

log = logging.getLogger("chase_data")
HERE = Path(__file__).resolve().parent
OUT = HERE / "data" / "chase"           # today (newest hourly run, 0-18 h)
OUT2 = HERE / "data" / "chase2"         # tomorrow (newest 48 h run)
TOWNS = HERE / "chase_towns.json"

# the lower 48, 0.15 degree grid (about 16 km), north row first
LAT_N, LAT_S, LON_W, LON_E, D = 50.0, 24.0, -125.5, -66.55, 0.15
NY, NX = int(round((LAT_N - LAT_S) / D)) + 1, int(round((LON_E - LON_W) / D)) + 1
FXX = list(range(0, 19))
BUDGET_S = float(os.environ.get("TW_CHASE_BUDGET", 480))      # today: stop adding hours after this long
BUDGET2_S = float(os.environ.get("TW_CHASE_BUDGET2", 360))    # tomorrow
KT = 1.943844
FORMAT = 4               # bump whenever the fields or meta.json change, so old maps get rebuilt right away

# HRRR wrfsfc fields (searched in Herbie's inventory, in file order)
RAW = {
    "sbcape": ":CAPE:surface:", "sbcin": ":CIN:surface:",
    "mlcape": ":CAPE:90-0 mb above ground:", "mlcin": ":CIN:90-0 mb above ground:",
    "mucape": ":CAPE:255-0 mb above ground:",
    "srh1": ":HLCY:1000-0 m above ground:", "srh3": ":HLCY:3000-0 m above ground:",
    "us1": ":VUCSH:0-1000 m above ground:", "vs1": ":VVCSH:0-1000 m above ground:",
    "us6": ":VUCSH:0-6000 m above ground:", "vs6": ":VVCSH:0-6000 m above ground:",
    "ustm": ":USTM:0-6000 m above ground:", "vstm": ":VSTM:0-6000 m above ground:",
    "t2": ":TMP:2 m above ground:", "td2": ":DPT:2 m above ground:",
    "u10": ":UGRD:10 m above ground:", "v10": ":VGRD:10 m above ground:",
    "refc": ":REFC:entire atmosphere:", "uh": ":MXUPHL:5000-2000 m above ground:",
    "t700": ":TMP:700 mb:", "t500": ":TMP:500 mb:", "z700": ":HGT:700 mb:", "z500": ":HGT:500 mb:",
    "td850": ":DPT:850 mb:", "u850": ":UGRD:850 mb:", "v850": ":VGRD:850 mb:",
    "u500": ":UGRD:500 mb:", "v500": ":VGRD:500 mb:",
    "land": ":LAND:surface:",                 # 1 = land, 0 = water (targets must be on land)
    # hail and wind (hourly maximums; not in the 0-hour file)
    "hail_s": ":HAIL:surface:", "hail_l": ":HAIL:0.1 sigma level:", "hail_c": ":HAIL:entire atmosphere:",
    "wmax": ":WIND:10 m above ground:", "gust": ":GUST:surface:",
    # winter: precip rate and type, snowfall and freezing-rain totals since the run started, visibility
    "prate": ":PRATE:surface:", "csnow": ":CSNOW:surface:", "crain": ":CRAIN:surface:", "cfrzr": ":CFRZR:surface:", "cicep": ":CICEP:surface:",
    "asnow": r":ASNOW:surface:0-\d+ (?:hour|day) acc", "frzr": r":FRZR:surface:0-\d+ (?:hour|day) acc", "vis": ":VIS:surface:",
}
MAXED = {"uh", "refc", "hail_s", "hail_l", "hail_c", "wmax", "gust"}                       # keep the strongest value nearby rather than averaging
WINDS = [("us1", "vs1"), ("us6", "vs6"), ("ustm", "vstm"), ("u10", "v10"), ("u850", "v850"), ("u500", "v500")]

# Output fields: offset, scale (value = o + s * pixel), units, label
FIELDS = {
    "sbcape": (0, 25, "J/kg", "Surface-based CAPE"), "mlcape": (0, 25, "J/kg", "Mixed-layer CAPE"),
    "mucape": (0, 25, "J/kg", "Most-unstable CAPE"),
    "sbcin": (-500, 2, "J/kg", "Surface-based CIN"), "mlcin": (-500, 2, "J/kg", "Mixed-layer CIN"),
    "srh1": (-200, 4, "m²/s²", "0–1 km storm-relative helicity"), "srh3": (-200, 4, "m²/s²", "0–3 km storm-relative helicity"),
    "shr1": (0, 0.5, "kt", "0–1 km shear"), "shr6": (0, 0.5, "kt", "0–6 km shear"),
    "lcl": (0, 20, "m", "LCL height"), "t2": (-40, 1, "°F", "Temperature"), "td2": (-40, 1, "°F", "Dew point"),
    "td850": (-40, 0.5, "°C", "850 mb dew point"), "lr75": (2, 0.04, "°C/km", "700–500 mb lapse rate"),
    "stp": (0, 0.05, "", "Significant tornado parameter"), "scp": (0, 0.1, "", "Supercell composite"),
    "uh": (0, 2, "m²/s²", "Updraft helicity (2–5 km, hourly max)"), "refc": (-10, 0.35, "dBZ", "Simulated radar"),
    "w850": (0, 0.5, "kt", "850 mb wind"), "w500": (0, 0.5, "kt", "500 mb wind"),
    "hail": (0, 0.02, "in", "Largest hail at the ground (hourly max)"), "gust": (0, 0.5, "mph", "Strongest wind gust (hourly max)"),
    "snowrate": (0, 0.02, "in/hr", "Snowfall rate"), "snowacc": (0, 0.1, "in", "Snowfall total"), "iceacc": (0, 0.01, "in", "Freezing rain (ice) total"),
    "ptype": (0, 1, "", "Precipitation type"), "vis": (0, 0.05, "mi", "Visibility"), "wchill": (-60, 1, "°F", "Wind chill"),
    "shr6_u": (-127, 1, "kt", ""), "shr6_v": (-127, 1, "kt", ""), "sm_u": (-127, 1, "kt", ""), "sm_v": (-127, 1, "kt", ""),
    "w10_u": (-127, 1, "kt", ""), "w10_v": (-127, 1, "kt", ""), "w850_u": (-127, 1, "kt", ""), "w850_v": (-127, 1, "kt", ""),
    "w500_u": (-127, 1, "kt", ""), "w500_v": (-127, 1, "kt", ""),
}


# --------------------------------------------------------------------------------------------
# Download + read
# --------------------------------------------------------------------------------------------
def herbie(run: datetime, fxx: int, save_dir: Path | None = None):
    from herbie import Herbie
    kw = dict(model="hrrr", product="sfc", fxx=fxx, verbose=False, priority=["aws", "google", "nomads", "azure"])
    if save_dir:
        kw["save_dir"] = str(save_dir)
    return Herbie(run.replace(tzinfo=None), **kw)


def pick_run(now: datetime | None = None) -> datetime | None:
    """Newest HRRR run whose 18-hour forecast is already posted."""
    now = now or datetime.now(timezone.utc)
    base = now.replace(minute=0, second=0, microsecond=0)
    for back in range(1, 5):
        run = base - timedelta(hours=back)
        try:
            H = herbie(run, FXX[-1])
            if H.grib and H.idx:
                return run
        except Exception as exc:
            log.debug("run %s not ready: %s", run, exc)
    return None


SEARCH = "|".join(RAW.values())


def download(run: datetime, fxx: int, tmp: Path):
    """Subset GRIB file for one forecast hour, plus which of our fields each message is."""
    H = herbie(run, fxx, tmp)
    inv = H.inventory(SEARCH)
    names = []
    for s in inv["search_this"]:
        key = next((k for k, pat in RAW.items() if re.search(pat, s)), None)
        names.append(key)
    path = H.download(SEARCH, verbose=False) or H.get_localFilePath(SEARCH)
    return Path(path), names


def read_grib(path: Path, names: list, want_latlon: bool):
    """Values for each named message (first one wins if a field repeats), plus map-projection info."""
    from eccodes import codes_grib_new_from_file, codes_get, codes_get_values, codes_get_array, codes_release
    out, info, n = {}, {}, 0
    with open(path, "rb") as fh:
        while True:
            gid = codes_grib_new_from_file(fh)
            if gid is None:
                break
            try:
                key = names[n] if n < len(names) else None
                n += 1
                ny, nx = codes_get(gid, "Nj"), codes_get(gid, "Ni")
                if not info:
                    info = {"shape": (ny, nx)}
                    for k in ("LoVInDegrees", "Latin1InDegrees", "Latin2InDegrees", "gridType"):
                        try:
                            info[k] = codes_get(gid, k)
                        except Exception:
                            pass
                    if want_latlon:
                        info["lat"] = codes_get_array(gid, "latitudes").reshape(ny, nx).astype(np.float64)
                        lo = codes_get_array(gid, "longitudes").reshape(ny, nx).astype(np.float64)
                        info["lon"] = np.where(lo > 180, lo - 360, lo)
                if key and key not in out:
                    v = codes_get_values(gid).reshape(ny, nx).astype(np.float32)
                    try:
                        miss = codes_get(gid, "missingValue")
                        v[v == miss] = np.nan
                    except Exception:
                        pass
                    try:
                        info.setdefault("uvrel", {})[key] = int(codes_get(gid, "uvRelativeToGrid"))
                    except Exception:
                        pass
                    out[key] = v
            finally:
                codes_release(gid)
    if n != len(names):
        raise RuntimeError(f"expected {len(names)} messages, found {n}")
    return out, info


# --------------------------------------------------------------------------------------------
# Regrid + derive
# --------------------------------------------------------------------------------------------
def target_grid():
    lats = LAT_N - D * np.arange(NY)
    lons = LON_W + D * np.arange(NX)
    return np.meshgrid(lats, lons, indexing="ij")


def build_sampler(lat2d, lon2d):
    """Index of the nearest native grid point for every target point (None where HRRR has no data)."""
    from scipy.spatial import cKDTree

    def xyz(la, lo):
        la, lo = np.radians(la), np.radians(lo)
        return np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], axis=-1)

    tree = cKDTree(xyz(lat2d.ravel(), lon2d.ravel()))
    TLAT, TLON = target_grid()
    dist, idx = tree.query(xyz(TLAT.ravel(), TLON.ravel()))
    ok = dist * 6371 < 6.0                          # more than 6 km from any HRRR point = outside the model
    return idx, ok, lon2d.ravel()[idx]


def cone(info) -> float:
    l1 = math.radians(float(info.get("Latin1InDegrees", 38.5)))
    l2 = math.radians(float(info.get("Latin2InDegrees", math.degrees(l1))))
    if abs(l1 - l2) < 1e-6:
        return math.sin(l1)
    return (math.log(math.cos(l1)) - math.log(math.cos(l2))) / (
        math.log(math.tan(math.pi / 4 + l2 / 2)) - math.log(math.tan(math.pi / 4 + l1 / 2)))


def to_earth(u, v, lon_pts, info, rel=True):
    """Grid-relative Lambert winds -> true east/north."""
    if not rel or info.get("gridType") not in (None, "lambert"):
        return u, v
    lov = float(info.get("LoVInDegrees", 262.5))
    lov = lov - 360 if lov > 180 else lov
    a = np.radians(cone(info) * (lon_pts - lov))
    return np.cos(a) * u + np.sin(a) * v, -np.sin(a) * u + np.cos(a) * v


def sample(raw: dict, sampler, info) -> dict:
    """Smooth / max-filter on the 3 km grid, then pick the target points. Returns 2-D arrays (NY, NX)."""
    from scipy.ndimage import maximum_filter, uniform_filter
    idx, ok, lon_pts = sampler
    g = {}
    for k, v in raw.items():
        if k in MAXED:
            v = maximum_filter(np.nan_to_num(v, nan=0.0), size=5)
        elif np.isfinite(v).all():
            v = uniform_filter(v, size=3)
        s = v.ravel()[idx].astype(np.float32)
        s[~ok] = np.nan
        g[k] = s
    for uk, vk in WINDS:
        if uk in g and vk in g:
            rel = (info.get("uvrel") or {}).get(uk, 1) != 0
            g[uk], g[vk] = to_earth(g[uk], g[vk], lon_pts, info, rel)
    return {k: v.reshape(NY, NX) for k, v in g.items()}


def derive(g: dict) -> dict:
    """Chaser fields from the sampled HRRR fields (SI units in, display units out)."""
    o = {}
    f = lambda k: g.get(k)
    for k in ("sbcape", "mlcape", "mucape", "sbcin", "mlcin", "srh1", "srh3", "refc", "uh", "land"):
        if f(k) is not None:
            o[k] = f(k)
    if f("t2") is not None:
        o["t2"] = (f("t2") - 273.15) * 1.8 + 32
    if f("td2") is not None:
        o["td2"] = (f("td2") - 273.15) * 1.8 + 32
    if f("td850") is not None:
        o["td850"] = f("td850") - 273.15
    if f("t2") is not None and f("td2") is not None:
        o["lcl"] = np.clip(125.0 * (f("t2") - f("td2")), 0, None)
    if all(f(k) is not None for k in ("t700", "t500", "z700", "z500")):
        dz = (f("z500") - f("z700")) / 1000.0
        o["lr75"] = np.where(dz > 1, (f("t700") - f("t500")) / np.where(dz > 1, dz, 1), np.nan)
    for name, (uk, vk) in (("shr1", ("us1", "vs1")), ("shr6", ("us6", "vs6"))):
        if f(uk) is not None and f(vk) is not None:
            o[name] = np.hypot(f(uk), f(vk)) * KT
    for name, (uk, vk) in (("shr6", ("us6", "vs6")), ("sm", ("ustm", "vstm")), ("w10", ("u10", "v10")),
                           ("w850", ("u850", "v850")), ("w500", ("u500", "v500"))):
        if f(uk) is not None and f(vk) is not None:
            o[name + "_u"], o[name + "_v"] = f(uk) * KT, f(vk) * KT
    for name in ("w850", "w500"):
        if name + "_u" in o:
            o[name] = np.hypot(o[name + "_u"], o[name + "_v"])
    # hail at the ground (HRRR's surface value; else just above it; else the column max), meters -> inches
    hail = next((f(k) for k in ("hail_s", "hail_l", "hail_c") if f(k) is not None), None)
    if hail is not None:
        o["hail"] = np.clip(hail, 0, None) * 39.37
    gusts = [f(k) for k in ("wmax", "gust") if f(k) is not None]
    if gusts:
        o["gust"] = np.fmax.reduce(gusts) * 2.23694 if len(gusts) > 1 else gusts[0] * 2.23694
    # winter: liquid rate (mm/hr) split by type; snow at 10:1 when there's no model snowfall total
    if f("prate") is not None:
        mm = np.clip(f("prate"), 0, None) * 3600.0
        cat = {k: (f(k) if f(k) is not None else np.zeros_like(mm)) >= 0.5 for k in ("csnow", "crain", "cfrzr", "cicep")}
        o["snowrate"] = np.where(cat["csnow"], mm * 10 / 25.4, 0.0)
        o["_frrate"] = np.where(cat["cfrzr"], mm / 25.4, 0.0)                        # inches of ice per hour (for the total)
        wet = mm > 0.05
        o["ptype"] = np.select([wet & cat["cfrzr"], wet & cat["cicep"], wet & cat["csnow"], wet & cat["crain"]], [4, 3, 2, 1], 0).astype(np.float32)
    for k in ("asnow", "frzr"):
        if f(k) is not None:
            o["_" + k] = f(k)
    if f("vis") is not None:
        o["vis"] = np.clip(f("vis") / 1609.34, 0, 12.5)
    if "t2" in o and "w10_u" in o:
        T, V = o["t2"], np.hypot(o["w10_u"], o["w10_v"]) * 1.15078
        Vp = np.power(np.maximum(V, 3), 0.16)
        o["wchill"] = np.where((T <= 50) & (V >= 3), 35.74 + 0.6215 * T - 35.75 * Vp + 0.4275 * T * Vp, T)
    # fixed-layer STP (SPC): sbCAPE, sbLCL, 0-1 km SRH, 0-6 km bulk shear
    if all(k in o for k in ("sbcape", "lcl", "srh1", "shr6")):
        s6 = o["shr6"] / KT
        lclt = np.clip((2000 - o["lcl"]) / 1000, 0, 1)
        sht = np.where(s6 < 12.5, 0, np.minimum(s6, 30) / 20)
        o["stp"] = np.clip(o["sbcape"] / 1500 * lclt * o["srh1"] / 150 * sht, 0, None)
    # supercell composite: muCAPE, 0-3 km SRH (stand-in for effective SRH), 0-6 km shear (for effective shear)
    if all(k in o for k in ("mucape", "srh3", "shr6")):
        s6 = o["shr6"] / KT
        sht = np.where(s6 < 10, 0, np.minimum(s6, 20) / 20)
        cin = o.get("mlcin")
        cint = np.where(cin < -40, -40 / np.minimum(cin, -40), 1) if cin is not None else 1
        o["scp"] = np.clip(o["mucape"] / 1000 * o["srh3"] / 50 * sht * cint, 0, None)
    return o


# --------------------------------------------------------------------------------------------
# Targets
# --------------------------------------------------------------------------------------------
def load_towns():
    try:
        return json.loads(TOWNS.read_text())
    except Exception:
        return []


def near_town(lat, lon, towns):
    best, bd = None, 1e9
    cx = math.cos(math.radians(lat))
    for name, st, la, lo, pop in towns:
        d = math.hypot(la - lat, (lo - lon) * cx) * 69.05
        # a bigger town a little farther away is a better landmark
        score = d - min(8.0, math.log10(max(pop, 5000)) * 1.5 - 5.5)
        if score < bd:
            bd, best = score, (name, st, la, lo, d)
    if not best:
        return None
    name, st, la, lo, d = best
    if d < 5:
        return {"text": f"{name}, {st}", "town": f"{name}, {st}", "mi": round(d)}
    brg = (math.degrees(math.atan2((lon - lo) * cx, lat - la)) + 360) % 360
    pt = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][int(brg / 22.5 + 0.5) % 16]
    return {"text": f"{round(d)} mi {pt} of {name}, {st}", "town": f"{name}, {st}", "mi": round(d), "dir": pt}


def chaseable(towns) -> np.ndarray:
    """Grid points within ~50 miles of a US town (keeps targets out of the Gulf, Mexico and Canada)."""
    TLAT, TLON = target_grid()
    if not towns:
        return np.ones((NY, NX), bool)
    from scipy.spatial import cKDTree
    cx = math.cos(math.radians(38))
    tree = cKDTree([(t[2], t[3] * cx) for t in towns])
    d, _ = tree.query(np.column_stack([TLAT.ravel(), TLON.ravel() * cx]))
    return (d * 69.05 <= 50).reshape(NY, NX)


def winter_totals(stack: dict):
    """Snow and ice totals from the first forecast hour on (model totals when the file has them, else summed hourly rates)."""
    if "_asnow" in stack:
        a = np.nan_to_num(stack.pop("_asnow"), nan=0.0)
        stack["snowacc"] = np.clip(a - a[0], 0, None) * 39.37                     # meters of snow -> inches
    elif "snowrate" in stack:
        stack["snowacc"] = np.cumsum(np.nan_to_num(stack["snowrate"], nan=0.0), axis=0)
    if "_frzr" in stack:
        a = np.nan_to_num(stack.pop("_frzr"), nan=0.0)
        stack["iceacc"] = np.clip(a - a[0], 0, None) / 25.4                       # kg/m2 (= mm of water) -> inches
    elif "_frrate" in stack:
        stack["iceacc"] = np.cumsum(np.nan_to_num(stack["_frrate"], nan=0.0), axis=0)
    stack.pop("_frrate", None)
    for k in ("snowacc", "iceacc"):                                                 # keep no-data where HRRR has none
        if k in stack and "t2" in stack:
            stack[k] = np.where(np.isfinite(stack["t2"]), stack[k], np.nan)


def find_winter(stack: dict, valids: list[datetime], towns) -> dict:
    """Up to 3 places each with the most snow (2"+) and the most ice (0.1"+) by the end of these maps."""
    from scipy.ndimage import maximum_filter, uniform_filter
    out = {"snow": [], "ice": [], "from": valids[0].strftime("%Y-%m-%dT%H:%MZ"), "to": valids[-1].strftime("%Y-%m-%dT%H:%MZ")}
    TLAT, TLON = target_grid()
    ok = chaseable(towns)
    if "land" in stack:
        ok &= np.nan_to_num(np.nanmean(stack["land"], axis=0), nan=0) >= 0.6
    for kind, key, rate, thresh in (("snow", "snowacc", "snowrate", 2.0), ("ice", "iceacc", None, 0.1)):
        if key not in stack:
            continue
        tot = np.where(ok, uniform_filter(np.nan_to_num(stack[key][-1], nan=0.0), size=3), 0)
        peaks = (tot == maximum_filter(tot, size=17)) & (tot >= thresh)
        for val, j, i in sorted(zip(tot[peaks], *np.nonzero(peaks)), reverse=True):
            if len(out[kind]) >= 3:
                break
            if any(math.hypot(TLAT[j, i] - p["lat"], (TLON[j, i] - p["lon"]) * 0.8) < 2.0 for p in out[kind]):
                continue
            p = {"lat": round(float(TLAT[j, i]), 3), "lon": round(float(TLON[j, i]), 3), "amount": round(float(val), 1 if kind == "snow" else 2)}
            if rate and rate in stack:
                series = np.nan_to_num(stack[rate][:, j, i], nan=0)
                k = int(np.argmax(series))
                p["peak_rate"] = round(float(series[k]), 1)
                p["peak_at"] = valids[k].strftime("%Y-%m-%dT%H:%MZ")
            town = near_town(p["lat"], p["lon"], towns)
            if town:
                p["near"] = town
            out[kind].append(p)
    return out


def central_hour(valid: datetime) -> int:
    try:
        from zoneinfo import ZoneInfo
        return valid.astimezone(ZoneInfo("America/Chicago")).hour
    except Exception:
        return (valid.hour - 6) % 24


def find_targets(stack: dict, valids: list[datetime], towns, fxx: list[int]) -> dict:
    """Up to 3 areas with the best tornado (STP) or supercell (SCP) ingredients during chase hours."""
    from scipy.ndimage import maximum_filter, uniform_filter
    # chase hours of one day only (the first one these maps reach): about 1-11 PM Eastern, 10 AM-8 PM Pacific
    def cday(v):
        from zoneinfo import ZoneInfo
        return v.astimezone(ZoneInfo("America/Chicago")).date()
    ok_h = [i for i, v in enumerate(valids) if 12 <= central_hour(v) <= 22]
    win = [i for i in ok_h if cday(valids[i]) == cday(valids[ok_h[0]])] if ok_h else list(range(len(valids)))
    res = {"window": [valids[win[0]].strftime("%Y-%m-%dT%H:%MZ"), valids[win[-1]].strftime("%Y-%m-%dT%H:%MZ")], "targets": []}
    if "stp" not in stack or "scp" not in stack:
        res["note"] = "Not enough HRRR fields to rank targets this hour."
        return res
    sm = lambda a: uniform_filter(np.nan_to_num(a, nan=0.0), size=(1, 5, 5))
    stp, scp = sm(stack["stp"][win]), sm(stack["scp"][win])
    TLAT, TLON = target_grid()
    ok = chaseable(towns)                                            # on land, in the US
    if "land" in stack:
        ok &= np.nan_to_num(np.nanmean(stack["land"], axis=0), nan=0) >= 0.6
    picks = []
    for kind, field, thresh in (("tornado", stp, 1.0), ("supercell", scp, 3.0)):
        best = np.where(ok, field.max(axis=0), 0)
        peaks = (best == maximum_filter(best, size=17)) & (best >= thresh)
        cand = sorted(zip(best[peaks], *np.nonzero(peaks)), reverse=True)
        for val, j, i in cand:
            if len(picks) >= 3:
                break
            if any(math.hypot(TLAT[j, i] - p["lat"], (TLON[j, i] - p["lon"]) * 0.8) < 2.2 for p in picks):
                continue
            # a supercell target must also have real instability
            if kind == "supercell" and "mlcape" in stack and np.nanmax(stack["mlcape"][win][:, j, i]) < 500:
                continue
            series = field[:, j, i]
            hb = int(np.argmax(series))
            good = [k for k in range(len(win)) if series[k] >= 0.5 * series[hb]]
            lo_, hi_ = hb, hb
            while lo_ - 1 in good:
                lo_ -= 1
            while hi_ + 1 in good:
                hi_ += 1
            t = win[hb]
            val_at = lambda k: (None if k not in stack or not np.isfinite(stack[k][t, j, i]) else float(stack[k][t, j, i]))
            p = {"kind": kind, "lat": round(float(TLAT[j, i]), 3), "lon": round(float(TLON[j, i]), 3),
                 "score": round(float(val), 1), "best": valids[t].strftime("%Y-%m-%dT%H:%MZ"),
                 "from": valids[win[lo_]].strftime("%Y-%m-%dT%H:%MZ"), "to": valids[win[hi_]].strftime("%Y-%m-%dT%H:%MZ"),
                 "f": fxx[t]}
            for k in ("stp", "scp", "sbcape", "mlcape", "mlcin", "srh1", "srh3", "shr6", "lcl", "td2", "lr75"):
                v = val_at(k)
                if v is not None:
                    p[k] = round(v, 1 if k in ("stp", "scp", "lr75") else 0)
            if "sm_u" in stack:
                u, v = val_at("sm_u"), val_at("sm_v")
                if u is not None and v is not None:
                    p["sm_dir"] = round((math.degrees(math.atan2(-u, -v)) + 360) % 360)    # direction it comes from
                    p["sm_kt"] = round(math.hypot(u, v))
            # does HRRR actually make storms nearby (within ~60 km) during the window?
            r = 4
            js, is_ = slice(max(0, j - r), j + r + 1), slice(max(0, i - r), i + r + 1)
            if "refc" in stack:
                box = np.nan_to_num(stack["refc"][win][:, js, is_], nan=-10).max(axis=(1, 2))
                fire = [k for k in range(len(win)) if box[k] >= 45]
                if fire:
                    p["storms"] = valids[win[fire[0]]].strftime("%Y-%m-%dT%H:%MZ")
            if "uh" in stack:
                p["uh"] = round(float(np.nan_to_num(stack["uh"][win][:, js, is_], nan=0).max()))
            if "hail" in stack:
                p["hail"] = round(float(np.nan_to_num(stack["hail"][win][:, js, is_], nan=0).max()), 1)
            if "gust" in stack:
                p["gust"] = round(float(np.nan_to_num(stack["gust"][win][:, js, is_], nan=0).max()))
            p["capped"] = bool(p.get("mlcin", 0) <= -75 and "storms" not in p)
            town = near_town(p["lat"], p["lon"], towns)
            if town:
                p["near"] = town
            picks.append(p)
        if picks and kind == "tornado":
            break                                    # tornado targets found: don't pad with supercell-only ones
    res["targets"] = picks
    if not picks:
        res["note"] = "No clear target: tornado and supercell ingredients are weak across the lower 48 during chase hours."
    return res


# --------------------------------------------------------------------------------------------
# Encode
# --------------------------------------------------------------------------------------------
def encode(stack: dict, out: Path):
    from PIL import Image
    for k, arr in stack.items():
        if k not in FIELDS:
            continue
        o, s = FIELDS[k][:2]
        q = np.round((arr - o) / s)
        b = np.where(np.isfinite(q), np.clip(q, 0, 254), 255).astype(np.uint8)
        Image.fromarray(b.reshape(-1, NX)).save(out / f"{k}.png")


def build(run: datetime, fxx: list[int], out: Path, budget_s: float, day: str) -> bool:
    """Download, derive, rank targets and write one set of maps (today or tomorrow) into out/. Keeps the old set on failure."""
    t0 = time.time()
    if (out / "meta.json").exists():
        try:
            old = json.loads((out / "meta.json").read_text())
            if old.get("format") == FORMAT and old.get("run") == run.strftime("%Y-%m-%dT%H:%MZ") and [h["f"] for h in old.get("hours", [])] == fxx:
                log.info("%s: chase maps already made from the %s HRRR run", day, run.strftime("%d/%HZ"))
                return True
        except Exception:
            pass
    log.info("%s: HRRR %s, downloading %d forecast hours (f%02d-f%02d)", day, run.strftime("%Y-%m-%d %HZ"), len(fxx), fxx[0], fxx[-1])
    tmp = Path(tempfile.mkdtemp(prefix="chase_"))
    hours, sampler, info0 = {}, None, None
    try:
        ex = ThreadPoolExecutor(max_workers=4)
        futs = {f: ex.submit(download, run, f, tmp) for f in fxx}
        try:
            for f in fxx:                                  # process in order so a time-out keeps the first hours
                left = budget_s - (time.time() - t0)
                if left <= 0:
                    log.warning("%s: time budget used up at f%02d; publishing the hours done so far", day, f)
                    break
                try:
                    path, names = futs[f].result(timeout=left)
                    raw, info = read_grib(path, names, want_latlon=sampler is None)
                    if sampler is None:
                        sampler, info0 = build_sampler(info.pop("lat"), info.pop("lon")), info
                    info = {**info0, "uvrel": info.get("uvrel", {})}
                    hours[f] = derive(sample(raw, sampler, info))
                    missing = [k for k in RAW if k not in raw]
                    if missing and f == fxx[0]:
                        log.info("f%02d: HRRR file had no %s", f, ", ".join(missing))
                    path.unlink(missing_ok=True)
                except Exception as exc:
                    log.warning("f%02d failed: %s", f, exc)
                    break
        finally:
            ex.shutdown(wait=False, cancel_futures=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    done = sorted(hours)
    if len(done) < 4:
        log.warning("%s: only %d forecast hours worked; keeping the previous chase maps", day, len(done))
        return False
    keys = sorted(set.union(*(set(hours[f]) for f in done)))          # a field missing in one hour (e.g. UH at f00) stays, blank there
    blank = np.full((NY, NX), np.nan, dtype=np.float32)
    stack = {k: np.stack([hours[f].get(k, blank) for f in done]) for k in keys}
    valids = [run + timedelta(hours=f) for f in done]
    winter_totals(stack)
    towns = load_towns()
    tg = find_targets(stack, valids, towns, done)
    tg["winter"] = find_winter(stack, valids, towns)

    new = out.with_name(out.name + "_new")
    shutil.rmtree(new, ignore_errors=True)
    new.mkdir(parents=True)
    encode(stack, new)
    meta = {
        "model": "HRRR", "format": FORMAT, "day": day, "run": run.strftime("%Y-%m-%dT%H:%MZ"), "made": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
        "grid": {"lat_n": LAT_N, "lon_w": LON_W, "d": D, "nx": NX, "ny": NY},
        "hours": [{"f": f, "valid": (run + timedelta(hours=f)).strftime("%Y-%m-%dT%H:%MZ")} for f in done],
        "fields": {k: {"o": FIELDS[k][0], "s": FIELDS[k][1], "u": FIELDS[k][2], "name": FIELDS[k][3]} for k in sorted(stack) if k in FIELDS},
        **tg,
    }
    (new / "meta.json").write_text(json.dumps(meta, separators=(",", ":")))
    shutil.rmtree(out, ignore_errors=True)
    new.rename(out)
    size = sum(p.stat().st_size for p in out.iterdir()) / 1e6
    log.info("%s chase maps: %d fields x %d hours (%.1f MB), %d target(s), %.0f s",
             day, len(meta["fields"]), len(done), size, len(tg["targets"]), time.time() - t0)
    for p in tg["targets"]:
        log.info("  target: %s (%s, score %s)", (p.get("near") or {}).get("text", f"{p['lat']},{p['lon']}"), p["kind"], p["score"])
    return True


def tomorrow_plan(now: datetime | None = None):
    """Newest 00/06/12/18Z HRRR run (these go to 48 h) that's posted, and its forecast hours covering tomorrow 11 AM-11 PM Central."""
    from zoneinfo import ZoneInfo
    ct = ZoneInfo("America/Chicago")
    now = now or datetime.now(timezone.utc)
    day = (now.astimezone(ct) + timedelta(days=1)).date()
    first = datetime(day.year, day.month, day.day, 11, tzinfo=ct).astimezone(timezone.utc)
    syn = now.replace(minute=0, second=0, microsecond=0)
    syn -= timedelta(hours=syn.hour % 6)
    for back in range(0, 4):
        run = syn - timedelta(hours=6 * back)
        fxx = [f for f in (int((first - run).total_seconds() // 3600) + k for k in range(13)) if 0 <= f <= 48]
        if len(fxx) < 6:
            continue
        try:
            H = herbie(run, fxx[-1])
            if H.grib and H.idx:
                return run, fxx
        except Exception as exc:
            log.debug("run %s not ready: %s", run, exc)
    return None, []


def main(argv=None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    t0 = time.time()
    run = pick_run()
    if run:
        build(run, FXX, OUT, BUDGET_S, "today")
    else:
        log.warning("no HRRR run with an 18-hour forecast found; keeping the previous chase maps")
    # tomorrow: rebuilt only when a new 6-hourly run is out (4 times a day)
    run2, fxx2 = tomorrow_plan()
    if run2:
        build(run2, fxx2, OUT2, BUDGET2_S, "tomorrow")
    else:
        log.info("tomorrow: no 48-hour HRRR run posted yet; keeping the previous tomorrow maps")
    return 0


if __name__ == "__main__":
    sys.exit(main())
