#!/usr/bin/env python3
"""
Turn CLIP's image tower into something a phone can run.

The WardrobeGenie API describes each garment with a 512-number vector. On the
server that vector came from a MobileNet student distilled from
`openai/clip-vit-base-patch32`; on the phone we skip the distillation and run
the teacher itself. That is the same embedding space the stylist was trained
to read (the student was fitted to it by MSE), with none of the student's
approximation error.

    python3 scripts/export-embedder.py

Writes, next to each other:

    assets/models/clip-vision.onnx    8-bit image encoder, output L2-normalised
    assets/models/clip-vision.json    input size, normalisation, a self-test

Only the vision tower is exported. The text tower would let a typed query be
compared with garments, but nothing in the app asks for that yet, and it would
need CLIP's BPE tokenizer ported to TypeScript.

The JSON carries a self-test: a fixed input tensor's expected embedding,
computed here in PyTorch. The app runs the same input through the ONNX graph
on the device and reports the cosine between the two, which is how "it works
on Android" becomes a number rather than an impression.
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

MODEL_ID = "openai/clip-vit-base-patch32"
INPUT_SIZE = 224
EMBED_DIM = 512

OUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "models"
ONNX_PATH = OUT_DIR / "clip-vision.onnx"
META_PATH = OUT_DIR / "clip-vision.json"


def self_test_input(torch):
    """
    A deterministic, image-like input the app can rebuild without a file.

    Smooth gradients rather than noise: noise is far from anything CLIP saw,
    and a quantised graph can disagree with fp32 on it more than it ever would
    on a photograph. Built from a formula so TypeScript reproduces it exactly
    (see `selfTestPixels` in src/services/ml/self-test.ts).
    """
    size = INPUT_SIZE
    y = torch.arange(size, dtype=torch.float32).view(size, 1).expand(size, size) / (size - 1)
    x = torch.arange(size, dtype=torch.float32).view(1, size).expand(size, size) / (size - 1)
    r = x
    g = y
    b = (x + y) / 2
    return torch.stack([r, g, b])  # 3 × H × W in 0–1, before normalisation


def main() -> int:
    try:
        import torch
        import torch.nn.functional as F
        from transformers import CLIPImageProcessor, CLIPVisionModelWithProjection
    except ImportError as error:
        print(f"Missing a Python package: {error}", file=sys.stderr)
        print("  pip install torch transformers onnx onnxruntime onnxscript", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Fetching {MODEL_ID} …")
    tower = CLIPVisionModelWithProjection.from_pretrained(MODEL_ID).eval()
    processor = CLIPImageProcessor.from_pretrained(MODEL_ID)
    print(f"  {sum(p.numel() for p in tower.parameters()) / 1e6:.1f}M parameters")

    class Encoder(torch.nn.Module):
        """image → unit-length 512-d vector, as TeacherEncoder does in the API."""

        def __init__(self, inner):
            super().__init__()
            self.inner = inner

        def forward(self, pixel_values):
            return F.normalize(self.inner(pixel_values=pixel_values).image_embeds, p=2, dim=1)

    encoder = Encoder(tower).eval()

    mean = torch.tensor(processor.image_mean).view(3, 1, 1)
    std = torch.tensor(processor.image_std).view(3, 1, 1)
    test_pixels = self_test_input(torch)
    test_input = ((test_pixels - mean) / std).unsqueeze(0)

    with torch.no_grad():
        expected = encoder(test_input)[0]

    fp32_path = OUT_DIR / "clip-vision.fp32.onnx"
    print(f"Exporting to ONNX at {INPUT_SIZE}×{INPUT_SIZE} …")
    # Batch is dynamic, so every garment in one photo is embedded in a single
    # run. The dynamo exporter, because the legacy tracer bakes the example's
    # batch size into the attention reshapes (it did exactly that to the
    # stylist), and the batched check below would catch it if it came back.
    with torch.no_grad():
        program = torch.onnx.export(
            encoder,
            (test_input,),
            input_names=["pixel_values"],
            output_names=["image_embeds"],
            dynamic_shapes=({0: torch.export.Dim("batch", min=1, max=32)},),
            opset_version=18,
            dynamo=True,
            external_data=False,
        )
    program.save(str(fp32_path), external_data=False)

    # Weight-only 8-bit (MatMulNBits): the weights are stored as int8 in
    # blocks of 32, each with its own scale, and the arithmetic stays fp32.
    #
    # Not ONNX Runtime's usual quantize_dynamic, which was tried first: it
    # also quantises *activations*, per tensor, on the fly. On a ViT that cost
    # a cosine of 0.89 against PyTorch, and because the activation scale is
    # taken over the whole batch, the same garment got a different vector
    # depending on what else was in the photo. Weight-only keeps 0.9999 and
    # gives every crop the same answer however it is batched.
    print("Quantising weights to 8 bits …")
    try:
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
    except Exception as error:  # noqa: BLE001 - an fp32 graph is still correct
        print(f"  quantisation failed ({error}); keeping the fp32 graph", file=sys.stderr)
        shutil.copy(str(fp32_path), str(ONNX_PATH))

    # Check the graph the phone will actually run, not the one we hoped for.
    import onnxruntime as ort

    def run(path: Path, batch):
        session = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
        return torch.from_numpy(session.run(None, {"pixel_values": batch.numpy()})[0])

    quantised = run(ONNX_PATH, test_input)[0]
    cosine = float(torch.dot(quantised, expected))
    print(f"  8-bit vs PyTorch on the self-test input: cosine {cosine:.4f}")

    # Three images in one run must give what three single runs give.
    flipped = test_input.flip(-1)
    stacked = run(ONNX_PATH, torch.cat([test_input, flipped, test_input.flip(-2)]))
    batched_agreement = min(
        float(torch.dot(stacked[0], quantised)),
        float(torch.dot(stacked[1], run(ONNX_PATH, flipped)[0])),
    )
    print(f"  batch of 3 vs single runs: cosine {batched_agreement:.6f}")
    if batched_agreement < 0.9999:
        print("  the graph does not generalise across batch sizes", file=sys.stderr)
        return 1

    # And on a real photograph, through the real preprocessor, when one is
    # around: the gradient test is about the graph, this is about garments.
    examples = sorted((Path(__file__).resolve().parents[2] / "WardrobeGenie-API" / "data" / "examples").glob("*.jp*g"))
    photo_cosines = []
    if examples:
        from PIL import Image

        for path in examples[:8]:
            batch = processor(images=Image.open(path).convert("RGB"), return_tensors="pt")["pixel_values"]
            with torch.no_grad():
                reference = encoder(batch)[0]
            photo_cosines.append(float(torch.dot(run(ONNX_PATH, batch)[0], reference)))
        print(
            f"  8-bit vs PyTorch on {len(photo_cosines)} example photos: "
            f"min cosine {min(photo_cosines):.4f}, mean {sum(photo_cosines) / len(photo_cosines):.4f}"
        )

    fp32_path.unlink()
    size_mb = ONNX_PATH.stat().st_size / 1e6

    meta = {
        "_comment": (
            "Written by scripts/export-embedder.py. Do not edit by hand: the "
            "normalisation and self-test must match the weights beside it."
        ),
        "modelId": MODEL_ID,
        "license": "MIT",
        "inputSize": INPUT_SIZE,
        "embedDim": EMBED_DIM,
        # CLIP's own statistics, not ImageNet's. The detector uses ImageNet;
        # feeding CLIP those would quietly shift every vector.
        "mean": processor.image_mean,
        "std": processor.image_std,
        "selfTest": {
            "input": "gradient: r = x, g = y, b = (x + y) / 2, each 0-1 across the image",
            "expected": [round(v, 6) for v in expected.tolist()],
            "exportCosine": round(cosine, 6),
        },
    }
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")

    print(f"\nWrote {ONNX_PATH.name} ({size_mb:.1f} MB) and {META_PATH.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
