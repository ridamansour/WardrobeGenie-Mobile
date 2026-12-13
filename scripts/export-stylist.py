#!/usr/bin/env python3
"""
Turn the WardrobeGenie stylist into something a phone can run.

The stylist is the API's set transformer (`OutfitEmbeddingTransformer`): it
reads an outfit as a set of garments — each a 512-d CLIP vector plus its
category — and returns one 128-d unit vector for the whole look. Outfits that
hold together land close to each other; the API was trained on Fashionpedia
looks against copies with one piece swapped for a clashing one.

    python3 scripts/export-stylist.py [path/to/best_stylist.pth]

The checkpoint defaults to the sibling API checkout's
`models/stylist_brain/best_stylist.pth`. Writes:

    assets/models/stylist.onnx    the set transformer, any number of pieces
    assets/models/stylist.json    shapes, the category list, a self-test

The architecture is copied here rather than imported, so the export does not
need the API's environment — only its weights. If the API's model.py changes,
change the class below to match; `load_state_dict(strict=True)` refuses a
checkpoint that no longer fits.

Weights are stored as 8-bit (weight-only, MatMulNBits; the arithmetic stays
fp32), which takes the graph from 39 MB to 14 MB at a cosine of 0.99999 with
PyTorch. It is the same scheme as the embedder; see export-embedder.py for
why not ONNX Runtime's usual dynamic quantisation.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CHECKPOINT = ROOT.parent / "WardrobeGenie-API" / "models" / "stylist_brain" / "best_stylist.pth"

OUT_DIR = ROOT / "assets" / "models"
ONNX_PATH = OUT_DIR / "stylist.onnx"
META_PATH = OUT_DIR / "stylist.json"

EMBED_DIM = 512
PROJECTION_DIM = 128
NUM_CATEGORIES = 50

# The ids the stylist was trained on: the API's Fashionpedia COCO export
# renumbered the 27 whole-garment classes 0–26 in Fashionpedia's own order
# (perception_layer/clothing_detection_rf_detr/dataset_generation.py). That is
# also the order of the detector's first 27 labels and of the app's garment
# types, so a type's index *is* its stylist category. Ids 27–49 exist in the
# embedding table but were never trained.
CATEGORIES = [
    "shirt, blouse", "top, t-shirt, sweatshirt", "sweater", "cardigan", "jacket", "vest",
    "pants", "shorts", "skirt", "coat", "dress", "jumpsuit", "cape", "glasses", "hat",
    "headband, head covering, hair accessory", "tie", "glove", "watch", "belt", "leg warmer",
    "tights, stockings", "sock", "shoe", "bag, wallet", "scarf", "umbrella",
]


def build_model(torch):
    nn = torch.nn
    F = torch.nn.functional

    class OutfitEmbeddingTransformer(nn.Module):
        """Copied from WardrobeGenie-API/src/main/recomendation_engine/model.py."""

        def __init__(self, embed_dim=EMBED_DIM, projection_dim=PROJECTION_DIM,
                     num_categories=NUM_CATEGORIES, num_heads=8, dropout=0.3):
            super().__init__()
            self.category_embed = nn.Embedding(num_categories, embed_dim)
            encoder_layer = nn.TransformerEncoderLayer(
                d_model=embed_dim, nhead=num_heads, dropout=dropout, batch_first=True
            )
            # enable_nested_tensor=False: the nested-tensor fast path has no
            # ONNX form, and with no padding mask it buys nothing anyway.
            self.transformer = nn.TransformerEncoder(encoder_layer, num_layers=3, enable_nested_tensor=False)
            self.projection = nn.Sequential(
                nn.Linear(embed_dim, 256),
                nn.ReLU(),
                nn.Dropout(dropout),
                nn.Linear(256, projection_dim),
            )

        def forward(self, item_vectors, category_ids):
            x = item_vectors + self.category_embed(category_ids)
            x = self.transformer(x)
            outfit_vec = x.mean(dim=1)
            return F.normalize(self.projection(outfit_vec), p=2, dim=1)

    return OutfitEmbeddingTransformer()


def self_test_inputs(torch, pieces: int = 4):
    """
    A fixed outfit the app can rebuild without a file: unit vectors from a
    formula, and four real categories (top, pants, shoe, bag). Mirrored by
    `selfTestOutfit` in src/services/ml/self-test.ts.
    """
    index = torch.arange(EMBED_DIM, dtype=torch.float32)
    rows = []
    for piece in range(pieces):
        row = torch.sin(index * (piece + 1) * 0.01 + piece)
        rows.append(row / row.norm())
    vectors = torch.stack(rows).unsqueeze(0)
    categories = torch.tensor([[1, 6, 23, 24]], dtype=torch.int64)
    return vectors, categories


def main() -> int:
    try:
        import torch
    except ImportError as error:
        print(f"Missing a Python package: {error}", file=sys.stderr)
        print("  pip install torch onnx onnxruntime onnxscript", file=sys.stderr)
        return 1

    checkpoint = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_CHECKPOINT
    if not checkpoint.exists():
        print(f"No stylist checkpoint at {checkpoint}", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    model = build_model(torch)
    state = torch.load(checkpoint, map_location="cpu", weights_only=True)
    model.load_state_dict(state, strict=True)
    model.eval()
    print(f"Loaded {checkpoint.name}: {sum(p.numel() for p in model.parameters()) / 1e6:.1f}M parameters")

    vectors, categories = self_test_inputs(torch)
    with torch.no_grad():
        expected = model(vectors, categories)[0]

    class PhoneStylist(torch.nn.Module):
        """
        Takes category ids as int32 and widens them inside the graph.

        nn.Embedding wants int64, but int64 on the phone means BigInt typed
        arrays through the React Native bridge; int32 is plain and certain.
        """

        def __init__(self, inner):
            super().__init__()
            self.inner = inner

        def forward(self, item_vectors, category_ids):
            return self.inner(item_vectors, category_ids.long())

    phone = PhoneStylist(model).eval()
    categories32 = categories.to(torch.int32)

    # The dynamo exporter, with the piece count declared dynamic. The legacy
    # tracer records nn.MultiheadAttention's head reshape with the example's
    # piece count baked in, so a graph traced on four pieces loads fine and
    # then fails on two — the check below exists because that happened.
    print("Exporting to ONNX …")
    batch = torch.export.Dim("batch", min=1, max=64)
    pieces = torch.export.Dim("pieces", min=1, max=32)
    with torch.no_grad():
        program = torch.onnx.export(
            phone,
            (vectors, categories32),
            input_names=["item_vectors", "category_ids"],
            output_names=["outfit_embedding"],
            dynamic_shapes=({0: batch, 1: pieces}, {0: batch, 1: pieces}),
            opset_version=18,
            dynamo=True,
            external_data=False,
        )
    fp32_path = OUT_DIR / "stylist.fp32.onnx"
    program.save(str(fp32_path), external_data=False)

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

    def run(v, c):
        feeds = {"item_vectors": v.numpy(), "category_ids": c.to(torch.int32).numpy()}
        return torch.from_numpy(session.run(None, feeds)[0])

    got = run(vectors, categories)[0]
    cosine = float(torch.dot(got, expected))
    print(f"  ONNX vs PyTorch on the self-test outfit: cosine {cosine:.6f}")

    # The piece count is dynamic in the graph; prove it is in practice too,
    # since an export can trace a fixed shape into a reshape and still load.
    for pieces in (1, 2, 3, 6):
        v = torch.nn.functional.normalize(torch.randn(1, pieces, EMBED_DIM), dim=-1)
        c = torch.randint(0, len(CATEGORIES), (1, pieces))
        with torch.no_grad():
            reference = model(v, c)[0]
        agreement = float(torch.dot(run(v, c)[0], reference))
        print(f"  {pieces} pieces: cosine {agreement:.6f}")
        if agreement < 0.9999:
            print("  the graph does not generalise across piece counts", file=sys.stderr)
            return 1

    size_mb = ONNX_PATH.stat().st_size / 1e6

    meta = {
        "_comment": (
            "Written by scripts/export-stylist.py. Do not edit by hand: the "
            "categories and self-test must match the weights beside it."
        ),
        "source": "WardrobeGenie-API models/stylist_brain/best_stylist.pth",
        "embedDim": EMBED_DIM,
        "projectionDim": PROJECTION_DIM,
        "categories": CATEGORIES,
        "selfTest": {
            "input": "piece p: sin(i * (p + 1) * 0.01 + p) over i = 0..511, unit length; categories [1, 6, 23, 24]",
            "categories": categories[0].tolist(),
            "expected": [round(v, 6) for v in expected.tolist()],
            "exportCosine": round(cosine, 6),
        },
    }
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")

    print(f"\nWrote {ONNX_PATH.name} ({size_mb:.1f} MB) and {META_PATH.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
