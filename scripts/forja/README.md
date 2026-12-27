# Forja

Modela em Blender (módulo `bpy` do Python) as peças que o herói veste por cima do corpo.

```sh
python -m venv /tmp/bl && /tmp/bl/bin/pip install bpy numpy scipy scikit-image
node scripts/forja/medidas.mjs /tmp/bl/ref        # corpos e crânios de referência
cd scripts/forja
FORJA_REF=/tmp/bl/ref /tmp/bl/bin/python forjar.py            # tudo
FORJA_REF=/tmp/bl/ref /tmp/bl/bin/python forjar.py samurai    # uma classe
FORJA_REF=/tmp/bl/ref /tmp/bl/bin/python forjar.py raca cabelo
```

`forja.py` tem as ferramentas; `classes_*.py`, `racas.py` e `cabelos.py`, os modelos. A saída vai para `src/game/regalia/*.nrg`, lida por `src/game/regalia.ts`. `cranios.py` refaz a tabela que assenta o mesmo cabelo em qualquer cabeça.
