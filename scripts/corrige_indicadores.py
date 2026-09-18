"""Corrige três indicadores do painel conjuntura-af-formal.html.

1. População rural: era a população rural do Censo 2010 dividida pela
   população total do Censo 2022 (anos misturados; Brejolândia chegava a
   99,8%). Passa a ser rural 2022 / total 2022 (SIDRA 9923).
2. Irrigação: o percentual municipal dividia a área irrigada de 2023 (que
   inclui lavouras perenes e arroz inundado) pela área de lavoura temporária
   do produto de ciclos do MapBiomas, e passava de 100% em 19 municípios
   (Wanderley: 2418%). O denominador passa a ser a área agrícola total
   (lavouras temporárias + perenes) da cobertura MapBiomas de 2023, mesmo
   ano e mesma coleção da irrigação.
3. mapbiomas_resumo.pct_agri_2024 era a média simples das participações
   municipais; passa a ser a área agrícola total / área territorial total.

Também grava por município os hectares de irrigação, de área agrícola 2023 e
de área com ciclos, para o Explorador agregar irrigação e dupla safra de
forma exata.

Uso:
  python scripts/corrige_indicadores.py [--html ...] [--mapbiomas DIR]
"""
import argparse
import json
import unicodedata
from pathlib import Path

import pandas as pd
import requests

RAIZ = Path(__file__).resolve().parent.parent
HTML_PADRAO = RAIZ / 'portal' / 'paineis' / 'conjuntura-af-formal.html'
MAPBIOMAS_PADRAO = Path.home() / 'Downloads'
UF_NOME = {'Maranhão': 'MA', 'Piauí': 'PI', 'Tocantins': 'TO', 'Bahia': 'BA'}


def chave(uf, nome):
    """UF|nome sem acento: as planilhas do MapBiomas não trazem código IBGE."""
    s = unicodedata.normalize('NFD', str(nome)).encode('ascii', 'ignore').decode()
    return uf + '|' + s.lower().replace("'", '').replace('-', ' ').strip()


def ler_bloco(linhas, var):
    pre = f'<script>window.{var} = '
    for i, l in enumerate(linhas):
        if l.startswith(pre):
            obj, fim = json.JSONDecoder().raw_decode(l[len(pre):])
            return i, obj, l[len(pre) + fim:]
    raise SystemExit(f'window.{var} não encontrado')


def rural_2022():
    r = requests.get('https://servicodados.ibge.gov.br/api/v3/agregados/9923/periodos/2022/variaveis/93'
                     '?localidades=N6[N3[21,22,17,29]]&classificacao=1[all]', timeout=120)
    r.raise_for_status()
    out = {}
    for res in r.json()[0]['resultados']:
        cat = list(res['classificacoes'][0]['categoria'].values())[0]
        for s in res['series']:
            v = s['serie']['2022']
            out.setdefault(int(s['localidade']['id']), {})[cat] = 0.0 if v == '-' else float(v)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--html', type=Path, default=HTML_PADRAO)
    ap.add_argument('--mapbiomas', type=Path, default=MAPBIOMAS_PADRAO)
    a = ap.parse_args()

    with open(a.html, encoding='utf-8', newline='') as f:
        texto = f.read()
    eol = '\r\n' if '\r\n' in texto else '\n'
    linhas = texto.split(eol)
    i_d, D, cauda_d = ler_bloco(linhas, 'DADOS')
    i_m, M, cauda_m = ler_bloco(linhas, 'MUNIS')

    # ---- 1. população rural 2022
    rur = rural_2022()
    for m in M:
        r = rur[m['cod']]
        assert r['Total'] == m['pop'], m['nome']
        m['rural_sh'] = round(r['Rural'] / r['Total'], 3)
    pop = sum(m['pop'] for m in M)
    pop_rural = sum(rur[m['cod']]['Rural'] for m in M)
    D['af_resumo']['rural_share'] = pop_rural / pop
    D['agg_relatorio']['pop_rural_total'] = pop_rural
    # perfil médio da tipologia: média simples dos municípios de cada tipo,
    # como no cálculo original (os grupos do k-means não foram recalculados)
    for t, perfil in D['tipo_perfil'].items():
        xs = [m['rural_sh'] for m in M if m['tipo'] == t]
        perfil['rural_share'] = round(sum(xs) / len(xs), 4)

    # ---- 2. irrigação sobre a área agrícola 2023
    agr = pd.ExcelFile(a.mapbiomas / 'TABELA-AGRICULTURA-MAPBIOMAS-COL9.0.xlsx')
    irr = agr.parse('CITY_STATE_BIOME_IRRIGATION')
    cic = agr.parse('CITY_STATE_BIOME_NUMBER_CYCLES')
    cob = pd.read_excel(a.mapbiomas / 'Planilha_MapBiomas_Matopiba.xlsx')
    for d in (irr, cic):
        d['uf'] = d.state.map(UF_NOME)
        d.dropna(subset=['uf'], inplace=True)
        d['k'] = [chave(u, c) for u, c in zip(d.uf, d.city)]
    cob['k'] = [chave(u, c) for u, c in zip(cob.state_acronym, cob.municipality)]
    irr_ha = irr.groupby('k')[2023].sum()          # somado entre biomas
    ciclo_ha = cic.groupby('k')[2023].sum()
    agri23 = cob[cob.class_level_2 == '3.2. Agriculture'].groupby('k')[2023].sum()
    area_tot = cob.groupby('k')[2024].sum()
    agri24 = cob[cob.class_level_2 == '3.2. Agriculture'].groupby('k')[2024].sum()

    ja_corrigido = 'irr_ha' in M[0]  # rodar de novo não deve checar contra o valor antigo
    antigos, por_cod = [0.0], {}
    for m in M:
        k = chave(m['uf'], m['nome'])
        assert k in area_tot.index, m['nome']
        ih, ah, ch = float(irr_ha.get(k, 0.0)), float(agri23.get(k, 0.0)), float(ciclo_ha.get(k, 0.0))
        # confere que a reconstrução reproduz o valor antigo (irrigação / área de ciclos)
        if ch > 0 and not ja_corrigido:
            antigos.append(abs(ih / ch - m['pct_irrig']))
        m['pct_irrig'] = round(ih / ah, 3) if ah > 0 else 0
        m['irr_ha'], m['agri23_ha'], m['ciclo_ha'] = round(ih), round(ah), round(ch)
        por_cod[m['cod']] = (ih, ah)
    assert max(antigos) < 0.001, f'reconstrução do pct_irrig antigo falhou ({max(antigos)})'

    def pct_irrig(ms):
        return sum(por_cod[m['cod']][0] for m in ms) / sum(por_cod[m['cod']][1] for m in ms)
    D['irr_resumo']['pct_irrig'] = pct_irrig(M)
    D['irr_resumo']['agri23_ha'] = sum(v[1] for v in por_cod.values())
    for uf, v in D['irr_uf'].items():
        v['pct_irrig'] = pct_irrig([m for m in M if m['uf'] == uf])
    for t, v in D['irr_por_tipo'].items():
        v['pct_irrig'] = pct_irrig([m for m in M if m['tipo'] == t])
    nome_cod = {(m['nome'], m['uf']): m['cod'] for m in M}
    for v in D['irr_top_irrig']:
        ih, ah = por_cod[nome_cod[(v['nome'], v['uf'])]]
        v['pct'] = ih / ah

    # ---- 3. agricultura % do território (área, não média de municípios)
    ks = [chave(m['uf'], m['nome']) for m in M]
    D['mapbiomas_resumo']['pct_agri_2024'] = float(agri24.reindex(ks, fill_value=0).sum() / area_tot[ks].sum())

    linhas[i_d] = '<script>window.DADOS = ' + json.dumps(D, ensure_ascii=False) + cauda_d
    linhas[i_m] = '<script>window.MUNIS = ' + json.dumps(M, ensure_ascii=False) + cauda_m
    with open(a.html, 'w', encoding='utf-8', newline='') as f:
        f.write(eol.join(linhas))

    print(f"rural 2022: {D['af_resumo']['rural_share']:.4f}  | máx. municipal {max(m['rural_sh'] for m in M):.3f}")
    print(f"irrigação: {D['irr_resumo']['pct_irrig']:.4f} | municípios >100%: "
          f"{sum(m['pct_irrig'] > 1 for m in M)} | máx. {max(m['pct_irrig'] for m in M):.3f}")
    print('irrigação por UF:', {u: round(v['pct_irrig'], 4) for u, v in D['irr_uf'].items()})
    print('irrigação por perfil:', {t: round(v['pct_irrig'], 4) for t, v in D['irr_por_tipo'].items()})
    print(f"agricultura % território 2024: {D['mapbiomas_resumo']['pct_agri_2024']:.4f}")


if __name__ == '__main__':
    main()
