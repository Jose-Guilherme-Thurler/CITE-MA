#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Coletor CITE-MA — Painel Babaçu (Índice da Cesta Básica da Quebradeira,
PGPM-Bio e cadeia de valor)
=======================================================================
Atualiza portal/dados/babacu-data.json com os dados mais recentes de:

  1. CONAB · PrecosMensalUF.txt — preço recebido pelo produtor de amêndoa
     (castanha) de babaçu (MA, PA, TO, PI, CE), azeite e óleo de babaçu.
  2. DIEESE · Pesquisa Nacional da Cesta Básica — gasto mensal com a cesta
     em São Luís, Belém, Palmas, Teresina e Fortaleza.
  3. CONAB · PrecoMinimo.txt — preço mínimo da amêndoa de babaçu
     (PGPM-Bio) por UF e vigência, inclusive a próxima já publicada.
  4. BCB/SGS — IPCA (433), salário mínimo (1619) e dólar PTAX médio (3698).
  5. Comexstat (MDIC) — exportações de óleo de babaçu por UF (quando a API
     estiver respondendo; caso contrário, mantém a série anterior).

As séries novas são mescladas sobre a base histórica (babacu-base.json)
e sobre a última publicação: uma fonte fora do ar nunca apaga dados.
Os indicadores (ICBQ, decomposição, convergência, testes de quebra,
hiato da PGPM-Bio, participação na cadeia) são calculados no próprio
painel a partir destas séries, de modo que se atualizam sozinhos.

Uso:
    python coletor/coletor_babacu.py

Sem dependências externas (somente biblioteca padrão).
"""
import csv
import html
import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coletor_conab import abrir_url, decodificar, num_br, periodo, log, HOSTS_FORA  # noqa: E402

BASE = os.path.dirname(os.path.abspath(__file__))
ARQ_BASE = os.path.join(BASE, 'babacu-base.json')
ARQ_SAIDA = os.path.normpath(os.path.join(BASE, '..', 'portal', 'dados', 'babacu-data.json'))

URL_ABERTO = 'https://portaldeinformacoes.conab.gov.br/downloads/arquivos/'
URL_DIEESE = 'https://www.dieese.org.br/cesta/produto'
URL_SGS = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.{s}/dados?formato=json&dataInicial=01/01/2014'
URL_COMEX = 'https://api-comexstat.mdic.gov.br/general'
URL_PEVS = ('https://apisidra.ibge.gov.br/values/t/289/n1/all/n3/21,15,17,22,23/v/144,145/p/all/c193/3439?formato=json')

UFS = ['MA', 'PA', 'TO', 'PI', 'CE']
# capital DIEESE de referência de cada UF (código do sistema de consulta)
DIEESE_CIDADES = {'MA': ('27', 'São Luís'), 'PA': ('13', 'Belém'), 'TO': ('26', 'Palmas'),
                  'PI': ('24', 'Teresina'), 'CE': ('11', 'Fortaleza')}
PRODUTOS = {  # chave → nome do produto no arquivo da CONAB
    'amendoa': 'CASTANHA DE BABACU',
    'azeite': 'AZEITE DE BABACU',
    'oleo': 'OLEO DE BABACU',
}
# NCM 1513.21.20 (óleo de babaçu em bruto) e 1513.29.20 (refinado)
NCM_OLEO = ['15132120', '15132920']


def _linhas(nome):
    log('baixando', URL_ABERTO + nome)
    with abrir_url(URL_ABERTO + nome) as r:
        txt = decodificar(r.read())
    return [{k.strip(): (v or '').strip() for k, v in row.items() if k}
            for row in csv.DictReader(io.StringIO(txt), delimiter=';')]


def coletar_precos_conab():
    rows = _linhas('PrecosMensalUF.txt')
    out = {k: {} for k in PRODUTOS}
    for r in rows:
        prod = r.get('produto', '')
        chave = next((k for k, v in PRODUTOS.items() if prod == v), None)
        if not chave or 'RECEBIDO' not in r.get('dsc_nivel_comercializacao', '').upper():
            continue
        uf = r.get('uf')
        v = num_br(r.get('valor_produto_kg', ''))
        if v is None:
            continue
        out[chave].setdefault(uf, {})[periodo(r['ano'], r['mes'])] = v
    res = {k: {uf: [{'p': p, 'v': v} for p, v in sorted(d.items())] for uf, d in ufs.items()}
           for k, ufs in out.items()}
    for k, ufs in res.items():
        log(f'{k}: ' + ', '.join(f'{uf} até {s[-1]["p"]}' for uf, s in sorted(ufs.items()) if s))
    return res


def coletar_cesta():
    dados = [('farinha', 'true'), ('produtos', '1'), ('tipoDado', '5'),
             ('dataInicial', '012014'), ('dataFinal', '12' + str(datetime.now().year))]
    dados += [('cidades', c) for c, _ in DIEESE_CIDADES.values()]
    req = urllib.request.Request(URL_DIEESE, data=urllib.parse.urlencode(dados).encode(),
                                 headers={'User-Agent': 'CITE-MA-coletor/1.1'})
    log('consultando DIEESE (cesta básica, 5 capitais)')
    with urllib.request.urlopen(req, timeout=120) as r:
        s = decodificar(r.read())
    tab = re.search(r'<table id="dados"[\s\S]*?</table>', s)
    if not tab:
        raise ValueError('tabela do DIEESE não encontrada')
    t = tab.group(0)
    cab = [html.unescape(re.sub(r'<[^>]+>', '', c)).strip()
           for c in re.findall(r'<th[^>]*>([\s\S]*?)</th>', t)][1:]
    nome2uf = {nome: uf for uf, (_, nome) in DIEESE_CIDADES.items()}
    cols = [nome2uf.get(c) for c in cab]
    out = {uf: [] for uf in UFS}
    for tr in re.findall(r'<tr>([\s\S]*?)</tr>', t):
        cel = [re.sub(r'<[^>]+>', '', c).strip() for c in re.findall(r'<td[^>]*>([\s\S]*?)</td>', tr)]
        if len(cel) < 2 or not re.match(r'\d{2}-\d{4}$', cel[0]):
            continue
        mm, yy = cel[0].split('-')
        for uf, val in zip(cols, cel[1:]):
            v = num_br(val) if val not in ('-', '') else None
            if uf and v:
                out[uf].append({'p': f'{yy}-{mm}', 'v': v})
    for uf in UFS:
        s_ = out[uf]
        log(f'cesta {uf}: {len(s_)} meses observados' + (f' (até {s_[-1]["p"]})' if s_ else ''))
    return out


def coletar_pgpm_bio():
    rows = _linhas('PrecoMinimo.txt')
    out = {}
    for r in rows:
        desc = r.get('descricao_produto_preco_minimo', '').upper()
        if 'BABA' not in desc or 'AMÊNDOA' not in desc and 'AMENDOA' not in desc:
            continue
        uf = r.get('uf')
        if uf not in UFS:
            continue
        try:
            vi = periodo(r['ano_inicio_vigencia'], r['mes_incio_vigencia'])
            vf = periodo(r['ano_termino_vigencia'], r['mes_termino_vigencia'])
            p = float(r['preco'].replace(',', '.'))
        except (KeyError, ValueError):
            continue
        norma = re.sub(r'\s+', ' ', r.get('nome_normativo', '')).strip()
        out.setdefault(uf, {})[vi] = {'vi': vi, 'vf': vf, 'p': p, 'norma': norma}
    res = {uf: [d[k] for k in sorted(d)] for uf, d in out.items()}
    for uf, s_ in res.items():
        log(f'PGPM-Bio {uf}: {len(s_)} vigências; última {s_[-1]["vi"]}–{s_[-1]["vf"]} R$ {s_[-1]["p"]}')
    return res


def _sgs(serie):
    with abrir_url(URL_SGS.format(s=serie)) as r:
        dados = json.loads(r.read().decode('utf-8'))
    return [(reg['data'], float(reg['valor'])) for reg in dados]


def coletar_bcb():
    out = {}
    # IPCA mensal (%) → número-índice dez/2013 = 100
    idx, ipca = 100.0, {}
    for data, val in _sgs(433):
        _, mm, yy = data.split('/')
        idx *= 1 + val / 100
        ipca[f'{yy}-{mm}'] = round(idx, 3)
    out['ipca'] = ipca
    out['sm'] = {f'{d.split("/")[2]}-{d.split("/")[1]}': v for d, v in _sgs(1619)}
    out['ptax'] = {f'{d.split("/")[2]}-{d.split("/")[1]}': v for d, v in _sgs(3698)}
    log(f'BCB: IPCA até {max(ipca)}, SM até {max(out["sm"])}, PTAX até {max(out["ptax"])}')
    return out


def coletar_exportacoes():
    corpo = {'flow': 'export', 'monthDetail': False,
             'period': {'from': '2014-01', 'to': f'{datetime.now().year}-12'},
             'filters': [{'filter': 'ncm', 'values': NCM_OLEO}],
             'details': ['state'], 'metrics': ['metricFOB', 'metricKG']}
    out = []
    for ano in range(2014, datetime.now().year + 1):
        corpo['period'] = {'from': f'{ano}-01', 'to': f'{ano}-12'}
        req = urllib.request.Request(URL_COMEX, data=json.dumps(corpo).encode(),
                                     headers={'Content-Type': 'application/json',
                                              'User-Agent': 'CITE-MA-coletor/1.1'})
        with urllib.request.urlopen(req, timeout=120) as r:
            j = json.loads(r.read().decode('utf-8'))
        if 'error' in j:
            raise RuntimeError(str(j['error'])[:160])
        for reg in j.get('data', {}).get('list', []):
            fob, kg = float(reg.get('metricFOB', 0)), float(reg.get('metricKG', 0))
            out.append({'uf': reg.get('state'), 'ano': ano, 'fob': fob, 'kg': kg,
                        'usd_kg': (fob / kg) if kg else None})
    log(f'Comexstat: {len(out)} registros UF×ano')
    return out


def coletar_pevs():
    """IBGE/PEVS tab. 289 — babaçu (amêndoa): quantidade (t) e valor (mil R$)."""
    with abrir_url(URL_PEVS) as r:
        dados = json.loads(r.read().decode('utf-8'))
    sig = {'Brasil': 'BR', 'Maranhão': 'MA', 'Pará': 'PA', 'Tocantins': 'TO', 'Piauí': 'PI', 'Ceará': 'CE'}
    out = {}
    for reg in dados[1:]:
        uf = sig.get(reg.get('D1N'))
        try:
            v = float(reg['V'])
        except (ValueError, KeyError):
            continue
        campo = 'q' if reg.get('D2C') == '144' else 'v'
        if uf:
            out.setdefault(reg['D3N'], {}).setdefault(uf, {})[campo] = v
    log(f'PEVS: {len(out)} anos (até {max(out) if out else "—"})')
    return dict(sorted(out.items()))


def mesclar(base, novos):
    m = {d['p']: d['v'] for d in base}
    for d in novos:
        m[d['p']] = d['v']
    return [{'p': p, 'v': v} for p, v in sorted(m.items())]


def main():
    with open(ARQ_BASE, encoding='utf-8') as f:
        base = json.load(f)
    prev = {}
    if os.path.exists(ARQ_SAIDA):
        try:
            with open(ARQ_SAIDA, encoding='utf-8') as f:
                prev = json.load(f)
        except Exception:
            prev = {}
    erros = []

    def base_de(chave):
        """base histórica + última publicação, UF a UF"""
        b = {uf: list(s) for uf, s in base.get(chave, {}).items()}
        for uf, s in prev.get(chave, {}).items():
            b[uf] = mesclar(b.get(uf, []), s)
        return b

    saida = {k: base_de(k) for k in ('amendoa', 'azeite', 'oleo', 'cesta')}

    try:
        precos = coletar_precos_conab()
        for k, ufs in precos.items():
            for uf, s in ufs.items():
                saida[k][uf] = mesclar(saida[k].get(uf, []), s)
    except Exception as e:
        erros.append(f'conab-precos: {e}')
        log('ERRO preços CONAB:', e)

    try:
        cesta = coletar_cesta()
        for uf, s in cesta.items():
            if s:
                saida['cesta'][uf] = mesclar(saida['cesta'].get(uf, []), s)
    except Exception as e:
        erros.append(f'dieese: {e}')
        log('ERRO DIEESE:', e)

    try:
        saida['pgpm'] = coletar_pgpm_bio() or prev.get('pgpm') or base.get('pgpm', {})
    except Exception as e:
        erros.append(f'pgpm-bio: {e}')
        log('ERRO PGPM-Bio:', e)
        saida['pgpm'] = prev.get('pgpm') or base.get('pgpm', {})

    try:
        bcb = coletar_bcb()
    except Exception as e:
        erros.append(f'bcb: {e}')
        log('ERRO BCB:', e)
        bcb = {}
    for k in ('ipca', 'sm', 'ptax'):
        v = dict(base.get(k, {}))
        v.update(prev.get(k, {}))
        v.update(bcb.get(k, {}))
        saida[k] = dict(sorted(v.items()))

    try:
        exp = coletar_exportacoes()
        saida['exportacoes'] = exp if exp else (prev.get('exportacoes') or base.get('exportacoes', []))
    except Exception as e:
        erros.append(f'comexstat: API indisponível ({str(e)[:120]}); mantida a série anterior')
        log('aviso Comexstat:', e)
        saida['exportacoes'] = prev.get('exportacoes') or base.get('exportacoes', [])

    try:
        saida['pevs'] = coletar_pevs() or prev.get('pevs') or base.get('pevs', {})
    except Exception as e:
        erros.append(f'pevs: {e}')
        log('ERRO PEVS:', e)
        saida['pevs'] = prev.get('pevs') or base.get('pevs', {})

    # blocos estruturais (MapBiomas, custos CONAB, fretes SIFRECA): atualização
    # manual, quando as respectivas instituições publicarem novas edições
    for k in ('estatico',):
        saida[k] = base.get(k, {})

    for h, motivo in HOSTS_FORA.items():
        erros.append(f'{h} indisponível ({motivo})')
    saida = {
        'atualizado_em': datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
        'fontes': {
            'precos': URL_ABERTO + 'PrecosMensalUF.txt (CASTANHA/AZEITE/ÓLEO DE BABAÇU, preço recebido pelo produtor)',
            'pgpm': URL_ABERTO + 'PrecoMinimo.txt (BABAÇU (AMÊNDOA) – PRODUTO EXTRATIVO)',
            'cesta': URL_DIEESE + ' (Total da Cesta, gasto mensal)',
            'ipca': URL_SGS.format(s=433), 'sm': URL_SGS.format(s=1619), 'ptax': URL_SGS.format(s=3698),
            'exportacoes': URL_COMEX + ' (NCM ' + ', '.join(NCM_OLEO) + ')',
            'pevs': URL_PEVS,
        },
        'erros': erros,
        **saida,
    }
    os.makedirs(os.path.dirname(ARQ_SAIDA), exist_ok=True)
    with open(ARQ_SAIDA, 'w', encoding='utf-8') as f:
        json.dump(saida, f, ensure_ascii=False, separators=(',', ':'))
    log('gravado', ARQ_SAIDA)
    for uf in UFS:
        a, c = saida['amendoa'].get(uf, []), saida['cesta'].get(uf, [])
        log(f'  {uf}: amêndoa até {a[-1]["p"] if a else "—"} · cesta até {c[-1]["p"] if c else "—"}')
    if erros:
        log('concluído com avisos:', '; '.join(erros))


if __name__ == '__main__':
    main()
