"""Raio de cada crânio, por direção: é com isto que o mesmo cabelo serve em trinta cabeças."""
import base64, sys
import numpy as np
from forja import Body, CAST, PI, TAU
COLS, ROWS = 24, 16
data = []
for cls in CAST:
    f = Body(cls).skull(False)
    a, t = np.meshgrid(np.arange(COLS) / COLS * TAU, np.linspace(0, PI * .85, ROWS))
    c = Body(cls); o = c.rest["head"] + np.array([0, .105 * c.d["headR"], -.005])
    r = np.linalg.norm(f(a, t) - o, axis=-1)
    data.append(base64.b64encode(np.clip(np.round(r * 1000), 1, 255).astype(np.uint8).tobytes()).decode())
rows = "".join('    "%s",\n' % d for d in data)
open(sys.argv[1], "w").write("/** Raio de cada crânio por direção, em milímetros. Gerado por scripts/forja/cranios.py. */\n"
                             "export default {\n  cols: %d,\n  rows: %d,\n  model: %d,\n  data: [\n%s  ],\n};\n" % (COLS, ROWS, list(CAST).index("duelista") + 1, rows))
