import json
import resource
import time

from sentence_transformers import SentenceTransformer

import bench

m = SentenceTransformer(bench.MODEL, device="cpu")
chunks = bench.build_chunks(m.tokenizer, 512, 11)[:32]
t0 = time.perf_counter()
m.encode([c["text"] for c in chunks], batch_size=int(__import__("sys").argv[1]), normalize_embeddings=True)
print(json.dumps({
    "encode_32x489_s": round(time.perf_counter() - t0, 2),
    "rss_mb": bench.rss_mb(),
    "peak_rss_mb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024, 1),
}))
