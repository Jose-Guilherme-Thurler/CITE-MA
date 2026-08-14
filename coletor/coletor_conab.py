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
  5. CONAB · Prohort (CDA) — milho verde/espiga no CEASA/MA, validado contra
     as praças vizinhas do Nordeste (a agricultura familiar comercializa em
     espiga, não em grão; é a única referência pública para o MA).
  6. CONAB · PrecoMinimo.txt — PGPM vigente no MA, mais a próxima vigência
     já publicada, em campo separado.
  7. Preditores exógenos para os modelos: chuva mensal do cinturão da mandioca
     (NASA POWER) e área/produção de mandioca no MA (IBGE/LSPA e IBGE/PAM).

Os meses novos são mesclados sobre a base histórica (historico-base.json),
que preserva o que os arquivos de janela móvel da CONAB não trazem mais.

Uso:
    python coletor_conab.py            # atualiza portal/dados/roca-data.json
    python coletor_conab.py --debug    # também lista os produtos MA encontrados

Sem dependências externas (somente biblioteca padrão).
"""
import calendar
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


MES_PT_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun',
                'jul', 'ago', 'set', 'out', 'nov', 'dez']


def _vig_label(a_ini, m_ini, a_fim, m_fim):
    return f'{MES_PT_ABREV[m_ini - 1]}/{a_ini}–{MES_PT_ABREV[m_fim - 1]}/{a_fim}'


def coletar_pgpm():
    """
    Preço mínimo VIGENTE no MA, mais a próxima vigência já publicada.

    Cuidado que motivou a reescrita: a PGPM é publicada com ~6 meses de
    antecedência, então o arquivo traz simultaneamente a safra corrente e a
    seguinte. A versão anterior escolhia a linha de início mais recente, o que
    a partir de jul/2026 passou a devolver os valores de 2027 — publicados,
    mas só válidos a partir de jan/2027 — rotulados como "vigentes". Agora a
    seleção é explícita: vigente = a linha cuja janela contém o mês corrente;
    a linha imediatamente posterior vai para `prox`, em campo separado.
    """
    log('baixando PGPM (preços mínimos)')
    with abrir_url(URL_PGPM) as r:
        txt = decodificar(r.read())
    rows = list(csv.DictReader(io.StringIO(txt), delimiter=';'))
    hoje = date.today()
    cand = {}
    for r_ in rows:
        if r_.get('uf', '').strip() != 'MA':
            continue
        prod = r_['descricao_produto_preco_minimo'].strip().upper()
        if prod not in PGPM_MAPA:
            continue
        chave, div = PGPM_MAPA[prod]
        try:
            a_ini, m_ini = int(r_['ano_inicio_vigencia']), int(r_['mes_incio_vigencia'])
            a_fim, m_fim = int(r_['ano_termino_vigencia']), int(r_['mes_termino_vigencia'])
            bruto = float(r_['preco'].replace(',', '.'))
        except (ValueError, KeyError):
            continue
        cand.setdefault(chave, []).append({
            'ini': (a_ini, m_ini), 'fim': (a_fim, m_fim),
            'v': round(bruto / div, 4),
            'vigencia': _vig_label(a_ini, m_ini, a_fim, m_fim),
            'un': f"R$ {('%.2f' % bruto).replace('.', ',')}/{r_.get('dsc_unidade_comercializacao', '').strip()}",
            'norma': r_.get('nome_normativo', '').strip(),
            'url': r_.get('url', '').strip(),
        })

    agora = (hoje.year, hoje.month)
    out = {}
    for chave, linhas in cand.items():
        linhas.sort(key=lambda d: d['ini'])
        vig = next((d for d in linhas if d['ini'] <= agora <= d['fim']), None)
        if vig is None:                       # sem cobertura: usa a última passada
            passadas = [d for d in linhas if d['ini'] <= agora]
            vig = passadas[-1] if passadas else linhas[0]
            log(f'  ! PGPM {chave}: nenhuma vigência cobre {hoje:%Y-%m} — usando {vig["vigencia"]}')
        prox = next((d for d in linhas if d['ini'] > vig['ini']), None)
        out[chave] = {
            'v': vig['v'], 'vigencia': vig['vigencia'], 'un': vig['un'],
            'norma': vig['norma'], 'url': vig['url'],
            'prox': prox['v'] if prox else None,
            'proxVig': (f"{MES_PT_ABREV[prox['ini'][1] - 1]}/{prox['ini'][0]}" if prox else None),
            'proxNorma': prox['norma'] if prox else None,
        }
        log(f'  PGPM {chave}: R$ {out[chave]["v"]}/kg ({vig["vigencia"]})'
            + (f' · próx. R$ {out[chave]["prox"]} em {out[chave]["proxVig"]}' if prox else ''))
    return out


# ──────────────────────────────────────────────────────────────────────
# 9. Milho verde (espiga) no CEASA/MA — Prohort, validado contra praças do NE
# ──────────────────────────────────────────────────────────────────────
# A agricultura familiar de Itapecuru-Mirim comercializa milho em ESPIGA, não
# em grão; esta é a única série pública com essa referência para o MA.
#
# A unidade oficial de registro do produto é o QUILO (confirmado em
# precoDiario.cda/produtoUnidadeMedida). Ainda assim, entre out/2023 e mar/2025
# o CEASA/MA lançou preços de 2,0 a 4,5× acima da mediana das praças vizinhas,
# com saltos de 3× em um único mês e retorno abrupto ao patamar anterior —
# assinatura de registro por unidade de embalagem. O fator implícito VARIA ao
# longo do bloco (~3× a ~6×), de modo que não existe divisor único defensável:
# em vez de "corrigir" com um número inventado, separamos o trecho em
# ESPIGA_SUSP, que o painel exibe pontilhado e mantém fora das estatísticas.
PARES_ESPIGA_NE = ['CEASA/CE - FORTALEZA', 'CEASA/PE - RECIFE',
                   'CEASA/BA - SALVADOR', 'CEASA/PA - BELEM']
ESPIGA_LIM_MES = 1.5   # razão MA ÷ mediana das praças que caracteriza mês suspeito
ESPIGA_LIM_DIA = 2.5   # razão dia ÷ mediana do mês que caracteriza outlier diário


def _prohort_mensal_bruto(ceasa, produto):
    """{'YYYY-MM': [valores diários]} — sem nenhuma correção."""
    url = (URL_CDA + '?path=/home/PROHORT/precoDia.cda&dataAccessId=MDXprecoProdutoUnico'
           '&paramceasaTodos=' + urllib.parse.quote(f'[Ceasa].[{ceasa}]')
           + '&paramprodutoUnico=' + urllib.parse.quote(f'[Produto].[{produto}]')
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
    return por_mes


def coletar_espiga():
    """Devolve (validada, suspeita) — ambas listas [{'p','v'}] em R$/kg."""
    log('consultando Prohort (milho verde · CEASA/MA - São Luiz)')
    ma = _prohort_mensal_bruto('CEASA/MA - SAO LUIZ', 'MILHO VERDE')
    if not ma:
        return [], []
    pares = []
    for c in PARES_ESPIGA_NE:
        try:
            pares.append(_prohort_mensal_bruto(c, 'MILHO VERDE'))
        except Exception as e:
            log(f'  aviso: praça {c} indisponível ({e})')
    ref = {}
    for p in set().union(*[set(x) for x in pares]) if pares else set():
        vs = [statistics.median(x[p]) for x in pares if p in x]
        if vs:
            ref[p] = statistics.median(vs)

    pers = sorted(ma)
    hoje = date.today()
    if pers and pers[-1] == f'{hoje.year:04d}-{hoje.month:02d}' and hoje.day < 28:
        pers = pers[:-1]                      # mês corrente incompleto
    flag = {p: (p in ref and statistics.median(ma[p]) / ref[p] > ESPIGA_LIM_MES)
            for p in pers}
    for i in range(1, len(pers) - 1):         # fecha buraco de 1 mês dentro do bloco
        if not flag[pers[i]] and flag[pers[i - 1]] and flag[pers[i + 1]]:
            flag[pers[i]] = True

    ok, susp = [], []
    for p in pers:
        dias = ma[p]
        med = statistics.median(dias)
        if flag[p]:
            susp.append({'p': p, 'v': round(sum(dias) / len(dias), 2)})
        else:
            limpos = [v for v in dias if v <= ESPIGA_LIM_DIA * med] or dias
            ok.append({'p': p, 'v': round(sum(limpos) / len(limpos), 2)})
    log(f'ESPIGA: {len(ok)} meses validados'
        + (f" ({ok[0]['p']} -> {ok[-1]['p']})" if ok else '')
        + f' · {len(susp)} suspeitos (registro por embalagem)')
    return ok, susp


# ──────────────────────────────────────────────────────────────────────
# 10. Preditores exógenos — chuva (NASA POWER) e oferta (IBGE)
# ──────────────────────────────────────────────────────────────────────
# Servem à aba Machine Learning: as séries de preço da CONAB, sozinhas, são
# curtas demais para alimentar modelos. Estas trazem informação que antecede o
# preço — chuva do plantio e área efetivamente colhida.
PONTOS_CHUVA_MA = {           # cinturão da mandioca maranhense
    'Itapecuru-Mirim': (-3.393, -44.358), 'Chapadinha': (-3.741, -43.360),
    'Codo': (-4.455, -43.885), 'Bacabal': (-4.225, -44.780),
}
URL_POWER = ('https://power.larc.nasa.gov/api/temporal/{esc}/point'
             '?parameters=PRECTOTCORR&community=AG&longitude={lo:.3f}&latitude={la:.3f}'
             '&{janela}&format=JSON')


def coletar_chuva(ano_ini=2013):
    """Acumulado mensal (mm), média dos 4 pontos. PRECTOTCORR vem em mm/DIA."""
    log('baixando chuva (NASA POWER)')
    hoje = date.today()
    acc = {}
    for nome, (la, lo) in PONTOS_CHUVA_MA.items():
        # o endpoint mensal só cobre anos fechados; o ano corrente vem do diário
        u = URL_POWER.format(esc='monthly', lo=lo, la=la,
                             janela=f'start={ano_ini}&end={hoje.year - 1}')
        with abrir_url(u) as r:
            j = json.loads(decodificar(r.read()))
        for k, v in j['properties']['parameter']['PRECTOTCORR'].items():
            a, m = int(k[:4]), int(k[4:])
            if m == 13 or v is None or v < -900:      # 13 = total anual
                continue
            dias = calendar.monthrange(a, m)[1]
            acc.setdefault(f'{a:04d}-{m:02d}', []).append(v * dias)
        u2 = URL_POWER.format(esc='daily', lo=lo, la=la,
                              janela=f"start={hoje.year}0101&end={hoje:%Y%m%d}")
        with abrir_url(u2) as r:
            j2 = json.loads(decodificar(r.read()))
        g = {}
        for k, v in j2['properties']['parameter']['PRECTOTCORR'].items():
            if v is None or v < -900:
                continue
            g[k[:4] + '-' + k[4:6]] = g.get(k[:4] + '-' + k[4:6], 0.0) + v
        for k, v in g.items():
            acc.setdefault(k, []).append(v)
    n = len(PONTOS_CHUVA_MA)
    chuva = {p: round(sum(v) / len(v), 1) for p, v in acc.items() if len(v) == n}
    chuva.pop(f'{hoje.year:04d}-{hoje.month:02d}', None)   # mês corrente incompleto
    log(f'CHUVA: {len(chuva)} meses' + (f' (até {max(chuva)})' if chuva else ''))
    return dict(sorted(chuva.items()))


URL_SIDRA = 'https://apisidra.ibge.gov.br/values/t/{t}/n3/21/v/{v}/p/all/c{c}/{cat}?formato=json'
_SIDRA_VAZIO = ('...', '-', '..', 'X', None)


def coletar_lspa_area():
    """LSPA (tab. 6588) · mandioca · área colhida no MA, estimativa revista ao mês."""
    log('baixando LSPA/IBGE (área de mandioca, MA)')
    with abrir_url(URL_SIDRA.format(t='6588', v='216', c='48', cat='39467')) as r:
        dados = json.loads(decodificar(r.read()))[1:]
    out = {}
    for x in dados:
        if x['V'] in _SIDRA_VAZIO:
            continue
        k = x['D3C']
        out[f'{k[:4]}-{k[4:]}'] = int(float(x['V']))
    log(f'LSPA: {len(out)} meses' + (f' (até {max(out)})' if out else ''))
    return dict(sorted(out.items()))


def coletar_pam():
    """PAM (tab. 1612) · mandioca · MA. Preço implícito = valor da produção ÷ quantidade."""
    log('baixando PAM/IBGE (produção de mandioca, MA)')
    with abrir_url(URL_SIDRA.format(t='1612', v='214,215,216', c='81', cat='2708')) as r:
        dados = json.loads(decodificar(r.read()))[1:]
    d = {}
    for x in dados:
        d.setdefault(x['D3N'], {})[x['D2N']] = (None if x['V'] in _SIDRA_VAZIO
                                                else float(x['V']))
    out = []
    for ano in sorted(d):
        q, v, ha = (d[ano].get('Quantidade produzida'), d[ano].get('Valor da produção'),
                    d[ano].get('Área colhida'))
        if not (q and v and ha):
            continue
        # valor vem em mil R$ e quantidade em t: (v*1000)/(q*1000) = R$/kg
        out.append({'a': int(ano), 'q': int(q), 'v': int(v), 'ha': int(ha),
                    'pi': round(v / q, 3)})
    log(f'PAM: {len(out)} anos' + (f' (até {out[-1]["a"]})' if out else ''))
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
    chuva = secao(coletar_chuva, 'chuva')
    lspa_area = secao(coletar_lspa_area, 'lspaArea')
    pam = secao(coletar_pam, 'pam') or []

    # milho verde (espiga): série nova, sem histórico-base — vai direto em series
    try:
        esp_ok, esp_susp = coletar_espiga()
        if esp_ok:
            series['ESPIGA'] = esp_ok
        if esp_susp:
            series['ESPIGA_SUSP'] = esp_susp
    except Exception as e:
        erros.append(f'espiga: {e}')
        log('ERRO espiga:', e)
        for k in ('ESPIGA', 'ESPIGA_SUSP'):
            if prev.get('series', {}).get(k):
                series[k] = prev['series'][k]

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
            'espiga': URL_CDA + ' (PROHORT precoDia · MILHO VERDE · CEASA/MA - SAO LUIZ)',
            'pgpm': URL_PGPM + ' (linha cuja vigência cobre o mês corrente)',
            'chuva': 'https://power.larc.nasa.gov/api/temporal (PRECTOTCORR · 4 pontos do MA)',
            'lspaArea': 'https://apisidra.ibge.gov.br (IBGE/LSPA tab. 6588 · mandioca · MA)',
            'pam': 'https://apisidra.ibge.gov.br (IBGE/PAM tab. 1612 · mandioca · MA)',
        },
        'erros': erros,
        'series': series,
        'ipca': ipca,
        'weekly': weekly,
        'ceasaUF': ceasa_uf,
        'raizUF': raiz_uf,
        'pgpm': pgpm,
        'chuva': chuva,
        'lspaArea': lspa_area,
        'pam': pam,
    }
    os.makedirs(os.path.dirname(ARQ_SAIDA), exist_ok=True)
    with open(ARQ_SAIDA, 'w', encoding='utf-8') as f:
        json.dump(saida, f, ensure_ascii=False, separators=(',', ':'))
    log('gravado', ARQ_SAIDA)
    for k in ['CEASA', 'FPROD', 'FATAC', 'FVAR', 'FVARN', 'RAIZ', 'MILHO', 'FEIJAO',
              'ARROZ', 'ESPIGA']:
        s = series.get(k, [])
        log(f'  {k}: {len(s)} meses' + (f" (até {s[-1]['p']})" if s else ''))
    log(f"  semanais: {sum(len(v) for v in weekly.values())} pts · "
        f"CEASAs UF: {len(ceasa_uf)} · raiz UF: {len(raiz_uf)}")
    log(f"  exógenas: chuva {len(chuva)} meses · LSPA {len(lspa_area)} meses · "
        f"PAM {len(pam)} anos")
    if erros:
        log('concluído com avisos:', '; '.join(erros))
    else:
        log('concluído sem erros')


if __name__ == '__main__':
    main()
