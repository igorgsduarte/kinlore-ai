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
2. The load measurements are complete, but the host was overloaded during the run. Use them as an upper limit only.
3. The throughput run did not finish. Claude Code stopped it because the host had almost no free memory. Section 6 gives the command to run it again.
4. **Finding:** the chunking limits in `RAG_SPEC.md` section 3 allow model inputs longer than 512 tokens. The model then truncates the text without a warning. See section 5.

## 2. Method

1. Download the model files into the default Hugging Face cache (`~/.cache/huggingface/hub`). The repository does not contain model files.
2. Set `HF_HUB_OFFLINE=1` for all measurements, so that a load makes no network calls.
3. Measure the load in a new Python process for each sample (`run_all.py`):
   - `import_s`: import `sentence_transformers` and `torch`.
   - `model_load_s`: `SentenceTransformer(MODEL, device="cpu")`.
   - `first_encode_s`: the first `encode()` call of one short query.
   - `process_wall_s`: process start to the first vector, as seen by the parent process.
4. The first sample after the download is the "cold" load. The next 3 samples are "warm" loads. The table gives the median of the warm samples.
5. Measure the throughput in one process (`bench.py throughput`):
   - Build 48 chunks per run, 16 for each language (EN, PT-BR, ES).
   - Each model input has the `passage: ` prefix and the contextual header from `RAG_SPEC.md` section 3.2.
   - Use two chunk lengths: input of at most 340 tokens (mean about 300) and at most 512 tokens (mean about 490). The token count uses the e5 tokenizer and includes the header and the prefix.
   - Encode all 48 chunks with batch sizes 1, 8 and 32. Repeat each run 3 times. Report the median.
   - Measure the query latency: one `query: ` input per call, 20 calls, 3 repeats, median.
6. The sample text is in `samples.py`: a runbook (EN), an onboarding guide (PT-BR) and a prompt style guide (ES).

## 3. Environment

| Item                       | Value                                                                    |
| -------------------------- | ------------------------------------------------------------------------ |
| CPU                        | Intel Core i5-1035G1 (laptop, 1.0 GHz base), 4 physical cores, 8 logical |
| RAM                        | 7.8 GB                                                                   |
| OS                         | Windows 11 Pro 10.0.26300, Microsoft Defender real-time protection on    |
| Python                     | 3.13.17                                                                  |
| torch                      | 2.15.0+cpu                                                               |
| sentence-transformers      | 6.3.0                                                                    |
| transformers / tokenizers  | 5.27.0 / 0.23.3                                                          |
| huggingface-hub            | 2.7.0                                                                    |
| Model files on disk        | 1.13 GB (`model.safetensors` 1,112 MB, FP32; tokenizer 22 MB)            |
| Spike `.venv` (Windows)    | 861 MB, of which torch is 517 MB                                         |
| Download time (model only) | 43 s                                                                     |

**Host load during the run.** The run shared the laptop with other agents of wave 1: the WSL VM of Docker at high CPU use, a `pytest` run and a file search over the full disk.
The CPU use was 100% and the free RAM was about 600 MB.
The results in section 4 are therefore an upper limit, not a typical value.

## 4. Results

### 4.1 Load time (run 1, overloaded host)

| Sample          | Import (s) | Model load (s) | First encode (s) | Import to first vector (s) | Process wall (s) |
| --------------- | ---------: | -------------: | ---------------: | -------------------------: | ---------------: |
| Cold (1 sample) |       68.6 |           38.1 |              1.4 |                      108.1 |            116.9 |
| Warm (median)   |       69.0 |           37.3 |              4.0 |                      106.5 |            117.2 |
| Warm (range)    |  60.2–71.5 |      30.9–37.9 |          2.8–4.4 |                101.9–109.7 |      110.8–117.3 |

Observations:

1. Cold and warm loads are almost the same. Probable cause: the download put the model file in the OS file cache, and host contention controls the time, not the disk.
2. The import takes longer than the model load. Probable cause: Defender scans the many `.pyd` and `.py` files of torch, and the host swaps memory. A Linux container does not have the Defender cost. Subtask 02b measures the load in the container.
3. The resident memory after the load was 660–1,370 MB. Windows trimmed the working set because of memory pressure, so this value is not reliable. Estimate (not measured): about 1.2 GB for the FP32 model plus torch.

### 4.2 Throughput and query latency

Not measured. The run stopped before it wrote a result (see section 1, item 3).

| Chunk input (mean tokens) | Batch 1 (chunks/s) | Batch 8 (chunks/s) | Batch 32 (chunks/s) |
| ------------------------- | -----------------: | -----------------: | ------------------: |
| about 300                 |               open |               open |                open |
| about 490                 |               open |               open |                open |

| Query (`query: ` prefix) | Tokens | Median latency (ms) |
| ------------------------ | -----: | ------------------: |
| EN                       |   open |                open |
| PT-BR                    |   open |                open |
| ES                       |   open |                open |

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

### For 02a (repeat on a quiet host)

1. Stop other heavy work on the host (Docker builds, other agents) and confirm at least 3 GB of free RAM.
2. Run the measurements again:

   ```sh
   cd spikes/sl-02-embeddings
   uv sync
   uv run python run_all.py --warm-only --tag run2
   ```

   The runner now records the host CPU use and the free RAM before each sample.
3. Fill the tables in section 4.2 from `results/results-run2.json`.
4. Optional: run the same script in the Linux container of 02b. Those numbers are nearer to the demo setup.

### For 02b (Docker image size)

1. Build the `apps/ai` image two times: without the `local` extra, and with the `local` extra plus the model files.
2. Record the size of each image and the increase. Expected parts: CPU torch for Linux, `sentence-transformers` with `transformers`, and about 1.13 GB of model files.
3. Decide where the model files go: in the image (offline start, larger image) or in a volume that the first start fills (smaller image, network on the first start).
4. Download only the files that `sentence-transformers` needs: `model.safetensors`, `sentencepiece.bpe.model`, `tokenizer.json`, the `*config.json` files, `modules.json` and `1_Pooling/config.json`. The model repository on the Hub also has other weight files that the image does not need.
5. Measure the model load time inside the container.

### For 02c (seed-time estimate and model decision)

1. Count the chunks of the demo corpus. Expected: about 20 assets and 2 to 6 chunks for each asset, so 40 to 120 chunks.
2. Seed time = process start + model load + (chunks ÷ chunks per second at batch 32) + database writes. Target: less than 2 minutes (PRD AS4).
3. State if the seed runs in the running `apps/ai` service (model already loaded) or in a new process. In run 1 the start and the model load alone took about 107 s on the overloaded laptop.
4. Confirm or replace the default model (SL-02 acceptance criterion 2). A replacement needs a new ADR that supersedes ADR-0008.
5. Get a decision from the maintainer on the proposals in section 5.
