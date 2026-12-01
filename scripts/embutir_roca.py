#!/usr/bin/env python3
"""Atualiza as séries embutidas (fallback offline) do Painel Roça Sustentável
a partir de portal/dados/roca-data.json.

Uso: python scripts/embutir_roca.py
"""
import json
import os
import re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DADOS = os.path.join(RAIZ, 'portal', 'dados', 'roca-data.json')
HTML = os.path.join(RAIZ, 'portal', 'cite-ma', 'paineis', 'roca-sustentavel.html')
SERIES = ['CEASA', 'FPROD', 'FATAC', 'FVAR', 'FVARN', 'RAIZ', 'MILHO', 'FEIJAO', 'ARROZ', 'ESPIGA', 'ESPIGA_SUSP']

with open(DADOS, encoding='utf-8') as f:
    j = json.load(f)
with open(HTML, encoding='utf-8') as f:
    s = f.read()
n = 0
for k in SERIES:
    serie = j.get('series', {}).get(k)
    if not serie:
        continue
    lit = '[' + ','.join('{p:"%s",v:%s}' % (d['p'], json.dumps(d['v'])) for d in serie) + ']'
    s, c = re.subn(r'^const %s=\[[^\n]*?\];' % k, lambda m: 'const %s=%s;' % (k, lit), s, count=1, flags=re.M)
    n += c
if j.get('ipca'):
    lit = '{' + ','.join("'%s':%s" % (p, v) for p, v in sorted(j['ipca'].items())) + '}'
    s, c = re.subn(r'^const IPCA=\{[^\n]*?\};', lambda m: 'const IPCA=%s;' % lit, s, count=1, flags=re.M)
    n += c
with open(HTML, 'w', encoding='utf-8') as f:
    f.write(s)
print(f'{n} séries embutidas atualizadas em {HTML}')
