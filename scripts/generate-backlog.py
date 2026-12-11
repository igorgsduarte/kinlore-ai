"""Generate section 4 of docs/BACKLOG.md from docs/backlog.json.

Usage: python scripts/generate-backlog.py && pnpm exec prettier --write docs/BACKLOG.md
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "docs" / "backlog.json"
TARGET = ROOT / "docs" / "BACKLOG.md"
BEGIN = "<!-- BEGIN GENERATED: tasks -->"
END = "<!-- END GENERATED: tasks -->"
DOT = " · "


def render(data: dict) -> str:
    tasks = data["tasks"]
    lines = [
        BEGIN,
        "",
        "### 4.1 Overview",
        "",
        "| ID | Title | Area | Size | Priority | Depends on |",
        "| -- | ----- | ---- | ---- | -------- | ---------- |",
    ]
    for t in tasks:
        deps = ", ".join(t["dependencies"]) or "—"
        link = f"[{t['id']}](#{t['id'].lower()})"
        cells = [link, t["title"], t["area"], t["size"], t["priority"], deps]
        lines.append("| " + " | ".join(cells) + " |")
    lines += ["", "### 4.2 Task details", ""]
    for t in tasks:
        meta = [
            f"Area: `{t['area']}`",
            f"Size: {t['size']}",
            f"Priority: {t['priority']}",
            f"Type: {t['type']}",
            f"Depends on: {', '.join(t['dependencies']) or 'none'}",
            f"Requirements: {', '.join(t['requirements']) or 'none'}",
        ]
        lines += [
            f"#### {t['id']}",
            "",
            f"**{t['title']}**",
            "",
            DOT.join(meta),
            "",
            t["description"],
            "",
            "Acceptance criteria:",
            "",
        ]
        lines += [f"- [ ] {c}" for c in t["acceptance_criteria"]]
        lines.append("")
    lines.append(END)
    return "\n".join(lines)


def main() -> None:
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    ids = {t["id"] for t in data["tasks"]}
    for t in data["tasks"]:
        missing = set(t["dependencies"]) - ids
        if missing:
            raise SystemExit(f"{t['id']} depends on unknown tasks: {sorted(missing)}")
    text = TARGET.read_text(encoding="utf-8")
    pattern = re.compile(re.escape(BEGIN) + r".*?" + re.escape(END), re.DOTALL)
    TARGET.write_text(pattern.sub(lambda _: render(data), text), encoding="utf-8")


if __name__ == "__main__":
    main()
