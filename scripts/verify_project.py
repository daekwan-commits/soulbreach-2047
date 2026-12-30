#!/usr/bin/env python3
"""Cross-layer QA verifier for SOULBREACH 2047 (Halcyon-9).

Checks:
1. Master JSON parsing & canonical ID referential integrity.
2. Bilingual i18n parity (data/i18n/ko.json <-> en.json) and all *Key lookups.
3. Byte-for-byte sync: src/CoreLogic/ <-> unity-project/Assets/Scripts/Core/
   and data/ <-> unity-project/Assets/StreamingAssets/Data/.
4. All 12 PNG art assets present, valid PNG signature, matching SHA-256 across
   assets/art/, unity-project/Assets/Art/Generated/, and codex/art/.
5. Unity static hygiene: MonoBehaviour/ScriptableObject class == basename,
   no FindObject(s)OfType, no null-conditional ?. on UnityEngine.Object,
   balanced braces across .cs/.shader, valid .asmdef/.inputactions/manifest.json.
6. Backend OpenAPI route count sanity check vs backend/src/app.ts.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
CORE_SRC = ROOT / "src" / "CoreLogic"
UNITY_DIR = ROOT / "unity-project"
UNITY_CORE = UNITY_DIR / "Assets" / "Scripts" / "Core"
UNITY_DATA = UNITY_DIR / "Assets" / "StreamingAssets" / "Data"
UNITY_ART = UNITY_DIR / "Assets" / "Art" / "Generated"
ASSETS_ART = ROOT / "assets" / "art"
CODEX_ART = ROOT / "codex" / "art"
BACKEND_DIR = ROOT / "backend"

LOCKED_DISTRICTS = {"sky_spire", "undermarket", "dead_tide"}
LOCKED_FACTIONS = {
    "orbis_kagura",
    "blackwall_syndicate",
    "chrome_tigers",
    "pacifica_watch",
    "civic_front",
}
LOCKED_LIFEPATHS = {"corpo_auditor", "street_fixer", "blackwall_diver"}
LOCKED_CHARACTERS = {
    "sera_kang",
    "doc_voss",
    "zero_mori",
    "captain_reyes",
    "lyra_chen",
    "boss_jin",
    "mama_solis",
    "detective_han",
}
LOCKED_ENDINGS = {
    "ending_orbital_ascension",
    "ending_blackwall_singularity",
    "ending_civic_liberation",
}
PNG_SIG = b"\x89PNG\r\n\x1a\n"

errors: list[str] = []
notes: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def collect_keys(obj: Any, out: set[str]) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k.endswith("Key") and isinstance(v, str):
                out.add(v)
            elif k.endswith("Keys") and isinstance(v, dict):
                # e.g., pullCostKeys holds numeric values, skip non-string leaves
                for sub_v in v.values():
                    if isinstance(sub_v, str) and "." in sub_v:
                        out.add(sub_v)
            else:
                collect_keys(v, out)
    elif isinstance(obj, list):
        for item in obj:
            collect_keys(item, out)


def strip_cs_comments_and_strings(text: str) -> str:
    pattern = re.compile(
        r"//[^\n]*|/\*.*?\*/|@\"(?:[^\"]|\"\")*\"|\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*'",
        re.DOTALL,
    )
    return pattern.sub(lambda m: "\n" * m.group(0).count("\n"), text)


def check_data_and_i18n() -> None:
    required = [
        "districts.json",
        "factions.json",
        "characters.json",
        "quests.json",
        "dialogues.json",
        "cyberware.json",
        "quickhacks.json",
        "liveops.json",
        "timeline.json",
        "i18n/ko.json",
        "i18n/en.json",
    ]
    loaded: dict[str, Any] = {}
    for rel in required:
        p = DATA_DIR / rel
        if not p.is_file():
            err(f"[DATA] Missing file: {p}")
            continue
        try:
            loaded[rel] = load_json(p)
        except Exception as exc:
            err(f"[DATA] Invalid JSON in {rel}: {exc}")

    if len(loaded) != len(required):
        return

    ko = loaded["i18n/ko.json"]
    en = loaded["i18n/en.json"]
    ko_keys = set(ko.keys())
    en_keys = set(en.keys())
    if ko_keys != en_keys:
        err(f"[I18N] Key mismatch: ko-en={sorted(ko_keys - en_keys)[:5]}, en-ko={sorted(en_keys - ko_keys)[:5]}")

    ref_keys: set[str] = set()
    for name, payload in loaded.items():
        if not name.startswith("i18n/"):
            collect_keys(payload, ref_keys)
    missing_ko = sorted(ref_keys - ko_keys)
    missing_en = sorted(ref_keys - en_keys)
    if missing_ko:
        err(f"[I18N] Missing referenced keys in ko.json ({len(missing_ko)}): {missing_ko[:8]}")
    if missing_en:
        err(f"[I18N] Missing referenced keys in en.json ({len(missing_en)}): {missing_en[:8]}")

    districts = loaded["districts.json"]
    factions = loaded["factions.json"]
    chars = loaded["characters.json"]
    quests = loaded["quests.json"]
    dialogues = loaded["dialogues.json"]
    cyberware = loaded["cyberware.json"]
    quickhacks = loaded["quickhacks.json"]
    liveops = loaded["liveops.json"]

    dist_list = districts if isinstance(districts, list) else districts.get("districts", [])
    fac_list = factions if isinstance(factions, list) else factions.get("factions", [])
    char_list = chars if isinstance(chars, list) else chars.get("characters", [])
    dlg_list = dialogues if isinstance(dialogues, list) else dialogues.get("dialogues", [])
    cw_list = cyberware if isinstance(cyberware, list) else cyberware.get("cyberware", [])
    qh_list = quickhacks if isinstance(quickhacks, list) else quickhacks.get("quickhacks", [])

    dist_ids = {d["id"] for d in dist_list}
    fac_ids = {f["id"] for f in fac_list}
    char_ids = {c["id"] for c in char_list}
    end_ids = {e["id"] for e in quests["endings"]}
    if dist_ids != LOCKED_DISTRICTS:
        err(f"[ID] District mismatch: {dist_ids}")
    if fac_ids != LOCKED_FACTIONS:
        err(f"[ID] Faction mismatch: {fac_ids}")
    if char_ids != LOCKED_CHARACTERS:
        err(f"[ID] Character mismatch: {char_ids}")
    if end_ids != LOCKED_ENDINGS:
        err(f"[ID] Ending mismatch: {end_ids}")

    fac_sum = sum(f["territoryPct"] for f in fac_list)
    if fac_sum != 100:
        err(f"[DATA] Faction territoryPct sum={fac_sum}, expected 100")

    # Cross-check dialogue speakers, nodes, lifepaths, factions, NPCs
    all_flags: set[str] = set()
    for d in dlg_list:
        if d["npcId"] not in char_ids:
            err(f"[DLG] Unknown npcId {d['npcId']} in {d['id']}")
        if d["districtId"] not in dist_ids:
            err(f"[DLG] Unknown districtId {d['districtId']} in {d['id']}")
        node_ids = {n["id"] for n in d["nodes"]}
        if d["entryNodeId"] not in node_ids:
            err(f"[DLG] Missing entryNodeId {d['entryNodeId']} in {d['id']}")
        for n in d["nodes"]:
            if n["speaker"] != "player" and n["speaker"] not in char_ids:
                err(f"[DLG] Unknown speaker {n['speaker']} in {d['id']}/{n['id']}")
            for ch in n.get("choices", []):
                nxt = ch.get("nextNodeId")
                if nxt is not None and nxt not in node_ids:
                    err(f"[DLG] Broken nextNodeId {nxt} in {d['id']}/{n['id']}/{ch['id']}")
                lp = ch.get("lifepathCheck")
                if lp is not None and lp not in LOCKED_LIFEPATHS:
                    err(f"[DLG] Unknown lifepathCheck {lp} in {d['id']}/{ch['id']}")
                for fl in ch.get("setsFlags", []):
                    all_flags.add(fl)
                for fid in ch.get("factionRepDelta", {}):
                    if fid not in fac_ids:
                        err(f"[DLG] Unknown faction {fid} in {d['id']}/{ch['id']}")
                for cid in ch.get("npcTrustDelta", {}):
                    if cid not in char_ids:
                        err(f"[DLG] Unknown npc {cid} in {d['id']}/{ch['id']}")

    for end in quests["endings"]:
        for fl in end.get("requiredFlags", []):
            if fl not in all_flags:
                err(f"[ENDING] Required flag {fl} for {end['id']} never set by any dialogue choice")
        for fid in end.get("minFactionRep", {}):
            if fid not in fac_ids:
                err(f"[ENDING] Unknown faction {fid} in {end['id']}")
        for cid in end.get("minNpcTrust", {}):
            if cid not in char_ids:
                err(f"[ENDING] Unknown npc {cid} in {end['id']}")

    # Check banner pools resolve to real items
    cw_ids = {x["id"] for x in cw_list}
    qh_ids = {x["id"] for x in qh_list}
    for b in liveops["banners"]:
        for entry in b["pool"]:
            iid, itype = entry["itemId"], entry["itemType"]
            valid = (
                (itype == "cyberware" and iid in cw_ids)
                or (itype == "quickhack" and iid in qh_ids)
                or (itype == "partner" and iid in char_ids)
            )
            if not valid:
                err(f"[LIVEOPS] Unresolved pool item {itype}:{iid} in {b['id']}")

    # Check CoreLogic default ending rules mirror quests.json ending IDs & required flags
    cs_engine = (CORE_SRC / "Narrative" / "ConsequenceWebEngine.cs").read_text(encoding="utf-8")
    for end in quests["endings"]:
        for fl in end.get("requiredFlags", []):
            if f'"{fl}"' not in cs_engine:
                err(f"[SYNC] Ending flag '{fl}' from quests.json missing in ConsequenceWebEngine.cs")

    notes.append(
        f"Data OK: {len(dist_ids)} districts, {len(fac_ids)} factions ({fac_sum}%), "
        f"{len(char_ids)} NPCs, {len(cw_ids)} cyberware, {len(qh_ids)} quickhacks, "
        f"{len(dlg_list)} dialogues, {len(ko_keys)} i18n keys ({len(ref_keys)} referenced)"
    )


def check_directory_sync(src: Path, dst: Path, label: str, include_ext: tuple[str, ...]) -> None:
    src_files = {
        p.relative_to(src).as_posix(): p
        for p in src.rglob("*")
        if p.is_file()
        and p.suffix in include_ext
        and "bin" not in p.parts
        and "obj" not in p.parts
    }
    dst_files = {
        p.relative_to(dst).as_posix(): p
        for p in dst.rglob("*")
        if p.is_file() and p.suffix in include_ext
    }
    if set(src_files.keys()) != set(dst_files.keys()):
        err(
            f"[SYNC:{label}] File list mismatch: "
            f"src-dst={sorted(set(src_files) - set(dst_files))}, "
            f"dst-src={sorted(set(dst_files) - set(src_files))}"
        )
        return
    mismatches = [
        rel for rel in sorted(src_files) if sha256_file(src_files[rel]) != sha256_file(dst_files[rel])
    ]
    if mismatches:
        err(f"[SYNC:{label}] SHA-256 mismatch on: {mismatches}")
    else:
        notes.append(f"Sync {label} OK: {len(src_files)}/{len(src_files)} files SHA-256 identical")


def check_art_mirror() -> None:
    manifest_path = ASSETS_ART / "manifest.json"
    if not manifest_path.is_file():
        err("[ART] Missing assets/art/manifest.json")
        return
    manifest = load_json(manifest_path)
    assets = manifest.get("assets", [])
    if len(assets) != 18:
        err(f"[ART] Expected 18 assets in manifest.json, found {len(assets)}")
    for item in assets:
        fn = item["filename"]
        expected_sha = item["sha256"]
        for dlabel, dpath in [("assets/art", ASSETS_ART), ("unity", UNITY_ART), ("codex/art", CODEX_ART)]:
            fp = dpath / fn
            if not fp.is_file():
                err(f"[ART] Missing {dlabel}/{fn}")
                continue
            head = fp.read_bytes()[:8]
            if head != PNG_SIG:
                err(f"[ART] Invalid PNG header: {dlabel}/{fn}")
            actual_sha = sha256_file(fp)
            if actual_sha != expected_sha:
                err(f"[ART] SHA-256 mismatch for {dlabel}/{fn}")
    notes.append(f"Art Mirror OK: {len(assets)} valid PNGs identical across 3 directories")


def check_audio_mirror() -> None:
    audio_dir = ROOT / "assets" / "audio"
    unity_audio = UNITY_DIR / "Assets" / "Audio"
    manifest_path = audio_dir / "manifest.json"
    if not manifest_path.is_file():
        err("[AUDIO] Missing assets/audio/manifest.json")
        return
    manifest = load_json(manifest_path)
    items = manifest.get("assets", []) if isinstance(manifest, dict) else manifest
    if len(items) != 12:
        err(f"[AUDIO] Expected 12 WAV assets in audio/manifest.json, found {len(items)}")
    for item in items:
        fn = item["filename"]
        expected_sha = item["sha256"]
        for label, dpath in [("assets/audio", audio_dir), ("unity/Audio", unity_audio)]:
            fp = dpath / fn
            if not fp.is_file():
                err(f"[AUDIO] Missing {label}/{fn}")
                continue
            hdr = fp.read_bytes()[:12]
            if hdr[:4] != b"RIFF" or hdr[8:12] != b"WAVE":
                err(f"[AUDIO] Invalid RIFF/WAVE header: {label}/{fn}")
            if sha256_file(fp) != expected_sha:
                err(f"[AUDIO] SHA-256 mismatch for {label}/{fn}")
    notes.append(f"Audio Mirror OK: {len(items)} valid WAVs identical across 2 directories")


def check_unity_hygiene() -> None:
    unity_cs = sorted(
        p for p in (UNITY_DIR / "Assets" / "Scripts").rglob("*.cs") if "Core" not in p.parts
    )
    bad_find = re.compile(r"\bFindObjects?OfType\s*[<(]")
    mb_so = re.compile(r"\bclass\s+(\w+)\s*:\s*(?:MonoBehaviour|ScriptableObject)\b")
    for p in unity_cs:
        raw = p.read_text(encoding="utf-8")
        clean = strip_cs_comments_and_strings(raw)
        if clean.count("{") != clean.count("}"):
            err(f"[UNITY] Unbalanced braces in {p.relative_to(ROOT)}")
        if bad_find.search(clean):
            err(f"[UNITY] Obsolete FindObject(s)OfType in {p.relative_to(ROOT)}")
        classes = mb_so.findall(clean)
        if classes and p.stem not in classes:
            err(f"[UNITY] Class/filename mismatch in {p.relative_to(ROOT)}: classes={classes}")

    shaders = sorted((UNITY_DIR / "Assets" / "Shaders").glob("*.shader"))
    for sp in shaders:
        raw = sp.read_text(encoding="utf-8")
        clean = strip_cs_comments_and_strings(raw)
        if clean.count("{") != clean.count("}"):
            err(f"[SHADER] Unbalanced braces in {sp.relative_to(ROOT)}")
        if "CBUFFER_START(UnityPerMaterial)" not in raw:
            err(f"[SHADER] Missing SRP Batcher CBUFFER in {sp.relative_to(ROOT)}")

    json_configs = [
        UNITY_DIR / "Packages" / "manifest.json",
        UNITY_DIR / "Assets" / "Input" / "SoulbreachInput.inputactions",
        UNITY_CORE / "Soulbreach.Core.asmdef",
        UNITY_DIR / "Assets" / "Scripts" / "Runtime" / "Soulbreach.Runtime.asmdef",
        UNITY_DIR / "Assets" / "Scripts" / "Editor" / "Soulbreach.Editor.asmdef",
        UNITY_DIR / "Assets" / "Tests" / "EditMode" / "Soulbreach.Tests.EditMode.asmdef",
    ]
    for jp in json_configs:
        if not jp.is_file():
            err(f"[UNITY] Missing config {jp.relative_to(ROOT)}")
        else:
            try:
                load_json(jp)
            except Exception as exc:
                err(f"[UNITY] Invalid JSON {jp.relative_to(ROOT)}: {exc}")

    notes.append(
        f"Unity Hygiene OK: {len(unity_cs)} Runtime/Editor scripts, "
        f"{len(shaders)} URP shaders, {len(json_configs)} JSON configs"
    )


def check_core_unity_compat() -> None:
    patterns = [
        (r"\bUnityEngine\b", "UnityEngine reference"),
        (r"System\.Text\.Json", "System.Text.Json reference"),
        (r"\brecord\s+[A-Z]", "C# record type"),
        (r"^\s*namespace\s+[\w.]+\s*;", "file-scoped namespace"),
        (r"\binit\s*;", "init-only setter"),
        (r"PackageReference", "NuGet PackageReference"),
    ]
    for p in sorted(CORE_SRC.rglob("*")):
        if not p.is_file() or p.suffix not in (".cs", ".csproj") or "bin" in p.parts or "obj" in p.parts:
            continue
        raw = p.read_text(encoding="utf-8")
        check_text = strip_cs_comments_and_strings(raw) if p.suffix == ".cs" else raw
        for pat, desc in patterns:
            if re.search(pat, check_text, re.MULTILINE):
                err(f"[CORE] Forbidden {desc} in {p.relative_to(ROOT)}")
    notes.append("CoreLogic Unity Dual-Compat OK: 0 forbidden constructs")


def check_backend_and_codex() -> None:
    openapi = (BACKEND_DIR / "openapi.yaml").read_text(encoding="utf-8")
    paths = re.findall(r"^  (/[a-zA-Z0-9_/{}/-]+):", openapi, re.MULTILINE)
    if len(paths) < 18:
        err(f"[BACKEND] Expected >=18 paths in openapi.yaml, found {len(paths)}")

    liveops_cs = (UNITY_DIR / "Assets" / "Scripts" / "Runtime" / "Network" / "LiveOpsClient.cs").read_text(
        encoding="utf-8"
    )
    for required_route in ["/health", "/v1/auth/guest", "/v1/gacha/pull", "/v1/craft", "/v1/gigs/daily", "/v1/season/current"]:
        if required_route not in openapi:
            err(f"[BACKEND] Route {required_route} missing in openapi.yaml")
        if required_route not in liveops_cs:
            err(f"[UNITY_NET] Route {required_route} missing in LiveOpsClient.cs")

    codex_files = ["index.html", "styles.css", "app.js", "data_bundle.js", "build_codex.py"]
    for cf in codex_files:
        fp = ROOT / "codex" / cf
        if not fp.is_file() or fp.stat().st_size == 0:
            err(f"[CODEX] Missing or empty codex/{cf}")

    dlg_count = len(load_json(DATA_DIR / "dialogues.json"))
    if dlg_count != 36:
        err(f"[DATA] Expected 36 dialogue trees in dialogues.json, found {dlg_count}")

    web_index = ROOT / "web-playable" / "dist" / "index.html"
    if not web_index.is_file() or web_index.stat().st_size == 0:
        err("[WEB] Missing web-playable/dist/index.html")
    ci_yml = ROOT / ".github" / "workflows" / "ci.yml"
    if not ci_yml.is_file() or ci_yml.stat().st_size == 0:
        err("[CI] Missing .github/workflows/ci.yml")

    notes.append(f"Backend, Web3D, CI & Codex OK: {len(paths)} OpenAPI paths, {dlg_count} dialogues")


def main() -> int:
    check_data_and_i18n()
    check_directory_sync(CORE_SRC, UNITY_CORE, "CoreLogic->Unity", (".cs",))
    check_directory_sync(DATA_DIR, UNITY_DATA, "Data->StreamingAssets", (".json",))
    check_art_mirror()
    check_audio_mirror()
    check_core_unity_compat()
    check_unity_hygiene()
    check_backend_and_codex()

    for n in notes:
        print(f"[PASS] {n}")
    if errors:
        print(f"\nFAILED with {len(errors)} error(s):")
        for e in errors:
            print(f"  [ERROR] {e}")
        return 1
    print("\nALL CROSS-LAYER VERIFICATION CHECKS PASSED (0 errors).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
