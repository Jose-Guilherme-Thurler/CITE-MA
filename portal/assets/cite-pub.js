/* ════════════════════════════════════════════════════════════════════
   CITE-MA · Camada editorial Embrapa (JS)
   - formatação de números e datas conforme o Manual de Produção Editorial
     da Embrapa (2023): vírgula decimal, ponto de milhar, "R$ 4,42",
     "25%" sem espaço, mês/ano em gráficos como "Out./2026" ("Maio" por
     extenso), datas completas como "5/10/2026" e "1º/11/2026";
   - padrões dos gráficos (Chart.js): tooltip ao passar o cursor em
     qualquer ponto do eixo (não só sobre o marcador), valores no padrão
     brasileiro, rótulos de data no padrão do Manual;
   - numeração automática de figuras ("Figura N.", título abaixo) e
     tabelas ("Tabela N.", título acima);
   - cartão de autoria e ficha da publicação (identificação, como citar,
     direitos autorais).
   ════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  const MES_AB = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const MES_EXT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
    'setembro', 'outubro', 'novembro', 'dezembro'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function num(v, d = 2) {
    if (v == null || !isFinite(v)) return '…';
    return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  const brl = (v, d = 2) => (v == null || !isFinite(v)) ? '…' : 'R$ ' + num(v, d);
  const pct = (v, d = 1) => (v == null || !isFinite(v)) ? '…' : num(v, d) + '%';
  const sinal = (v, d = 1) => (v == null || !isFinite(v)) ? '…' : (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d);

  /** 'AAAA-MM' → 'Out./2026'; 'AAAA-MM-DD' → '5/10/2026'; outros valores inalterados */
  function per(p) {
    if (typeof p !== 'string') return p;
    let m = p.match(/^(\d{4})-(\d{2})$/);
    if (m) return cap(MES_AB[+m[2] - 1]) + '/' + m[1];
    m = p.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return (+m[3] === 1 ? '1º' : +m[3]) + '/' + (+m[2]) + '/' + m[1];
    return p;
  }
  /** 'AAAA-MM' → 'outubro de 2026' */
  function perExt(p) {
    const m = typeof p === 'string' && p.match(/^(\d{4})-(\d{2})/);
    return m ? MES_EXT[+m[2] - 1] + ' de ' + m[1] : p;
  }
  /** Data de hoje no formato de "Acesso em:" (ex.: 30 nov. 2026) */
  function hojeRef() {
    const d = new Date();
    return d.getDate() + ' ' + MES_AB[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* ── Padrões de gráfico ─────────────────────────────────────────── */
  function graficos(Chart) {
    if (!Chart) return;
    const D = Chart.defaults;
    D.locale = 'pt-BR';
    D.animation = false;   // publicação: gráfico estável, tooltip imediato
    D.font.family = 'Arial, Helvetica, "Liberation Sans", sans-serif';
    D.interaction = Object.assign(D.interaction || {}, { mode: 'index', intersect: false });
    D.hover = Object.assign(D.hover || {}, { mode: 'index', intersect: false });
    const tt = D.plugins.tooltip;
    tt.filter = (it) => {
      const ds = it.dataset || {};
      if (ds.semTooltip) return false;
      const v = it.parsed && (it.chart && it.chart.options.indexAxis === 'y' ? it.parsed.x : it.parsed.y);
      return v != null && !Number.isNaN(v);
    };
    tt.callbacks = Object.assign(tt.callbacks || {}, {
      title: (items) => items.length ? per(items[0].label) : '',
      label: (ctx) => {
        const ds = ctx.dataset || {};
        const casas = ds.casas != null ? ds.casas : 2;
        const pre = ds.prefixo || '', suf = ds.sufixo || '';
        if (ctx.chart.config.type === 'scatter' || ctx.chart.config.type === 'bubble') {
          return (ds.label ? ds.label + ': ' : '') + '(' + num(ctx.parsed.x, casas) + '; ' + num(ctx.parsed.y, casas) + ')';
        }
        const v = ctx.chart.options.indexAxis === 'y' ? ctx.parsed.x : ctx.parsed.y;
        return (ds.label ? ds.label + ': ' : '') + pre + num(v, casas) + suf;
      },
    });
    tt.itemSort = (a, b) => (b.parsed.y ?? 0) - (a.parsed.y ?? 0);
    D.plugins.legend.labels = Object.assign(D.plugins.legend.labels || {}, {
      filter: (it, data) => !(data.datasets[it.datasetIndex] || {}).semLegenda,
    });
    if (D.scales && D.scales.category) {
      D.scales.category.ticks = Object.assign(D.scales.category.ticks || {}, {
        callback: function (v) { return per(this.getLabelForValue(v)); },
      });
    }
  }

  /* ── Numeração de figuras e tabelas ─────────────────────────────── */
  function numerar(raiz) {
    raiz = raiz || document;
    let f = 0, t = 0;
    raiz.querySelectorAll('[data-fig],[data-tab]').forEach(el => {
      const ehFig = el.hasAttribute('data-fig');
      const n = ehFig ? ++f : ++t;
      const alvo = el.querySelector(ehFig ? '.fig-tit' : '.tab-tit') || el;
      let tit = alvo.getAttribute('data-titulo');
      if (tit == null) { tit = alvo.innerHTML; alvo.setAttribute('data-titulo', tit); }
      alvo.innerHTML = '<b>' + (ehFig ? 'Figura ' : 'Tabela ') + n + '.</b> ' + tit;
    });
    return { figuras: f, tabelas: t };
  }

  /* ── Autoria ────────────────────────────────────────────────────── */
  const AUTOR_JGLT = {
    nome: 'José Guilherme Leite Thurler',
    vinculo: 'Economista, Embrapa Maranhão',
    detalhe: 'Economista, especialista em Análise de Dados, analista da Embrapa Maranhão, São Luís, MA',
    url: 'https://www.embrapa.br/equipe/-/empregado/364225/jose-guilherme-leite-thurler',
    citacao: 'THURLER, J. G. L.',
  };
  function autor(el, a) {
    a = a || AUTOR_JGLT;
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return;
    const ini = a.nome.split(' ').filter(s => s.length > 2).map(s => s[0]).slice(0, 2).join('');
    el.innerHTML = `<div class="autor-card" role="group" aria-label="Autoria">
      <div class="autor-ico" aria-hidden="true">${ini}</div>
      <div><div class="rot">Autor</div>
        <div class="nome">${a.nome}</div>
        <div class="vinc">${a.detalhe}</div>
        <a href="${a.url}" target="_blank" rel="noopener">Perfil na Embrapa Maranhão ↗</a></div></div>`;
  }

  /* ── Ficha da publicação ────────────────────────────────────────── */
  function ficha(el, o) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return;
    const url = o.url || location.href.split('#')[0];
    const autores = (o.autores || [AUTOR_JGLT]);
    const cit = `${autores.map(a => a.citacao).join('; ')} <b>${o.titulo}</b>: ${o.subtitulo.charAt(0).toLowerCase() + o.subtitulo.slice(1)}. São Luís: Embrapa Maranhão, ${o.ano}. Painel interativo. Disponível em: ${url}. Acesso em: ${hojeRef()}.`;
    el.innerHTML = `<div class="ficha-in">
      <div><h5>Embrapa Maranhão</h5>
        Praça da República, 147, Diamante<br>65020-500 São Luís, MA<br>
        <a href="https://www.embrapa.br/maranhao" target="_blank" rel="noopener">www.embrapa.br/maranhao</a><br>
        <a href="https://www.embrapa.br/fale-conosco/sac" target="_blank" rel="noopener">www.embrapa.br/fale-conosco/sac</a>
        <div style="margin-top:10px"><b>Centro de Inteligência Territorial e Estratégica do Maranhão (CITE-MA)</b></div>
        <div style="margin-top:10px">Publicação digital: painel interativo (HTML)<br>Dados atualizados automaticamente; última atualização: <span class="ficha-atual">${o.atualizado || '…'}</span></div></div>
      <div><h5>Autoria e responsabilidade</h5>
        ${autores.map(a => `<b>${a.nome}</b><br>${a.detalhe}<br><a href="${a.url}" target="_blank" rel="noopener">Perfil na Embrapa</a>`).join('<br><br>')}
        ${o.notaFontes ? `<div style="margin-top:10px">${o.notaFontes}</div>` : ''}</div>
      <div><h5>Como citar</h5>
        <div class="cit" id="cit-txt">${cit}</div>
        <button class="btn-cit no-print" type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('cit-txt').innerText).then(()=>{this.textContent='Referência copiada'})">Copiar referência</button></div>
      <div class="dir"><span><b>Todos os direitos reservados.</b> A reprodução não autorizada desta publicação, no todo ou em parte, constitui violação dos direitos autorais (Lei nº 9.610). Os dados públicos de terceiros mantêm as condições de uso de suas fontes, citadas em cada figura e tabela.</span>
        <span>© ${o.ano} Embrapa</span></div></div>`;
  }

  /** Atualiza a data de "última atualização" na ficha */
  function marcarAtualizacao(txt) {
    document.querySelectorAll('.ficha-atual').forEach(e => { e.textContent = txt; });
  }

  global.CitePub = { num, brl, pct, sinal, per, perExt, hojeRef, graficos, numerar, autor, ficha, marcarAtualizacao, AUTOR_JGLT, MES_EXT };
})(window);
