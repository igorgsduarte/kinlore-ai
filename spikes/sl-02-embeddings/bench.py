"""Spike SL-02: measure intfloat/multilingual-e5-base on CPU.

Throwaway code. Not production code. See docs/spikes/0002-local-embeddings.md.

Commands:
  uv run python bench.py env          Print the environment as JSON.
  uv run python bench.py load         Measure one model load in this process (run it in a new
                                      process for each sample).
  uv run python bench.py throughput   Measure chunks per second and query latency.

Set HF_HUB_OFFLINE=1 so that the load does not make network calls to the Hugging Face Hub.
"""

from __future__ import annotations

import json
import platform
import statistics
import sys
import time
from pathlib import Path

MODEL = "intfloat/multilingual-e5-base"
BATCH_SIZES = (1, 8, 32)
REPEATS = 3
CHUNKS_PER_RUN = 48  # 16 per language
TARGET_TOKENS = (340, 512)  # upper limit of model input tokens, header and prefix included
QUERY_CALLS = 20
RESULTS = Path(__file__).parent / "results"


def cpu_name() -> str:
    if sys.platform == "win32":
        import winreg

        key = winreg.OpenKey(
            winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0"
        )
        return str(winreg.QueryValueEx(key, "ProcessorNameString")[0]).strip()
    if Path("/proc/cpuinfo").exists():
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("model name"):
                return line.split(":", 1)[1].strip()
    return platform.processor()


def environment() -> dict[str, object]:
    import psutil
    import sentence_transformers
    import tokenizers
    import torch
    import transformers

    return {
        "cpu": cpu_name(),
        "physical_cores": psutil.cpu_count(logical=False),
        "logical_cores": psutil.cpu_count(logical=True),
        "ram_gb": round(psutil.virtual_memory().total / 2**30, 1),
        "os": platform.platform(),
        "python": platform.python_version(),
        "torch": torch.__version__,
        "torch_threads": torch.get_num_threads(),
        "sentence_transformers": sentence_transformers.__version__,
        "transformers": transformers.__version__,
        "tokenizers": tokenizers.__version__,
    }


def rss_mb() -> float:
    import psutil

    return round(psutil.Process().memory_info().rss / 2**20, 1)


def cmd_load() -> dict[str, object]:
    """One load sample: import time, model load time and first-encode time."""
    t0 = time.perf_counter()
    from sentence_transformers import SentenceTransformer

    t1 = time.perf_counter()
    model = SentenceTransformer(MODEL, device="cpu")
    t2 = time.perf_counter()
    model.encode(["query: warm-up"], normalize_embeddings=True)
    t3 = time.perf_counter()
    return {
        "import_s": round(t1 - t0, 3),
        "model_load_s": round(t2 - t1, 3),
        "first_encode_s": round(t3 - t2, 3),
        "total_to_first_vector_s": round(t3 - t0, 3),
        "rss_after_load_mb": rss_mb(),
        "max_seq_length": model.max_seq_length,
        "dimension": model.get_sentence_embedding_dimension(),
    }


def build_chunks(tokenizer, target: int, per_language: int) -> list[dict[str, object]]:  # noqa: ANN001
    """Join sample paragraphs until the model input reaches the target token count.

    The model input follows RAG_SPEC.md section 3.2 (contextual header) plus the e5
    `passage: ` prefix. A rotation of the paragraphs makes each chunk text different.
    """
    from samples import SAMPLES

    chunks: list[dict[str, object]] = []
    for lang, sample in SAMPLES.items():
        paragraphs: list[str] = sample["paragraphs"]  # type: ignore[assignment]
        header = (
            f"Title: {sample['title']}\n"
            f"Section: {' > '.join(sample['sections'])}\n"  # type: ignore[arg-type]
            "Type: document\n\n"
        )
        for i in range(per_language):
            parts: list[str] = []
            j = i
            text = ""
            while True:
                candidate = "\n\n".join([*parts, paragraphs[j % len(paragraphs)]])
                full = "passage: " + header + candidate
                n = len(tokenizer(full)["input_ids"])
                if n > target and parts:
                    break
                parts.append(paragraphs[j % len(paragraphs)])
                text = full
                j += 1
            n_tokens = len(tokenizer(text)["input_ids"])
            chunks.append({"lang": lang, "text": text, "tokens": n_tokens, "chars": len(text)})
    return chunks


def cmd_throughput() -> dict[str, object]:
    from sentence_transformers import SentenceTransformer

    from samples import QUERIES

    model = SentenceTransformer(MODEL, device="cpu")
    tokenizer = model.tokenizer
    per_language = CHUNKS_PER_RUN // 3

    # Warm-up: one batch of each size.
    warm = build_chunks(tokenizer, TARGET_TOKENS[0], 1)
    for bs in BATCH_SIZES:
        model.encode([c["text"] for c in warm] * bs, batch_size=bs, normalize_embeddings=True)

    result: dict[str, object] = {"chunks": {}, "query": {}}
    for target in TARGET_TOKENS:
        chunks = build_chunks(tokenizer, target, per_language)
        texts = [str(c["text"]) for c in chunks]
        tokens = [int(c["tokens"]) for c in chunks]  # type: ignore[arg-type]
        by_lang: dict[str, dict[str, float]] = {}
        for lang in ("en", "pt-br", "es"):
            sel = [c for c in chunks if c["lang"] == lang]
            by_lang[lang] = {
                "mean_tokens": round(statistics.mean(int(c["tokens"]) for c in sel), 1),  # type: ignore[arg-type]
                "mean_chars": round(statistics.mean(int(c["chars"]) for c in sel), 1),  # type: ignore[arg-type]
            }
        rows: dict[str, object] = {}
        for bs in BATCH_SIZES:
            runs: list[float] = []
            for _ in range(REPEATS):
                t0 = time.perf_counter()
                model.encode(texts, batch_size=bs, normalize_embeddings=True)
                runs.append(time.perf_counter() - t0)
            rows[str(bs)] = {
                "runs_s": [round(r, 3) for r in runs],
                "median_s": round(statistics.median(runs), 3),
                "chunks_per_s": round(len(texts) / statistics.median(runs), 2),
                "ms_per_chunk": round(1000 * statistics.median(runs) / len(texts), 1),
            }
        result["chunks"][str(target)] = {  # type: ignore[index]
            "n_chunks": len(texts),
            "mean_tokens": round(statistics.mean(tokens), 1),
            "min_tokens": min(tokens),
            "max_tokens": max(tokens),
            "by_language": by_lang,
            "batch": rows,
        }

    # Query latency: one query per call, batch size 1, like a search request.
    for lang, q in QUERIES.items():
        text = "query: " + q
        medians: list[float] = []
        for _ in range(REPEATS):
            calls: list[float] = []
            for _ in range(QUERY_CALLS):
                t0 = time.perf_counter()
                model.encode([text], batch_size=1, normalize_embeddings=True)
                calls.append(time.perf_counter() - t0)
            medians.append(statistics.median(calls))
        result["query"][lang] = {  # type: ignore[index]
            "tokens": len(tokenizer(text)["input_ids"]),
            "median_ms_per_repeat": [round(1000 * m, 1) for m in medians],
            "median_ms": round(1000 * statistics.median(medians), 1),
        }
    result["rss_after_run_mb"] = rss_mb()
    return result


def main() -> None:
    cmd = sys.argv[1] if len(sys.argv) > 1 else "env"
    if cmd == "env":
        data = environment()
    elif cmd == "load":
        data = cmd_load()
    elif cmd == "throughput":
        data = cmd_throughput()
    else:
        raise SystemExit(f"unknown command: {cmd}")
    print(json.dumps(data, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
