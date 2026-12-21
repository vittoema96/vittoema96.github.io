#!/usr/bin/env python3
"""Shared helpers for CSV -> JSON data pipeline."""

from __future__ import annotations

import csv
import json
import re
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCES_ROOT = ROOT / "data" / "sources"
OUT_ROOT = ROOT / "src" / "data"
MANIFEST_PATH = ROOT / "data" / "manifests" / "data.json"
INFINITY_NUMERIC_SENTINEL = "__CSV_INFINITY_AS_NUMERIC_LITERAL__"

def load_dataset_manifest() -> dict[str, list[str]]:
    if not MANIFEST_PATH.exists():
        raise FileNotFoundError(f"Data manifest not found: {MANIFEST_PATH}")

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        raise ValueError("Data manifest root must be an object")

    normalized: dict[str, list[str]] = {}
    for dataset_key, files in manifest.items():
        if not isinstance(dataset_key, str) or not dataset_key.strip():
            raise ValueError("Data manifest contains an invalid dataset key")
        # Allow top-level manifest metadata such as `_what_is_this`.
        if dataset_key.startswith("_"):
            continue
        if not isinstance(files, list) or len(files) == 0 or not all(isinstance(file, str) and file.strip() for file in files):
            raise ValueError(f"Dataset '{dataset_key}' must be a non-empty string array")
        normalized[dataset_key] = files

    return normalized


DATASET_FILES: dict[str, list[str]] = load_dataset_manifest()

_INT_RE = re.compile(r"^[+-]?\d+$")
_FLOAT_RE = re.compile(r"^[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?$")


@dataclass
class DataIssue:
    severity: str
    kind: str
    dataset: str
    file: str
    line: int
    key: str
    detail: str


def coerce_csv_value(raw: str | None):
    if raw is None:
        return None

    value = raw.strip()
    if value == "":
        return None

    if value == "Infinity":
        # Defer conversion to JSON writer, where this sentinel becomes numeric literal 1e1000.
        return INFINITY_NUMERIC_SENTINEL

    lower = value.lower()
    if lower == "true":
        return True
    if lower == "false":
        return False

    if _INT_RE.match(value):
        try:
            return int(value)
        except ValueError:
            pass

    if _FLOAT_RE.match(value):
        try:
            return float(value)
        except ValueError:
            pass

    if (value.startswith("[") and value.endswith("]")) or (
        value.startswith("{") and value.endswith("}")
    ):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return raw

    return raw


def read_dataset_rows(dataset_key: str, relative_csv: str) -> tuple[dict[str, dict], list[DataIssue]]:
    issues: list[DataIssue] = []
    csv_path = SOURCES_ROOT / relative_csv
    merged: dict[str, dict] = {}

    if not csv_path.exists():
        issues.append(
            DataIssue(
                severity="error",
                kind="MISSING_CSV_FILE",
                dataset=dataset_key,
                file=relative_csv,
                line=1,
                key="-",
                detail=f"missing CSV file: {csv_path.as_posix()}",
            )
        )
        return merged, issues

    with csv_path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        headers = reader.fieldnames or []

        if "ID" not in headers:
            issues.append(
                DataIssue(
                    severity="error",
                    kind="MISSING_ID_COLUMN",
                    dataset=dataset_key,
                    file=relative_csv,
                    line=1,
                    key="-",
                    detail="CSV must contain ID column",
                )
            )
            return merged, issues

        for line_no, row in enumerate(reader, start=2):
            row_id = (row.get("ID") or "").strip()
            if not row_id:
                issues.append(
                    DataIssue(
                        severity="error",
                        kind="EMPTY_ID",
                        dataset=dataset_key,
                        file=relative_csv,
                        line=line_no,
                        key="-",
                        detail="row has empty ID",
                    )
                )
                continue

            transformed = {column: coerce_csv_value(value) for column, value in row.items()}
            transformed["ID"] = row_id

            if row_id in merged:
                issues.append(
                    DataIssue(
                        severity="warning",
                        kind="DUPLICATE_ID",
                        dataset=dataset_key,
                        file=relative_csv,
                        line=line_no,
                        key=row_id,
                        detail="duplicate ID detected, latest row overwrites previous one",
                    )
                )

            merged[row_id] = transformed

    return merged, issues


def collect_dataset(dataset_key: str, files: list[str]) -> tuple[dict[str, dict], list[DataIssue]]:
    merged: dict[str, dict] = {}
    issues: list[DataIssue] = []

    for relative_csv in files:
        rows, csv_issues = read_dataset_rows(dataset_key, relative_csv)
        issues.extend(csv_issues)
        merged.update(rows)

    return merged, issues


def format_issue(issue: DataIssue) -> str:
    return (
        f"[{issue.severity.upper()}][{issue.kind}] "
        f"dataset={issue.dataset} file={issue.file}:{issue.line} key={issue.key} -> {issue.detail}"
    )







ITEM_DATASETS = ("weapon", "apparel", "aid", "ammo", "other", "mod")
RECIPE_STATIONS = {"stationChemistry", "stationCooking", "stationNone"}
RECIPE_SKILLS = {"science", "explosives", "survival", "repair"}
RECIPE_RARITIES = {"common", "uncommon", "rare"}


def _parse_ref(ref) -> tuple[str, int | None]:
    """Split an `id:number` reference; the number is None when missing or not an integer."""
    if not isinstance(ref, str) or ":" not in ref:
        return str(ref), None
    ref_id, _, raw = ref.rpartition(":")
    return ref_id, int(raw) if _INT_RE.match(raw) else None


def recipe_issues(compiled: dict[str, dict[str, dict]]) -> list[DataIssue]:
    """Cross-reference checks for the recipes dataset: results, ingredients and perks must exist."""
    recipes = compiled.get("recipes")
    if not recipes:
        return []

    item_ids = {item_id for key in ITEM_DATASETS for item_id in compiled.get(key, {})}
    perk_ids = set(compiled.get("perks", {}))
    issues: list[DataIssue] = []

    def issue(recipe_id: str, kind: str, detail: str) -> None:
        issues.append(
            DataIssue(
                severity="error",
                kind=kind,
                dataset="recipes",
                file="recipes/*.csv",
                line=0,
                key=recipe_id,
                detail=detail,
            )
        )

    for recipe_id, row in recipes.items():
        result = row.get("RESULT")
        if result not in item_ids:
            issue(recipe_id, "RECIPE_UNKNOWN_RESULT", f"result '{result}' is not an item")
        elif recipe_id != "recipe" + result[0].upper() + result[1:]:
            issue(recipe_id, "RECIPE_ID_MISMATCH", f"ID should be recipe + result ('{result}')")
        if not isinstance(row.get("QUANTITY"), int) or row["QUANTITY"] < 1:
            issue(recipe_id, "RECIPE_BAD_QUANTITY", f"quantity '{row.get('QUANTITY')}'")
        if not isinstance(row.get("COMPLEXITY"), int) or row["COMPLEXITY"] < 0:
            issue(recipe_id, "RECIPE_BAD_COMPLEXITY", f"complexity '{row.get('COMPLEXITY')}'")
        if row.get("STATION") not in RECIPE_STATIONS:
            issue(recipe_id, "RECIPE_BAD_STATION", f"station '{row.get('STATION')}'")
        if row.get("SKILL") not in RECIPE_SKILLS:
            issue(recipe_id, "RECIPE_BAD_SKILL", f"skill '{row.get('SKILL')}'")
        if row.get("RECIPE_RARITY") not in RECIPE_RARITIES:
            issue(recipe_id, "RECIPE_BAD_RARITY", f"rarity '{row.get('RECIPE_RARITY')}'")

        perks = row.get("PERKS")
        if not isinstance(perks, list):
            issue(recipe_id, "RECIPE_BAD_PERKS", "PERKS must be a JSON array")
            perks = []
        for perk in perks:
            perk_id, rank = _parse_ref(perk)
            if perk_id not in perk_ids or rank is None or rank < 1:
                issue(recipe_id, "RECIPE_UNKNOWN_PERK", f"perk '{perk}'")

        ingredients = row.get("INGREDIENTS")
        if not isinstance(ingredients, list) or not ingredients:
            issue(recipe_id, "RECIPE_BAD_INGREDIENTS", "INGREDIENTS must be a non-empty JSON array")
            ingredients = []
        seen: set[str] = set()
        for ingredient in ingredients:
            ingredient_id, quantity = _parse_ref(ingredient)
            if ingredient_id not in item_ids:
                issue(recipe_id, "RECIPE_UNKNOWN_INGREDIENT", f"ingredient '{ingredient}' is not an item")
            if quantity is None or quantity < 1:
                issue(recipe_id, "RECIPE_BAD_INGREDIENT_QUANTITY", f"ingredient '{ingredient}'")
            if ingredient_id in seen:
                issue(recipe_id, "RECIPE_DUPLICATE_INGREDIENT", f"ingredient '{ingredient_id}' listed twice")
            seen.add(ingredient_id)

    return issues


# Datasets whose IDs end up in saved characters (recipes never do).
SAVED_DATASETS = (*ITEM_DATASETS, "legendaryEffects", "perks", "companionPerks", "traits")
SAVED_IDS_PATH = ROOT / "data" / "manifests" / "saved-ids.json"


def _load_saved_ids() -> dict:
    return json.loads(SAVED_IDS_PATH.read_text(encoding="utf-8"))


def saved_id_issues(compiled: dict[str, dict[str, dict]]) -> list[DataIssue]:
    """
    A saved character may hold any ID in `known`. One that leaves the data needs a save migration
    (src/features/character/save/migrations.ts) and an entry in `retired`; otherwise old saves keep
    a hidden item, or cannot be loaded (perks, traits).
    """
    manifest = _load_saved_ids()
    current = {key for dataset in SAVED_DATASETS for key in compiled.get(dataset, {})}
    retired = manifest.get("retired", {})
    issues: list[DataIssue] = []

    def issue(key: str, kind: str, detail: str) -> None:
        issues.append(
            DataIssue(
                severity="error",
                kind=kind,
                dataset="saved-ids",
                file="manifests/saved-ids.json",
                line=0,
                key=key,
                detail=detail,
            )
        )

    for key in manifest.get("known", []):
        if key not in current and key not in retired:
            issue(
                key,
                "SAVED_ID_REMOVED",
                "saves may hold this ID: add a save migration and list it under 'retired' "
                "(an ID that never reached a release can be deleted from 'known' instead)",
            )
    for key in retired:
        if key in current:
            issue(key, "SAVED_ID_RETIRED_IN_DATA", "listed as retired but still in the data")
    return issues


def record_saved_ids(compiled: dict[str, dict[str, dict]]) -> int:
    """Adds the data's new IDs to `known`. Returns how many were added."""
    manifest = _load_saved_ids()
    known = set(manifest.get("known", []))
    current = {key for dataset in SAVED_DATASETS for key in compiled.get(dataset, {})}
    added = current - known
    if added:
        manifest["known"] = sorted(known | added)
        SAVED_IDS_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return len(added)
