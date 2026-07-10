#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Coletor CITE-MA — Painel Roça Sustentável
==========================================
Atualiza portal/dados/roca-data.json com os dados mais recentes de:

  1. CONAB · Preços Agropecuários Mensal UF (farinha de mandioca no MA:
     produtor, atacado e varejo) — janela móvel de ~12 meses.
  2. CONAB · Prohort via servidor Pentaho/CDA (preços diários da mandioca
     no CEASA/MA - São Luiz, agregados em média mensal). O arquivo aberto
     "ProhortMensal.txt" NÃO inclui o Maranhão, por isso a consulta CDA.
  3. CONAB · SIAGRO série histórica (CDA) — preços ao produtor no MA de
     milho em grãos, feijão-caupi e arroz em casca (saca 60kg ÷ 60 → R$/kg),
     culturas do consórcio rotacionado da Roça Sustentável.
  4. BCB/SGS série 433 (IPCA mensal) — para o deflacionamento.

Os meses novos são mesclados sobre a base histórica (historico-base.json),
que preserva o que os arquivos de janela móvel da CONAB não trazem mais.

Uso:
    python coletor_conab.py            # atualiza portal/dados/roca-data.json
    python coletor_conab.py --debug    # também lista os produtos MA encontrados

Sem dependências externas (somente biblioteca padrão).
"""
import csv
import io
import json
import os
import re
import statistics
import sys
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone

BASE = os.path.dirname(os.path.abspath(__file__))
ARQ_HISTORICO = os.path.join(BASE, 'historico-base.json')
ARQ_SAIDA = os.path.normpath(os.path.join(BASE, '..', 'portal', 'dados', 'roca-data.json'))

URL_PRECOS = 'https://portaldeinformacoes.conab.gov.br/downloads/arquivos/PrecosMensalUF.txt'
# CDA (Community Data Access) do Pentaho público da CONAB — preços diários Prohort
URL_PROHORT = ('https://pentahoportaldeinformacoes.conab.gov.br/pentaho/plugin/cda/api/doQuery'
               '?path=/home/PROHORT/precoDia.cda&dataAccessId=MDXprecoProdutoUnico'
               '&paramceasaTodos=' + urllib.parse.quote('[Ceasa].[CEASA/MA - SAO LUIZ]')
               + '&paramprodutoUnico=' + urllib.parse.quote('[Produto].[MANDIOCA]')
               + '&userid=pentaho&password=password')
URL_IPCA = ('https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados'
            '?formato=json&dataInicial=01/12/2013')
# CDA SIAGRO — série histórica de preços médios ao produtor por UF
URL_CDA = 'https://pentahoportaldeinformacoes.conab.gov.br/pentaho/plugin/cda/api/doQuery'
CDA_SIAGRO = '/home/SIAGRO/PrecoMedioSerieHistorica.cda'
MES_ABREV = {'JAN': '01', 'FEV': '02', 'MAR': '03', 'ABR': '04', 'MAI': '05', 'JUN': '06',
             'JUL': '07', 'AGO': '08', 'SET': '09', 'OUT': '10', 'NOV': '11', 'DEZ': '12'}
# grão -> (produto, classificação, unidade, divisor p/ R$/kg)
MAPA_GRAOS = {
    'MILHO':  ('[Produto].[MILHO]',  '[Classificacao].[EM GRÃOS]',           '[Unidade Comercializacao].[60 kg]', 60.0),
    'FEIJAO': ('[Produto].[FEIJAO]', '[Classificacao].[CAUPI]',              '[Unidade Comercializacao].[60 kg]', 60.0),
    'ARROZ':  ('[Produto].[ARROZ]',  '[Classificacao].[LONGO FINO EM CASCA]', '[Unidade Comercializacao].[60 kg]', 60.0),
}

DEBUG = '--debug' in sys.argv

# Séries CONAB Preços -> (nível de comercialização, trecho da classificação)
MAPA_FARINHA = {
    'FPROD': ('PRODUTOR', "GROSSA(O) D'"),        # preço recebido p/ produtor, grossa d'água
    'FATAC': ('ATACADO',  "GROSSA(O) TIPO 1"),    # atacado, grossa tipo 1 d'água
    'FVAR':  ('VAREJO',   "GROSSA(O) TIPO 1"),    # varejo, classificação antiga (até ago/2025)
    'FVARN': ('VAREJO',   "D'"),                  # varejo, d'água amarela (set/2025+)
}


def log(*args):
    print('[coletor]', *args, flush=True)


def abrir_url(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'CITE-MA-coletor/1.0'})
    return urllib.request.urlopen(req, timeout=600)


def decodificar(b):
    try:
        return b.decode('utf-8')
    except UnicodeDecodeError:
        return b.decode('latin-1')


def num_br(s):
    """Converte '4,93' -> 4.93."""
    s = s.strip().replace('.', '').replace(',', '.') if s.count(',') else s.strip()
    try:
        return float(s)
    except ValueError:
        return None


def periodo(ano, mes):
    return f'{int(ano):04d}-{int(mes):02d}'


# ──────────────────────────────────────────────────────────────────────
# 1. CONAB Preços Agropecuários (farinha de mandioca, MA)
# ──────────────────────────────────────────────────────────────────────
def coletar_farinha():
    log('baixando', URL_PRECOS)
    with abrir_url(URL_PRECOS) as r:
        txt = decodificar(r.read())
    rows = list(csv.DictReader(io.StringIO(txt), delimiter=';'))
    ma = [r for r in rows
          if r.get('uf', '').strip() == 'MA'
          and r.get('produto', '').strip() == 'FARINHA DE MANDIOCA']
    log(f'{len(ma)} linhas de farinha de mandioca no MA')
    if DEBUG:
        vistos = sorted({(r['dsc_nivel_comercializacao'].strip(),
                          r['classificao_produto'].strip()) for r in ma})
        for nivel, cls in vistos:
            log('  disponível:', nivel, '|', cls)

    series = {k: {} for k in MAPA_FARINHA}
    for r in ma:
        nivel = r['dsc_nivel_comercializacao'].strip().upper()
        cls = r['classificao_produto'].strip().upper()
        p = periodo(r['ano'], r['mes'])
        v = num_br(r['valor_produto_kg'])
        if v is None:
            continue
        for chave, (niv_alvo, cls_alvo) in MAPA_FARINHA.items():
            if niv_alvo not in nivel:
                continue
            if not cls.startswith(cls_alvo.upper()):
                continue
            # FVARN é a classificação nova de varejo ("D'ÁGUA AMARELA");
            # FVAR é a antiga ("GROSSA(O) TIPO 1 ..."). Evita dupla captura:
            if chave == 'FVARN' and cls.startswith("GROSSA"):
                continue
            if chave == 'FVAR' and 'AMARELA' in cls:
                continue
            series[chave][p] = v
    return {k: [{'p': p, 'v': v} for p, v in sorted(d.items())] for k, d in series.items()}


# ──────────────────────────────────────────────────────────────────────
# 2. CONAB Prohort via Pentaho/CDA (mandioca in natura, CEASA/MA)
# ──────────────────────────────────────────────────────────────────────
def corrigir_unidade(valores_diarios):
    """
    Corrige erros de unidade na digitação do CEASA (ex.: em jun/2026 os
    preços da mandioca foram lançados por embalagem de ~6 kg, ficando 6×
    maiores). Se um valor diário for múltiplo aproximadamente inteiro
    (2×–12×) da mediana dos valores plausíveis, divide pelo fator; caso
    contrário, descarta o valor.
    """
    plausiveis = [v for v in valores_diarios if v <= 15]
    if not plausiveis:
        return valores_diarios
    med = statistics.median(plausiveis)
    corrigidos = []
    for v in valores_diarios:
        if v <= max(15, 2.5 * med):
            corrigidos.append(v)
            continue
        k = round(v / med)
        if 2 <= k <= 12 and abs(v / k - med) / med < 0.5:
            corrigidos.append(v / k)
        # senão: descarta (outlier inexplicável)
    return corrigidos


def coletar_ceasa():
    log('consultando Prohort/CDA (preços diários CEASA/MA - São Luiz)')
    with abrir_url(URL_PROHORT) as r:
        dados = json.loads(decodificar(r.read()))
    por_mes = {}
    for dia, valor in dados.get('resultset', []):
        if valor is None:
            continue
        try:
            dd, mm, yy = dia.split('-')  # formato dd-MM-yyyy
        except ValueError:
            continue
        por_mes.setdefault(f'{yy}-{mm}', []).append(float(valor))

    serie = []
    for p, vs in sorted(por_mes.items()):
        vs_corr = corrigir_unidade(vs)
        if not vs_corr:
            continue
        if DEBUG and len(vs_corr) != len(vs):
            log(f'  {p}: correção de unidade aplicada '
                f'({len(vs) - len(vs_corr)} descartados de {len(vs)})')
        serie.append({'p': p, 'v': round(sum(vs_corr) / len(vs_corr), 2)})

    # Descarta o mês corrente incompleto (média parcial distorce a série)
    hoje = date.today()
    p_corrente = f'{hoje.year:04d}-{hoje.month:02d}'
    if serie and serie[-1]['p'] == p_corrente and hoje.day < 28:
        serie.pop()

    log(f'CEASA/MA mandioca: {len(serie)} meses',
        f"({serie[0]['p']} -> {serie[-1]['p']})" if serie else '')
    return serie


# ──────────────────────────────────────────────────────────────────────
# 3. CONAB/SIAGRO — preços ao produtor no MA (milho, feijão-caupi, arroz)
# ──────────────────────────────────────────────────────────────────────
def _cda_query(data_access_id, params):
    p = {'path': CDA_SIAGRO, 'dataAccessId': data_access_id,
         'userid': 'pentaho', 'password': 'password'}
    p.update(params)
    url = URL_CDA + '?' + urllib.parse.urlencode(p)
    with abrir_url(url) as r:
        return json.loads(decodificar(r.read()))


def coletar_graos():
    out = {}
    for chave, (prod, cls, uni, div) in MAPA_GRAOS.items():
        try:
            dim = {'paramproduto': prod, 'paramclassificacao': cls,
                   'paramunidadeComercializacao': uni, 'paramuf': '[UF].[MA]'}
            # último mês disponível (dataFim vem ordenado do mais recente p/ o mais antigo)
            jf = _cda_query('dataFim', dim)
            fim_rs = jf.get('resultset', [])
            data_final = fim_rs[0][0] if fim_rs else '[Ano Mes].[202606].[JUN-2026]'
            j = _cda_query('historicoPrecoMedioUf', {
                **dim,
                'parammunicipio': '[Municipio].[Todos]',
                'paramdataInicial': '[Ano Mes].[201401].[JAN-2014]',
                'paramdataFinal': data_final,
            })
            serie = []
            for lab, val in j.get('resultset', []):
                if val is None:
                    continue
                mm, yy = lab.split('-')
                serie.append({'p': f'{yy}-{MES_ABREV[mm]}', 'v': round(float(val) / div, 3)})
            serie.sort(key=lambda d: d['p'])
            out[chave] = serie
            log(f'{chave}/MA produtor: {len(serie)} meses'
                + (f" ({serie[0]['p']} -> {serie[-1]['p']})" if serie else ''))
        except Exception as e:
            log(f'ERRO grão {chave}:', e)
    return out


# ──────────────────────────────────────────────────────────────────────
# 4. IPCA (BCB/SGS 433) — número-índice acumulado, dez/2013 = 100
# ──────────────────────────────────────────────────────────────────────
def coletar_ipca():
    log('baixando IPCA (BCB/SGS 433)')
    with abrir_url(URL_IPCA) as r:
        dados = json.loads(r.read().decode('utf-8'))
    idx = 100.0
    out = {}
    for reg in dados:
        _, mm, yy = reg['data'].split('/')
        idx *= (1 + float(reg['valor']) / 100)
        p = f'{yy}-{mm}'
        if p >= '2014-01':
            out[p] = round(idx, 2)
    log(f'IPCA: {len(out)} meses (até {max(out)})')
    return out


# ──────────────────────────────────────────────────────────────────────
# 5. Séries SEMANAIS (SIAGRO) — mais pontos p/ os modelos preditivos
# ──────────────────────────────────────────────────────────────────────
MAPA_SEMANAL = {
    'FARINHA_W': ('[Produto].[FARINHA DE MANDIOCA]', "[Classificacao].[GROSSA(O) D'ÁGUA]", '[Unidade Comercializacao].[50 kg]', 50.0),
    'MILHO_W':   ('[Produto].[MILHO]',  '[Classificacao].[EM GRÃOS]',            '[Unidade Comercializacao].[60 kg]', 60.0),
    'FEIJAO_W':  ('[Produto].[FEIJAO]', '[Classificacao].[CAUPI]',               '[Unidade Comercializacao].[60 kg]', 60.0),
    'ARROZ_W':   ('[Produto].[ARROZ]',  '[Classificacao].[LONGO FINO EM CASCA]', '[Unidade Comercializacao].[60 kg]', 60.0),
}


def coletar_semanais():
    out = {}
    for chave, (prod, cls, uni, div) in MAPA_SEMANAL.items():
        try:
            dim = {'paramproduto': prod, 'paramclassificacao': cls, 'paramunidadeComercializacao': uni, 'paramuf': '[UF].[MA]'}
            jf = _cda_query('dataFim', dim)
            fim_rs = jf.get('resultset', [])
            data_final = fim_rs[0][0] if fim_rs else '[Ano Mes].[202606].[JUN-2026]'
            j = _cda_query('historicoPrecoMedioSemanalUf', {
                **dim, 'parammunicipio': '[Municipio].[Todos]',
                'paramdataInicial': '[Ano Mes].[201401].[JAN-2014]', 'paramdataFinal': data_final})
            s = [{'p': d, 'v': round(float(v) / div, 3)} for d, v in j.get('resultset', []) if v is not None]
            s.sort(key=lambda x: x['p'])
            out[chave] = s
            log(f'{chave}: {len(s)} semanas' + (f" ({s[0]['p']} -> {s[-1]['p']})" if s else ''))
        except Exception as e:
            log(f'ERRO semanal {chave}:', e)
    # mandioca in natura CEASA/MA semanal (agrega o Prohort diário por semana)
    try:
        with abrir_url(URL_PROHORT) as r:
            dados = json.loads(decodificar(r.read()))
        diarios = []  # (semana_iso, valor)
        for dia, val in dados.get('resultset', []):
            if val is None:
                continue
            try:
                dd, mm, yy = dia.split('-')
                d = date(int(yy), int(mm), int(dd))
            except ValueError:
                continue
            ini = d.fromordinal(d.toordinal() - d.weekday())  # segunda-feira da semana
            diarios.append((ini.isoformat(), float(val)))
        # correção GLOBAL de unidade (semanas inteiras podem estar em embalagem 6×)
        valores = [v for _, v in diarios]
        plaus = [v for v in valores if v <= 15]
        med = statistics.median(plaus) if plaus else (statistics.median(valores) if valores else 1)
        por_sem = {}
        for sem, v in diarios:
            if v <= max(15, 2.5 * med):
                por_sem.setdefault(sem, []).append(v)
            else:
                k = round(v / med)
                if 2 <= k <= 12 and abs(v / k - med) / med < 0.5:
                    por_sem.setdefault(sem, []).append(v / k)
        s = [{'p': p, 'v': round(sum(vs) / len(vs), 2)} for p, vs in sorted(por_sem.items()) if vs]
        out['CEASA_W'] = s
        log(f'CEASA_W: {len(s)} semanas' + (f" ({s[0]['p']} -> {s[-1]['p']})" if s else ''))
    except Exception as e:
        log('ERRO semanal CEASA_W:', e)
    return out


# ──────────────────────────────────────────────────────────────────────
# 6. Mandioca in natura nas CEASAs por UF (Prohort) — comparação cross-estado
# ──────────────────────────────────────────────────────────────────────
CEASAS_UF = {
    'MA': 'CEASA/MA - SAO LUIZ', 'SP': 'CEAGESP - SAO PAULO', 'RJ': 'CEASA/RJ - RIO DE JANEIRO',
    'MG': 'CEASAMINAS - BELO HORIZONTE', 'BA': 'CEASA/BA - SALVADOR', 'CE': 'CEASA/CE - FORTALEZA',
    'PE': 'CEASA/PE - RECIFE', 'PA': 'CEASA/PA - BELEM', 'DF': 'CEASA/DF - BRASILIA', 'GO': 'CEASA/GO - GOIANIA',
}


def coletar_ceasas_uf():
    out = {}
    for uf, membro in CEASAS_UF.items():
        try:
            url = (URL_CDA + '?path=/home/PROHORT/precoDia.cda&dataAccessId=MDXprecoProdutoUnico'
                   '&paramceasaTodos=' + urllib.parse.quote(f'[Ceasa].[{membro}]')
                   + '&paramprodutoUnico=' + urllib.parse.quote('[Produto].[MANDIOCA]')
                   + '&userid=pentaho&password=password')
            with abrir_url(url) as r:
                dados = json.loads(decodificar(r.read()))
            por_mes = {}
            for dia, val in dados.get('resultset', []):
                if val is None:
                    continue
                try:
                    dd, mm, yy = dia.split('-')
                except ValueError:
                    continue
                por_mes.setdefault(f'{yy}-{mm}', []).append(float(val))
            serie = []
            for p, vs in sorted(por_mes.items()):
                vc = corrigir_unidade(vs)
                if vc:
                    serie.append({'p': p, 'v': round(sum(vc) / len(vc), 2)})
            hoje = date.today()
            pc = f'{hoje.year:04d}-{hoje.month:02d}'
            if serie and serie[-1]['p'] == pc and hoje.day < 28:
                serie.pop()
            out[uf] = serie
            log(f'CEASA {uf}: {len(serie)} meses' + (f" (até {serie[-1]['p']})" if serie else ''))
        except Exception as e:
            log(f'ERRO CEASA {uf}:', e)
    return out


# ──────────────────────────────────────────────────────────────────────
# 7. Raiz de mandioca de mesa / para farinha por UF (SIAGRO) — cross-estado
# ──────────────────────────────────────────────────────────────────────
RAIZ_UF_SPECS = {
    # DE MESA (raiz in natura para consumo) — proxy da mandioca de mesa
    'MESA_RJ': ('DE MESA', 'RJ', '[Unidade Comercializacao].[20 - 22 kg]', 21.0),
    'MESA_PR': ('DE MESA', 'PR', '[Unidade Comercializacao].[28 kg]', 28.0),
    'MESA_AC': ('DE MESA', 'AC', '[Unidade Comercializacao].[kg]', 1.0),
    'MESA_AM': ('DE MESA', 'AM', '[Unidade Comercializacao].[kg]', 1.0),
    'MESA_RR': ('DE MESA', 'RR', '[Unidade Comercializacao].[kg]', 1.0),
    # PARA FARINHA em R$/t (÷1000 → R$/kg) — inclui o próprio MA (fonte da série RAIZ)
    'FAR_MA':  ('PARA FARINHA', 'MA', '[Unidade Comercializacao].[t]', 1000.0),
    'FAR_PA':  ('PARA FARINHA', 'PA', '[Unidade Comercializacao].[t]', 1000.0),
    'FAR_PI':  ('PARA FARINHA', 'PI', '[Unidade Comercializacao].[t]', 1000.0),
    'FAR_CE':  ('PARA FARINHA', 'CE', '[Unidade Comercializacao].[t]', 1000.0),
    'FAR_BA':  ('PARA FARINHA', 'BA', '[Unidade Comercializacao].[t]', 1000.0),
    'FAR_PE':  ('PARA FARINHA', 'PE', '[Unidade Comercializacao].[t]', 1000.0),
    'FAR_AP':  ('PARA FARINHA', 'AP', '[Unidade Comercializacao].[kg]', 1.0),
}


def coletar_raiz_uf():
    out = {}
    for chave, (cls, uf, uni, div) in RAIZ_UF_SPECS.items():
        try:
            dim = {'paramproduto': '[Produto].[RAIZ DE MANDIOCA]', 'paramclassificacao': f'[Classificacao].[{cls}]',
                   'paramunidadeComercializacao': uni, 'paramuf': f'[UF].[{uf}]'}
            jf = _cda_query('dataFim', dim)
            fim_rs = jf.get('resultset', [])
            data_final = fim_rs[0][0] if fim_rs else '[Ano Mes].[202606].[JUN-2026]'
            j = _cda_query('historicoPrecoMedioUf', {
                **dim, 'parammunicipio': '[Municipio].[Todos]',
                'paramdataInicial': '[Ano Mes].[201401].[JAN-2014]', 'paramdataFinal': data_final})
            s = []
            for lab, v in j.get('resultset', []):
                if v is None:
                    continue
                mm, yy = lab.split('-')
                s.append({'p': f'{yy}-{MES_ABREV[mm]}', 'v': round(float(v) / div, 3)})
            s.sort(key=lambda d: d['p'])
            if s:
                out[chave] = s
                log(f'RAIZ {chave}: {len(s)} meses ({s[0]["p"]} -> {s[-1]["p"]})')
        except Exception as e:
            log(f'ERRO raiz {chave}:', e)
    return out


# ──────────────────────────────────────────────────────────────────────
# 8. PGPM — preços mínimos vigentes no MA (Política de Garantia de Preços)
# ──────────────────────────────────────────────────────────────────────
URL_PGPM = 'https://portaldeinformacoes.conab.gov.br/downloads/arquivos/PrecoMinimo.txt'
# produto no arquivo -> (chave no painel, divisor p/ R$/kg)
PGPM_MAPA = {
    'FARINHA DE MANDIOCA': ('FPROD', 1.0),
    'RAIZ DE MANDIOCA': ('RAIZ', 1000.0),
    'MILHO': ('MILHO', 60.0),
    'ARROZ LONGO FINO EM CASCA': ('ARROZ', 60.0),
    'FEIJÃO CAUPI': ('FEIJAO', 60.0),
    'FEIJAO CAUPI': ('FEIJAO', 60.0),
}


def coletar_pgpm():
    log('baixando PGPM (preços mínimos)')
    with abrir_url(URL_PGPM) as r:
        txt = decodificar(r.read())
    rows = list(csv.DictReader(io.StringIO(txt), delimiter=';'))
    hoje = date.today()
    out = {}
    for r_ in rows:
        if r_.get('uf', '').strip() != 'MA':
            continue
        prod = r_['descricao_produto_preco_minimo'].strip().upper()
        if prod not in PGPM_MAPA:
            continue
        chave, div = PGPM_MAPA[prod]
        try:
            ini = date(int(r_['ano_inicio_vigencia']), int(r_['mes_incio_vigencia']), 1)
            fim_a, fim_m = int(r_['ano_termino_vigencia']), int(r_['mes_termino_vigencia'])
            preco = float(r_['preco'].replace(',', '.')) / div
        except (ValueError, KeyError):
            continue
        # mantém a vigência mais recente (preferindo a que cobre o mês atual)
        atual = out.get(chave)
        cobre = (ini <= hoje and (fim_a, fim_m) >= (hoje.year, hoje.month))
        if atual is None or ini > atual['_ini'] or (cobre and not atual.get('_cobre')):
            out[chave] = {'v': round(preco, 3), 'vigencia': f'{ini.year}/{ini.month:02d}–{fim_a}/{fim_m:02d}',
                          '_ini': ini, '_cobre': cobre}
    for k in out:
        out[k].pop('_ini', None), out[k].pop('_cobre', None)
    log(f'PGPM MA: {sorted(out.keys())}')
    return out


# ──────────────────────────────────────────────────────────────────────
# Mesclagem e saída
# ──────────────────────────────────────────────────────────────────────
def mesclar(base, novos, apenas_apos_base=False):
    """
    Meses novos sobrepõem a base; a base preserva o histórico antigo.
    Com apenas_apos_base=True, só acrescenta meses posteriores ao fim da
    base (usado no CEASA, cuja agregação diária pode divergir ligeiramente
    da metodologia dos valores históricos).
    """
    m = {d['p']: d['v'] for d in base}
    corte = max(m) if (apenas_apos_base and m) else ''
    for d in novos:
        if d['p'] > corte:
            m[d['p']] = d['v']
    return [{'p': p, 'v': v} for p, v in sorted(m.items())]


def main():
    with open(ARQ_HISTORICO, encoding='utf-8') as f:
        hist = json.load(f)
    # arquivo anterior (para reaproveitar seções em caso de falha transitória)
    prev = {}
    if os.path.exists(ARQ_SAIDA):
        try:
            with open(ARQ_SAIDA, encoding='utf-8') as f:
                prev = json.load(f)
        except Exception:
            prev = {}

    series = dict(hist)
    erros = []

    try:
        farinha = coletar_farinha()
        for k, nova in farinha.items():
            if nova:
                series[k] = mesclar(hist.get(k, []), nova)
    except Exception as e:
        erros.append(f'farinha: {e}')
        log('ERRO farinha:', e)

    try:
        ceasa = coletar_ceasa()
        if ceasa:
            series['CEASA'] = mesclar(hist.get('CEASA', []), ceasa, apenas_apos_base=True)
    except Exception as e:
        erros.append(f'ceasa: {e}')
        log('ERRO ceasa:', e)

    try:
        graos = coletar_graos()
        for k, nova in graos.items():
            if nova:
                series[k] = mesclar(hist.get(k, []), nova)
    except Exception as e:
        erros.append(f'graos: {e}')
        log('ERRO graos:', e)

    ipca = {}
    try:
        ipca = coletar_ipca()
    except Exception as e:
        erros.append(f'ipca: {e}')
        log('ERRO ipca:', e)
    if not ipca:
        ipca = prev.get('ipca', {})

    # Seções que vêm completas do CDA (sem janela móvel) — reaproveita anterior se falhar
    def secao(fn, nome):
        try:
            r = fn()
            return r if r else prev.get(nome, {})
        except Exception as e:
            erros.append(f'{nome}: {e}')
            log(f'ERRO {nome}:', e)
            return prev.get(nome, {})

    weekly = secao(coletar_semanais, 'weekly')
    ceasa_uf = secao(coletar_ceasas_uf, 'ceasaUF')
    raiz_uf = secao(coletar_raiz_uf, 'raizUF')
    pgpm = secao(coletar_pgpm, 'pgpm')

    saida = {
        'atualizado_em': datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
        'fontes': {
            'farinha': URL_PRECOS,
            'ceasa': URL_PROHORT,
            'graos': URL_CDA + ' (SIAGRO historicoPrecoMedioUf)',
            'semanais': URL_CDA + ' (SIAGRO historicoPrecoMedioSemanalUf)',
            'ceasaUF': URL_CDA + ' (PROHORT precoDia por CEASA)',
            'raizUF': URL_CDA + ' (SIAGRO RAIZ DE MANDIOCA de mesa/para farinha)',
            'ipca': URL_IPCA,
        },
        'erros': erros,
        'series': series,
        'ipca': ipca,
        'weekly': weekly,
        'ceasaUF': ceasa_uf,
        'raizUF': raiz_uf,
        'pgpm': pgpm,
    }
    os.makedirs(os.path.dirname(ARQ_SAIDA), exist_ok=True)
    with open(ARQ_SAIDA, 'w', encoding='utf-8') as f:
        json.dump(saida, f, ensure_ascii=False, separators=(',', ':'))
    log('gravado', ARQ_SAIDA)
    for k in ['CEASA', 'FPROD', 'FATAC', 'FVAR', 'FVARN', 'RAIZ', 'MILHO', 'FEIJAO', 'ARROZ']:
        s = series.get(k, [])
        log(f'  {k}: {len(s)} meses' + (f" (até {s[-1]['p']})" if s else ''))
    log(f"  semanais: {sum(len(v) for v in weekly.values())} pts · "
        f"CEASAs UF: {len(ceasa_uf)} · raiz UF: {len(raiz_uf)}")
    if erros:
        log('concluído com avisos:', '; '.join(erros))
    else:
        log('concluído sem erros')


if __name__ == '__main__':
    main()
