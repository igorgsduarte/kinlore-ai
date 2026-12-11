"""Spike SL-02: run all measurements and write a JSON file in results/.

Throwaway code. Each load sample runs in a new Python process. The first sample after the
download is the "cold" load. The next samples are "warm" loads (model file in the OS cache).

Usage: uv run python run_all.py [--warm-only] [--tag NAME]
The result file is results/results-NAME.json.
"""

from __future__ import annotations

import json
import os
import statistics
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).parent
RESULTS = HERE / "results"
WARM_SAMPLES = 3


def host_load() -> dict[str, float]:
    """CPU use of the whole host (1 s sample) and available RAM, before a sample starts."""
    import psutil

    return {
        "host_cpu_percent": psutil.cpu_percent(interval=1.0),
        "host_available_ram_mb": round(psutil.virtual_memory().available / 2**20),
    }


def run(cmd: str) -> tuple[dict[str, object], float]:
    env = {**os.environ, "HF_HUB_OFFLINE": "1", "TOKENIZERS_PARALLELISM": "false"}
    t0 = time.perf_counter()
    proc = subprocess.run(
        [sys.executable, str(HERE / "bench.py"), cmd],
        capture_output=True,
        text=True,
        encoding="utf-8",
        env=env,
        cwd=HERE,
        check=True,
    )
    wall = time.perf_counter() - t0
    return json.loads(proc.stdout), round(wall, 3)


def median_of(samples: list[dict[str, object]], key: str) -> float:
    return round(statistics.median(float(s[key]) for s in samples), 3)  # type: ignore[arg-type]


def main() -> None:
    RESULTS.mkdir(exist_ok=True)
    warm_only = "--warm-only" in sys.argv
    out: dict[str, object] = {}
    out["env"], _ = run("env")

    loads: list[dict[str, object]] = []
    n = WARM_SAMPLES + (0 if warm_only else 1)
    for i in range(n):
        before = host_load()
        data, wall = run("load")
        data["process_wall_s"] = wall
        data.update(before)
        data["kind"] = "warm" if warm_only or i > 0 else "cold"
        loads.append(data)
        print(f"load {i}: {data}", file=sys.stderr)
    warm = [s for s in loads if s["kind"] == "warm"]
    out["load_samples"] = loads
    out["load_warm_median"] = {
        k: median_of(warm, k)
        for k in (
            "import_s",
            "model_load_s",
            "first_encode_s",
            "total_to_first_vector_s",
            "process_wall_s",
            "rss_after_load_mb",
        )
    }

    out["host_load_before_throughput"] = host_load()
    out["throughput"], wall = run("throughput")
    out["throughput_process_wall_s"] = wall
    tag = sys.argv[sys.argv.index("--tag") + 1] if "--tag" in sys.argv else "run"
    target = RESULTS / f"results-{tag}.json"
    target.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(out, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
