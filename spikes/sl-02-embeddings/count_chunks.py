# /// script
# requires-python = ">=3.13,<3.14"
# dependencies = ["tokenizers>=0.22", "huggingface-hub>=0.34", "pyyaml>=6"]
# ///
"""Spike SL-02, subtask 02c: count the seed chunks and their token length.

Throwaway spike code. Not production code. See docs/spikes/0002-local-embeddings.md.

The script loads only the tokenizer of `intfloat/multilingual-e5-base` (no model,
no torch). It applies the chunker rules of docs/RAG_SPEC.md section 3 to a fixed
selection of about 20 assets from evals/retrieval/corpus/ and writes a JSON summary.

Run from the repository root:

    uv run spikes/sl-02-embeddings/count_chunks.py --out spikes/sl-02-embeddings/results/chunks-02c.json

Simplifications (the real chunker is not built yet):

- Headings `#` to `###` start a section. The heading line is part of the chunk text.
- A section of `--target-max` tokens or less is one chunk (RAG_SPEC: 600).
- A longer section is split at paragraph boundaries with a greedy fill up to
  `--target-max`. Fenced code blocks and tables stay whole up to 1,200 tokens.
  A longer paragraph is split at line boundaries, then at sentence ends.
- The overlap is the last `--overlap` share of the tokens of the previous chunk of the
  same section, prepended to the next chunk.
- A final piece shorter than 100 tokens merges into the previous chunk of the section.
- Token counts of the chunk text exclude special tokens. Model input counts include
  `passage: `, the contextual header (section 3.2) and the special tokens `<s>` `</s>`,
  like bench.py in 02a and 02b.
"""

from __future__ import annotations

import argparse
import itertools
import json
import re
import statistics
from pathlib import Path

import yaml
from huggingface_hub import hf_hub_download
from tokenizers import Tokenizer

MODEL = "intfloat/multilingual-e5-base"
MODEL_MAX = 512
CODE_BLOCK_MAX = 1200
MERGE_MIN = 100

# About 20 demo assets: 11 documents, 3 prompts, 3 skills, 3 agents. EN, PT-BR and ES.
# Documents are a mix of short, middle and long files of each language.
SELECTION = [
    "en/documents/feature-flags.md",
    "en/documents/on-call-handbook.md",
    "en/documents/deployment-runbook.md",
    "en/documents/architecture-overview.md",
    "pt-br/documents/certificado-digital-a1.md",
    "pt-br/documents/sla-de-suporte.md",
    "pt-br/documents/guia-de-acessibilidade.md",
    "pt-br/documents/politica-de-privacidade-lgpd.md",
    "es/documents/guia-comunicacion-interna.md",
    "es/documents/politica-trabajo-remoto.md",
    "es/documents/politica-seguridad-informacion.md",
    "en/prompts/pull-request-review.md",
    "en/prompts/incident-status-update.md",
    "pt-br/prompts/resposta-a-ticket-de-suporte.md",
    "en/skills/write-postmortem",
    "en/skills/write-release-notes",
    "en/skills/plan-zero-downtime-migration",
    "en/agents/oncall-triage.md",
    "en/agents/api-design-reviewer.md",
    "es/agents/asistente-politicas-internas.md",
]

TYPE_BY_FOLDER = {
    "documents": "document",
    "prompts": "prompt",
    "skills": "skill",
    "agents": "agent",
}
HEADING = re.compile(r"^(#{1,3})\s+(.*)$")
FENCE = re.compile(r"^\s*(```|~~~)")


class Counter:
    def __init__(self, tokenizer: Tokenizer) -> None:
        self.tok = tokenizer

    def n(self, text: str) -> int:
        return len(self.tok.encode(text, add_special_tokens=False).ids)

    def n_input(self, text: str) -> int:
        return len(self.tok.encode(text, add_special_tokens=True).ids)

    def tail(self, text: str, n_tokens: int) -> str:
        """Return the text of the last n_tokens tokens."""
        enc = self.tok.encode(text, add_special_tokens=False)
        if n_tokens <= 0 or not enc.offsets:
            return ""
        start = enc.offsets[max(0, len(enc.offsets) - n_tokens)][0]
        return text[start:].lstrip()


def split_frontmatter(raw: str) -> tuple[dict, str]:
    if raw.startswith("---\n"):
        end = raw.find("\n---", 4)
        if end != -1:
            meta = yaml.safe_load(raw[4:end]) or {}
            return meta, raw[end + 4 :].lstrip("\n")
    return {}, raw


def sections(body: str, root_path: list[str]) -> list[tuple[list[str], str]]:
    """Split Markdown at headings # to ###, outside fenced code."""
    out: list[tuple[list[str], list[str]]] = []
    stack: list[str] = []
    current: list[str] = []
    path = list(root_path)
    in_fence = False
    for line in body.splitlines():
        if FENCE.match(line):
            in_fence = not in_fence
        m = None if in_fence else HEADING.match(line)
        if m:
            if "".join(current).strip():
                out.append((path, current))
            level = len(m.group(1))
            stack = stack[: level - 1] + [m.group(2).strip()]
            path = root_path + stack
            current = [line]
        else:
            current.append(line)
    if "".join(current).strip():
        out.append((path, current))
    return [(p, "\n".join(lines).strip()) for p, lines in out]


def blocks(text: str) -> list[str]:
    """Paragraphs, with fenced code blocks and tables kept as one block."""
    out: list[str] = []
    buf: list[str] = []
    in_fence = False
    for line in text.splitlines():
        if FENCE.match(line):
            in_fence = not in_fence
            buf.append(line)
            continue
        if not in_fence and not line.strip():
            if buf:
                out.append("\n".join(buf))
                buf = []
            continue
        buf.append(line)
    if buf:
        out.append("\n".join(buf))
    return out


def is_code_or_table(block: str) -> bool:
    first = block.lstrip().splitlines()[0] if block.strip() else ""
    return bool(FENCE.match(first)) or first.lstrip().startswith("|")


def split_large(block: str, c: Counter, limit: int) -> list[str]:
    """Split one block at line boundaries, then at sentence ends."""
    units = block.splitlines()
    if len(units) == 1:
        units = re.split(r"(?<=[.!?])\s+", block)
    pieces: list[str] = []
    buf = ""
    for u in units:
        cand = f"{buf}\n{u}" if buf else u
        if buf and c.n(cand) > limit:
            pieces.append(buf)
            buf = u
        else:
            buf = cand
    if buf:
        pieces.append(buf)
    return pieces


def chunk_section(
    text: str, c: Counter, tmin: int, tmax: int, overlap: float
) -> list[str]:
    if c.n(text) <= tmax:
        return [text]
    units: list[str] = []
    for b in blocks(text):
        n = c.n(b)
        if is_code_or_table(b):
            units.extend(
                [b] if n <= CODE_BLOCK_MAX else split_large(b, c, CODE_BLOCK_MAX)
            )
        elif n > tmax:
            units.extend(split_large(b, c, tmax))
        else:
            units.append(b)
    pieces: list[str] = []
    buf = ""
    for u in units:
        cand = f"{buf}\n\n{u}" if buf else u
        if buf and c.n(cand) > tmax:
            pieces.append(buf)
            buf = u
        else:
            buf = cand
    if buf:
        pieces.append(buf)
    # Merge a short final piece into the previous chunk of the same section.
    if len(pieces) > 1 and c.n(pieces[-1]) < MERGE_MIN:
        last = pieces.pop()
        pieces[-1] = f"{pieces[-1]}\n\n{last}"
    # Overlap: prepend the tail of the previous piece.
    result = [pieces[0]]
    for prev, cur in itertools.pairwise(pieces):
        tail = c.tail(prev, round(overlap * c.n(prev)))
        result.append(f"{tail}\n\n{cur}" if tail else cur)
    _ = tmin  # The greedy fill reaches tmin for normal prose. Kept for the record.
    return result


def chunk_markdown(
    body: str, root: list[str], c: Counter, args: argparse.Namespace
) -> list[tuple[list[str], str]]:
    out: list[tuple[list[str], str]] = []
    for path, text in sections(body, root):
        for piece in chunk_section(
            text, c, args.target_min, args.target_max, args.overlap
        ):
            out.append((path, piece))
    return out


def asset_chunks(corpus: Path, rel: str, c: Counter, args: argparse.Namespace) -> dict:
    path = corpus / rel
    lang, folder = rel.split("/")[:2]
    asset_type = TYPE_BY_FOLDER[folder]
    raw_chunks: list[tuple[list[str], str]] = []
    if asset_type == "skill":
        meta, body = split_frontmatter((path / "SKILL.md").read_text(encoding="utf-8"))
        title = meta.get("name", path.name)
        raw_chunks.append(
            (
                [],
                f"name: {meta.get('name', '')}\ndescription: {meta.get('description', '')}",
            )
        )
        raw_chunks += chunk_markdown(body, [], c, args)
        for extra in sorted(path.iterdir()):
            if extra.name == "SKILL.md" or extra.suffix not in {".md", ".txt"}:
                continue
            raw_chunks += chunk_markdown(
                extra.read_text(encoding="utf-8"), [extra.name], c, args
            )
    else:
        meta, body = split_frontmatter(path.read_text(encoding="utf-8"))
        title = meta.get("title") or meta.get("name") or path.stem
        if asset_type == "prompt":
            variables = meta.get("variables") or []
            lines = [f"description: {meta.get('description', '')}", "variables:"]
            lines += [
                f"- {v.get('name')}: {v.get('description', '')}" for v in variables
            ]
            raw_chunks.append(([], "\n".join(lines)))
        elif asset_type == "agent":
            tools = ", ".join(meta.get("tools") or [])
            raw_chunks.append(
                (
                    [],
                    f"name: {meta.get('name', '')}\ndescription: {meta.get('description', '')}\ntools: {tools}",
                )
            )
        raw_chunks += chunk_markdown(body, [], c, args)

    chunks = []
    for heading_path, text in raw_chunks:
        header = f"Title: {title}\nSection: {' > '.join(heading_path)}\nType: {asset_type}\n\n"
        model_input = "passage: " + header + text
        chunks.append(
            {
                "text_tokens": c.n(text),
                "input_tokens": c.n_input(model_input),
                "chars": len(text),
            }
        )
    return {"asset": rel, "type": asset_type, "language": lang, "chunks": chunks}


def summary(values: list[int]) -> dict:
    s = sorted(values)
    return {
        "mean": round(statistics.mean(s), 1),
        "median": statistics.median(s),
        "min": s[0],
        "p90": s[int(0.9 * (len(s) - 1))],
        "max": s[-1],
    }


def run(corpus: Path, rels: list[str], c: Counter, args: argparse.Namespace) -> dict:
    assets = [asset_chunks(corpus, rel, c, args) for rel in rels]
    all_chunks = [ch for a in assets for ch in a["chunks"]]
    inputs = [ch["input_tokens"] for ch in all_chunks]
    by_type: dict[str, dict] = {}
    by_lang: dict[str, dict] = {}
    for a in assets:
        for key, table in ((a["type"], by_type), (a["language"], by_lang)):
            row = table.setdefault(key, {"assets": 0, "chunks": 0})
            row["assets"] += 1
            row["chunks"] += len(a["chunks"])
    return {
        "assets": len(assets),
        "chunks": len(all_chunks),
        "chunks_per_asset": round(len(all_chunks) / len(assets), 2),
        "text_tokens": summary([ch["text_tokens"] for ch in all_chunks]),
        "input_tokens": summary(inputs),
        "input_tokens_total": sum(inputs),
        "inputs_over_model_max": sum(1 for n in inputs if n > MODEL_MAX),
        "by_type": by_type,
        "by_language": by_lang,
        "per_asset": [
            {
                "asset": a["asset"],
                "chunks": len(a["chunks"]),
                "input_tokens": [ch["input_tokens"] for ch in a["chunks"]],
            }
            for a in assets
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--corpus", default="evals/retrieval/corpus")
    parser.add_argument("--out", required=True)
    parser.add_argument("--target-min", type=int, default=400)
    parser.add_argument("--target-max", type=int, nargs="+", default=[600, 450])
    parser.add_argument("--overlap", type=float, default=0.15)
    parser.add_argument(
        "--revision", default="main", help="Hugging Face revision of the tokenizer"
    )
    args = parser.parse_args()

    tok_path = hf_hub_download(MODEL, "tokenizer.json", revision=args.revision)
    c = Counter(Tokenizer.from_file(tok_path))
    corpus = Path(args.corpus)
    # One asset per path: a .md file, or a skill folder.
    every_asset = sorted(str(p.relative_to(corpus)) for p in corpus.glob("*/*/*"))

    results: dict = {
        "model_tokenizer": MODEL,
        "tokenizer_revision": args.revision,
        "rules": {
            "target_min": args.target_min,
            "overlap_ratio": args.overlap,
            "code_block_max": CODE_BLOCK_MAX,
            "merge_min": MERGE_MIN,
            "model_max_seq_length": MODEL_MAX,
        },
        "selection": SELECTION,
        "runs": {},
    }
    for tmax in args.target_max:
        args.target_max = tmax  # one value at a time for the chunker
        results["runs"][f"selection_target_max_{tmax}"] = run(
            corpus, SELECTION, c, args
        )
        results["runs"][f"full_corpus_target_max_{tmax}"] = run(
            corpus, every_asset, c, args
        )

    Path(args.out).write_text(
        json.dumps(results, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    for name, r in results["runs"].items():
        print(
            f"{name}: assets={r['assets']} chunks={r['chunks']} "
            f"input_tokens mean={r['input_tokens']['mean']} median={r['input_tokens']['median']} "
            f"max={r['input_tokens']['max']} total={r['input_tokens_total']} over512={r['inputs_over_model_max']}"
        )


if __name__ == "__main__":
    main()
