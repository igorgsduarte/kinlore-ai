# Spike 0002: local embedding model on CPU

Status: **final** (subtasks 02a, 02b and 02c of SL-02).

| Item        | Value                                                                    |
| ----------- | ------------------------------------------------------------------------ |
| Spike       | SL-02, plan `docs/plans/2026-12-11-m-1-day-1.md`                         |
| Question    | Is `intfloat/multilingual-e5-base` on CPU fast enough for M-1 (PRD AS4)? |
| Timebox     | 3 hours for SL-02. Subtask 02a: 1 hour.                                  |
| Spike code  | `spikes/sl-02-embeddings/` (throwaway, not production code)              |
| Raw results | `spikes/sl-02-embeddings/results/`                                       |

## 0. Result

| SL-02 acceptance criterion                  | Answer                                                                                                                                                                                                    | Section |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1. Load time, chunks per second, image size | Container: 13 s (warm) to 18 s (cold) from process start to the first vector. 1.0 to 2.0 chunks/s (inputs of 490 and 310 tokens). Image: +1.44 GB for the `local` extra and +1.13 GB for the model files. | 6.1, 7  |
| 2. Confirm or replace the default model     | **Confirmed:** `intfloat/multilingual-e5-base`. No new ADR.                                                                                                                                               | 9.5     |
| 3. Seed time for about 20 assets (< 2 min)  | 20 assets give 134 chunks. The mean model input is 153 tokens. Estimate: **48 to 90 s** without the model download. With the first download (43 s, does not count): 91 to 133 s.                          | 9.1–9.4 |

## 1. Summary of 02a

1. The model loads and embeds on CPU with `sentence-transformers` 6.3 and CPU-only torch 2.15. It gives 768 dimensions. `max_seq_length` is 512.
2. Run 2 (idle laptop) is the reference: about 16 s from process start to the first vector, of which 4.4 s is the model load.
3. Throughput: about 2.9 chunks per second for inputs of about 310 tokens, and about 1.4 chunks per second for inputs of about 490 tokens.
4. A larger batch size gives no gain on this CPU. Batch sizes 1, 8 and 32 are within the run-to-run variation.
5. One query (`query: ` prefix, 16 to 17 tokens) takes about 80 ms in all three languages.
6. These numbers come from Windows on an 8 GB laptop. Section 7 gives the Linux container numbers of 02b.
7. **Finding:** the chunking limits in `RAG_SPEC.md` section 3 allow model inputs longer than 512 tokens. The model then truncates the text without a warning. See section 5.

## 1b. Summary of 02b

1. **Image size.** The `local` extra adds 1.44 GB (unpacked) to the `apps/ai` image. The model files add 1.13 GB more. The image grows from 465 MB to 3.04 GB (pull size: 116 MB to 1.18 GB). See section 6.1.
2. **Delivery.** Recommendation: keep the model out of the image. Fill the `models` volume in an explicit first-start step. Offer an image with the model only as a later option for offline installs. See section 6.2.
3. **Finding:** the `models` volume in `deploy/compose.yaml` is not writable for the `kinlore` user. A first-start download fails today. See section 6.3.
4. **Load in the container:** 13 s from process start to the first vector (warm), 18 s cold. Faster than on Windows, because the import is faster.
5. **Throughput in the container:** 1.9 to 2.0 chunks per second at about 310 tokens, 1.0 to 1.2 chunks per second at about 490 tokens. This is 15 to 30% lower than on the Windows host. Batch size again gives no gain.
6. **Memory:** about 1.13 GB resident after the load. With a 1 GB container limit, batch size 32 on long chunks causes an OOM kill. Batch size 8 runs in 1 GB. See section 7.3.

## 1c. Summary of 02c

1. **Chunk count.** 20 assets of the SL-03 corpus give 134 chunks (6.7 for each asset). The mean model input is 153 tokens. No input is longer than 512 tokens. See section 9.1.
2. **Seed time.** 48 to 90 s in a new seed process, with the container numbers of 02b. The target is less than 2 minutes. See section 9.2.
3. **Download.** The first model download (about 43 s) does not count. It is an install step, and the `models` volume keeps the files. See section 9.3.
4. **Process.** The seed runs as a new process (`kinlore-ai seed`, a one-shot compose service before `ai`). It loads the model itself. The estimate includes this load. See section 9.4.
5. **Model.** Keep `intfloat/multilingual-e5-base`. See section 9.5.

## 2. Method

1. Download the model files into the default Hugging Face cache (`~/.cache/huggingface/hub`). The repository does not contain model files.
2. Set `HF_HUB_OFFLINE=1` for all measurements, so that a load makes no network calls.
3. Measure the load in a new Python process for each sample (`run_all.py`):
   - `import_s`: import `sentence_transformers` and `torch`.
   - `model_load_s`: `SentenceTransformer(MODEL, device="cpu")`.
   - `first_encode_s`: the first `encode()` call of one short query.
   - `process_wall_s`: process start to the first vector, as seen by the parent process.
4. Run 1 has one "cold" sample (the first load after the download) and 3 "warm" samples. Run 2 has 3 warm samples. The tables give the median of the warm samples.
5. Before each sample, run 2 records the CPU use of the host (1 s sample) and the available RAM.
6. Measure the throughput in one process (`bench.py throughput`):
   - Build 48 chunks per run, 16 for each language (EN, PT-BR, ES).
   - Each model input has the `passage: ` prefix and the contextual header from `RAG_SPEC.md` section 3.2.
   - Use two chunk lengths: input of at most 340 tokens (mean 310) and at most 512 tokens (mean 489). The token count uses the e5 tokenizer and includes the header and the prefix.
   - Encode all 48 chunks with batch sizes 1, 8 and 32. Repeat each run 3 times. Report the median.
   - Measure the query latency: one `query: ` input per call, 20 calls, 3 repeats, median of the 3 repeat medians.
7. The sample text is in `samples.py`: a runbook (EN), an onboarding guide (PT-BR) and a prompt style guide (ES).

## 3. Environment

**Run 2 (reference): 8 GB laptop, about 1.7 GB available RAM, Windows with Defender, no other load.**

| Item                       | Value                                                                    |
| -------------------------- | ------------------------------------------------------------------------ |
| CPU                        | Intel Core i5-1035G1 (laptop, 1.0 GHz base), 4 physical cores, 8 logical |
| torch threads              | 4                                                                        |
| RAM                        | 7.8 GB total, page file 13.8 GB                                          |
| Available RAM in run 2     | 1.8 to 2.5 GB before each sample (measured by the runner)                |
| Host CPU use in run 2      | 1 to 3% before each sample                                               |
| Other load in run 2        | None. Only the host app (about 1.2 GB). No Docker, no other agents.      |
| OS                         | Windows 11 Pro 10.0.26300, Microsoft Defender real-time protection on    |
| Python                     | 3.13.17                                                                  |
| torch                      | 2.15.0+cpu                                                               |
| sentence-transformers      | 6.3.0                                                                    |
| transformers / tokenizers  | 5.27.0 / 0.23.3                                                          |
| huggingface-hub            | 2.7.0                                                                    |
| Model files on disk        | 1.13 GB (`model.safetensors` 1,112 MB, FP32; tokenizer 22 MB)            |
| Spike `.venv` (Windows)    | 861 MB, of which torch is 517 MB                                         |
| Download time (model only) | 43 s                                                                     |

**Run 1 (do not use as a reference).** Run 1 shared the laptop with other agents of wave 1: the WSL VM of Docker at high CPU use, a `pytest` run and a file search over the full disk.
The CPU use was 100% and the free RAM was about 600 MB. Claude Code stopped the throughput part because the host had almost no free memory.

## 4. Results

### 4.1 Load time

| Run and sample                | Import (s) | Model load (s) | First encode (s) | Import to first vector (s) | Process wall (s) |
| ----------------------------- | ---------: | -------------: | ---------------: | -------------------------: | ---------------: |
| **Run 2, warm (median)**      |   **10.3** |        **4.4** |         **0.13** |                   **14.6** |         **15.9** |
| Run 2, warm (range)           |   9.0–10.7 |        4.2–5.2 |        0.12–0.14 |                  14.3–15.1 |        15.5–16.5 |
| Run 1, cold (overloaded host) |       68.6 |           38.1 |              1.4 |                      108.1 |            116.9 |
| Run 1, warm (overloaded host) |       69.0 |           37.3 |              4.0 |                      106.5 |            117.2 |

Observations:

1. Run 1 is about 7 times slower than run 2. Host contention and memory pressure caused the difference. Use run 1 only as a worst case.
2. Run 2 has no cold sample. The model file was in the OS file cache from earlier runs. A real cold start reads 1.1 GB from disk, so expect a longer model load.
3. The import takes longer than the model load in both runs. Probable cause: Defender scans the many `.pyd` and `.py` files of torch. A Linux container does not have the Defender cost. Section 7.1 gives the load in the container.
4. The resident memory after the load was 1,780 MB in run 2 (all 3 samples). This includes Python, torch and the FP32 model.

### 4.2 Throughput (run 2)

Median of 3 runs of 48 chunks (16 EN, 16 PT-BR, 16 ES).

| Chunk input (mean tokens) | Batch 1 (chunks/s) | Batch 8 (chunks/s) | Batch 32 (chunks/s) | Range of the 9 runs (s per 48 chunks) |
| ------------------------- | -----------------: | -----------------: | ------------------: | ------------------------------------: |
| 310 (292–326)             |               2.89 |               2.80 |                2.41 |                             16.2–23.4 |
| 489 (455–510)             |               1.39 |               1.25 |                1.42 |                             33.7–40.0 |

Observations:

1. The throughput is about 700 to 900 input tokens per second. The cost per chunk grows with the input length.
2. A larger batch does not increase the throughput on this CPU. The differences are smaller than the run-to-run variation. Probable cause: 4 cores, and the chunks in one run have almost the same length, so batching saves little.
3. The resident memory after the throughput run was 443 MB, much lower than after the load. Windows trimmed the working set. Some paging during the run is possible and can explain the slow batch-32 run (23.4 s).
4. The language has no clear effect. The mean characters per input at about 489 tokens: EN 2,212, PT-BR 2,082, ES 2,205.

### 4.3 Query latency (run 2)

One query per call, batch size 1. Median of 3 repeats, each the median of 20 calls.

| Query (`query: ` prefix) | Tokens | Median latency (ms) | Repeat medians (ms) |
| ------------------------ | -----: | ------------------: | ------------------- |
| EN                       |     16 |                78.3 | 77.2, 78.3, 81.2    |
| PT-BR                    |     17 |                79.9 | 79.9, 80.7, 79.2    |
| ES                       |     16 |                79.4 | 79.2, 79.4, 79.5    |

## 5. Finding: chunk length and the 512-token limit

`RAG_SPEC.md` section 3.1 permits these chunk lengths:

- A section of up to 600 tokens is one chunk.
- A split chunk has a target of 400 to 600 tokens, plus about 15% overlap.
- A code block or a table stays whole up to 1,200 tokens.

The model input also has the contextual header (3 lines, a few dozen tokens) and the `passage: ` prefix.
`multilingual-e5-base` has `max_seq_length` 512. `sentence-transformers` truncates a longer input without a warning.
The end of a long chunk then has no effect on its vector. Full-text search still sees the full text.

The specification does not say which tokenizer counts the tokens. The e5 tokenizer (XLM-R SentencePiece) gives 51 to 69 tokens for each sample paragraph of two or three sentences.

Proposals for the maintainer (no decision in this spike):

1. Count `token_count` with the tokenizer of the active embedding model.
2. Make the limit apply to the full model input (prefix, header and chunk text), not to the chunk text only.
3. Set the default `KINLORE_CHUNK_TARGET_MAX` so that the full input fits in 512 tokens, for example 450. Let the retrieval evaluation tune it.
4. Log a warning when the chunker must create an input longer than the model limit, for example for a large code block.

This change uses the existing settings. It does not replace the default model, so it does not need a new ADR. A change to the chunking rules in ADR-0009 needs a new ADR.

## 6. Docker image and model delivery (02b)

### 6.1 Image sizes

Method:

1. Build three images from the repository root. Do not change `apps/ai/Dockerfile`, `pyproject.toml`, `uv.lock` or `deploy/`.
   - A: `spikes/sl-02-embeddings/Dockerfile.no-local`. A copy of `apps/ai/Dockerfile` without `--extra local`.
   - B: `apps/ai/Dockerfile` as it is (with the `local` extra). The existing image `kinlore-e2e-ai:latest` is this build. Image C reuses all its layers (same layer digests).
   - C: `spikes/sl-02-embeddings/Dockerfile.with-model`, target `with-model`. Image B plus the model files in the last layer.
2. Copy only the files that `sentence-transformers` needs. The 02a download has only these files: `model.safetensors` (FP32), `tokenizer.json`, `sentencepiece.bpe.model`, `config.json`, `tokenizer_config.json`, `special_tokens_map.json`, `modules.json`, `sentence_bert_config.json` and `1_Pooling/config.json`. No ONNX, OpenVINO, TF or `pytorch_model.bin` weights.
3. The model comes from the local Hugging Face cache through a named build context (`--build-context hfmodel=…`). The build does not download.
4. Docker Desktop 29.10.1 uses the containerd image store. It keeps the compressed layers and the unpacked layers. Its "disk usage" is the sum of both.

Raw output: `spikes/sl-02-embeddings/results/image-sizes-02b.txt`.

| Image                                       | Content                                                   | Unpacked size | Compressed size (pull) | Disk use in Docker Desktop |
| ------------------------------------------- | --------------------------------------------------------- | ------------: | ---------------------: | -------------------------: |
| A `kinlore-sl02-ai:no-local`                | `apps/ai` without the `local` extra                       |        465 MB |                 116 MB |                     580 MB |
| B `kinlore-e2e-ai` (= `apps/ai/Dockerfile`) | With the `local` extra: torch 2.15.0+cpu, s-t 6.3.0       |       1.91 GB |                 510 MB |                    2.42 GB |
| C `kinlore-sl02-ai:with-model`              | B plus the model files of `intfloat/multilingual-e5-base` |       3.04 GB |                1.18 GB |                    4.23 GB |

| Increase                              | Unpacked |    Compressed |
| ------------------------------------- | -------: | ------------: |
| `local` extra (A → B)                 |  1.44 GB |        394 MB |
| Model layer (B → C, `docker history`) |  1.13 GB | about 0.67 GB |
| Total (A → C)                         |  2.57 GB |       1.06 GB |

Observations:

1. The `/app` layer grows from 328 MB to 1.77 GB with the extra. The largest parts are torch (809 MB), `transformers` (128 MB), `scipy` (139 MB with its libraries), `sympy` (74 MB) and `scikit-learn` (50 MB).
2. The torch build in the image is CPU-only (`2.15.0+cpu`). The `pytorch-cpu` index in `pyproject.toml` works.
3. The model layer is 1.13 GB. `model.safetensors` is 1,112 MB of it. FP32 weights compress to about 60%.
4. In Docker Desktop, the model in the image uses about 1.8 GB of disk (compressed and unpacked copies). In a volume, it uses 1.13 GB.
5. Build time of C with a warm build cache: 1 min 52 s. The transfer of the build context took 23 s and the layer export took 57 s.

### 6.2 Delivery: model in the image or in a volume

| Criterion                               | Model in the image (C)                                                                                                                                     | Model in the `models` volume, filled at first start (B)                      |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Image size (unpacked / pull)            | 3.04 GB / 1.18 GB                                                                                                                                          | 1.91 GB / 510 MB                                                             |
| Disk use                                | 4.23 GB in Docker Desktop                                                                                                                                  | 2.42 GB plus a 1.13 GB volume                                                |
| Network at first start                  | None                                                                                                                                                       | 1.13 GB download. 43 s on the 02a connection.                                |
| First start to first vector             | 13 to 18 s (section 7.1)                                                                                                                                   | Download time plus 13 to 18 s                                                |
| Later starts                            | Same                                                                                                                                                       | Same. The volume keeps the files.                                            |
| Offline or air-gapped install           | One artifact (`docker save` and `docker load`)                                                                                                             | Needs a second artifact: a filled volume or a model folder, and a procedure. |
| Other model (`KINLORE_EMBEDDING_MODEL`) | Needs a new image, or a download at start anyway                                                                                                           | Change the variable. The next start downloads the model.                     |
| Rebuild cost                            | Small after the first build (the model layer is last and stays in the build cache)                                                                         | None                                                                         |
| Memory at run time                      | Same (the model file is memory-mapped in both cases)                                                                                                       | Same                                                                         |
| Path                                    | Must not be under the volume path. Docker copies image files into an empty named volume, so the model would exist two times. The spike uses `/opt/hf/hub`. | `/home/kinlore/.cache/huggingface` (current compose file)                    |

**Recommendation for M-1: model in the `models` volume, filled at first start.**

1. The image stays at 1.91 GB, and the model stays a setting (ADR-0008: the provider is pluggable).
2. Download in an explicit step before `serve`, not on the first request. Pin the model revision. Download only the files in section 6.1, step 2. Show the progress in the log.
3. After the download, run the service with `HF_HUB_OFFLINE=1`. Then a start makes no network calls.
4. Fix the volume permission first (section 6.3).
5. Offline and air-gapped installs: offer the model in the image as a later option, for example a build target like `Dockerfile.with-model`. This is not M-1 scope. The maintainer decides the milestone.

This recommendation does not replace the default model and does not change an architecture rule. It does not need an ADR.

### 6.3 Finding: the `models` volume is not writable

`deploy/compose.yaml` mounts the named volume `models` at `/home/kinlore/.cache/huggingface`.
The image does not contain this folder. Docker then creates the mount point as `root:root`, mode 755.
The service runs as `kinlore` (uid 10001). A test write as `kinlore` gives "Permission denied" (`results/container-memory-02b.json`).
A first-start download into the volume fails.

Proposal: create the folder in `apps/ai/Dockerfile` before `USER kinlore`, with owner `kinlore`. Docker copies the owner into an empty named volume at the first mount.
The 02b spike does not change the Dockerfile. The M-1 task for the local embedding provider must do it, with a test.

## 7. Container measurement (02b)

### 7.1 Environment and load time

| Item                   | Value                                                                        |
| ---------------------- | ---------------------------------------------------------------------------- |
| Image                  | `kinlore-sl02-ai:bench` = image C plus `psutil` and the spike scripts        |
| Docker                 | Docker Desktop 29.10.1, WSL2 VM, Linux 6.18.58.1-microsoft-standard-WSL2     |
| Docker VM memory       | 3.71 GiB (Docker Desktop default, half of the host RAM, no `.wslconfig`)     |
| Container memory limit | None for the main run. The limit is the VM memory, 3.71 GiB.                 |
| CPU                    | Same laptop as run 2. 8 logical CPUs in the VM. torch uses 4 threads.        |
| Python and libraries   | Python 3.13.18. Same torch, `sentence-transformers`, `transformers` as run 2 |
| Free RAM on the host   | 0.35 to 1.0 GB during the run. The VM used 1.6 to 2.0 GB of host memory.     |
| Command                | `run_all.py --warm-only --tag container` (3 new processes, then throughput)  |

Raw results: `spikes/sl-02-embeddings/results/results-container.json` and `results/container-memory-02b.json`.

| Run                                           | Import (s) | Model load (s) | First encode (s) | Import to first vector (s) | Process wall (s) | Resident memory after load (MB) |
| --------------------------------------------- | ---------: | -------------: | ---------------: | -------------------------: | ---------------: | ------------------------------: |
| Host run 2, warm (median), Windows            |       10.3 |            4.4 |             0.13 |                       14.6 |             15.9 |                           1,780 |
| **Container, warm (median of 3)**             |    **6.3** |        **4.8** |         **0.47** |                   **13.0** |         **14.3** |                       **1,127** |
| Container, warm (range)                       |    5.7–7.7 |        3.1–8.9 |        0.21–0.69 |                   9.1–15.9 |        10.6–17.9 |                     1,125–1,127 |
| Container, cold (VM page cache dropped first) |       13.2 |            4.6 |             0.14 |                       17.9 |                – |                           1,128 |

Observations:

1. The import is faster in the container (6.3 s against 10.3 s). This agrees with the Defender cost in section 4.1.
2. From process start to the first vector: about 13 s warm and 18 s cold. The container start itself adds less than 1 s (not measured separately).
3. The first sample came right after the image build, so it is not fully cold. The cold row drops the page cache of the VM before a new container.
4. The resident memory after the load is 1.13 GB on Linux, not 1.78 GB as on Windows.

### 7.2 Throughput and query latency

Same 48 chunks as run 2 (16 EN, 16 PT-BR, 16 ES). Median of 3 runs. Unit: chunks per second.

| Chunk input (mean tokens) | Host run 2: batch 1 / 8 / 32 | Container: batch 1 / 8 / 32 | Container range (s per 48 chunks) |
| ------------------------- | ---------------------------: | --------------------------: | --------------------------------: |
| 310 (292–326)             |           2.89 / 2.80 / 2.41 |      **1.97 / 2.03 / 1.94** |                         22.6–30.4 |
| 489 (455–510)             |           1.39 / 1.25 / 1.42 |      **1.12 / 1.17 / 1.03** |                         40.6–50.0 |

| Query (`query: ` prefix) | Host run 2 median (ms) | Container median (ms) |
| ------------------------ | ---------------------: | --------------------: |
| EN                       |                   78.3 |                  86.9 |
| PT-BR                    |                   79.9 |                  88.3 |
| ES                       |                   79.4 |                  86.2 |

Observations:

1. The container is 15 to 30% slower for chunks and about 10% slower for queries.
2. Probable causes: the WSL2 VM, and the low free host RAM during the run (the VM memory is host memory). Not verified. A native Linux server can give different numbers.
3. A larger batch size again gives no gain. Batch size 32 was the slowest at about 490 tokens.
4. The resident memory after the throughput run was 1,537 MB. `docker stats` showed 1.74 to 1.86 GiB for the container (this includes the page cache) and about 400% CPU.

### 7.3 Memory limit

The test sets `--memory` and `--memory-swap` to the same value (no swap). `memtest.py` loads the model and encodes 32 chunks of about 489 tokens in one call.

| Container limit | Load only | Encode, batch 32                  | Encode, batch 8                   |
| --------------- | --------- | --------------------------------- | --------------------------------- |
| 1 GB            | OK        | **OOM kill** (exit 137)           | OK, peak resident memory 1,406 MB |
| 1.5 GB          | OK        | OK, peak resident memory 1,702 MB | Not tested                        |
| None (3.71 GiB) | OK        | OK (section 7.2)                  | OK (section 7.2)                  |

The resident memory includes the memory-mapped model file. The kernel can free these pages, so a peak above the limit does not always cause a kill.

Proposals:

1. Use embedding batch size 8 as the default. It needs less memory and the throughput is the same.
2. If `deploy/compose.yaml` sets a memory limit for `ai`, use 1.5 GB or more. The service also runs FastAPI and LangGraph. 2 GB gives a margin (not measured).
3. On an 8 GB laptop, the Docker VM has 3.71 GiB for Postgres, `ai` and the other services.

## 8. Open items

### For 02a

1. Done. Run 2 on an idle host gives the numbers in section 4.
2. Done in 02b: section 7 gives the Linux container numbers.

### For 02b (Docker image size)

1. Done. Section 6.1 gives the image sizes and the increase.
2. Done. Section 6.2 gives the delivery recommendation. The maintainer confirms it.
3. Done. Section 7 gives the container load, throughput and memory numbers.
4. For the M-1 implementer: fix the `models` volume permission (section 6.3).
5. Not tested: if `sentencepiece.bpe.model` (5 MB) is necessary when `tokenizer.json` is present.

### For 02c (seed-time estimate and model decision)

1. Done. Section 9 gives the chunk count, the seed estimate, the seed process and the model decision.
2. Not measured: the throughput for short inputs (about 150 tokens). The estimate uses the 02b rates for longer inputs, so it is conservative.
3. Not measured: the database writes. Section 9.2 uses an allowance of 2 to 5 s.

## 9. Seed time (02c)

### 9.1 Chunk count of the demo corpus

The SL-31 seed does not exist yet. The spike uses 20 assets from the SL-03 corpus in `evals/retrieval/corpus/` as a substitute.

Method:

1. Select 20 assets: 11 documents, 3 prompts, 3 skills and 3 agents. Languages: 11 EN, 5 PT-BR and 4 ES assets. The documents are short, middle and long files of each language. `count_chunks.py` lists the selection.
2. Apply the chunker rules of `RAG_SPEC.md` section 3 with the default limits: 400 to 600 tokens, 15% overlap, code blocks and tables whole up to 1,200 tokens, and a merge of a final piece under 100 tokens.
3. Apply the special rules of `RAG_SPEC.md` section 3.3 for prompts, skills and agents.
4. Count the tokens with the e5 tokenizer. The script loads only `tokenizer.json`: no model, no torch.
5. Count the model input like 02a and 02b: `passage: ` prefix, contextual header (section 3.2), chunk text and the special tokens.
6. Do the same for the full corpus (53 assets) as a comparison.

Script: `spikes/sl-02-embeddings/count_chunks.py`. Run it from the repository root with `uv run spikes/sl-02-embeddings/count_chunks.py --out <file>`.
Raw output: `spikes/sl-02-embeddings/results/chunks-02c.json`.

The chunker in the script is a simplification. The real chunker (M-1 backlog) can give a slightly different count.

| Item                                | 20 selected assets | Full SL-03 corpus (53 assets) |
| ----------------------------------- | -----------------: | ----------------------------: |
| Chunks                              |            **134** |                           437 |
| Chunks for each asset               |                6.7 |                           8.2 |
| Model input tokens, mean            |            **153** |                           141 |
| Model input tokens, median          |                133 |                           123 |
| Model input tokens, 90th percentile |                250 |                           238 |
| Model input tokens, maximum         |                452 |                           452 |
| Inputs longer than 512 tokens       |                  0 |                             0 |
| Model input tokens, total           |             20,451 |                        61,766 |
| Chunk text tokens, mean (no header) |                124 |                           113 |

| Asset type | Assets | Chunks |
| ---------- | -----: | -----: |
| document   |     11 |     99 |
| skill      |      3 |     20 |
| agent      |      3 |      9 |
| prompt     |      3 |      6 |

Observations:

1. The corpus has many short sections. Most sections are one chunk, far below the 600-token limit.
2. The 02b plan expected 40 to 120 chunks. The real count is higher, but the chunks are 2 to 3 times shorter than the 02a and 02b test inputs.
3. No section is longer than 450 tokens. A `KINLORE_CHUNK_TARGET_MAX` of 450 (section 5, proposal 3) gives the same 134 chunks. The finding of section 5 stays valid for longer documents.
4. A seed of the full SL-03 corpus (437 chunks) does not fit in 2 minutes (section 9.2). Keep the seed near 20 assets.

### 9.2 Seed-time estimate

Seed time = process start and model load + embedding + database writes.
The numbers are the container numbers of 02b (section 7): start and load 13 to 18 s, throughput 1.0 to 2.0 chunks/s.

The 02b rates are for inputs of 310 and 490 tokens. In tokens, the container embeds 504 to 629 input tokens per second.
A short input costs less than a long input. The token rate gives a realistic estimate. The chunk rate gives an upper bound.

| Estimate                  | Start and load | Embedding of 134 chunks                             | Database writes |    Total |
| ------------------------- | -------------: | --------------------------------------------------- | --------------: | -------: |
| **Low**                   |           13 s | 33 s (20,451 tokens at 629 tokens/s)                |             2 s | **48 s** |
| Realistic high            |           18 s | 41 s (20,451 tokens at 504 tokens/s)                |             5 s |     64 s |
| **High** (conservative)   |           18 s | 67 s (2.0 chunks/s, the rate for 310-token inputs)  |             5 s | **90 s** |
| Worst case (not probable) |           18 s | 134 s (1.0 chunks/s, the rate for 490-token inputs) |             5 s |    157 s |

Result: **48 to 90 s. The seed meets the target of less than 2 minutes** with a margin of 30 s or more.
The worst-case row applies only if all inputs have about 490 tokens. The demo corpus has a mean of 153 tokens and a maximum of 452.

Other cases:

| Case                                            | Estimate                                                               |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| 20 assets, with the first model download (43 s) | 91 to 133 s                                                            |
| Full SL-03 corpus: 437 chunks, 61,766 tokens    | 113 to 146 s with the token rate. About 4 minutes with the chunk rate. |
| One query after the load                        | About 87 ms                                                            |

Limits of the estimate:

1. The spike did not measure the database writes. 134 rows with 768-dimension vectors and an HNSW index are a small load. The allowance is 2 to 5 s.
2. The estimate does not include an LLM injection judge. If the seed calls an LLM for each asset, add that time. The heuristic scan is fast.
3. The numbers come from a WSL2 VM on an 8 GB laptop with low free RAM. A native Linux host is probably faster.

### 9.3 First model download

The first download (1.13 GB, about 43 s on the 02a connection) **does not count** toward the 2-minute target. Reasons:

1. PRD AS4 asks if CPU-only embeddings are fast enough. The download time depends on the network, not on the CPU.
2. The download occurs one time for each installation. The `models` volume keeps the files. SL-32 requires: "The second start does not download it again."
3. Section 6.2 recommends an explicit download step before the seed and before `serve`. It is an install step, like the image pull (510 MB).

With the download, the first start takes 91 to 133 s. On a slow network, it takes more than 2 minutes. Show the download progress in the log, so that the user sees the reason for the wait.

### 9.4 Seed process

The seed runs **as a new process**, not in the running `ai` service:

1. SL-31 defines a command, `kinlore-ai seed`. `apps/ai/src/kinlore_ai/cli.py` already has this subcommand (not implemented yet).
2. SL-32 starts `seed` as a compose service. SL-32 also requires: "Migrations and the seed run before the AI service accepts traffic." So `ai` cannot embed for the seed.

Effect on the estimate:

1. The seed process loads the model itself. The estimate in section 9.2 includes this load (13 to 18 s).
2. After the seed, the `ai` service loads the model again (13 to 18 s more). This time is not part of the seed time. It adds to the time until the stack is ready.
3. Embed in the seed process. Do not send the work to the worker through the outbox. Otherwise a third process loads the model, and the seed cannot report when the index is complete.
4. Use embedding batch size 8 (section 7.3). The seed and `ai` do not run at the same time, so their memory use does not add up.

### 9.5 Model decision

**Keep `intfloat/multilingual-e5-base` as the default model.** ADR-0008 stays valid. No new ADR.

| Check                         | Result                                                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Seed time (PRD AS4)           | 48 to 90 s, less than 2 minutes                                                                                  |
| Query latency                 | About 87 ms in the container. Small compared to the time of an LLM answer.                                       |
| Load time                     | 13 to 18 s, one time for each process start                                                                      |
| Inputs longer than 512 tokens | None in the demo corpus. Section 5 covers longer documents.                                                      |
| Languages                     | EN, PT-BR and ES work. The language has no effect on the speed.                                                  |
| Cost                          | Image +1.44 GB, model files 1.13 GB, 1.1 to 1.5 GB of memory. Acceptable with the volume delivery (section 6.2). |

A smaller model, for example `intfloat/multilingual-e5-small` (384 dimensions), is faster and smaller. The seed target does not need it, and it can reduce the retrieval quality.
The retrieval evaluation on the SL-03 data gives the final quality answer. If the quality is not sufficient, a new ADR can then supersede ADR-0008.

## 10. Open decisions for the maintainer

| #   | Decision                                                                                                                   | Section |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | Count `token_count` with the tokenizer of the active embedding model.                                                      | 5       |
| 2   | Apply the chunk limit to the full model input (prefix, header and text).                                                   | 5       |
| 3   | Set the default `KINLORE_CHUNK_TARGET_MAX` to 450. Then tune it with the retrieval evaluation.                             | 5       |
| 4   | Log a warning when a model input is longer than the model limit.                                                           | 5       |
| 5   | Deliver the model in the `models` volume with an explicit download step. Select the milestone for an image with the model. | 6.2     |
| 6   | Fix the `models` volume permission in `apps/ai/Dockerfile` in the task for the local embedding provider.                   | 6.3     |
| 7   | Use embedding batch size 8 as the default.                                                                                 | 7.3     |
| 8   | If compose sets a memory limit for `ai`, use 1.5 GB or more (2 GB for a margin).                                           | 7.3     |
| 9   | Confirm that the first model download does not count toward the 2-minute seed target.                                      | 9.3     |
| 10  | Confirm that `kinlore-ai seed` embeds in its own process, not through the worker.                                          | 9.4     |
| 11  | Keep the seed near 20 assets. The full SL-03 corpus does not fit in 2 minutes.                                             | 9.1     |
| 12  | Decide if the seed calls the LLM injection judge. This estimate does not include that time.                                | 9.2     |
