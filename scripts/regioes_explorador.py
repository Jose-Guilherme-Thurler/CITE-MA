"""Gera o bloco window.REGIOES do painel conjuntura-af-formal.html.

O Explorador agrega os 337 municípios por divisão regional. As razões do
painel municipal (AF % área, VAB agro/VAB etc.) não podem ser somadas nem
tiradas em média simples; para agregá-las é preciso o numerador e o
denominador de cada município. Este script reúne esses insumos e as divisões
regionais do IBGE e os grava no HTML, numa linha própria logo depois de
window.MUNIS (rodar de novo substitui a linha).

Fontes:
  - IBGE Localidades: microrregião, mesorregião, regiões geográficas imediata
    e intermediária (divisão de 2017).
  - SIDRA 4714 (Censo 2022), var. 6318: área territorial em km².
  - Censo Agropecuário 2017 (tabs. 6753/6888/6897) e PIB dos Municípios
    (tab. 5938), a partir dos CSVs de extrair_robustez_matopiba.py.

Uso:
  python scripts/regioes_explorador.py [--html ...] [--fontes DIR]
"""
import argparse
import json
from pathlib import Path

import pandas as pd
import requests

RAIZ = Path(__file__).resolve().parent.parent
HTML_PADRAO = RAIZ / 'portal' / 'paineis' / 'conjuntura-af-formal.html'
FONTES_PADRAO = Path.home() / 'Desktop' / 'Claude Code' / 'saida_matopiba'
UFS = [21, 22, 17, 29]  # MA, PI, TO, BA
IBGE = 'https://servicodados.ibge.gov.br/api'

CAMPOS = ['meso', 'rgi', 'rgint', 'km2',
          'estab', 'area_ha', 'area_af_ha', 'vbpc', 'vbpc_af', 'pess', 'pess_af',
          'pib', 'vab', 'vab_agro']


def ler_munis(linhas):
    for i, l in enumerate(linhas):
        if l.startswith('<script>window.MUNIS = '):
            dados, _ = json.JSONDecoder().raw_decode(l[len('<script>window.MUNIS = '):])
            return i, dados
    raise SystemExit('window.MUNIS não encontrado no HTML')


def localidades():
    """Divisões regionais por município e, por região, o nº total de municípios."""
    out, n = {}, {'meso': {}, 'rgi': {}, 'rgint': {}}
    for uf in UFS:
        r = requests.get(f'{IBGE}/v1/localidades/estados/{uf}/municipios', timeout=60)
        r.raise_for_status()
        for m in r.json():
            ri = m['regiao-imediata']
            out[m['id']] = {
                'micro': m['microrregiao']['nome'],
                'meso': m['microrregiao']['mesorregiao']['nome'],
                'rgi': ri['nome'],
                'rgint': ri['regiao-intermediaria']['nome'],
            }
            sigla = m['microrregiao']['mesorregiao']['UF']['sigla']
            for nv in n:
                k = f"{sigla}|{out[m['id']][nv]}"
                n[nv][k] = n[nv].get(k, 0) + 1
    return out, n


def areas_km2():
    locs = ','.join(map(str, UFS))
    r = requests.get(f'{IBGE}/v3/agregados/4714/periodos/2022/variaveis/6318'
                     f'?localidades=N6[N3[{locs}]]', timeout=120)
    r.raise_for_status()
    series = r.json()[0]['resultados'][0]['series']
    return {int(s['localidade']['id']): float(s['serie']['2022']) for s in series}


def num(v, casas=0):
    if pd.isna(v):
        return None
    return round(float(v), casas) if casas else int(round(float(v)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--html', type=Path, default=HTML_PADRAO)
    ap.add_argument('--fontes', type=Path, default=FONTES_PADRAO)
    a = ap.parse_args()

    # newline='' preserva o CRLF do arquivo
    with open(a.html, encoding='utf-8', newline='') as f:
        texto = f.read()
    eol = '\r\n' if '\r\n' in texto else '\n'
    linhas = texto.split(eol)
    i_munis, munis = ler_munis(linhas)

    loc, n_ibge = localidades()
    km2 = areas_km2()

    censo = pd.read_csv(a.fontes / 'censo_agro_af_matopiba.csv')
    cv = censo.pivot_table(index='cod_municipio', columns=['variavel_id', 'classe'],
                           values='valor', aggfunc='first')
    pib = pd.read_csv(a.fontes / 'pib_munic_matopiba.csv')
    # PIB e VAB de 2021: último ano com a decomposição do VAB, e o ano usado
    # em pib_pc e vab_agro_sh no painel municipal
    pib = pib[pib.ano == 2021].pivot_table(index='cod_municipio', columns='variavel_id', values='valor')

    TOT, AF = 'Total', 'Agricultura familiar - sim'
    dados, divergencias = {}, []
    for m in munis:
        c = m['cod']
        if loc[c]['micro'] != m['micro']:
            divergencias.append((m['nome'], m['micro'], loc[c]['micro']))
        g = lambda v, cl: cv.at[c, (v, cl)] if c in cv.index else float('nan')
        area, area_af = g(184, TOT), g(184, AF)
        if pd.isna(area) or pd.isna(area_af):  # sigilo: fica fora do agregado
            area = area_af = float('nan')
        dados[c] = [loc[c]['meso'], loc[c]['rgi'], loc[c]['rgint'], num(km2[c], 1),
                    num(g(183, TOT)), num(area), num(area_af),
                    num(g(1999, TOT)), num(g(1999, AF)), num(g(185, TOT)), num(g(185, AF)),
                    num(pib.at[c, 37]), num(pib.at[c, 498]), num(pib.at[c, 513])]

    if divergencias:
        raise SystemExit(f'microrregião do painel difere do IBGE: {divergencias}')

    # regiões que o recorte cobre só em parte: {nível: {'UF|nome': nº de municípios no IBGE}}
    no_recorte = {nv: {} for nv in n_ibge}
    for m in munis:
        for nv in n_ibge:
            k = f"{m['uf']}|{loc[m['cod']][nv]}"
            no_recorte[nv][k] = no_recorte[nv].get(k, 0) + 1
    parciais = {nv: {k: n_ibge[nv][k] for k in no_recorte[nv] if no_recorte[nv][k] < n_ibge[nv][k]}
                for nv in n_ibge}

    bloco = json.dumps({'campos': CAMPOS, 'dados': dados, 'parciais': parciais}, ensure_ascii=False, separators=(',', ':'))
    linha = f'<script>window.REGIOES = {bloco};</script>'
    prox = i_munis + 1
    if linhas[prox].startswith('<script>window.REGIOES = '):
        linhas[prox] = linha
    else:
        linhas.insert(prox, linha)
    with open(a.html, 'w', encoding='utf-8', newline='') as f:
        f.write(eol.join(linhas))

    # conferência contra os totais do próprio painel (DADOS.af_resumo)
    df = pd.DataFrame.from_dict(dados, orient='index', columns=CAMPOS)
    ok = df.area_ha.notna()
    print(f'{len(dados)} municípios; {df.meso.nunique()} mesos, {df.rgi.nunique()} reg. imediatas, '
          f'{df.rgint.nunique()} reg. intermediárias; área AF suprimida em {(~ok).sum()}')
    print('regiões parciais:', {nv: len(v) for nv, v in parciais.items()})
    print(f'AF % área  {df.area_af_ha[ok].sum() / df.area_ha[ok].sum():.4f}  (painel 0.2072)')
    print(f'AF % valor {df.vbpc_af.sum() / df.vbpc.sum():.4f}  (painel 0.1179)')
    print(f'VAB agro   {df.vab_agro.sum() / df.vab.sum():.4f}  (painel 0.3094)')
    print(f'gravado em {a.html} ({len(linha) / 1024:.0f} KB)')


if __name__ == '__main__':
    main()
