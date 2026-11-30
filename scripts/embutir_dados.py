#!/usr/bin/env python3
"""Embute uma cópia do JSON de dados no HTML do painel (fallback offline).

Uso: python scripts/embutir_dados.py portal/dados/babacu-data.json portal/paineis/babacu-quebradeiras.html
O conteúdo de <script type="application/json" id="dados-embutidos"> é substituído.
"""
import json
import re
import sys

dados, html = sys.argv[1], sys.argv[2]
with open(dados, encoding='utf-8') as f:
    j = json.load(f)
txt = json.dumps(j, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
with open(html, encoding='utf-8') as f:
    s = f.read()
padrao = re.compile(r'(<script type="application/json" id="dados-embutidos">)[\s\S]*?(</script>)')
if not padrao.search(s):
    sys.exit('marcador dados-embutidos não encontrado em ' + html)
s = padrao.sub(lambda m: m.group(1) + txt + m.group(2), s, count=1)
with open(html, 'w', encoding='utf-8') as f:
    f.write(s)
print(f'embutido {dados} em {html} ({len(txt) // 1024} KB)')
