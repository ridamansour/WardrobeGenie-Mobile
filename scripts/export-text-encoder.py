#!/usr/bin/env python3
"""
Turn CLIP's text tower into something a phone can run.

The text tower of `openai/clip-vit-base-patch32` puts a typed query — "red
dress for a summer wedding" — in the same 512-d space as the garment vectors
from export-embedder.py, so a cosine between the two says how well a piece
answers the query. That is the relevance half of the API's outfit score; on
the server it came from a distilled query encoder, here from CLIP itself.

    python3 scripts/export-text-encoder.py

Writes, next to each other:

    assets/models/clip-text.onnx        8-bit text encoder, output L2-normalised
    assets/models/clip-text.json        shapes, special tokens, a self-test
    assets/models/clip-tokenizer.json   CLIP's BPE merges, for the tokenizer

The tokenizer is ported to TypeScript (src/services/text/tokenizer.ts). It
needs only the merge list: CLIP's vocabulary is the 256 byte symbols, the same
256 with an end-of-word mark, one entry per merge in order, then the two
special tokens — so ids are derived, and no 860 KB vocab.json ships.

The self-test carries a query, its token ids and its embedding, so the phone
can check its tokenizer and its graph separately.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

MODEL_ID = "openai/clip-vit-base-patch32"
CONTEXT_LENGTH = 77
EMBED_DIM = 512
SELF_TEST_QUERY = "A navy linen blazer for a summer wedding, isn't it?"

OUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "models"
ONNX_PATH = OUT_DIR / "clip-text.onnx"
META_PATH = OUT_DIR / "clip-text.json"
TOKENIZER_PATH = OUT_DIR / "clip-tokenizer.json"


def main() -> int:
    try:
        import torch
        import torch.nn.functional as F
        from transformers import CLIPTextModelWithProjection, CLIPTokenizerFast
    except ImportError as error:
        print(f"Missing a Python package: {error}", file=sys.stderr)
        print("  pip install torch transformers onnx onnxruntime onnxscript", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Fetching {MODEL_ID} …")
    tower = CLIPTextModelWithProjection.from_pretrained(MODEL_ID).eval()
    tokenizer = CLIPTokenizerFast.from_pretrained(MODEL_ID)
    print(f"  {sum(p.numel() for p in tower.parameters()) / 1e6:.1f}M parameters")

    class Encoder(torch.nn.Module):
        """
        token ids (int32, unpadded) → unit-length 512-d vector.

        int32 in, widened inside the graph, so the phone sends a plain
        Int32Array rather than BigInt64. Unpadded: the phone runs one query
        at its own length, so no attention mask is needed — CLIP's causal
        mask is built in, and it pools at the end-of-text token.
        """

        def __init__(self, inner):
            super().__init__()
            self.inner = inner

        def forward(self, input_ids):
            embeds = self.inner(input_ids=input_ids.long()).text_embeds
            return F.normalize(embeds, p=2, dim=1)

    # The reference answers come from the untouched fp32 model, before the
    # token table is swapped, so every check below includes that swap's error.
    reference_model = Encoder(CLIPTextModelWithProjection.from_pretrained(MODEL_ID).eval()).eval()
    ids = tokenizer(SELF_TEST_QUERY)["input_ids"]
    test_ids = torch.tensor([ids], dtype=torch.int32)
    with torch.no_grad():
        expected = reference_model(test_ids)[0]

    class Int8Embedding(torch.nn.Module):
        """
        The token table as int8 rows with one scale each.

        It is 49,408 × 512 — 101 MB of the graph in fp32 — and it is a lookup
        (Gather), not a MatMul, so the weight quantiser below leaves it alone.
        Per-row int8 gathers one row and rescales it; the error is under one
        part in 250 of the row's largest value.
        """

        def __init__(self, weight):
            super().__init__()
            scale = weight.abs().amax(dim=1, keepdim=True).clamp_min(1e-12) / 127
            self.register_buffer("rows", torch.round(weight / scale).to(torch.int8))
            self.register_buffer("scale", scale)

        def forward(self, input_ids):
            return self.rows[input_ids].float() * self.scale[input_ids]

    embeddings = tower.text_model.embeddings
    embeddings.token_embedding = Int8Embedding(embeddings.token_embedding.weight.data)

    encoder = Encoder(tower).eval()


    fp32_path = OUT_DIR / "clip-text.fp32.onnx"
    print("Exporting to ONNX …")
    # dynamo, with the sequence length dynamic: the legacy tracer bakes the
    # example's length into the attention reshapes (see export-stylist.py).
    with torch.no_grad():
        program = torch.onnx.export(
            encoder,
            (test_ids,),
            input_names=["input_ids"],
            output_names=["text_embeds"],
            dynamic_shapes=({1: torch.export.Dim("tokens", min=2, max=CONTEXT_LENGTH)},),
            opset_version=18,
            dynamo=True,
            external_data=False,
        )
    program.save(str(fp32_path), external_data=False)

    # Weight-only 8-bit, as for the image tower; see export-embedder.py.
    print("Quantising weights to 8 bits …")
    import onnx
    from onnxruntime.quantization.matmul_nbits_quantizer import (
        DefaultWeightOnlyQuantConfig,
        MatMulNBitsQuantizer,
    )

    config = DefaultWeightOnlyQuantConfig(block_size=32, is_symmetric=True, bits=8)
    quantiser = MatMulNBitsQuantizer(
        onnx.load(str(fp32_path)), bits=8, block_size=32, is_symmetric=True, algo_config=config
    )
    quantiser.process()
    quantiser.model.save_model_to_file(str(ONNX_PATH), use_external_data_format=False)
    fp32_path.unlink()

    import onnxruntime as ort

    session = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])

    def run(token_ids):
        feeds = {"input_ids": torch.tensor([token_ids], dtype=torch.int32).numpy()}
        return torch.from_numpy(session.run(None, feeds)[0])[0]

    cosine = float(torch.dot(run(ids), expected))
    print(f"  8-bit vs PyTorch on the self-test query: cosine {cosine:.4f}")

    # Different lengths, so a baked-in sequence length cannot hide.
    worst = 1.0
    for query in ["shoes", "black waterproof dress", "something warm and smart for a job interview in winter"]:
        query_ids = tokenizer(query)["input_ids"]
        with torch.no_grad():
            reference = reference_model(torch.tensor([query_ids], dtype=torch.int32))[0]
        worst = min(worst, float(torch.dot(run(query_ids), reference)))
    print(f"  three other lengths: worst cosine {worst:.4f}")
    if worst < 0.999:
        print("  the graph does not hold up across query lengths", file=sys.stderr)
        return 1

    # The merges, in rank order, for the TypeScript tokenizer.
    backend = json.loads(tokenizer.backend_tokenizer.to_str())
    merges = backend["model"]["merges"]
    merges = [m if isinstance(m, str) else " ".join(m) for m in merges]
    TOKENIZER_PATH.write_text(
        json.dumps(
            {
                "_comment": "Written by scripts/export-text-encoder.py: CLIP's BPE merges in rank order.",
                "merges": merges,
            },
            separators=(",", ":"),
        )
        + "\n"
    )

    meta = {
        "_comment": (
            "Written by scripts/export-text-encoder.py. Do not edit by hand: the "
            "special tokens and self-test must match the weights beside it."
        ),
        "modelId": MODEL_ID,
        "license": "MIT",
        "contextLength": CONTEXT_LENGTH,
        "embedDim": EMBED_DIM,
        "startToken": tokenizer.bos_token_id,
        "endToken": tokenizer.eos_token_id,
        "vocabSize": tokenizer.vocab_size,
        "selfTest": {
            "query": SELF_TEST_QUERY,
            "ids": ids,
            "expected": [round(v, 6) for v in expected.tolist()],
            "exportCosine": round(cosine, 6),
        },
    }
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")

    size_mb = ONNX_PATH.stat().st_size / 1e6
    print(f"\nWrote {ONNX_PATH.name} ({size_mb:.1f} MB), {META_PATH.name}, {TOKENIZER_PATH.name} ({len(merges)} merges)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
