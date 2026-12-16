#!/usr/bin/env python3
"""Complementa os dados do painel "Agricultura familiar no Matopiba".

Recebe o dados.json gerado pela análise (p04_painel_dados.py, no pacote de
reprodução do estudo) e acrescenta o que o Explorador usa:

  - regiões do IBGE de cada município (microrregião, mesorregião, região
    geográfica imediata e intermediária) e o total de municípios de cada região,
    para avisar quando ela fica só em parte no Matopiba;
  - composição do valor da produção por produto no último ano (PAM 5457,
    PPM 74, PEVS 289 e aquicultura 3940), classificada nas dez cadeias;
  - rebanho bovino (PPM 3939) e produção de leite (PPM 74) no último ano.

Campos estáticos que não vêm das APIs (área territorial e valor adicionado de
2021: km2, vab, vaa) são copiados do arquivo publicado anterior (--anterior).

Uso:
  python3 scripts/matopiba_complementos.py dados.json portal/dados/matopiba-dados.json \
      --anterior portal/dados/matopiba-dados.json

Só usa a biblioteca padrão. Fontes: servicodados.ibge.gov.br e apisidra.ibge.gov.br.
"""
import argparse, collections, json, re, sys, time, urllib.request

UFS = {'17': 'TO', '21': 'MA', '22': 'PI', '29': 'BA'}

# produto -> cadeia (índice em dados['cad'])
G = {'Soja (em grão)': 0, 'Milho (em grão)': 0, 'Algodão herbáceo (em caroço)': 0, 'Sorgo (em grão)': 0, 'Trigo (em grão)': 0, 'Gergelim': 0,
     'Arroz (em casca)': 1, 'Feijão (em grão)': 1, 'Mandioca': 1, 'Fava (em grão)': 1, 'Batata-doce': 1, 'Milho verde': 1, 'Amendoim (em casca)': 1,
     'Cana-de-açúcar': 4, 'Fumo (em folha)': 9, 'Pimenta-do-reino': 9, 'Borracha (látex coagulado)': 9, 'Mamona (baga)': 9,
     'Alface': 6, 'Abóbora': 6, 'Tomate': 6, 'Alho': 6, 'Cebola': 6, 'Pimentão': 6, 'Cenoura': 6, 'Chuchu': 6, 'Melancia': 6, 'Melão': 6}
# demais lavouras da PAM (frutas, café, cacau etc.) -> fruticultura e perenes (3)


def cadeia(tab, nome):
    if nome == 'Total':
        return None
    if tab == '5457':
        return None if nome.endswith(' Total') else G.get(nome, 3)
    if tab == '74':
        return 2
    if tab == '3940':
        return None if nome == 'Peixes' else 5          # "Peixes" é subtotal das espécies
    if tab == '289':
        if not re.match(r'^\d+\.\d+ - ', nome):           # só produtos individuais
            return None
        return 8 if nome.startswith('7.') else 7          # 7.x = carvão, lenha e madeira


def limpa(tab, nome):
    nome = re.sub(r'^\d+(\.\d+)* - ', '', nome).replace('*', '')
    return 'Leite de vaca' if tab == '74' and nome == 'Leite' else nome


def get(url, tentativas=4):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(url, timeout=180) as r:
                return json.loads(r.read().decode())
        except Exception as e:  # noqa: BLE001
            if i == tentativas - 1:
                raise
            print('  nova tentativa:', e, file=sys.stderr)
            time.sleep(5 * (i + 1))


def sidra(tab, var, cls, cods, ano, cat='all'):
    rows = []
    for i in range(0, len(cods), 60):
        url = f'https://apisidra.ibge.gov.br/values/t/{tab}/n6/{",".join(cods[i:i + 60])}/v/{var}/p/{ano}/c{cls}/{cat}?formato=json'
        rows += get(url)[1:]
    return rows


def valor(v):
    return float(v) if re.match(r'^-?\d+(\.\d+)?$', v or '') else 0.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('entrada'); ap.add_argument('saida')
    ap.add_argument('--anterior', help='arquivo publicado anterior, de onde vêm km2, vab e vaa')
    ap.add_argument('--ano', type=int, help='ano da composição por produto (padrão: último ano de dados["anos"])')
    a = ap.parse_args()
    D = json.load(open(a.entrada, encoding='utf-8'))
    ano = a.ano or D['anos'][-1]
    cods = list(D['mun'])
    ant = json.load(open(a.anterior, encoding='utf-8'))['mun'] if a.anterior else {}

    # 1. regiões do IBGE
    loc = get('https://servicodados.ibge.gov.br/api/v1/localidades/estados/' + '|'.join(UFS) + '/municipios')
    T, tot = {}, collections.Counter()
    for m in loc:
        uf = m['microrregiao']['mesorregiao']['UF']['sigla']
        k = [m['microrregiao']['nome'], m['microrregiao']['mesorregiao']['nome'],
             m['regiao-imediata']['nome'], m['regiao-imediata']['regiao-intermediaria']['nome']]
        T[str(m['id'])] = (uf, k)
        for j, n in enumerate(k):
            tot[(j, uf + '|' + n)] += 1
    niv = ['mi', 'me', 'ri', 'rn']; nomes = {n: [] for n in niv}; idx = {n: {} for n in niv}
    for c in cods:
        m = D['mun'][c]; uf, k = T[c]
        assert uf == m['uf'], (c, uf, m['uf'])
        m['tr'] = []
        for j, n in enumerate(k):
            key = uf + '|' + n
            if key not in idx[niv[j]]:
                idx[niv[j]][key] = len(nomes[niv[j]]); nomes[niv[j]].append(key)
            m['tr'].append(idx[niv[j]][key])
        for f in ('km2', 'vab', 'vaa'):
            if f in ant.get(c, {}):
                m[f] = ant[c][f]
    D['terr'] = {n: [[key, tot[(j, key)]] for key in nomes[n]] for j, n in enumerate(niv)}
    print('regiões:', {n: len(v) for n, v in D['terr'].items()})

    # 2. composição por produto (mil reais do ano = reais do ano)
    consultas = [('5457', 215, 782), ('74', 215, 80), ('289', 145, 193), ('3940', 215, 654)]
    prods, pix, pc = [], {}, []
    acc = collections.defaultdict(float)
    for tab, var, cls in consultas:
        rows = sidra(tab, var, cls, cods, ano)
        print(f'tabela {tab}: {len(rows)} linhas')
        for r in rows:
            g = cadeia(tab, r['D4N']); v = valor(r['V'])
            if g is None or v <= 0 or r['D1C'] not in D['mun']:
                continue
            key = (limpa(tab, r['D4N']), g)
            if key not in pix:
                pix[key] = len(prods); prods.append(key[0]); pc.append(g)
            acc[(r['D1C'], pix[key])] += v
    for c in cods:
        D['mun'][c]['pr'] = []
    for (c, i), v in acc.items():
        D['mun'][c]['pr'].append([i, round(v)])
    for c in cods:
        D['mun'][c]['pr'].sort(key=lambda x: -x[1])
    D['prod'], D['pcad'], D['prod_ano'] = prods, pc, ano

    # 3. rebanho bovino e leite
    for campo, tab, var, cls, cat in [('bov', '3939', 105, 79, '2670'), ('lei', '74', 106, 80, '2682')]:
        rows = sidra(tab, var, cls, cods, ano, cat)
        vals = {r['D1C']: valor(r['V']) for r in rows}
        for c in cods:
            D['mun'][c][campo] = vals.get(c)

    # conferência por cadeia
    ix = D['anos'].index(ano)
    for k in range(10):
        ref = sum((D['S'][f'c{k}'][c][ix] or 0) for c in cods)
        mine = sum(v / 1000 for c in cods for i, v in D['mun'][c]['pr'] if pc[i] == k)
        print(f'  {D["cad"][k][:32]:32s} série {ref:10.1f}  produtos {mine:10.1f} (R$ milhões)')
    json.dump(D, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('gravado', a.saida)


if __name__ == '__main__':
    main()
