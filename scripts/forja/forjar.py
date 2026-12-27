"""Forja as peças: python forjar.py <classe|raca|cabelo|...> [nomes]. Um processo por peça."""
import sys, os, time
from concurrent.futures import ProcessPoolExecutor
from forja import CAST, Kit
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/game/regalia")


def sets():
    import importlib
    book = {}
    for name in ("classes_a", "classes_b", "classes_c", "classes_d", "classes_e", "racas", "cabelos"):
        if not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), name + ".py")):
            continue
        m = importlib.import_module(name)
        for key, fn in vars(m).items():
            if callable(fn) and key in CAST and fn.__module__ == name:
                book["classe-" + key] = (key, fn)
        book.update(getattr(m, "PIECES", {}))
    return book


def run(name):
    try:
        return forge(name)
    except Exception:
        import traceback
        return "FALHOU " + name + "\n" + traceback.format_exc()[-900:]


def forge(name):
    t = time.time()
    base, fn = sets()[name]
    k = Kit(base); fn(k)
    n, f = k.finish(f"{OUT}/{name}.nrg")
    size = os.path.getsize(f"{OUT}/{name}.nrg")
    return f"{name:26} {n:6} vértices {f:6} triângulos {size // 1024:4} KB {time.time() - t:5.1f} s"


if __name__ == "__main__":
    want = [n for n in sets() if not sys.argv[1:] or any(n == a or n.startswith(a + "-") or n == "classe-" + a for a in sys.argv[1:])]
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(run, want):
            print(line, flush=True)
