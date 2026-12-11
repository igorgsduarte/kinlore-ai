"""Schema test for the retrieval evaluation dataset in evals/retrieval/.

evals/retrieval/README.md specifies the dataset. This test checks every rule of that file.
It also prints the SHA-256 hash of the test split (README section 3).
"""

from __future__ import annotations

import hashlib
import json
import re
from collections import Counter
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import cast

import pytest
import yaml

REPO_ROOT = Path(__file__).resolve().parents[4]
DATASET_DIR = REPO_ROOT / "evals" / "retrieval"
CORPUS_DIR = DATASET_DIR / "corpus"
QUERIES_FILE = DATASET_DIR / "queries.jsonl"
SOURCES_FILE = DATASET_DIR / "SOURCES.md"
LANGUAGE_SOURCES_DIR = DATASET_DIR / "sources"

WORKSPACE_SLUG = "eval"
PLACEHOLDER_ID = "q-example"

LANGUAGE_FOLDERS = {"en": "en", "pt-br": "pt-BR", "es": "es"}
LANGUAGES = frozenset(LANGUAGE_FOLDERS.values())
TYPE_FOLDERS = {
    "documents": "document",
    "prompts": "prompt",
    "skills": "skill",
    "agents": "agent",
}
ASSET_TYPES = frozenset(TYPE_FOLDERS.values())
SPLITS = frozenset({"test", "dev"})
QUERY_FIELDS = frozenset({"id", "query", "language", "expected", "split"})
SKILL_SUPPORTING_SUFFIXES = frozenset({".md", ".txt"})
ALLOWED_LICENSES = frozenset({"Original", "CC0-1.0", "CC-BY-3.0", "CC-BY-4.0", "MIT", "Apache-2.0"})

# Frontmatter keys per asset type: (required, optional). README section 1.4.
FRONTMATTER_KEYS: dict[str, tuple[frozenset[str], frozenset[str]]] = {
    "document": (frozenset({"title"}), frozenset({"description", "tags"})),
    "prompt": (frozenset({"title", "description", "variables"}), frozenset({"tags"})),
    "skill": (
        frozenset({"name", "description"}),
        frozenset({"license", "allowed-tools", "metadata", "compatibility"}),
    ),
    "agent": (frozenset({"name", "description"}), frozenset({"tools", "model", "tags"})),
}
STRING_KEYS = frozenset({"title", "description", "name", "model", "license", "compatibility"})
STRING_LIST_KEYS = frozenset({"tags", "tools", "allowed-tools"})

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SLUG_MIN_LENGTH = 2
SLUG_MAX_LENGTH = 64
QUERY_ID_RE = re.compile(r"^q-[a-z0-9]+(?:-[a-z0-9]+)*$")
URI_RE = re.compile(r"^kinlore://(?P<workspace>[a-z0-9-]+)/(?P<type>[a-z]+)/(?P<slug>[a-z0-9-]+)$")
VARIABLE_NAME_RE = re.compile(r"^[a-z][a-z0-9_]*$")
PLACEHOLDER_RE = re.compile(r"\{\{(.*?)\}\}", re.DOTALL)
URL_RE = re.compile(r"https?://\S+")
SEPARATOR_CELL_RE = re.compile(r"^:?-+:?$")
# Zero-width characters, bidi controls, invisible operators, BOM and Unicode tag characters.
FORBIDDEN_CHARS_RE = re.compile("[​-‏‪-‮⁠-⁤⁦-⁩﻿\U000e0000-\U000e007f]")

MAX_FILE_BYTES = 200 * 1024
MAX_FRONTMATTER_BYTES = 64 * 1024
MAX_SKILL_DESCRIPTION_CHARS = 1024
MAX_QUERY_CHARS = 500
MAX_EXPECTED_URIS = 5

MIN_QUERIES = 80
MIN_TEST_QUERIES = 60
MIN_TEST_QUERIES_PER_LANGUAGE = 20
MIN_DOCUMENTS = 36
MAX_DOCUMENTS = 48
MIN_DOCUMENTS_PER_LANGUAGE = 10
MIN_SAMPLES_PER_TYPE = 3

MAX_REPORTED_ERRORS = 50


# ---------------------------------------------------------------------------
# Data model
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class CorpusItem:
    uri: str
    asset_type: str
    slug: str
    language: str
    item_file: Path


@dataclass(frozen=True)
class Corpus:
    items: dict[str, CorpusItem]
    files: list[Path]
    layout_errors: list[str]


@dataclass(frozen=True)
class SourceRow:
    file: str
    source: str
    license: str
    line: int


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def fail_on_errors(errors: list[str], heading: str) -> None:
    if errors:
        shown = errors[:MAX_REPORTED_ERRORS]
        more = len(errors) - len(shown)
        suffix = f"\n... and {more} more" if more > 0 else ""
        pytest.fail(f"{heading} ({len(errors)} errors):\n" + "\n".join(shown) + suffix, False)


def relative(path: Path) -> str:
    return path.relative_to(CORPUS_DIR).as_posix()


def is_valid_slug(slug: str) -> bool:
    return SLUG_MIN_LENGTH <= len(slug) <= SLUG_MAX_LENGTH and SLUG_RE.match(slug) is not None


def item_uri(asset_type: str, slug: str) -> str:
    return f"kinlore://{WORKSPACE_SLUG}/{asset_type}/{slug}"


@cache
def load_corpus() -> Corpus:
    """Scan corpus/ and map each file to an item. README section 1.1 gives the layout."""
    items: dict[str, CorpusItem] = {}
    errors: list[str] = []
    if not CORPUS_DIR.is_dir():
        return Corpus(items={}, files=[], layout_errors=[])

    files = sorted(path for path in CORPUS_DIR.rglob("*") if path.is_file())
    skill_folders: set[Path] = set()
    for path in files:
        parts = path.relative_to(CORPUS_DIR).parts
        name = relative(path)
        if len(parts) < 3 or parts[0] not in LANGUAGE_FOLDERS or parts[1] not in TYPE_FOLDERS:
            errors.append(f"{name}: not in <lang>/<type folder>/ (README section 1.1)")
            continue
        language = LANGUAGE_FOLDERS[parts[0]]
        asset_type = TYPE_FOLDERS[parts[1]]

        if asset_type == "skill":
            if len(parts) != 4:
                errors.append(f"{name}: a skill file must be skills/<slug>/<file>")
                continue
            slug = parts[2]
            skill_folders.add(path.parent)
            if parts[3] != "SKILL.md":
                if path.suffix not in SKILL_SUPPORTING_SUFFIXES:
                    errors.append(f"{name}: a supporting skill file must be .md or .txt")
                continue
        else:
            if len(parts) != 3 or path.suffix != ".md":
                errors.append(f"{name}: an item file must be <type folder>/<slug>.md")
                continue
            slug = path.stem

        if not is_valid_slug(slug):
            errors.append(f"{name}: invalid slug {slug!r} (README section 1.2)")
            continue
        uri = item_uri(asset_type, slug)
        if uri in items:
            errors.append(f"{name}: URI {uri} is also used by {relative(items[uri].item_file)}")
            continue
        items[uri] = CorpusItem(uri, asset_type, slug, language, path)

    for folder in sorted(skill_folders):
        if not (folder / "SKILL.md").is_file():
            errors.append(f"{relative(folder)}/: skill folder has no SKILL.md")

    return Corpus(items=items, files=files, layout_errors=errors)


def split_frontmatter(text: str) -> tuple[str, str]:
    lines = text.split("\n")
    if lines[0] != "---":
        raise ValueError("the first line must be '---'")
    for index in range(1, len(lines)):
        if lines[index] == "---":
            return "\n".join(lines[1:index]), "\n".join(lines[index + 1 :])
    raise ValueError("the frontmatter has no closing '---' line")


def parse_frontmatter(raw: str) -> dict[str, object]:
    if len(raw.encode("utf-8")) > MAX_FRONTMATTER_BYTES:
        raise ValueError(f"frontmatter is larger than {MAX_FRONTMATTER_BYTES} bytes")
    # The PyYAML stubs do not type the event API.
    parse_events = cast(Callable[..., Iterable[object]], yaml.parse)  # pyright: ignore[reportUnknownMemberType]
    events = parse_events(raw, Loader=yaml.SafeLoader)
    for event in events:
        if isinstance(event, yaml.AliasEvent):
            raise ValueError("YAML aliases are not allowed")
        if isinstance(event, yaml.NodeEvent) and event.anchor is not None:
            raise ValueError("YAML anchors are not allowed")
        if isinstance(event, (yaml.ScalarEvent, yaml.CollectionStartEvent)):
            tag = cast(str | None, event.tag)
            if tag is not None and tag != "!":
                raise ValueError(f"YAML tags are not allowed: {tag}")
    loaded: object = yaml.safe_load(raw)
    if not isinstance(loaded, dict):
        raise ValueError("frontmatter must be a YAML mapping")
    mapping = cast(dict[object, object], loaded)
    if not all(isinstance(key, str) for key in mapping):
        raise ValueError("frontmatter keys must be strings")
    return cast(dict[str, object], mapping)


def is_non_empty_string(value: object) -> bool:
    return isinstance(value, str) and value.strip() != ""


def is_string_list(value: object) -> bool:
    if not isinstance(value, list):
        return False
    return all(is_non_empty_string(entry) for entry in cast(list[object], value))


def validate_prompt(frontmatter: Mapping[str, object], body: str) -> list[str]:
    errors: list[str] = []
    variables = frontmatter.get("variables")
    declared: set[str] = set()
    if not isinstance(variables, list):
        return ["'variables' must be a list"]
    for index, variable in enumerate(cast(list[object], variables)):
        where = f"variables[{index}]"
        if not isinstance(variable, dict):
            errors.append(f"{where}: must be a mapping")
            continue
        entry = cast(dict[object, object], variable)
        if set(entry) != {"name", "description", "required"}:
            errors.append(f"{where}: keys must be exactly name, description, required")
        name = entry.get("name")
        if not isinstance(name, str) or VARIABLE_NAME_RE.match(name) is None:
            errors.append(f"{where}.name: must match {VARIABLE_NAME_RE.pattern}")
        elif name in declared:
            errors.append(f"{where}.name: duplicate variable {name!r}")
        else:
            declared.add(name)
        if not is_non_empty_string(entry.get("description")):
            errors.append(f"{where}.description: must be a non-empty string")
        if not isinstance(entry.get("required"), bool):
            errors.append(f"{where}.required: must be true or false")

    for match in PLACEHOLDER_RE.finditer(body):
        inner = match.group(1).strip()
        if VARIABLE_NAME_RE.match(inner) is None:
            errors.append(f"body: {match.group(0)!r} is not a logic-less {{{{name}}}} placeholder")
        elif inner not in declared:
            errors.append(f"body: placeholder {{{{{inner}}}}} is not a declared variable")
    if "{%" in body or "%}" in body:
        errors.append("body: template logic '{%' is not allowed")
    return errors


def validate_frontmatter(
    item: CorpusItem, frontmatter: Mapping[str, object], body: str
) -> list[str]:
    required, optional = FRONTMATTER_KEYS[item.asset_type]
    errors: list[str] = []
    keys = set(frontmatter)
    for key in sorted(required - keys):
        errors.append(f"missing required key {key!r}")
    for key in sorted(keys - required - optional):
        errors.append(f"key {key!r} is not allowed for the type {item.asset_type}")
    for key in sorted(keys & STRING_KEYS):
        if not is_non_empty_string(frontmatter[key]):
            errors.append(f"{key!r} must be a non-empty string")
    for key in sorted(keys & STRING_LIST_KEYS):
        if not is_string_list(frontmatter[key]):
            errors.append(f"{key!r} must be a list of non-empty strings")
    if "metadata" in frontmatter and not isinstance(frontmatter["metadata"], dict):
        errors.append("'metadata' must be a mapping")

    if item.asset_type in {"skill", "agent"} and frontmatter.get("name") != item.slug:
        errors.append(f"'name' must be equal to the slug {item.slug!r}")
    if item.asset_type == "skill":
        description = frontmatter.get("description")
        if isinstance(description, str) and len(description) > MAX_SKILL_DESCRIPTION_CHARS:
            errors.append(f"'description' is longer than {MAX_SKILL_DESCRIPTION_CHARS} characters")
    if item.asset_type == "prompt":
        errors.extend(validate_prompt(frontmatter, body))
    if body.strip() == "":
        errors.append("the body is empty")
    return errors


def read_clean_text(path: Path) -> tuple[str | None, list[str]]:
    """Read a corpus file and check README section 1.3. Return the text or None."""
    data = path.read_bytes()
    errors: list[str] = []
    if len(data) > MAX_FILE_BYTES:
        errors.append(f"file is larger than {MAX_FILE_BYTES} bytes")
    if data.startswith(b"\xef\xbb\xbf"):
        errors.append("file starts with a UTF-8 BOM")
    if b"\r" in data:
        errors.append("file contains CR characters; use LF line endings")
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as error:
        return None, [*errors, f"file is not valid UTF-8: {error}"]
    forbidden = FORBIDDEN_CHARS_RE.search(text)
    if forbidden is not None:
        errors.append(f"forbidden invisible character U+{ord(forbidden.group(0)):04X}")
    if "<!--" in text:
        errors.append("HTML comments are not allowed")
    return text, errors


@cache
def load_query_lines() -> tuple[list[dict[str, object]], list[str]]:
    """Parse queries.jsonl. Return the JSON objects and the parse errors."""
    rows: list[dict[str, object]] = []
    errors: list[str] = []
    text = QUERIES_FILE.read_text(encoding="utf-8")
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()
    for number, line in enumerate(lines, start=1):
        if line.strip() == "":
            errors.append(f"line {number}: blank lines are not allowed")
            continue
        try:
            value: object = json.loads(line)
        except json.JSONDecodeError as error:
            errors.append(f"line {number}: invalid JSON: {error}")
            continue
        if not isinstance(value, dict):
            errors.append(f"line {number}: must be a JSON object")
            continue
        rows.append(cast(dict[str, object], value))
    return rows, errors


def row_label(row: Mapping[str, object]) -> str:
    return f"query {row.get('id')!r}"


def query_field_errors(row: Mapping[str, object]) -> list[str]:
    """Check the fields of one row (README section 2.1). URI resolution is separate."""
    errors: list[str] = []
    label = row_label(row)
    if frozenset(row) != QUERY_FIELDS:
        errors.append(f"{label}: fields must be exactly {sorted(QUERY_FIELDS)}, got {sorted(row)}")

    query_id = row.get("id")
    if not isinstance(query_id, str) or QUERY_ID_RE.match(query_id) is None:
        errors.append(f"{label}: 'id' must match {QUERY_ID_RE.pattern}")

    query = row.get("query")
    if not is_non_empty_string(query):
        errors.append(f"{label}: 'query' must be a non-empty string")
    elif isinstance(query, str):
        if query != query.strip():
            errors.append(f"{label}: 'query' has leading or trailing spaces")
        if len(query) > MAX_QUERY_CHARS:
            errors.append(f"{label}: 'query' is longer than {MAX_QUERY_CHARS} characters")

    if row.get("language") not in LANGUAGES:
        errors.append(f"{label}: 'language' must be one of {sorted(LANGUAGES)}")
    if row.get("split") not in SPLITS:
        errors.append(f"{label}: 'split' must be one of {sorted(SPLITS)}")

    expected = row.get("expected")
    if not is_string_list(expected):
        errors.append(f"{label}: 'expected' must be a list of non-empty strings")
    else:
        uris = cast(list[str], expected)
        if not 1 <= len(uris) <= MAX_EXPECTED_URIS:
            errors.append(f"{label}: 'expected' must have 1 to {MAX_EXPECTED_URIS} URIs")
        if len(set(uris)) != len(uris):
            errors.append(f"{label}: 'expected' has duplicate URIs")
    return errors


def labeled_queries() -> list[dict[str, object]]:
    """Rows that pass the field checks, without the placeholder row."""
    rows, _ = load_query_lines()
    return [row for row in rows if row.get("id") != PLACEHOLDER_ID and not query_field_errors(row)]


def select_test_split() -> list[dict[str, object]]:
    return [row for row in labeled_queries() if row["split"] == "test"]


def hash_test_split(rows: Iterable[Mapping[str, object]]) -> tuple[str, int]:
    """SHA-256 of the test split, by the procedure of README section 3."""
    selected = sorted(
        (row for row in rows if row.get("split") == "test"), key=lambda row: str(row.get("id"))
    )
    payload = "".join(
        json.dumps(row, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n"
        for row in selected
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest(), len(selected)


def parse_source_tables(path: Path) -> tuple[list[SourceRow], list[str]]:
    """Read the File/Source/License tables of a Markdown file (README section 4.2)."""
    rows: list[SourceRow] = []
    errors: list[str] = []
    header: list[str] | None = None
    tables = 0
    lines = path.read_text(encoding="utf-8").split("\n")
    for number, line in enumerate(lines, start=1):
        stripped = line.strip()
        if not stripped.startswith("|"):
            header = None
            continue
        cells = [cell.strip() for cell in stripped.strip("|").split("|")]
        if header is None:
            header = [cell.lower() for cell in cells]
            if {"file", "source", "license"} <= set(header):
                tables += 1
            else:
                header = []
            continue
        if not header or all(SEPARATOR_CELL_RE.match(cell) for cell in cells):
            continue
        if len(cells) != len(header):
            errors.append(
                f"{path.name}:{number}: row has {len(cells)} cells, header has {len(header)}"
            )
            continue
        values = dict(zip(header, cells, strict=True))
        rows.append(
            SourceRow(
                file=values["file"].strip("`").strip(),
                source=values["source"],
                license=values["license"].strip("`").strip(),
                line=number,
            )
        )
    if tables == 0:
        errors.append(f"{path.name}: no table with the columns File, Source and License")
    return rows, errors


def source_row_errors(path: Path, rows: list[SourceRow]) -> list[str]:
    errors: list[str] = []
    seen: dict[str, int] = {}
    for row in rows:
        where = f"{path.name}:{row.line}"
        if row.file in seen:
            errors.append(f"{where}: {row.file} is also listed on line {seen[row.file]}")
        seen.setdefault(row.file, row.line)
        if not (CORPUS_DIR / row.file).is_file():
            errors.append(f"{where}: {row.file!r} is not a file in corpus/")
        if row.license not in ALLOWED_LICENSES:
            errors.append(f"{where}: license {row.license!r} is not in {sorted(ALLOWED_LICENSES)}")
        elif row.license == "Original":
            if row.source != "Original":
                errors.append(f"{where}: for an Original file, Source must be 'Original'")
        elif URL_RE.search(row.source) is None:
            errors.append(f"{where}: Source must contain the URL of the original text")
    return errors


# ---------------------------------------------------------------------------
# Corpus: format (README section 1)
# ---------------------------------------------------------------------------


def test_corpus_files_follow_the_folder_layout() -> None:
    corpus = load_corpus()
    fail_on_errors(corpus.layout_errors, "corpus/ has files outside the layout")


def test_corpus_files_are_clean_utf8_text_within_the_size_limit() -> None:
    errors: list[str] = []
    for path in load_corpus().files:
        _, file_errors = read_clean_text(path)
        errors.extend(f"{relative(path)}: {error}" for error in file_errors)
    fail_on_errors(errors, "corpus/ has files that break the file rules")


def test_corpus_items_have_valid_frontmatter_for_their_asset_type() -> None:
    errors: list[str] = []
    for item in load_corpus().items.values():
        name = relative(item.item_file)
        text, _ = read_clean_text(item.item_file)
        if text is None:
            errors.append(f"{name}: cannot read the file as UTF-8")
            continue
        try:
            raw, body = split_frontmatter(text)
            frontmatter = parse_frontmatter(raw)
        except (ValueError, yaml.YAMLError) as error:
            errors.append(f"{name}: {error}")
            continue
        errors.extend(f"{name}: {error}" for error in validate_frontmatter(item, frontmatter, body))
    fail_on_errors(errors, "corpus items have invalid frontmatter")


# ---------------------------------------------------------------------------
# Corpus: content and counts (criterion 1, README section 5)
# ---------------------------------------------------------------------------


def test_corpus_has_items_in_every_language_folder() -> None:
    languages = {item.language for item in load_corpus().items.values()}
    missing = sorted(LANGUAGES - languages)
    assert not missing, f"corpus/ has no items for the languages {missing}"


def test_corpus_has_about_40_documents() -> None:
    documents = [i for i in load_corpus().items.values() if i.asset_type == "document"]
    assert MIN_DOCUMENTS <= len(documents) <= MAX_DOCUMENTS, (
        f"corpus/ has {len(documents)} documents; expected {MIN_DOCUMENTS} to {MAX_DOCUMENTS}"
    )


def test_corpus_has_at_least_10_documents_per_language() -> None:
    counts = Counter(
        item.language for item in load_corpus().items.values() if item.asset_type == "document"
    )
    short = {
        language: counts[language]
        for language in sorted(LANGUAGES)
        if counts[language] < MIN_DOCUMENTS_PER_LANGUAGE
    }
    assert not short, f"documents per language below {MIN_DOCUMENTS_PER_LANGUAGE}: {short}"


def test_corpus_has_sample_prompts_skills_and_agents() -> None:
    counts = Counter(item.asset_type for item in load_corpus().items.values())
    short = {
        asset_type: counts[asset_type]
        for asset_type in ("prompt", "skill", "agent")
        if counts[asset_type] < MIN_SAMPLES_PER_TYPE
    }
    assert not short, f"sample assets per type below {MIN_SAMPLES_PER_TYPE}: {short}"


# ---------------------------------------------------------------------------
# Sources and licenses (criterion 1, README section 4)
# ---------------------------------------------------------------------------


def test_sources_file_lists_every_corpus_file_with_an_allowed_license() -> None:
    assert SOURCES_FILE.is_file(), "evals/retrieval/SOURCES.md is missing (subtask 03e writes it)"
    rows, errors = parse_source_tables(SOURCES_FILE)
    listed = {row.file for row in rows if row.license in ALLOWED_LICENSES}
    corpus_files = [relative(path) for path in load_corpus().files]
    assert corpus_files, "corpus/ has no files"
    errors.extend(
        f"{name}: not listed in SOURCES.md with an allowed license"
        for name in corpus_files
        if name not in listed
    )
    fail_on_errors(errors, "SOURCES.md does not cover the corpus")


def test_sources_file_rows_are_valid_and_point_to_corpus_files() -> None:
    assert SOURCES_FILE.is_file(), "evals/retrieval/SOURCES.md is missing (subtask 03e writes it)"
    rows, errors = parse_source_tables(SOURCES_FILE)
    errors.extend(source_row_errors(SOURCES_FILE, rows))
    fail_on_errors(errors, "SOURCES.md has invalid rows")


def test_language_source_files_are_valid_while_they_exist() -> None:
    """sources/<lang>.md files are temporary (README section 4.3). Check them when present."""
    if not LANGUAGE_SOURCES_DIR.exists():
        return
    errors: list[str] = []
    allowed_names = {f"{folder}.md" for folder in LANGUAGE_FOLDERS}
    for path in sorted(LANGUAGE_SOURCES_DIR.iterdir()):
        if path.name not in allowed_names:
            errors.append(f"sources/{path.name}: only {sorted(allowed_names)} are allowed")
            continue
        folder = path.stem
        rows, table_errors = parse_source_tables(path)
        errors.extend(table_errors)
        errors.extend(source_row_errors(path, rows))
        errors.extend(
            f"{path.name}:{row.line}: {row.file} is not in corpus/{folder}/"
            for row in rows
            if not row.file.startswith(f"{folder}/")
        )
        listed = {row.file for row in rows}
        language_dir = CORPUS_DIR / folder
        if language_dir.is_dir():
            errors.extend(
                f"{path.name}: {relative(file)} is not listed"
                for file in sorted(language_dir.rglob("*"))
                if file.is_file() and relative(file) not in listed
            )
    fail_on_errors(errors, "sources/<lang>.md files are invalid")


# ---------------------------------------------------------------------------
# Queries: format (criteria 2 and 5, README section 2.1)
# ---------------------------------------------------------------------------


def test_queries_file_is_valid_jsonl() -> None:
    _, errors = load_query_lines()
    fail_on_errors(errors, "queries.jsonl is not valid JSONL")


def test_query_rows_have_exactly_the_five_fields_with_valid_values() -> None:
    rows, _ = load_query_lines()
    errors = [error for row in rows for error in query_field_errors(row)]
    fail_on_errors(errors, "queries.jsonl has invalid rows")


def test_query_ids_are_unique() -> None:
    rows, _ = load_query_lines()
    counts = Counter(str(row.get("id")) for row in rows)
    duplicates = sorted(query_id for query_id, count in counts.items() if count > 1)
    assert not duplicates, f"duplicate query ids: {duplicates}"


def test_query_languages_are_en_pt_br_or_es() -> None:
    rows, _ = load_query_lines()
    bad = sorted({str(row.get("language")) for row in rows} - LANGUAGES)
    assert not bad, f"language values not in {sorted(LANGUAGES)}: {bad}"


def test_query_splits_are_test_or_dev() -> None:
    rows, _ = load_query_lines()
    bad = sorted({str(row.get("split")) for row in rows} - SPLITS)
    assert not bad, f"split values not in {sorted(SPLITS)}: {bad}"


def test_expected_uris_resolve_to_corpus_items() -> None:
    """The placeholder row is skipped. test_placeholder_query_row_is_removed covers it."""
    items = load_corpus().items
    errors: list[str] = []
    for row in labeled_queries():
        for uri in cast(list[str], row["expected"]):
            match = URI_RE.match(uri)
            if match is None or match["workspace"] != WORKSPACE_SLUG:
                errors.append(f"{row_label(row)}: {uri!r} is not kinlore://eval/<type>/<slug>")
            elif match["type"] not in ASSET_TYPES:
                errors.append(f"{row_label(row)}: {uri!r} has an unknown asset type")
            elif uri not in items:
                errors.append(f"{row_label(row)}: {uri!r} is not an item in corpus/")
    fail_on_errors(errors, "expected URIs do not resolve to corpus items")


# ---------------------------------------------------------------------------
# Queries: completeness and counts (criteria 2, 3 and 4, README section 2.2)
# ---------------------------------------------------------------------------


def test_placeholder_query_row_is_removed() -> None:
    rows, _ = load_query_lines()
    ids = {row.get("id") for row in rows}
    assert PLACEHOLDER_ID not in ids, (
        f"queries.jsonl still has the placeholder row {PLACEHOLDER_ID!r} (subtask 03e removes it)"
    )


def test_queries_file_has_at_least_80_queries() -> None:
    count = len(labeled_queries())
    assert count >= MIN_QUERIES, (
        f"queries.jsonl has {count} valid labeled queries; need {MIN_QUERIES}"
    )


def test_test_split_has_at_least_60_queries() -> None:
    count = len(select_test_split())
    assert count >= MIN_TEST_QUERIES, f"test split has {count} queries; need {MIN_TEST_QUERIES}"


def test_test_split_has_at_least_20_queries_per_language() -> None:
    counts = Counter(str(row["language"]) for row in select_test_split())
    short = {
        language: counts[language]
        for language in sorted(LANGUAGES)
        if counts[language] < MIN_TEST_QUERIES_PER_LANGUAGE
    }
    assert not short, f"test queries per language below {MIN_TEST_QUERIES_PER_LANGUAGE}: {short}"


def test_test_split_expected_values_cover_all_four_asset_types() -> None:
    covered: set[str] = set()
    for row in select_test_split():
        for uri in cast(list[str], row["expected"]):
            match = URI_RE.match(uri)
            if match is not None:
                covered.add(match["type"])
    missing = sorted(ASSET_TYPES - covered)
    assert not missing, f"no test query expects an asset of the types {missing}"


# ---------------------------------------------------------------------------
# Hash of the test split (criterion 5, README section 3)
# ---------------------------------------------------------------------------


def test_prints_sha256_of_the_test_split() -> None:
    rows, _ = load_query_lines()
    digest, count = hash_test_split(rows)
    print(f"\nretrieval test split: {count} queries, sha256 {digest}")
    assert re.fullmatch(r"[0-9a-f]{64}", digest)


def _row(query_id: str, split: str = "test", query: str = "q") -> dict[str, object]:
    return {
        "id": query_id,
        "query": query,
        "language": "en",
        "expected": ["kinlore://eval/document/a"],
        "split": split,
    }


def test_split_hash_ignores_row_order_and_key_order() -> None:
    first = [_row("q-en-001"), _row("q-en-002")]
    second = [dict(reversed(list(row.items()))) for row in reversed(first)]
    assert hash_test_split(first) == hash_test_split(second)


def test_split_hash_ignores_dev_rows() -> None:
    base = [_row("q-en-001")]
    with_dev = [*base, _row("q-en-002", split="dev")]
    assert hash_test_split(base) == hash_test_split(with_dev)


def test_split_hash_changes_when_a_test_row_changes() -> None:
    before = [_row("q-en-001", query="How do we cache HTTP responses?")]
    after = [_row("q-en-001", query="How do we cache HTTP responses")]
    assert hash_test_split(before)[0] != hash_test_split(after)[0]


def test_split_hash_uses_the_documented_serialization() -> None:
    row = _row("q-en-001", query="Como configurar o cache?")
    expected_payload = (
        '{"expected":["kinlore://eval/document/a"],"id":"q-en-001",'
        '"language":"en","query":"Como configurar o cache?","split":"test"}\n'
    )
    expected = hashlib.sha256(expected_payload.encode("utf-8")).hexdigest()
    assert hash_test_split([row]) == (expected, 1)
