"""Build the offline photo ID model for Tree & Wood ID.

Downloads BioCLIP (Imageomics, MIT licence) from Hugging Face, and writes:
  out/wood-id/wood-id-<name>.onnx   the picture half, int8, for the app to download once
  src/identify/model/labels.json    what each Library wood "looks like" to the model (the text half, worked out here)
and prints the name, size and SHA-256 to put in src/identify/model/info.ts.

  pip install open_clip_torch torch onnx onnxruntime pillow
  python scripts/build-wood-id-model.py

The species list comes from src/identify/scientific.ts and the common names from src/library/species.ts, so run it
again whenever a wood is added. It checks the int8 file against the full model before writing anything.
"""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import open_clip
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic

ROOT = Path(__file__).resolve().parent.parent
NAME = 'bioclip-b16-int8-v1'
HUB = 'hf-hub:imageomics/bioclip'
OUT = ROOT / 'out' / 'wood-id'


def library():
    """(id, common name, [taxon names]) for every Library wood, read from the app's own source."""
    sci = (ROOT / 'src/identify/scientific.ts').read_text()
    genus = dict(re.findall(r"^  (\w+): `([^`]+)`", sci, re.M))
    consts = {'PLANT': 'Plantae Tracheophyta'}
    consts['DICOT'] = f"{consts['PLANT']} Magnoliopsida"
    consts['CONIFER'] = f"{consts['PLANT']} Pinopsida Pinales"
    expand = lambda s: re.sub(r"\$\{(\w+)\}", lambda m: consts[m.group(1)], s)
    names = dict(re.findall(r"^  S\('([a-z-]+)', '([^']+)'", (ROOT / 'src/library/species.ts').read_text(), re.M))
    block = sci[sci.index('export const SCIENTIFIC'):]
    out = []
    for wid, lst in re.findall(r"^  '?([a-z-]+)'?: \[([^\]]+)\]", block, re.M):
        species = re.findall(r"'([^']+)'", lst)
        out.append((wid, re.sub(r'\s*\(.*\)', '', names[wid]).lower(), [f"{expand(genus[s.split()[0]])} {s}" for s in species]))
    missing = set(names) - {w for w, _, _ in out}
    if missing:
        sys.exit(f'No scientific name for: {sorted(missing)}')
    return out


class Visual(torch.nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, pixel_values):
        return self.model.encode_image(pixel_values)


def main():
    model, _, preprocess = open_clip.create_model_and_transforms(HUB)
    tokenizer = open_clip.get_tokenizer(HUB)
    model.eval()
    OUT.mkdir(parents=True, exist_ok=True)

    # The text half: one vector per wood, from its taxonomy with and without its common name.
    woods = {}
    with torch.no_grad():
        for wid, common, taxa in library():
            prompts = [f'a photo of {t}.' for t in taxa] + [f'a photo of {t} with common name {common}.' for t in taxa]
            v = model.encode_text(tokenizer(prompts))
            v = torch.nn.functional.normalize(v, dim=-1).mean(0)
            v = torch.nn.functional.normalize(v, dim=0).numpy().astype('<f4')
            woods[wid] = base64.b64encode(v.tobytes()).decode()
        scale = float(model.logit_scale.exp())

    # The picture half, as ONNX, then int8.
    full = OUT / 'visual-fp32.onnx'
    torch.onnx.export(Visual(model), torch.randn(1, 3, 224, 224), str(full), input_names=['pixel_values'],
                      output_names=['image_embeds'], opset_version=17, dynamo=False)
    small = OUT / f'wood-id-{NAME}.onnx'
    quantize_dynamic(str(full), str(small), weight_type=QuantType.QInt8)
    onnx.checker.check_model(str(small))

    # Check: the int8 file should point the same way as the full model for real-looking input.
    rng = np.random.default_rng(0)
    x = rng.standard_normal((1, 3, 224, 224)).astype(np.float32)
    with torch.no_grad():
        ref = model.encode_image(torch.from_numpy(x)).numpy()[0]
    got = ort.InferenceSession(str(small)).run(None, {'pixel_values': x})[0][0]
    cos = float(ref @ got / np.linalg.norm(ref) / np.linalg.norm(got))
    print(f'int8 vs full model: cosine {cos:.4f}')
    if cos < 0.97:
        sys.exit('The int8 model drifted too far from the full one.')

    dim = len(np.frombuffer(base64.b64decode(next(iter(woods.values()))), '<f4'))
    (ROOT / 'src/identify/model/labels.json').write_text(json.dumps({'model': NAME, 'dim': dim, 'scale': scale, 'woods': woods}))
    data = small.read_bytes()
    print(json.dumps({'name': NAME, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'file': str(small)}, indent=2))


if __name__ == '__main__':
    main()
