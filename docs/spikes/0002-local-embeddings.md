# Spike 0002: local embedding model on CPU

Status: **draft** (subtask 02a of SL-02). Subtasks 02b and 02c finish this note.

| Item        | Value                                                                    |
| ----------- | ------------------------------------------------------------------------ |
| Spike       | SL-02, plan `docs/plans/2026-12-11-m-1-day-1.md`                         |
| Question    | Is `intfloat/multilingual-e5-base` on CPU fast enough for M-1 (PRD AS4)? |
| Timebox     | 3 hours for SL-02. Subtask 02a: 1 hour.                                  |
| Spike code  | `spikes/sl-02-embeddings/` (throwaway, not production code)              |
| Raw results | `spikes/sl-02-embeddings/results/`                                       |

## 1. Summary of 02a

1. The model loads and embeds on CPU with `sentence-transformers` 6.3 and CPU-only torch 2.15. It gives 768 dimensions. `max_seq_length` is 512.
2. Run 2 (idle laptop) is the reference: about 16 s from process start to the first vector, of which 4.4 s is the model load.
3. Throughput: about 2.9 chunks per second for inputs of about 310 tokens, and about 1.4 chunks per second for inputs of about 490 tokens.
4. A larger batch size gives no gain on this CPU. Batch sizes 1, 8 and 32 are within the run-to-run variation.
5. One query (`query: ` prefix, 16 to 17 tokens) takes about 80 ms in all three languages.
6. These numbers come from Windows on an 8 GB laptop. The Linux container measurement follows in subtask 02b.
7. **Finding:** the chunking limits in `RAG_SPEC.md` section 3 allow model inputs longer than 512 tokens. The model then truncates the text without a warning. See section 5.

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
3. The import takes longer than the model load in both runs. Probable cause: Defender scans the many `.pyd` and `.py` files of torch. A Linux container does not have the Defender cost. Subtask 02b measures the load in the container.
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

## 6. Open items

### For 02a

1. Done. Run 2 on an idle host gives the numbers in section 4.
2. Optional: run the same script in the Linux container of 02b. Those numbers are nearer to the demo setup.

### For 02b (Docker image size)

1. Build the `apps/ai` image two times: without the `local` extra, and with the `local` extra plus the model files.
2. Record the size of each image and the increase. Expected parts: CPU torch for Linux, `sentence-transformers` with `transformers`, and about 1.13 GB of model files.
3. Decide where the model files go: in the image (offline start, larger image) or in a volume that the first start fills (smaller image, network on the first start).
4. Download only the files that `sentence-transformers` needs: `model.safetensors`, `sentencepiece.bpe.model`, `tokenizer.json`, the `*config.json` files, `modules.json` and `1_Pooling/config.json`. The model repository on the Hub also has other weight files that the image does not need.
5. Measure the model load time and the throughput inside the container (`bench.py load` and `bench.py throughput`). Compare them with run 2.
6. Record the container memory limit. The process needs about 1.8 GB after the load. A Docker Desktop VM with a small memory limit can kill it.

### For 02c (seed-time estimate and model decision)

1. Count the chunks of the demo corpus and their mean input length. Expected: about 20 assets and 2 to 6 chunks for each asset, so 40 to 120 chunks.
2. Seed time = process start + model load + (chunks ÷ chunks per second) + database writes. Target: less than 2 minutes (PRD AS4).
3. First estimate with run 2 numbers. Start and load: about 16 s. Embedding:

   | Chunks | Inputs of about 310 tokens (2.4–2.9 chunks/s) | Inputs of about 490 tokens (1.25–1.4 chunks/s) |
   | -----: | --------------------------------------------: | ---------------------------------------------: |
   |     40 |                                       14–17 s |                                        28–32 s |
   |    120 |                                       42–50 s |                                        85–96 s |

   The worst case (120 long chunks) gives about 101 to 112 s before the database writes. The margin to 2 minutes is small. A short corpus or the Linux container can give more margin.
4. Batch size does not help on this CPU. Do not expect a faster seed from a larger embedding batch size (the batch size setting in `RAG_SPEC.md` section 2) alone.
5. State if the seed runs in the running `apps/ai` service (model already loaded) or in a new process.
6. Confirm or replace the default model (SL-02 acceptance criterion 2). A replacement needs a new ADR that supersedes ADR-0008. The run 2 numbers do not require a replacement if the corpus stays near 40 to 120 chunks.
7. Get a decision from the maintainer on the proposals in section 5.
