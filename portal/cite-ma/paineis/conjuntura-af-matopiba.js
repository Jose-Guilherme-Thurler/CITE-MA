/* Painel CITE-MA · Agricultura familiar no Matopiba */
(async function () {
'use strict';
const carrega = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.json(); });
let D, G;
try { [D, G] = await Promise.all([carrega('../../dados/matopiba-dados.json'), carrega('../../dados/matopiba-geo.json')]); }
catch (e) { console.error(e); document.querySelector('main.conteudo').insertAdjacentHTML('afterbegin', '<div class="cartao"><b>Não foi possível carregar os dados do painel.</b> Recarregue a página; se o problema continuar, tente mais tarde.</div>'); return; }
const CP = window.CitePub;
CP.graficos(Chart);
const num = (v, d = 1) => (v == null || !isFinite(v)) ? '…' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const UFN = { BA: 'Bahia', TO: 'Tocantins', MA: 'Maranhão', PI: 'Piauí' };
const UFC = { BA: '#004993', TO: '#00773d', MA: '#f39325', PI: '#914c15' };
const UFS = ['BA', 'TO', 'MA', 'PI'];
const COD = Object.keys(D.mun);
const ANOS = D.anos;
const M = D.mun, S = D.S;
const TIPC = ['#004993', '#7ea7ce', '#914c15', '#03979d', '#009f5e'];
const TIPN = ['Fronteira graneleira consolidada', 'Fronteira em expansão', 'Pecuária extensiva', 'Bioeconomia e sociobiodiversidade', 'Agricultura familiar diversificada'];
const QC = ['#00773d', '#004993', '#f39325', '#b0b4ba'];
const QN = ['Alta coexistência', 'Agronegócio dominante', 'Bioeconomia e agricultura familiar dominantes', 'Baixa atividade'];
const STC = ['#c0392b', '#333333', '#00773d', '#7ea7ce', '#d9dce0'];
const STN = ['Subatendido (alta capacidade)', 'Sem acesso', 'Atendido (alta capacidade)', 'Bem servido (baixa capacidade)', 'Baixo nos dois'];
const CADC = ['#004993', '#f39325', '#914c15', '#009f5e', '#7ea7ce', '#03979d', '#74b959', '#00773d', '#5b6670', '#b4d0e7'];
const PAL = {
  azul: ['#eaf1f8', '#c8dcef', '#9dc0e2', '#6a9fd0', '#3a74b0', '#1d5594', '#00326a'],
  verde: ['#edf7f1', '#cbe9d7', '#9bd3b3', '#5fb787', '#2b9561', '#00773d', '#004d27'],
  laranja: ['#fff4e5', '#fddbb0', '#fbbd73', '#f39325', '#d4711b', '#a85412', '#6e3609'],
  vermelho: ['#fdeeea', '#f9cfc4', '#f2a28f', '#e5705a', '#cf4433', '#a52a1f', '#6d1610'],
  roxo: ['#f2eef8', '#dacdec', '#bca5db', '#9a7cc6', '#7a57ad', '#5b3a8e', '#3a2160'],
};
const SEMV = '#e9ebee';
const tip = document.getElementById('tip');
function mostraTip(e, html) { tip.innerHTML = html; tip.style.display = 'block'; const x = Math.min(e.clientX + 14, window.innerWidth - 300); tip.style.left = x + 'px'; tip.style.top = (e.clientY + 14) + 'px'; }
function escondeTip() { tip.style.display = 'none'; }
const nomeM = c => M[c].n + ' (' + M[c].uf + ')';
function tit(id, t) { const el = document.getElementById(id); const nn = el.dataset.n; el.innerHTML = (nn ? '<b>Figura ' + nn + '.</b> ' : '') + t; }

/* ── cabeçalho, autoria, ficha ─────────────────────────────────── */
CP.topo('#topo', { raiz: window.RAIZ || '' });
document.querySelectorAll('#topo img').forEach(im => { im.onerror = () => { im.style.display = 'none'; }; });
CP.autor('#autor');
CP.rodape('#rodape', { raiz: window.RAIZ || '' });
document.querySelectorAll('#rodape img').forEach(im => { im.onerror = () => { im.style.display = 'none'; }; });
CP.ficha('#ficha', { titulo: 'Agricultura familiar no Matopiba', subtitulo: 'Conjuntura econômica e territorial dos 337 municípios, 2013–2025', ano: 2026, atualizado: '15/12/2026', modoAtualizacao: 'Dados atualizados anualmente, com a publicação de novos dados do IBGE, do Banco Central, do FNDE e do MapBiomas',
  notaFontes: 'Acompanha o documento “Relatório de Conjuntura da Agricultura Familiar no Matopiba” (Série Documentos, Embrapa Maranhão).' });

/* ── geometria compartilhada ───────────────────────────────────── */
const NS = 'http://www.w3.org/2000/svg';
(function defs() {
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; svg.setAttribute('aria-hidden', 'true');
  const df = document.createElementNS(NS, 'defs');
  for (const [c, d] of Object.entries(G.mun)) { const p = document.createElementNS(NS, 'path'); p.setAttribute('id', 'm' + c); p.setAttribute('d', d); df.appendChild(p); }
  svg.appendChild(df); document.body.appendChild(svg);
})();
function novoMapa(sel, o) {
  const el = document.querySelector(sel);
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${G.W} ${G.H}`); svg.setAttribute('class', 'mapa'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', o.rotulo || 'Mapa dos municípios do Matopiba');
  const gb = document.createElementNS(NS, 'g'); for (const d of Object.values(G.bg)) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', 'bgst'); gb.appendChild(p); }
  svg.appendChild(gb);
  const gm = document.createElementNS(NS, 'g'); const uses = {};
  for (const c of COD) { const u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#m' + c); u.setAttribute('class', 'mun'); u.dataset.c = c; gm.appendChild(u); uses[c] = u; }
  svg.appendChild(gm);
  const gu = document.createElementNS(NS, 'g'); for (const d of Object.values(G.uf)) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', 'ufl'); gu.appendChild(p); }
  svg.appendChild(gu);
  const ov = document.createElementNS(NS, 'g'); ov.setAttribute('class', 'ov'); svg.appendChild(ov);
  // escala e norte
  const esc = document.createElementNS(NS, 'g'); const km = 200000 * G.proj.S;
  esc.innerHTML = `<line x1="20" y1="${G.H - 20}" x2="${20 + km}" y2="${G.H - 20}" stroke="#333" stroke-width="2"/><text x="${20 + km / 2}" y="${G.H - 26}" font-size="11" text-anchor="middle" fill="#333">200 km</text>` +
    `<text x="${G.W - 22}" y="28" font-size="14" font-weight="700" text-anchor="middle" fill="#333">N</text><path d="M${G.W - 22} 32 l-5 12 l5 -3 l5 3 z" fill="#333"/>`;
  svg.appendChild(esc);
  el.appendChild(svg);
  gm.addEventListener('mousemove', e => { const c = e.target.dataset && e.target.dataset.c; if (c && o.tip) mostraTip(e, o.tip(c)); });
  gm.addEventListener('mouseleave', escondeTip);
  gm.addEventListener('click', e => { const c = e.target.dataset && e.target.dataset.c; if (c) (o.click || abrirMun)(c); });
  return { svg, uses, ov, pinta(fn) { for (const c of COD) uses[c].setAttribute('fill', fn(c)); } };
}
function legenda(sel, tit, itens) {
  document.querySelector(sel).innerHTML = `<span class="tit">${tit}</span>` + itens.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
}
function quebras(vals, n) {
  const v = vals.filter(x => x != null && x > 0).sort((a, b) => a - b);
  if (!v.length) return [];
  const q = []; for (let i = 1; i < n; i++) q.push(v[Math.min(v.length - 1, Math.floor(i * v.length / n))]);
  const arred = x => { if (x === 0) return 0; const e = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1); return Math.round(x / e) * e; };
  return [...new Set(q.map(arred))].sort((a, b) => a - b);
}
function classe(v, br) { if (v == null || !(v > 0)) return -1; let k = 0; while (k < br.length && v >= br[k]) k++; return k; }
function logTick(v) { const m = v / Math.pow(10, Math.floor(Math.log10(v))); return [1, 2, 5].some(k => Math.abs(m - k) < 1e-6) ? num(v, v < 1 ? 2 : 0) : ''; }
const pctx = v => num(v, v < 10 ? 1 : 0);
function fmtBr(x) { return x >= 100 ? num(x, 0) : x >= 10 ? num(x, 1) : x >= 1 ? num(x, 1) : num(x, 2); }

/* ── abas ──────────────────────────────────────────────────────── */
const feito = {};
const nav = document.getElementById('abas');
const secs = [...document.querySelectorAll('section.sec[data-aba]')];
secs.forEach(s => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = s.dataset.aba; b.dataset.alvo = s.id; b.setAttribute('aria-selected', 'false'); b.onclick = () => ir(s.id, true); nav.appendChild(b); });
function ir(id, push) {
  secs.forEach(s => s.classList.toggle('on', s.id === id));
  nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.alvo === id ? 'true' : 'false'));
  if (push) { try { history.replaceState(null, '', '#' + id); } catch (e) { } }
  if (!feito[id]) { feito[id] = 1; try { (ABAS[id] || (() => { }))(); } catch (e) { console.error(e); } }
}
function seg(sel, fn) {
  const el = document.querySelector(sel);
  el.querySelectorAll('button').forEach(b => b.onclick = () => { el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); fn(b.dataset.v); });
}
const graf = {};
function chart(id, cfg) { if (graf[id]) graf[id].destroy(); graf[id] = new Chart(document.getElementById(id), cfg); return graf[id]; }
const optsBase = (yTit, extra = {}) => Object.assign({ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
  scales: { y: { title: { display: !!yTit, text: yTit }, ticks: { callback: v => num(v, Math.abs(v) < 10 && v % 1 ? 1 : 0) } }, x: { grid: { display: false } } } }, extra);

/* ── indicadores do mapa dinâmico ─────────────────────────────── */
const anosS = k => (k === 'pnae' || k === 'pnae_pct') ? ANOS.filter(a => a <= 2022) : (k === 'dupla' || k === 'agri_ha') ? ANOS.filter(a => a >= 2017) : ANOS;
const sv = (k, c, a) => { const ys = anosS(k); const i = ys.indexOf(a); return i < 0 ? null : S[k][c][i]; };
const IND = {
  vbp: { r: 'Valor bruto da produção agropecuária', u: 'R$ milhões de 2025', p: 'azul', f: (c, a) => sv('vbp', c, a), ag: 'soma', fonte: 'IBGE (PAM, PEVS e PPM)',
    t: 'O valor da produção está concentrado no oeste baiano, no sul do Maranhão, no sudoeste do Piauí e no centro-leste do Tocantins. Anime os anos: os municípios piauienses e tocantinenses escurecem mais rápido que os baianos, o que confirma o deslocamento do dinamismo. O pico de 2022 reflete preços internacionais altos.' },
  c0: { r: 'Valor da produção de grãos e fibras', u: 'R$ milhões de 2025', p: 'azul', f: (c, a) => sv('c0', c, a), ag: 'soma', fonte: 'IBGE (PAM)',
    t: 'Os grãos estão em quase todos os municípios, mas com intensidade muito diferente. A mancha escura se expande do oeste baiano para o norte, pelo sul do Maranhão e do Piauí e pelo leste do Tocantins.' },
  c1: { r: 'Valor da produção de alimentos básicos (arroz, feijão, mandioca)', u: 'R$ milhões de 2025', p: 'laranja', f: (c, a) => sv('c1', c, a), ag: 'soma', fonte: 'IBGE (PAM)',
    t: 'Os alimentos básicos se concentraram nos projetos de arroz irrigado do oeste do Tocantins (Lagoa da Confusão, Formoso do Araguaia) e perderam peso nas roças do Maranhão e do Piauí. Compare 2013 com 2025.' },
  c2: { r: 'Valor dos produtos de origem animal (leite, ovos e mel)', u: 'R$ milhões de 2025', p: 'laranja', f: (c, a) => sv('c2', c, a), ag: 'soma', fonte: 'IBGE (PPM)',
    t: 'A pecuária de leite está presente em todos os municípios, com maior intensidade no oeste do Maranhão (Açailândia, Imperatriz) e no norte e centro do Tocantins. É essa base que o Pronaf financia.' },
  c7: { r: 'Valor do extrativismo da sociobiodiversidade (babaçu, pequi, açaí e outros)', u: 'R$ mil de 2025', p: 'verde', f: (c, a) => { const v = sv('c7', c, a); return v == null ? null : v * 1000; }, ag: 'soma', fonte: 'IBGE (PEVS)',
    t: 'O extrativismo está no centro e no norte do Maranhão, região dos babaçuais. Anime os anos: a cor clareia em todo o território, reflexo da queda de 83% na produção de amêndoa de babaçu desde 2005.' },
  prod: { r: 'Produtividade da terra (valor das lavouras por hectare colhido)', u: 'R$ mil por hectare, de 2025', p: 'roxo', f: (c, a) => sv('prod', c, a), ag: 'media', fonte: 'IBGE (PAM)',
    t: 'A produtividade é maior nos polos de grãos irrigados e de fruticultura e menor nas áreas de roça familiar. Os municípios menos produtivos cresceram mais rápido, mas a distância entre os extremos aumentou.' },
  cred: { r: 'Crédito rural contratado (todas as finalidades)', u: 'R$ milhões de 2025', p: 'azul', f: (c, a) => sv('cred', c, a), ag: 'soma', fonte: 'Banco Central do Brasil (Sicor)',
    t: 'O crédito rural acompanha a fronteira graneleira: os maiores volumes estão nos mesmos municípios que produzem mais grãos. O valor total chegou a R$ 37,2 bilhões em 2023 e recuou em 2024 e 2025.' },
  pronaf: { r: 'Crédito do Pronaf', u: 'R$ milhões de 2025', p: 'verde', f: (c, a) => sv('pronaf', c, a), ag: 'soma', fonte: 'Banco Central do Brasil (Sicor)',
    t: 'O Pronaf tem outra geografia: concentra-se no centro e no oeste do Maranhão e, a partir de 2023, no vale do Rio São Francisco, na Bahia (Serra do Ramalho, Carinhanha, Bom Jesus da Lapa). O valor quase dobrou entre 2022 e 2025.' },
  pronaf_estab: { r: 'Pronaf por estabelecimento familiar', u: 'R$ mil de 2025 por estabelecimento', p: 'verde', f: (c, a) => { const v = sv('pronaf', c, a); return (v == null || !M[c].esa) ? null : v * 1000 / M[c].esa; }, ag: 'razao', fonte: 'Banco Central do Brasil (Sicor) e IBGE (Censo Agropecuário 2017)',
    num: (c, a) => sv('pronaf', c, a) * 1000, den: c => M[c].esa,
    t: 'O valor por estabelecimento familiar mostra onde o crédito familiar é mais e menos intenso. Municípios claros têm muitas famílias e pouco Pronaf. O Tocantins, com poucos contratos de maior valor, alterna anos muito diferentes.' },
  pronaf_sh: { r: 'Participação do Pronaf no crédito rural', u: '% do crédito rural', p: 'verde', f: (c, a) => { const p = sv('pronaf', c, a), t = sv('cred', c, a); return (t > 0) ? p / t * 100 : null; }, ag: 'razao', fonte: 'Banco Central do Brasil (Sicor)',
    num: (c, a) => sv('pronaf', c, a), den: (c, a) => sv('cred', c, a),
    t: 'Nos municípios de fronteira o Pronaf é uma fração mínima do crédito; nos municípios de base familiar ele é a maior parte. No conjunto, a participação caiu de 7,4% em 2013 para 3,6% em 2022 e voltou a 9,0% em 2025.' },
  pronaf_pec: { r: 'Participação da pecuária no Pronaf', u: '% do Pronaf', p: 'laranja', f: (c, a) => { const p = sv('pronaf_pec', c, a), t = sv('pronaf', c, a); return (t > 0.05) ? p / t * 100 : null; }, ag: 'razao', fonte: 'Banco Central do Brasil (Sicor)',
    num: (c, a) => sv('pronaf_pec', c, a), den: (c, a) => sv('pronaf', c, a),
    t: 'Em quase todo o território a pecuária recebe mais de 80% do Pronaf. As poucas exceções estão em municípios com cadeias agrícolas ou extrativistas organizadas.' },
  paa: { r: 'Compras do Programa de Aquisição de Alimentos (PAA)', u: 'R$ mil de 2025', p: 'laranja', f: (c, a) => sv('paa', c, a), ag: 'soma', fonte: 'Ministério do Desenvolvimento e Assistência Social (PAA, inclusive PAA Leite)',
    t: 'Anime os anos para ver o encolhimento do PAA até 2022, quando só 115 municípios participaram, e a retomada a partir de 2023. Muitos municípios com muitas famílias agricultoras ainda não aparecem.' },
  pnae: { r: 'Compras da agricultura familiar pelo PNAE (redes municipais)', u: 'R$ mil de 2025', p: 'verde', f: (c, a) => sv('pnae', c, a), ag: 'soma', fonte: 'FNDE (PNAE)',
    t: 'O PNAE alcança quase todos os municípios, mas o valor depende do número de alunos e do esforço da prefeitura. Dados de 2018 e de 2023 em diante não foram publicados pelo FNDE.' },
  pnae_pct: { r: 'Parcela dos recursos do PNAE gasta com a agricultura familiar', u: '% dos recursos', p: 'verde', f: (c, a) => sv('pnae_pct', c, a), ag: 'razao', fonte: 'FNDE (PNAE)', q: [10, 20, 30, 40, 60, 80],
    num: (c, a) => sv('pnae', c, a), den: (c, a) => { const v = sv('pnae', c, a), p = sv('pnae_pct', c, a); return (p > 0) ? v / p * 100 : null; },
    t: 'A regra exige ao menos 30%. Em 2022, 63% dos municípios cumpriram (eram 22% em 2013). Os tons mais escuros cumprem; os claros ficam abaixo.' },
  dupla: { r: 'Área agrícola com dois ou mais cultivos por ano (dupla safra)', u: '% da área agrícola', p: 'roxo', f: (c, a) => sv('dupla', c, a), ag: 'razao', fonte: 'MapBiomas (Coleção 11)', q: [20, 40, 50, 60, 70, 80],
    num: (c, a) => sv('dupla', c, a) * sv('agri_ha', c, a) / 100, den: (c, a) => sv('agri_ha', c, a),
    t: 'A dupla safra se espalhou rapidamente a partir de 2019, primeiro no Tocantins e no sul do Maranhão, depois no Piauí e no oeste baiano. Em 2025 chegou a 70% da área agrícola.' },
  irrig: { r: 'Área irrigada (pivô central, inundação e outros sistemas)', u: 'mil hectares', p: 'azul', f: (c, a) => sv('irrig', c, a), ag: 'soma', fonte: 'MapBiomas (Coleção 11)',
    t: 'A irrigação tem duas geografias: pivôs centrais no oeste baiano (Barreiras, São Desidério, Jaborandi) e arroz por inundação no oeste do Tocantins (Lagoa da Confusão, Formoso do Araguaia).' },
  desmat: { r: 'Perda de vegetação nativa primária no ano', u: 'mil hectares', p: 'vermelho', f: (c, a) => sv('desmat', c, a), ag: 'soma', fonte: 'MapBiomas (Coleção 11)',
    t: 'A supressão de vegetação nativa se concentrou no sul do Maranhão, no sudoeste do Piauí, no oeste baiano e no leste do Tocantins, com pico em 2023. Ela avança também sobre municípios de base familiar do Maranhão.' },
};
const ORD = ['vbp', 'c0', 'c1', 'c2', 'c7', 'prod', 'cred', 'pronaf', 'pronaf_estab', 'pronaf_sh', 'pronaf_pec', 'paa', 'pnae', 'pnae_pct', 'dupla', 'irrig', 'desmat'];
function anosInd(k) { const map = { pnae: 'pnae', pnae_pct: 'pnae', dupla: 'dupla' }; return anosS(map[k] || 'vbp'); }
function aggF(k, a, ok) {
  const I = IND[k]; let s = 0, d = 0, n = 0;
  for (const c of COD) {
    if (!ok(c)) continue;
    if (I.ag === 'soma') { const v = I.f(c, a); if (v != null) s += v; }
    else if (I.ag === 'razao') { const x = I.num(c, a), y = I.den(c, a); if (x != null && y != null && isFinite(x) && isFinite(y)) { s += x; d += y; } }
    else { const v = I.f(c, a); if (v != null && v > 0) { s += v; n++; } }
  }
  if (I.ag === 'soma') return s; if (I.ag === 'razao') { const r = d ? s / d : null; return r == null ? null : (k === 'pronaf_estab') ? r : r * 100; }
  return n ? s / n : null;
}
function agregado(k, a) { return aggF(k, a, () => true); }
const listaE = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
const medianaV = v => { const x = v.filter(y => y != null && isFinite(y)).sort((p, q) => p - q); if (!x.length) return null; const h = x.length >> 1; return x.length % 2 ? x[h] : (x[h - 1] + x[h]) / 2; };
function fmtU(v, I) {
  if (v == null) return 'sem dado';
  const u = I.u;
  if (/^R\$ milhões/.test(u)) return v >= 1000 ? 'R$ ' + num(v / 1000, 1) + ' bilhões' : 'R$ ' + fmtBr(v) + ' milhões';
  if (/^R\$ mil por hectare/.test(u)) return 'R$ ' + fmtBr(v) + ' mil por hectare';
  if (/^R\$ mil de 2025 por estab/.test(u)) return 'R$ ' + fmtBr(v) + ' mil por estabelecimento';
  if (/^R\$ mil/.test(u)) return v >= 1000 ? 'R$ ' + num(v / 1000, 1) + ' milhões' : 'R$ ' + fmtBr(v) + ' mil';
  if (/^%/.test(u)) return fmtBr(v) + '%';
  if (/^mil hectares/.test(u)) return v >= 1000 ? num(v / 1000, 2) + ' milhões de hectares' : fmtBr(v) + ' mil hectares';
  return fmtBr(v) + ' ' + u;
}
function leituraDM() {
  const k = DM.k, I = IND[k], a = DM.a, ys = anosInd(k), a0 = ys[0], uf = DM.uf;
  const ok = c => !uf || M[c].uf === uf, ehSoma = I.ag === 'soma', pctU = /^%/.test(I.u);
  const adj = { BA: 'baiana', MA: 'maranhense', PI: 'piauiense', TO: 'tocantinense' };
  const esc = uf ? 'a porção ' + adj[uf] + ' do Matopiba' : 'o Matopiba';
  const F = v => fmtU(v, I);
  const vals = COD.filter(ok).map(c => [c, I.f(c, a)]).filter(x => x[1] != null);
  const pos = vals.filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
  const tot = aggF(k, a, ok), tot0 = aggF(k, a0, ok), med = medianaV(vals.map(x => x[1]));
  const P = [I.t];
  const nomeTop = pos.slice(0, 3).map(([c, v]) => `${M[c].n} (${M[c].uf}, ${F(v)})`);
  let p2 = ehSoma ? `Em ${a}, ${esc} somou ${F(tot)}.` : `Em ${a}, o valor ${I.ag === 'media' ? 'médio' : 'agregado'} para ${esc} foi de ${F(tot)}.`;
  p2 += ` O município típico (mediana entre os ${vals.length} com dado) registrou ${F(med)}`;
  p2 += nomeTop.length ? `, e os maiores valores foram os de ${listaE(nomeTop)}.` : '.';
  if (ehSoma && tot > 0 && pos.length > 10) { const t10 = pos.slice(0, 10).reduce((x, y) => x + y[1], 0); p2 += ` Os dez maiores municípios concentraram ${num(t10 / tot * 100, 0)}% do total${pos.length < vals.length ? `, e ${vals.length - pos.length} municípios não registraram valor` : ''}.`; }
  P.push(p2);
  if (a !== a0 && tot0 != null && tot != null) {
    if (ehSoma && tot0 > 0) { const v = (tot / tot0 - 1) * 100; P.push(`Em relação a ${a0}, primeiro ano da série, o total ${v >= 0 ? 'cresceu' : 'caiu'} ${num(Math.abs(v), 0)}%${I.u.includes('R$') ? ' em termos reais (já descontada a inflação)' : ''}.`); }
    else { const dlt = tot - tot0; P.push(`Em relação a ${a0}, o indicador ${dlt >= 0 ? 'subiu' : 'caiu'} ${pctU ? fmtBr(Math.abs(dlt)) + ' pontos percentuais' : F(Math.abs(dlt))} (era ${F(tot0)}).`); }
  }
  if (!uf) {
    const r = UFS.map(u => [u, aggF(k, a, c => M[c].uf === u)]).filter(x => x[1] != null).sort((x, y) => y[1] - x[1]);
    if (r.length) P.push(`Entre as quatro porções estaduais, ${ehSoma ? 'o maior total' : 'o maior valor'} em ${a} foi o ${{ BA: 'da Bahia', MA: 'do Maranhão', PI: 'do Piauí', TO: 'do Tocantins' }[r[0][0]]} (${F(r[0][1])}${ehSoma && tot ? ', ' + num(r[0][1] / tot * 100, 0) + '% do Matopiba' : ''}), seguido de ${listaE(r.slice(1).map(([u, v]) => UFN[u] + ' (' + F(v) + ')'))}. Use os botões “Destacar” para ver cada porção.`);
  } else {
    const tm = agregado(k, a);
    if (tm != null) P.push(ehSoma ? `A porção ${adj[uf]} respondeu por ${num(tot / tm * 100, 0)}% do total do Matopiba em ${a}.` : `No Matopiba como um todo, o valor em ${a} foi de ${F(tm)}.`);
  }
  document.getElementById('dm-leit-txt').innerHTML = P.map(p => `<p>${p}</p>`).join('');
}

/* ── 1. Visão geral ───────────────────────────────────────────── */
let DM = { k: 'vbp', a: 2025, uf: '', br: [], timer: null, mapa: null };
function initVisao() {
  const sel = document.getElementById('dm-ind');
  sel.innerHTML = ORD.map(k => `<option value="${k}">${IND[k].r}</option>`).join('');
  DM.mapa = novoMapa('#dm-mapa', { rotulo: 'Mapa dinâmico do indicador selecionado', tip: c => { const v = IND[DM.k].f(c, DM.a); return `<b>${nomeM(c)}</b><br>${IND[DM.k].r}, ${DM.a}: <b>${v == null ? 'sem dado' : fmtBr(v)}</b> <span class="m">${IND[DM.k].u}</span><br><span class="m">${TIPN[M[c].t]}</span>`; } });
  sel.onchange = () => { DM.k = sel.value; prepInd(); };
  const rg = document.getElementById('dm-ano');
  rg.oninput = () => { DM.a = +rg.value; desenhaDM(); };
  document.getElementById('dm-play').onclick = () => {
    const b = document.getElementById('dm-play');
    if (DM.timer) { clearInterval(DM.timer); DM.timer = null; b.textContent = '▶ Animar'; return; }
    const ys = anosInd(DM.k); if (DM.a === ys[ys.length - 1]) DM.a = ys[0];
    b.textContent = '❚❚ Pausar';
    DM.timer = setInterval(() => { const i = ys.indexOf(DM.a); if (i >= ys.length - 1) { clearInterval(DM.timer); DM.timer = null; b.textContent = '▶ Animar'; return; } DM.a = ys[i + 1]; rg.value = DM.a; desenhaDM(); }, 900);
    desenhaDM();
  };
  seg('#dm-uf', v => { DM.uf = v; desenhaDM(); });
  prepInd();
  // gráficos fixos
  const B = D.B; const cads = Object.keys(B.vbp_cadeia_serie);
  const ord = ['Grãos e fibras de commodity', 'Pecuária (produtos animais)', 'Alimentos básicos', 'Fruticultura e perenes', 'Cana-de-açúcar', 'Aquicultura', 'Extrativismo — energia/madeira', 'Olerícolas', 'Outras lavouras', 'Extrativismo — sociobiodiversidade'];
  const nomeCad = { 'Pecuária (produtos animais)': 'Pecuária (produtos de origem animal)', 'Extrativismo — energia/madeira': 'Carvão, lenha e madeira', 'Extrativismo — sociobiodiversidade': 'Sociobiodiversidade (extrativismo)', 'Grãos e fibras de commodity': 'Grãos e fibras' };
  chart('f-vbp-cad', { type: 'bar', data: { labels: ANOS.map(String), datasets: ord.filter(k => cads.includes(k)).map((k, i) => ({ label: nomeCad[k] || k, data: ANOS.map(a => B.vbp_cadeia_serie[k][a]), backgroundColor: CADC[i], stack: 's', casas: 2, prefixo: 'R$ ', sufixo: ' bi' })) },
    options: optsBase('R$ bilhões de 2025', { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: 'R$ bilhões de 2025' } } } }) });
  const cu = B.censo_uf;
  const lab = ['Estabelecimentos', 'Pessoal ocupado', 'Área', 'Valor da produção'];
  const ks = [['estab_af', 'estab'], ['pess_af', 'pess'], ['area_af', 'area'], ['vbpc_af', 'vbpc']];
  chart('f-af', { type: 'bar', data: { labels: lab, datasets: [...UFS.map(u => ({ label: UFN[u], data: ks.map(([x, y]) => cu[u][x] / cu[u][y] * 100), backgroundColor: UFC[u], casas: 1, sufixo: '%' })),
    { label: 'Matopiba', data: ks.map(([x, y]) => B.censo[x] / B.censo[y] * 100), backgroundColor: '#5b6670', casas: 1, sufixo: '%' }] }, options: optsBase('% do total', { scales: { y: { max: 100, title: { display: true, text: '% do total' } }, x: { grid: { display: false } } } }) });
}
function prepInd() {
  const k = DM.k, I = IND[k], ys = anosInd(k);
  const todos = []; for (const a of ys) for (const c of COD) todos.push(I.f(c, a));
  DM.br = I.q || quebras(todos, 7);
  if (!ys.includes(DM.a)) DM.a = ys[ys.length - 1];
  const rg = document.getElementById('dm-ano'); rg.min = ys[0]; rg.max = ys[ys.length - 1]; rg.step = 1; rg.value = DM.a;
  const pal = PAL[I.p];
  const itens = [[SEMV, 'zero ou sem dado']]; const br = DM.br;
  for (let i = 0; i <= br.length; i++) { const lo = i === 0 ? null : br[i - 1], hi = i < br.length ? br[i] : null; itens.push([pal[i] || pal[pal.length - 1], lo == null ? 'até ' + fmtBr(hi) : hi == null ? fmtBr(lo) + ' ou mais' : fmtBr(lo) + ' a ' + fmtBr(hi)]); }
  legenda('#dm-leg', I.r + ' (' + I.u + ')', itens);
  document.getElementById('dm-fonte').textContent = 'Fonte: ' + I.fonte + '; cálculo do autor. Classes iguais para todos os anos, o que permite comparar a evolução.';
  // série agregada
  const ser = ys.map(a => agregado(k, a));
  const ehSoma = I.ag === 'soma';
  const fator = ehSoma && (I.u.startsWith('R$ milhões')) ? 1 / 1000 : ehSoma && I.u.startsWith('R$ mil') ? 1 / 1000 : 1;
  const un = ehSoma && I.u.startsWith('R$ milhões') ? 'R$ bilhões de 2025' : ehSoma && I.u.startsWith('R$ mil') ? 'R$ milhões de 2025' : I.u;
  tit('dm-serie-tit', (ehSoma ? 'Total' : I.ag === 'media' ? 'Média simples' : 'Valor agregado') + ' dos 337 municípios: ' + I.r.charAt(0).toLowerCase() + I.r.slice(1) + ' (' + un + ').');
  DM.ser = chart('dm-serie', { type: 'line', data: { labels: ys.map(String), datasets: [{ label: I.r, data: ser.map(v => v == null ? null : v * fator), borderColor: '#004993', backgroundColor: 'rgba(0,73,147,.08)', fill: true, tension: .2, casas: 1,
    pointRadius: ys.map(a => a === DM.a ? 6 : 2), pointBackgroundColor: ys.map(a => a === DM.a ? '#f39325' : '#004993') }] }, options: optsBase(un, { plugins: { legend: { display: false } } }) });
  desenhaDM();
}
function desenhaDM() {
  const k = DM.k, I = IND[k], pal = PAL[I.p], a = DM.a;
  document.getElementById('dm-ano-lab').textContent = a;
  DM.mapa.pinta(c => { if (DM.uf && M[c].uf !== DM.uf) return '#f4f5f7'; const cl = classe(I.f(c, a), DM.br); return cl < 0 ? SEMV : pal[Math.min(cl, pal.length - 1)]; });
  tit('dm-tit', I.r + ' por município, ' + a + ' (' + I.u + ').');
  if (DM.ser) { const ys = anosInd(k); const ds = DM.ser.data.datasets[0]; ds.pointRadius = ys.map(x => x === a ? 6 : 2); ds.pointBackgroundColor = ys.map(x => x === a ? '#f39325' : '#004993'); DM.ser.update('none'); }
  const lst = COD.filter(c => !DM.uf || M[c].uf === DM.uf).map(c => [c, I.f(c, a)]).filter(x => x[1] != null && (I.ag !== 'razao' || k === 'pronaf_estab' ? true : true)).sort((x, y) => y[1] - x[1]).slice(0, 10);
  document.getElementById('dm-rank-tit').textContent = 'Dez maiores em ' + a + (DM.uf ? ' — ' + UFN[DM.uf] : '') + ' (' + I.u + ')';
  document.getElementById('dm-rank').innerHTML = lst.map(([c, v], i) => `<div class="it" style="--c:${UFC[M[c].uf]}" data-c="${c}"><span class="pos">${i + 1}</span><span>${M[c].n} <span class="uf">${M[c].uf}</span></span><span class="val">${fmtBr(v)}</span></div>`).join('');
  document.querySelectorAll('#dm-rank .it').forEach(e => e.onclick = () => abrirMun(e.dataset.c));
  leituraDM();
}

/* ── 2. Produção ──────────────────────────────────────────────── */
function initProducao() {
  const B = D.B;
  chart('f-vbp-uf', { type: 'line', data: { labels: ANOS.map(String), datasets: UFS.map(u => ({ label: UFN[u], data: ANOS.map(a => B.vbp_uf_serie[u][a]), borderColor: UFC[u], backgroundColor: UFC[u], tension: .2, casas: 2, prefixo: 'R$ ', sufixo: ' bi' })) }, options: optsBase('R$ bilhões de 2025') });
  const top = B.top20_2025.slice(0, 15);
  chart('f-top', { type: 'bar', data: { labels: top.map(t => t.nome + ' (' + t.uf + ')'), datasets: [{ label: 'Valor bruto da produção 2025', data: top.map(t => t.vbp), backgroundColor: top.map(t => UFC[t.uf]), casas: 2, prefixo: 'R$ ', sufixo: ' bi' }] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: ctx => 'Grãos e fibras: ' + num(top[ctx.dataIndex].graos_sh * 100, 0) + '% do valor' } } }, scales: { x: { title: { display: true, text: 'R$ bilhões de 2025' } }, y: { ticks: { font: { size: 11 } } } } } });
  const qlo = ['Grãos e fibras de commodity', 'Alimentos básicos', 'Pecuária (produtos animais)', 'Fruticultura e perenes', 'Olerícolas', 'Cana-de-açúcar', 'Aquicultura', 'Extrativismo — sociobiodiversidade', 'Extrativismo — energia/madeira', 'Outras lavouras'];
  const qn = D.cad;
  document.getElementById('t-ql').innerHTML = '<thead><tr><th>Cadeia produtiva</th>' + UFS.map(u => `<th>${UFN[u]}</th>`).join('') + '</tr></thead><tbody>' +
    qlo.map((k, i) => '<tr><td>' + qn[[0, 1, 2, 3, 6, 4, 5, 7, 8, 9][i]] + '</td>' + UFS.map(u => { const v = B.ql_uf_2025[u][k]; return `<td>${v > 1 ? '<b>' + num(v, 2) + '</b>' : num(v, 2)}</td>`; }).join('') + '</tr>').join('') + '</tbody>';
  const sel = document.getElementById('ql-cad'); sel.innerHTML = D.cad.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  const mp = novoMapa('#ql-mapa', { tip: c => `<b>${nomeM(c)}</b><br>Quociente locacional: <b>${M[c].ql[+sel.value] == null ? 'sem produção' : num(M[c].ql[+sel.value], 2)}</b>` });
  const br = [0.5, 1, 2, 5, 20]; const pal = ['#f1e7d8', '#e0c79f', '#9dc0e2', '#3a74b0', '#1d5594', '#00264c'];
  const pinta = () => { const i = +sel.value; mp.pinta(c => { const v = M[c].ql[i]; if (v == null || v <= 0) return SEMV; let k = 0; while (k < br.length && v >= br[k]) k++; return pal[k]; });
    tit('ql-tit', 'Quociente locacional municipal de ' + D.cad[i].toLowerCase() + ', média de 2023 a 2025.'); };
  legenda('#ql-leg', 'Quociente locacional', [[SEMV, 'sem produção'], [pal[0], 'menos de 0,5'], [pal[1], '0,5 a 1'], [pal[2], '1 a 2'], [pal[3], '2 a 5'], [pal[4], '5 a 20'], [pal[5], '20 ou mais']]);
  sel.onchange = pinta; pinta();
  const h = Object.entries(B.hhi_cadeia_2025).sort((a, b) => b[1] - a[1]);
  const nm = { 'Pecuária (produtos animais)': 'Pecuária (produtos de origem animal)', 'Extrativismo — energia/madeira': 'Carvão, lenha e madeira', 'Extrativismo — sociobiodiversidade': 'Sociobiodiversidade (extrativismo)' };
  chart('f-hhi', { type: 'bar', data: { labels: h.map(x => nm[x[0]] || x[0]), datasets: [{ label: 'Índice de Herfindahl-Hirschman', data: h.map(x => x[1]), backgroundColor: h.map(x => x[1] > 0.1 ? '#004993' : '#009f5e'), casas: 3 }] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { font: { size: 11 } } } } } });
  chart('f-cr', { type: 'line', data: { labels: ANOS.map(String), datasets: [{ label: 'Cinco maiores municípios', data: ANOS.map(a => B.cr_serie[a].cr5 * 100), borderColor: '#004993', casas: 1, sufixo: '%' }, { label: 'Dez maiores municípios', data: ANOS.map(a => B.cr_serie[a].cr10 * 100), borderColor: '#f39325', casas: 1, sufixo: '%' }] },
    options: optsBase('% do valor da produção', { scales: { y: { min: 0, max: 60, title: { display: true, text: '% do valor da produção' } }, x: { grid: { display: false } } } }) });
}

/* ── 3. Crescimento ───────────────────────────────────────────── */
function initCresc() {
  const B = D.B;
  const desenhaSS = k => { const ss = B[k].uf; const ef = [['nacional', 'Efeito regional', '#7ea7ce'], ['estrutural', 'Efeito estrutural', '#009f5e'], ['competitivo', 'Efeito competitivo', '#004993'], ['alocativo', 'Efeito alocativo', '#f39325']];
    chart('f-ss', { type: 'bar', data: { labels: UFS.map(u => UFN[u]), datasets: [...ef.map(([e, l, c]) => ({ label: l, data: UFS.map(u => ss[u][e] / 1e9), backgroundColor: c, casas: 2, prefixo: 'R$ ', sufixo: ' bi' })),
      { type: 'line', label: 'Variação total', data: UFS.map(u => ss[u].total / 1e9), showLine: false, pointStyle: 'rectRot', pointRadius: 8, backgroundColor: '#111', borderColor: '#111', casas: 2, prefixo: 'R$ ', sufixo: ' bi' }] }, options: optsBase('R$ bilhões de 2025') }); };
  seg('#ss-per', desenhaSS); desenhaSS('ss_2013_2025');
  const sc = B.conv_beta.scatter; const b = B.conv_beta.beta; const mx = sc.reduce((s, p) => s + p[0], 0) / sc.length, my = sc.reduce((s, p) => s + p[1], 0) / sc.length; const a0 = my - b * mx;
  const xs = sc.map(p => p[0]); const x0 = Math.min(...xs), x1 = Math.max(...xs);
  chart('f-conv', { type: 'scatter', data: { datasets: [{ label: 'Municípios', data: sc.map(p => ({ x: p[0], y: p[1] * 100 })), backgroundColor: 'rgba(0,73,147,.45)', pointRadius: 3, casas: 2 },
    { type: 'line', label: 'Reta de regressão', data: [{ x: x0, y: (a0 + b * x0) * 100 }, { x: x1, y: (a0 + b * x1) * 100 }], borderColor: '#f39325', pointRadius: 0, semTooltip: true }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'nearest', intersect: true }, plugins: { legend: { position: 'bottom' } }, scales: { x: { title: { display: true, text: 'Logaritmo da produtividade da terra em 2013' } }, y: { title: { display: true, text: 'Crescimento anual 2013–2025 (%)' } } } } });
  const sg = B.conv_sigma, su = B.conv_sigma_uf;
  chart('f-sigma', { type: 'line', data: { labels: ANOS.map(String), datasets: [{ label: 'Matopiba', data: ANOS.map(a => sg[a]), borderColor: '#111', borderWidth: 3, casas: 3 }, ...UFS.map(u => ({ label: UFN[u], data: ANOS.map(a => su[u][a]), borderColor: UFC[u], casas: 3 }))] }, options: optsBase('Desvio-padrão do logaritmo') });
  const cu = B.conv_beta_uf;
  document.getElementById('t-conv').innerHTML = '<thead><tr><th>Porção estadual</th><th>Municípios</th><th>β</th><th>Estatística t</th><th>Meia-vida (anos)</th><th>Diagnóstico</th></tr></thead><tbody>' +
    [...['TO', 'MA', 'PI', 'BA'].map(u => [UFN[u], cu[u]]), ['Matopiba', B.conv_beta]].map(([n, r]) => `<tr><td>${n}</td><td>${r.n}</td><td>${num(r.beta, 3)}</td><td>${num(r.t, 2)}</td><td>${r.p < 0.05 ? num(r.meia_vida, 0) : '—'}</td><td>${r.p < 0.05 ? 'Converge (significativo)' : 'Sem convergência significativa'}</td></tr>`).join('') + '</tbody>';
}

/* ── 4. Crédito ───────────────────────────────────────────────── */
function initCredito() {
  const C = D.C;
  const gr = [['Pronaf', '#00773d'], ['Pronamp', '#009f5e'], ['Outros programas', '#7ea7ce'], ['Sem programa', '#004993']];
  const desenha = m => { const tot = ANOS.map(a => gr.reduce((s, [g]) => s + C.credito_grupo[g][a], 0));
    chart('f-cred', { type: 'bar', data: { labels: ANOS.map(String), datasets: gr.map(([g, c]) => ({ label: g === 'Sem programa' ? 'Sem programa específico' : g, data: ANOS.map((a, i) => m === 'v' ? C.credito_grupo[g][a] : C.credito_grupo[g][a] / tot[i] * 100), backgroundColor: c, stack: 's', casas: m === 'v' ? 2 : 1, prefixo: m === 'v' ? 'R$ ' : '', sufixo: m === 'v' ? ' bi' : '%' })) },
      options: optsBase(m === 'v' ? 'R$ bilhões de 2025' : '% do crédito rural', { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, max: m === 'v' ? undefined : 100, title: { display: true, text: m === 'v' ? 'R$ bilhões de 2025' : '% do crédito rural' } } } }) }); };
  seg('#cr-modo', desenha); desenha('v');
  chart('f-pron-ativ', { type: 'bar', data: { labels: ANOS.map(String), datasets: [{ label: 'Pecuária', data: ANOS.map(a => C.pronaf_atividade['Pecuária'][a]), backgroundColor: '#f39325', stack: 's', casas: 2, prefixo: 'R$ ', sufixo: ' bi', yAxisID: 'y' },
    { label: 'Agrícola', data: ANOS.map(a => C.pronaf_atividade['Agrícola'][a]), backgroundColor: '#00773d', stack: 's', casas: 2, prefixo: 'R$ ', sufixo: ' bi', yAxisID: 'y' },
    { type: 'line', label: '% pecuária (eixo direito)', data: ANOS.map(a => C.pronaf_pec_share[a] * 100), borderColor: '#00264c', yAxisID: 'y2', casas: 1, sufixo: '%' }] },
    options: optsBase('', { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: 'R$ bilhões de 2025' } }, y2: { position: 'right', min: 0, max: 100, grid: { display: false }, title: { display: true, text: '% pecuária' } } } }) });
  const subs = ['Pronaf B (microcrédito)', 'Custeio', 'Mais Alimentos (investimento)', 'Reforma agrária', 'Pronaf Mulher', 'Bioeconomia', 'Semiárido', 'Floresta e agroecologia', 'Pronaf Jovem'];
  chart('f-pron-sub', { type: 'bar', data: { labels: subs, datasets: [2019, 2023, 2025].map((a, i) => ({ label: String(a), data: subs.map(s => C.pronaf_sub[s][a] * 1000), backgroundColor: ['#b4d0e7', '#3a74b0', '#00264c'][i], casas: 0, prefixo: 'R$ ', sufixo: ' mi' })) },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { x: { title: { display: true, text: 'R$ milhões de 2025' } }, y: { ticks: { font: { size: 11 } } } } } });
  const ordv = ['Pecuária', 'Grãos e fibras de commodity', 'Alimentos básicos', 'Fruticultura e perenes', 'Extrativismo — sociobiodiversidade', 'Aquicultura e pesca', 'Cana-de-açúcar', 'Olerícolas'];
  const nv = { 'Grãos e fibras de commodity': 'Grãos e fibras', 'Extrativismo — sociobiodiversidade': 'Sociobiodiversidade' };
  chart('f-vies', { type: 'bar', data: { labels: ordv.map(k => nv[k] || k), datasets: [{ label: 'Participação no Pronaf (produto especificado)', data: ordv.map(k => C.pronaf_cadeia_share_espec[k] * 100), backgroundColor: '#00773d', casas: 1, sufixo: '%' }, { label: 'Participação no valor bruto da produção', data: ordv.map(k => C.vbp_cadeia_share_2325[k] * 100), backgroundColor: '#004993', casas: 1, sufixo: '%' }] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { x: { max: 100, title: { display: true, text: '%' } } } } });
  const cul = ['Soja', 'Milho', 'Algodão', 'Arroz', 'Feijão', 'Mandioca']; const cv = C.cobertura_area;
  const m3 = (k, f) => [2023, 2024, 2025].reduce((s, a) => s + (cv[k][a][f] || 0), 0) / 3 * 100;
  chart('f-cob', { type: 'bar', data: { labels: cul, datasets: [{ label: 'Todo o crédito de custeio', data: cul.map(k => m3(k, 'cob')), backgroundColor: '#004993', casas: 1, sufixo: '%' }, { label: 'Pronaf', data: cul.map(k => m3(k, 'cob_pronaf')), backgroundColor: '#00773d', casas: 2, sufixo: '%' }] }, options: optsBase('% da área colhida') });
  chart('f-proagro', { type: 'line', data: { labels: ANOS.map(String), datasets: [['Pronaf', '#00773d'], ['Pronamp', '#009f5e'], ['Sem programa', '#004993']].map(([g, c]) => ({ label: g === 'Sem programa' ? 'Sem programa específico' : g, data: ANOS.map(a => (C.seguro_custeio_agric[g][a].proagro || 0) * 100), borderColor: c, casas: 1, sufixo: '%' })) },
    options: optsBase('% do custeio agrícola com Proagro', { scales: { y: { min: 0, max: 100, title: { display: true, text: '% do custeio agrícola com Proagro' } }, x: { grid: { display: false } } } }) });
  const fts = ['FNE', 'FNO', 'Obrigatórios (MCR 6.2)', 'Poupança rural', 'LCA', 'Recursos livres', 'BNDES', 'Outras fontes']; const fc = ['#00773d', '#03979d', '#3a74b0', '#7ea7ce', '#f39325', '#914c15', '#5b6670', '#b4d0e7'];
  const gps = ['Pronaf', 'Pronamp', 'Sem programa', 'Outros programas'];
  chart('f-fontes', { type: 'bar', data: { labels: gps.map(g => g === 'Sem programa' ? 'Sem programa específico' : g), datasets: fts.map((f, i) => ({ label: f === 'Obrigatórios (MCR 6.2)' ? 'Obrigatórios' : f, data: gps.map(g => C.fonte_grupo_2325[g][f] || 0), backgroundColor: fc[i], stack: 's', casas: 2, prefixo: 'R$ ', sufixo: ' bi' })) },
    options: optsBase('R$ bilhões de 2025 por ano', { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: 'R$ bilhões de 2025 por ano' } } } }) });
  const pts = COD.map(c => { const p = [2023, 2024, 2025].map(a => sv('pronaf', c, a)).reduce((s, v) => s + (v || 0), 0) / 3; return { x: M[c].esa, y: p, c }; }).filter(p => p.x > 0 && p.y > 0);
  chart('f-pron-estab', { type: 'scatter', data: { datasets: UFS.map(u => ({ label: UFN[u], data: pts.filter(p => M[p.c].uf === u), backgroundColor: UFC[u], pointRadius: 3.5, casas: 1 })) },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'nearest', intersect: true }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: ctx => nomeM(ctx.raw.c) + ': ' + num(ctx.raw.x, 0) + ' estabelecimentos; Pronaf R$ ' + num(ctx.raw.y, 1) + ' milhões por ano' } } },
      scales: { x: { type: 'logarithmic', ticks: { callback: logTick }, title: { display: true, text: 'Estabelecimentos familiares (2017)' } }, y: { type: 'logarithmic', ticks: { callback: logTick }, title: { display: true, text: 'Pronaf, R$ milhões por ano (2023–2025)' } } } } });
  const mi = C.micro_estadual['2025'];
  const linhas = [['Grandes produtores (% do valor)', mi.categoria['Grande'] * 100, '%'], ['Médios produtores (% do valor)', mi.categoria['Médio'] * 100, '%'], ['Pequenos produtores (% do valor)', mi.categoria['Pequeno'] * 100, '%'],
    ['Juros médios do Pronaf (% ao ano)', mi.juros_medio['Pronaf'], '%'], ['Juros médios do Pronamp (% ao ano)', mi.juros_medio['Pronamp'], '%'], ['Juros médios sem programa (% ao ano)', mi.juros_medio['Sem programa'], '%'],
    ['Banco do Nordeste no Pronaf (% do valor)', mi.if_pronaf['Banco do Nordeste'] * 100, '%'], ['Banco do Brasil no Pronaf (% do valor)', mi.if_pronaf['Banco do Brasil'] * 100, '%'], ['Banco da Amazônia no Pronaf (% do valor)', mi.if_pronaf['Banco da Amazônia'] * 100, '%'],
    ['Cooperativas e bancos privados no crédito total (% do valor)', mi.if_total['Outras instituições (cooperativas e bancos privados)'] * 100, '%'],
    ['Operações do Pronaf B (microcrédito)', mi.pronafB_n, ''], ['Valor médio do Pronaf B (R$ de 2025)', mi.pronafB_ticket, 'R$']];
  document.getElementById('t-micro').innerHTML = '<thead><tr><th>Indicador (2025)</th><th>Valor</th></tr></thead><tbody>' + linhas.map(([l, v, u]) => `<tr><td>${l}</td><td>${u === 'R$' ? 'R$ ' + num(v, 0) : u === '%' ? num(v, 1) + '%' : num(v, 0)}</td></tr>`).join('') + '</tbody>';
}

/* ── 5. Agrodinâmica ──────────────────────────────────────────── */
let AG = { i: 0, a: 2025, modo: 'q', timer: null, mapa: null };
function quarteis(vals) {
  const arr = Object.entries(vals).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); const tot = arr.reduce((s, x) => s + x[1], 0); let acc = 0; const q = {};
  for (const [c, v] of arr) { const prev = acc / tot * 100; q[c] = prev < 25 ? 4 : prev < 50 ? 3 : prev < 75 ? 2 : 1; acc += v; }
  let K = arr.length, d = 0; for (const [, v] of arr) d += Math.abs(v / tot - 1 / K); const conc = K > 1 ? K / (K - 1) * d / 2 : null;
  let sx = 0, sy = 0; for (const [c, v] of arr) { sx += G.cen[c][0] * v; sy += G.cen[c][1] * v; }
  const uf = {}; for (const u of UFS) uf[u] = 0; for (const [c, v] of arr) uf[M[c].uf] += v / tot;
  return { q, tot, n: K, g50: Object.values(q).filter(x => x >= 3).length, conc, cg: tot ? [sx / tot, sy / tot] : null, uf };
}
function initAgro() {
  const sel = document.getElementById('ag-prod'); sel.innerHTML = D.ag.map((p, i) => `<option value="${i}">${p.n}</option>`).join('');
  AG.mapa = novoMapa('#ag-mapa', { tip: c => { const P = D.ag[AG.i]; const k = P.anos.indexOf(AG.a); const v = P.v[c][k]; const q = AG.cur.q[c]; return `<b>${nomeM(c)}</b><br>${P.n}, ${AG.a}: <b>${num(v, 0)}</b> <span class="m">${P.u}</span><br>${q ? 'Quartel ' + q + (q >= 3 ? ' (grupo G50)' : '') : 'Sem produção'}`; } });
  sel.onchange = () => { AG.i = +sel.value; prepAgro(); };
  const rg = document.getElementById('ag-ano'); rg.oninput = () => { AG.a = +rg.value; desenhaAgro(); };
  seg('#ag-modo', v => { AG.modo = v; desenhaAgro(); });
  document.getElementById('ag-play').onclick = () => { const b = document.getElementById('ag-play'); const ys = D.ag[AG.i].anos;
    if (AG.timer) { clearInterval(AG.timer); AG.timer = null; b.textContent = '▶ Animar'; return; }
    if (AG.a === ys[ys.length - 1]) AG.a = ys[0]; b.textContent = '❚❚ Pausar';
    AG.timer = setInterval(() => { const i = ys.indexOf(AG.a); if (i >= ys.length - 1) { clearInterval(AG.timer); AG.timer = null; b.textContent = '▶ Animar'; return; } AG.a = ys[i + 1]; rg.value = AG.a; desenhaAgro(); }, 700); desenhaAgro(); };
  prepAgro();
  // tabela-resumo
  const nm = { 'Algodão herbáceo': 'Algodão herbáceo', 'Carvão vegetal (extração)': 'Carvão vegetal', 'Crédito Pronaf': 'Crédito do Pronaf', 'Crédito não Pronaf': 'Crédito fora do Pronaf' };
  const rows = Object.entries(D.AG).map(([k, r]) => { const a0 = r.anos[0], a1 = r.anos[r.anos.length - 1], p0 = r.por_ano[a0], p1 = r.por_ano[a1];
    const lid0 = Object.entries(r.uf_dist[a0]).sort((a, b) => b[1] - a[1])[0], lid1 = Object.entries(r.uf_dist[a1]).sort((a, b) => b[1] - a[1])[0];
    return `<tr><td>${nm[k] || k}</td><td>${a0}–${a1}</td><td>${p0.Q4 + p0.Q3} → ${p1.Q4 + p1.Q3}</td><td>${num(p0.conc, 2)} → ${num(p1.conc, 2)}</td><td>${lid0[0]} ${num(lid0[1] * 100, 0)}% → ${lid1[0]} ${num(lid1[1] * 100, 0)}%</td><td>${num(r.L1_uf[a0 + '-' + a1], 2)}</td><td>${num(r.cantor['G50|' + a0 + '-' + a1], 2)}</td><td>${num(r.cg_km.total_direto, 0)}</td></tr>`; });
  document.getElementById('t-agro').innerHTML = '<thead><tr><th>Produto</th><th>Período</th><th>Municípios no G50</th><th>Concentração</th><th>Porção líder</th><th>L1</th><th>Cantor</th><th>Centro (km)</th></tr></thead><tbody>' + rows.join('') + '</tbody>';
}
function prepAgro() {
  const P = D.ag[AG.i]; const ys = P.anos;
  AG.todos = {}; for (const a of ys) { const k = ys.indexOf(a); const vals = {}; for (const c of COD) vals[c] = P.v[c][k]; AG.todos[a] = quarteis(vals); }
  if (!ys.includes(AG.a)) AG.a = ys[ys.length - 1];
  const rg = document.getElementById('ag-ano'); rg.min = ys[0]; rg.max = ys[ys.length - 1]; rg.value = AG.a;
  const div = P.u.startsWith('R$') ? 1e6 : P.u === 'cabeças' ? 1e6 : P.u === 'mil litros' ? 1e3 : 1e3;
  const un = P.u.startsWith('R$') ? 'R$ bilhões de 2025' : P.u === 'cabeças' ? 'milhões de cabeças' : P.u === 'mil litros' ? 'milhões de litros' : 'mil toneladas';
  AG.serie = chart('ag-serie', { type: 'line', data: { labels: ys.map(String), datasets: [{ label: 'Produção total (' + un + ')', data: ys.map(a => AG.todos[a].tot / div), borderColor: '#004993', yAxisID: 'y', casas: 1 },
    { label: 'Municípios no G50 (eixo direito)', data: ys.map(a => AG.todos[a].g50), borderColor: '#f39325', yAxisID: 'y2', casas: 0 }] },
    options: optsBase('', { scales: { y: { title: { display: true, text: un } }, y2: { position: 'right', grid: { display: false }, title: { display: true, text: 'municípios' }, min: 0 }, x: { grid: { display: false } } } }) });
  tit('ag-serie-tit', P.n + ': produção total e número de municípios que concentram metade da produção (G50), ' + ys[0] + '–' + ys[ys.length - 1] + '.');
  desenhaAgro();
}
function desenhaAgro() {
  const P = D.ag[AG.i]; const ys = P.anos; const a = AG.a; const cur = AG.todos[a]; AG.cur = cur; const ini = AG.todos[ys[0]];
  document.getElementById('ag-ano-lab').textContent = a;
  const QCOL = { 4: '#00264c', 3: '#3a74b0', 2: '#9dc0e2', 1: '#dfe9f4' };
  if (AG.modo === 'q') {
    AG.mapa.pinta(c => cur.q[c] ? QCOL[cur.q[c]] : SEMV);
    legenda('#ag-leg', 'Quartéis de ' + a, [[QCOL[4], 'Quartel 4: municípios que fazem os primeiros 25%'], [QCOL[3], 'Quartel 3: de 25% a 50%'], [QCOL[2], 'Quartel 2: de 50% a 75%'], [QCOL[1], 'Quartel 1: os 25% finais'], [SEMV, 'sem produção']]);
  } else {
    AG.mapa.pinta(c => { const s0 = (ini.q[c] || 0) >= 3, s1 = (cur.q[c] || 0) >= 3; return s0 && s1 ? '#ffcd1c' : s0 ? '#d62828' : s1 ? '#3a74b0' : (cur.q[c] ? '#eef0f2' : SEMV); });
    legenda('#ag-leg', 'Grupo G50: ' + ys[0] + ' → ' + a, [['#ffcd1c', 'no G50 nos dois anos'], ['#d62828', 'saiu do G50'], ['#3a74b0', 'entrou no G50'], ['#eef0f2', 'produz, fora do G50'], [SEMV, 'sem produção']]);
  }
  // trajetória do centro de gravidade
  const pts = ys.filter(y => y <= a).map(y => AG.todos[y].cg).filter(Boolean);
  AG.mapa.ov.innerHTML = (pts.length > 1 ? `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#d62828" stroke-width="2.5" stroke-linejoin="round"/>` : '') +
    pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 6 : 2.2}" fill="${i === pts.length - 1 ? '#d62828' : '#fff'}" stroke="#d62828" stroke-width="1.5"/>`).join('');
  tit('ag-tit', P.n + ': ' + (AG.modo === 'q' ? 'quartéis de produção' : 'municípios que entraram e saíram do grupo G50 desde ' + ys[0]) + ', ' + a + '.');
  const un = P.u.startsWith('R$') ? 'R$ milhões' : P.u === 'cabeças' ? 'mil cabeças' : P.u === 'mil litros' ? 'milhões de litros' : 'mil t';
  const dv = P.u.startsWith('R$') ? 1e3 : P.u === 'mil litros' ? 1e3 : 1e3;
  const kp = [['Produção total, ' + a, num(cur.tot / dv, 0) + ' ' + un, 'em ' + ys[0] + ': ' + num(ini.tot / dv, 0) + ' ' + un],
    ['Municípios produtores', num(cur.n, 0), 'em ' + ys[0] + ': ' + num(ini.n, 0)],
    ['Municípios no G50', num(cur.g50, 0), 'em ' + ys[0] + ': ' + num(ini.g50, 0)],
    ['Indicador de concentração', num(cur.conc, 2), 'em ' + ys[0] + ': ' + num(ini.conc, 2) + ' (0 a 1)']];
  document.getElementById('ag-kpis').innerHTML = kp.map(([r, v, s], i) => `<div class="kpi ${['', 'verde', 'laranja', ''][i]}"><div class="r">${r}</div><div class="v" style="font-size:22px">${v}</div><div class="s">${s}</div></div>`).join('');
  if (AG.serie) { const ds = AG.serie.data.datasets; ds.forEach(d => { d.pointRadius = ys.map(y => y === a ? 6 : 2); }); AG.serie.update('none'); }
  chart('ag-uf', { type: 'bar', data: { labels: UFS.map(u => UFN[u]), datasets: [{ label: String(ys[0]), data: UFS.map(u => ini.uf[u] * 100), backgroundColor: '#b4d0e7', casas: 1, sufixo: '%' }, { label: String(a), data: UFS.map(u => cur.uf[u] * 100), backgroundColor: UFS.map(u => UFC[u]), casas: 1, sufixo: '%' }] }, options: optsBase('% da produção', { scales: { y: { min: 0, max: 100, title: { display: true, text: '% da produção' } }, x: { grid: { display: false } } } }) });
}

/* ── 6. Território ────────────────────────────────────────────── */
function initTerritorio() {
  const T = D.T;
  const mp = novoMapa('#tr-mapa', { tip: c => `<b>${nomeM(c)}</b><br>${TIPN[M[c].t]}<br>${QN[M[c].q]}<br><span class="m">Índice de coexistência: ${num(M[c].ci, 2)}</span>` });
  const desenha = m => { if (m === 't') { mp.pinta(c => TIPC[M[c].t]); legenda('#tr-leg', 'Perfil municipal', TIPN.map((n, i) => [TIPC[i], n + ' (' + COD.filter(c => M[c].t === i).length + ')'])); tit('tr-tit', 'Perfis municipais segundo o agrupamento k-means.'); }
    else { mp.pinta(c => QC[M[c].q]); legenda('#tr-leg', 'Quadrante de coexistência', QN.map((n, i) => [QC[i], n + ' (' + COD.filter(c => M[c].q === i).length + ')'])); tit('tr-tit', 'Quadrantes de coexistência entre agronegócio e bioeconomia e agricultura familiar.'); } };
  seg('#tr-modo', desenha); desenha('t');
  const mA = T.coex_med.A, mB = T.coex_med.B;
  chart('f-coex', { type: 'scatter', data: { datasets: [...QN.map((n, i) => ({ label: n, data: COD.filter(c => M[c].q === i).map(c => ({ x: M[c].ea, y: M[c].eb, c })), backgroundColor: QC[i], pointRadius: 3.5 })),
    { type: 'line', label: 'mediana A', data: [{ x: mA, y: 0.15 }, { x: mA, y: 0.85 }], borderColor: '#888', borderDash: [4, 4], pointRadius: 0, semLegenda: true, semTooltip: true },
    { type: 'line', label: 'mediana B', data: [{ x: 0, y: mB }, { x: 1, y: mB }], borderColor: '#888', borderDash: [4, 4], pointRadius: 0, semLegenda: true, semTooltip: true }] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'nearest', intersect: true }, onClick: (e, els) => { if (els.length) { const r = els[0]; const p = graf['f-coex'].data.datasets[r.datasetIndex].data[r.index]; if (p.c) abrirMun(p.c); } },
      plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: ctx => ctx.raw.c ? nomeM(ctx.raw.c) + ' — agronegócio ' + num(ctx.raw.x, 2) + '; agricultura familiar ' + num(ctx.raw.y, 2) : '' } } },
      scales: { x: { min: 0, max: 1, title: { display: true, text: 'Eixo do agronegócio (0 a 1)' } }, y: { min: 0.15, max: 0.85, title: { display: true, text: 'Eixo da bioeconomia e da agricultura familiar (0 a 1)' } } } } });
  const tp = D.T.tipo_perfil; const TN = D.tipos;
  const cont = TN.map((t, i) => COD.filter(c => M[c].t === i).length);
  document.getElementById('t-tipo').innerHTML = '<thead><tr><th>Perfil</th><th>Municípios</th><th>VBP 2025 (R$ bi)</th><th>Grãos no VBP</th><th>Estabelecimentos familiares (mil)</th><th>População rural (mil)</th><th>Pronaf (R$ mi/ano)</th><th>Vegetação nativa</th><th>Dupla safra 2025</th><th>Vegetação suprimida 2019–2025 (mil ha)</th></tr></thead><tbody>' +
    TN.map((t, i) => `<tr><td><span class="chip" style="background:${TIPC[i]}">&nbsp;</span>${TIPN[i]}</td><td>${cont[i]}</td><td>${num(T.tipo_vbp_2025[t], 1)}</td><td>${num(tp[t].graos_sh * 100, 0)}%</td><td>${num(T.tipo_estab_af[t] / 1000, 1)}</td><td>${num(T.tipo_pop_rural[t] / 1000, 0)}</td><td>${num(T.tipo_pronaf[t] * 1000, 0)}</td><td>${num(tp[t].pct_nativo * 100, 0)}%</td><td>${num(T.dupla_tipo_2025[t] * 100, 0)}%</td><td>${num(T.desmat_19_25_tipo[t] / 1000, 0)}</td></tr>`).join('') + '</tbody>';
}

/* ── 7. Compras públicas ──────────────────────────────────────── */
function initCompras() {
  const T = D.T;
  chart('f-paa', { type: 'line', data: { labels: ANOS.map(String), datasets: [{ label: 'PAA (inclui PAA Leite)', data: ANOS.map(a => T.paa_serie[a]), borderColor: '#f39325', backgroundColor: '#f39325', casas: 1, prefixo: 'R$ ', sufixo: ' mi' },
    { label: 'PNAE – compras da agricultura familiar', data: ANOS.map(a => (a <= 2022 && a !== 2018) ? T.pnae_af_serie[a] : null), borderColor: '#00773d', backgroundColor: '#00773d', spanGaps: false, casas: 1, prefixo: 'R$ ', sufixo: ' mi' }] }, options: optsBase('R$ milhões de 2025') });
  chart('f-pnae30', { type: 'bar', data: { labels: ANOS.map(String), datasets: [{ label: 'Municípios que cumprem os 30% do PNAE (% dos com dados)', data: ANOS.map(a => (a <= 2022 && T.pnae_30_serie[a] != null) ? T.pnae_30_serie[a] * 100 : null), backgroundColor: '#00773d', casas: 0, sufixo: '%', yAxisID: 'y' },
    { type: 'line', label: 'Municípios atendidos pelo PAA (eixo direito)', data: ANOS.map(a => T.paa_munis[a]), borderColor: '#f39325', yAxisID: 'y2', casas: 0 }] },
    options: optsBase('', { scales: { y: { min: 0, max: 100, title: { display: true, text: '% dos municípios' } }, y2: { position: 'right', min: 0, max: 337, grid: { display: false }, title: { display: true, text: 'municípios' } }, x: { grid: { display: false } } } }) });
  const mp = novoMapa('#cp-mapa', { tip: c => `<b>${nomeM(c)}</b><br>${STN[M[c].s]}<br>Estabelecimentos familiares: ${num(M[c].esa, 0)}<br>Compra pública 2022: R$ ${num(M[c].dem, 0)} mil (R$ ${num(M[c].de, 0)} por estabelecimento)` });
  mp.pinta(c => STC[M[c].s]);
  legenda('#cp-leg', 'Situação em 2022', STN.map((n, i) => [STC[i], n + ' (' + COD.filter(c => M[c].s === i).length + ')']));
  const sub = COD.filter(c => M[c].s === 0).sort((a, b) => M[b].esa - M[a].esa);
  document.getElementById('t-sub').innerHTML = '<thead><tr><th>Município</th><th>Estabelecimentos familiares</th><th>Compra pública 2022 (R$ mil)</th><th>R$ por estabelecimento</th></tr></thead><tbody>' +
    sub.map(c => `<tr data-c="${c}"><td>${nomeM(c)}</td><td>${num(M[c].esa, 0)}</td><td>${num(M[c].dem, 0)}</td><td>${num(M[c].de, 0)}</td></tr>`).join('') + '</tbody>';
  document.querySelectorAll('#t-sub tbody tr').forEach(tr => tr.onclick = () => abrirMun(tr.dataset.c));
}

/* ── 8. Intensificação ────────────────────────────────────────── */
function initIntens() {
  const T = D.T; const Y17 = ANOS.filter(a => a >= 2017);
  chart('f-dupla', { type: 'line', data: { labels: Y17.map(String), datasets: [{ label: 'Matopiba', data: Y17.map(a => T.dupla_pct[a] * 100), borderColor: '#111', borderWidth: 3, casas: 1, sufixo: '%' }, ...UFS.map(u => ({ label: UFN[u], data: Y17.map(a => T.dupla_pct_uf[u][a] * 100), borderColor: UFC[u], casas: 1, sufixo: '%' }))] },
    options: optsBase('% da área agrícola', { scales: { y: { min: 0, max: 100, title: { display: true, text: '% da área agrícola' } }, x: { grid: { display: false } } } }) });
  const Y5 = []; for (let a = 2005; a <= 2025; a++) Y5.push(a);
  const ss = T.segunda_safra;
  chart('f-2safra', { type: 'line', data: { labels: Y5.map(String), datasets: [['Milho de segunda safra', '#f39325'], ['Algodão de segunda safra', '#004993']].map(([k, c]) => ({ label: k, data: Y5.map(a => ss[k][a] / 1e6), borderColor: c, backgroundColor: c, casas: 2, sufixo: ' Mha' })) }, options: optsBase('milhões de hectares') });
  const Y90 = []; for (let a = 1990; a <= 2025; a++) Y90.push(a);
  const ir = T.irrig_serie;
  chart('f-irrig', { type: 'line', data: { labels: Y90.map(String), datasets: [['Center Pivot Irrigation', 'Pivô central', '#004993'], ['Flooding', 'Inundação (arroz)', '#03979d'], ['Other irrigation systems', 'Outros sistemas', '#7ea7ce']].map(([k, l, c]) => ({ label: l, data: Y90.map(a => ir[k][a] / 1e3), borderColor: c, backgroundColor: c, fill: true, stack: 's', casas: 0, sufixo: ' mil ha' })) },
    options: optsBase('mil hectares', { scales: { y: { stacked: true, title: { display: true, text: 'mil hectares' } }, x: { grid: { display: false } } } }) });
  const Y00 = []; for (let a = 2000; a <= 2025; a++) Y00.push(a);
  const dm = T.desmat_serie;
  chart('f-desmat', { type: 'bar', data: { labels: Y00.map(String), datasets: [['Perda de Veg. Primária', 'Vegetação primária', '#a52a1f'], ['Perda de Veg. Secundária', 'Vegetação secundária', '#f2a28f']].map(([k, l, c]) => ({ label: l, data: Y00.map(a => dm[k][a] / 1e3), backgroundColor: c, stack: 's', casas: 0, sufixo: ' mil ha' })) },
    options: optsBase('mil hectares', { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: 'mil hectares' } } } }) });
  const ms = T.mb_serie; const Y85 = Object.keys(ms).map(Number).sort();
  chart('f-uso', { type: 'line', data: { labels: Y85.map(String), datasets: [['agri', 'Agricultura', '#f39325'], ['past', 'Pastagem', '#914c15'], ['nat', 'Vegetação nativa', '#00773d']].map(([k, l, c]) => ({ label: l, data: Y85.map(a => ms[a][k] / 1e6), borderColor: c, casas: 1, sufixo: ' Mha' })) }, options: optsBase('milhões de hectares') });
  const tk = D.tipos; const qk = ['Alta coexistência', 'Agronegócio dominante', 'Bioeconomia/AF dominante', 'Baixa atividade'];
  chart('f-desmat-tipo', { type: 'bar', data: { labels: [...TIPN, ...QN], datasets: [{ label: 'Vegetação suprimida 2019–2025', data: [...tk.map(t => T.desmat_19_25_tipo[t] / 1e6), ...qk.map(q => T.desmat_19_25_quad[q] / 1e6)], backgroundColor: [...TIPC, ...QC], casas: 2, sufixo: ' Mha' }] },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: 'milhões de hectares' } }, y: { ticks: { font: { size: 11 } } } } } });
}

/* ── 9. Explorador ────────────────────────────────────────────── */
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ix = a => ANOS.indexOf(a);
const UFTOT = { BA: 417, MA: 217, PI: 224, TO: 139 };
const UFORD = ['BA', 'MA', 'PI', 'TO'];
const UFDO = { BA: 'da Bahia', MA: 'do Maranhão', PI: 'do Piauí', TO: 'do Tocantins' };
const NIV = [
  { k: 'mun', r: 'Município', pl: 'municípios', art: 'o município' },
  { k: 'mi', r: 'Microrregião', pl: 'microrregiões', art: 'a microrregião', t: 0 },
  { k: 'me', r: 'Mesorregião', pl: 'mesorregiões', art: 'a mesorregião', t: 1 },
  { k: 'ri', r: 'Região geográfica imediata', pl: 'regiões imediatas', art: 'a região imediata', t: 2 },
  { k: 'rn', r: 'Região geográfica intermediária', pl: 'regiões intermediárias', art: 'a região intermediária', t: 3 },
  { k: 'uf', r: 'Estado (porção no Matopiba)', pl: 'estados', art: 'a porção estadual' },
  { k: 'tp', r: 'Perfil municipal', pl: 'perfis', art: 'o perfil' },
  { k: 'qd', r: 'Quadrante de coexistência', pl: 'quadrantes', art: 'o quadrante' },
];
const nivel = k => NIV.find(x => x.k === k);
const PERFTXT = ['um polo da fronteira graneleira consolidada', 'um município de fronteira agrícola em expansão', 'um município de pecuária extensiva', 'um município de bioeconomia e sociobiodiversidade', 'um município de agricultura familiar diversificada'];
const STTXT = [
  'está entre os 78 municípios subatendidos: tem muitos estabelecimentos familiares, mas recebeu pouca compra do Programa de Aquisição de Alimentos (PAA) e do Programa Nacional de Alimentação Escolar (PNAE) por estabelecimento em 2022',
  'não registrou compras do PAA nem do PNAE junto à agricultura familiar em 2022',
  'tem muitos estabelecimentos familiares e foi bem atendido pelas compras públicas (PAA e PNAE) em 2022',
  'tem poucos estabelecimentos familiares, mas recebeu compras públicas (PAA e PNAE) relativamente altas por estabelecimento em 2022',
  'tem poucos estabelecimentos familiares e recebeu pouca compra pública (PAA e PNAE) em 2022'];
const tri = [2023, 2024, 2025].map(ix);
const somaTri = (arr) => tri.reduce((s, i) => s + (arr[i] || 0), 0);
const mediana = v => { const a = v.filter(x => x != null && isFinite(x)).sort((p, q) => p - q); if (!a.length) return null; const h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
const UN = {};
function unidades(nk) {
  if (UN[nk]) return UN[nk];
  const L = {};
  const add = (id, nome, uf, c, tot) => { (L[id] = L[id] || { id, nk, nome, uf, cods: [], tot }).cods.push(c); };
  for (const c of COD) {
    const m = M[c];
    if (nk === 'mun') add(c, m.n, m.uf, c, 1);
    else if (nk === 'uf') add(m.uf, UFN[m.uf], m.uf, c, UFTOT[m.uf]);
    else if (nk === 'tp') add('t' + m.t, TIPN[m.t], '', c, null);
    else if (nk === 'qd') add('q' + m.q, QN[m.q], '', c, null);
    else { const j = nivel(nk).t, i = m.tr[j], [key, tot] = D.terr[nk][i]; add(nk + i, key.split('|')[1], m.uf, c, tot); }
  }
  const ordem = u => (u.uf ? UFORD.indexOf(u.uf) : 0);
  UN[nk] = Object.values(L).sort((a, b) => (nk === 'tp' || nk === 'qd') ? a.id.localeCompare(b.id) : (ordem(a) - ordem(b) || a.nome.localeCompare(b.nome, 'pt')));
  return UN[nk];
}
const unidade = (nk, id) => unidades(nk).find(u => u.id === id);
const nomeU = u => u.nk === 'mun' ? nomeM(u.id) : (u.nk === 'uf' || u.nk === 'tp' || u.nk === 'qd') ? u.nome : u.nome + ' (' + u.uf + ')';

/* agregação de qualquer conjunto de municípios */
const MAT = {};
function agg(cods) {
  const A = { cods, n: cods.length };
  const sS = k => S[k][cods[0]].map((_, i) => { let s = 0, ok = false; for (const c of cods) { const v = S[k][c][i]; if (v != null) { s += v; ok = true; } } return ok ? s : null; });
  const sM = k => cods.reduce((s, c) => s + (M[c][k] || 0), 0);
  ['vbp', 'c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'cred', 'pronaf', 'pronamp', 'semprog', 'outros', 'pronaf_pec', 'paa', 'pnae', 'irrig', 'desmat', 'agri_ha'].forEach(k => A[k] = sS(k));
  A.dupla = A.agri_ha.map((t, i) => { if (!t) return null; let s = 0; for (const c of cods) s += (S.dupla[c][i] || 0) * (S.agri_ha[c][i] || 0) / 100; return s / t * 100; });
  A.pnae_tot = S.pnae[cods[0]].map((_, i) => { let s = 0, ok = false; for (const c of cods) { const v = S.pnae[c][i], p = S.pnae_pct[c][i]; if (v != null && p > 0) { s += v / p * 100; ok = true; } } return ok ? s : null; });
  A.pnae_pct = A.pnae.map((v, i) => (v != null && A.pnae_tot[i] > 0) ? v / A.pnae_tot[i] * 100 : null);
  ['est', 'esa', 'esb', 'ar', 'ara', 'pe', 'pea', 'vc', 'vca', 'p22', 'pr22', 'p25', 'pib', 'dem', 'bov', 'lei', 'km2', 'vab', 'vaa'].forEach(k => A[k] = sM(k));
  const vt = somaTri(A.vbp);
  A.gs = vt ? somaTri(A.c0) / vt : null;
  A.sh = D.cad.map((_, k) => vt ? somaTri(A['c' + k]) / vt : null);
  if (MAT.sh) A.ql = A.sh.map((s, k) => (s != null && MAT.sh[k]) ? s / MAT.sh[k] : null);
  A.pr3 = somaTri(A.pronaf) / 3; A.cr3 = somaTri(A.cred) / 3; A.pe3 = somaTri(A.pronaf_pec) / 3;
  A.pre = A.esa ? A.pr3 * 1e6 / A.esa : null;
  A.des = [2019, 2020, 2021, 2022, 2023, 2024, 2025].reduce((s, a) => s + (A.desmat[ix(a)] || 0), 0);
  A.var = (A.vbp[0] > 0) ? (A.vbp[ix(2025)] / A.vbp[0] - 1) * 100 : null;
  A.dup = A.dupla[A.dupla.length - 1];
  A.ir = A.irrig[ix(2025)];
  return A;
}
Object.assign(MAT, agg(COD));
const AGC = {};
const aggU = u => AGC[u.nk + u.id] || (AGC[u.nk + u.id] = agg(u.cods));
/* indicadores municipais usados nas comparações */
const IM = {};
for (const c of COD) { const A = aggU(unidade('mun', c)); IM[c] = { vbp: A.vbp[ix(2025)], var: A.var, pre: A.pre, afp: M[c].est ? M[c].esa / M[c].est * 100 : null, dup: A.dup, des: A.des, pec: A.pr3 > 0.01 ? A.pe3 / A.pr3 * 100 : null, pn: A.pnae_pct[ix(2022)] }; }
const medGrupo = (k, filtro) => mediana(COD.filter(filtro).map(c => IM[k === undefined ? '' : c][k]));
function rankM(k, c) { const v = IM[c][k]; if (v == null) return null; return COD.filter(x => IM[x][k] != null && IM[x][k] > v).length + 1; }
function rankQL(c, k) { const v = M[c].ql[k]; if (v == null) return null; return COD.filter(x => M[x].ql[k] != null && M[x].ql[k] > v).length + 1; }

let EX = { nk: 'mun', id: null, base: '2928901', mapa: null };

/* combobox acessível */
const CB = { aberto: false, itens: [], ativo: -1 };
function cbItens(q) {
  const qn = norm(q.trim());
  return unidades(EX.nk).filter(u => !qn || norm(u.nome).includes(qn) || (u.nk !== 'mun' && norm(u.uf).startsWith(qn)));
}
function cbDesenha() {
  const ul = document.getElementById('ex-opcoes'), inp = document.getElementById('ex-busca');
  const L = CB.itens; let h = '', g = null;
  const agrupa = !['uf', 'tp', 'qd'].includes(EX.nk);
  if (!L.length) h = '<li class="cb-vazio" role="presentation">Nenhum resultado. Tente outra grafia.</li>';
  L.forEach((u, i) => {
    if (agrupa && u.uf !== g) { g = u.uf; h += `<li class="cb-grupo" role="presentation">${UFN[g]}</li>`; }
    h += `<li role="option" id="cb-o${i}" data-i="${i}" aria-selected="${i === CB.ativo}" class="${u.id === EX.id ? 'atual' : ''}">${u.nome}${u.nk !== 'mun' && u.nk !== 'uf' && u.uf ? ` <span class="cb-uf">${u.uf}</span>` : ''}<span class="cb-n">${u.nk === 'mun' ? TIPN[M[u.id].t] : u.cods.length + (u.cods.length > 1 ? ' municípios' : ' município')}</span></li>`;
  });
  ul.innerHTML = h;
  inp.setAttribute('aria-activedescendant', CB.ativo >= 0 ? 'cb-o' + CB.ativo : '');
  const at = document.getElementById('cb-o' + CB.ativo); if (at) at.scrollIntoView({ block: 'nearest' });
}
function cbAbre() { CB.aberto = true; CB.itens = cbItens(document.getElementById('ex-busca').value); CB.ativo = CB.itens.length ? 0 : -1; document.getElementById('ex-opcoes').hidden = false; document.getElementById('ex-busca').setAttribute('aria-expanded', 'true'); cbDesenha(); }
function cbFecha() { CB.aberto = false; document.getElementById('ex-opcoes').hidden = true; document.getElementById('ex-busca').setAttribute('aria-expanded', 'false'); document.getElementById('ex-busca').removeAttribute('aria-activedescendant'); }
function cbEscolhe(i) { const u = CB.itens[i]; if (!u) return; const inp = document.getElementById('ex-busca'); inp.value = ''; cbFecha(); mostraUnidade(u.nk, u.id); inp.blur(); }
function initCombo() {
  const inp = document.getElementById('ex-busca'), ul = document.getElementById('ex-opcoes');
  inp.addEventListener('input', cbAbre);
  inp.addEventListener('focus', cbAbre);
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!CB.aberto) cbAbre(); else { CB.ativo = Math.min(CB.itens.length - 1, CB.ativo + 1); cbDesenha(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (CB.aberto) { CB.ativo = Math.max(0, CB.ativo - 1); cbDesenha(); } }
    else if (e.key === 'Enter') { if (CB.aberto && CB.ativo >= 0) { e.preventDefault(); cbEscolhe(CB.ativo); } }
    else if (e.key === 'Escape') { if (CB.aberto) { e.preventDefault(); cbFecha(); } else inp.value = ''; }
    else if (e.key === 'Tab') cbFecha();
  });
  ul.addEventListener('mousedown', e => { const li = e.target.closest('li[role=option]'); if (li) { e.preventDefault(); cbEscolhe(+li.dataset.i); } });
  document.addEventListener('click', e => { if (!e.target.closest('.cb')) cbFecha(); });
}

function initExplorador() {
  const sn = document.getElementById('ex-nivel');
  sn.innerHTML = NIV.map(n => `<option value="${n.k}">${n.r}</option>`).join('');
  sn.value = EX.nk;
  sn.onchange = () => { const nk = sn.value; const prev = EX.base; const u = unidades(nk).find(x => x.cods.includes(prev)) || unidades(nk)[0]; mostraUnidade(nk, u.id); montaTabela(); };
  initCombo();
  document.getElementById('tb-tipo').innerHTML = '<option value="">Todos</option>' + TIPN.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  document.getElementById('tb-quad').innerHTML = '<option value="">Todos</option>' + QN.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  EX.mapa = novoMapa('#ex-mapa', { rotulo: 'Localização da unidade selecionada no Matopiba', tip: c => `<b>${nomeM(c)}</b><br><span class="m">${TIPN[M[c].t]}</span><br><span class="m">Clique para abrir o município</span>` });
  montaTabela();
  mostraUnidade(EX.nk, EX.id || '2928901');
}
function abrirMun(c) { EX.nk = 'mun'; EX.id = c; const sn = document.getElementById('ex-nivel'); ir('explorador', true); if (sn.value !== 'mun') { sn.value = 'mun'; montaTabela(); } mostraUnidade('mun', c); window.scrollTo({ top: document.getElementById('abas').offsetTop, behavior: 'smooth' }); }

const fmtMi = v => v == null ? '—' : v >= 1000 ? 'R$ ' + num(v / 1000, 2) + ' bilhões' : 'R$ ' + num(v, v >= 100 ? 0 : 1) + ' milhões';
const sinalP = v => v == null ? '—' : (v >= 0 ? '+' : '−') + num(Math.abs(v), 0) + '%';
const cmp = (v, ref, tol = 0.15) => (v == null || ref == null) ? '' : v > ref * (1 + tol) ? 'acima' : v < ref * (1 - tol) ? 'abaixo' : 'próximo';

function mostraUnidade(nk, id) {
  EX.nk = nk; EX.id = id; if (nk === 'mun') EX.base = id;
  const u = unidade(nk, id), A = aggU(u), ehM = nk === 'mun', m = ehM ? M[id] : null;
  document.getElementById('ex-nivel').value = nk;
  const inp = document.getElementById('ex-busca');
  inp.placeholder = nomeU(u) + ' — digite para trocar';
  document.getElementById('ex-busca-rot').textContent = nivel(nk).r;
  document.getElementById('ex-nome').textContent = ehM ? m.n + ' — ' + UFN[m.uf] : nomeU(u);
  const v25 = A.vbp[ix(2025)];
  // chips e aviso
  let chips = '';
  if (ehM) chips = `<span class="chip" style="background:${TIPC[m.t]}">${TIPN[m.t]}</span><span class="chip" style="background:${QC[m.q]}">${QN[m.q]}</span><span class="chip" style="background:${STC[m.s]}">Compras públicas: ${STN[m.s].toLowerCase()}</span>`;
  else {
    chips = `<span class="chip" style="background:var(--azul-embrapa)">${nivel(nk).r}</span><span class="chip" style="background:#5b6670">${A.n} ${A.n > 1 ? 'municípios' : 'município'} no Matopiba</span>`;
    if (u.tot && u.tot > A.n) chips += `<div class="aviso-parcial"><b>Região parcialmente no recorte:</b> ${A.n} de ${u.tot} municípios ${nk === 'uf' ? 'do estado' : 'da região'} fazem parte do Matopiba. Os valores abaixo somam apenas esses ${A.n} municípios.</div>`;
  }
  document.getElementById('ex-chips').innerHTML = chips;
  // fichas
  const pos = ehM ? rankM('vbp', id) + 'º de 337' : num(v25 / MAT.vbp[ix(2025)] * 100, 1) + '% do Matopiba';
  const pn22 = A.pnae_pct[ix(2022)];
  const fichas = [
    ['Valor da produção 2025', fmtMi(v25), (A.var != null ? 'variação real desde 2013: ' + sinalP(A.var) : '') + ' · ' + pos],
    ['Grãos e fibras no valor', num(A.gs * 100, 0) + '%', 'média de 2023 a 2025'],
    ['Estabelecimentos familiares', num(A.esa, 0), pctx(A.esa / A.est * 100) + '% dos estabelecimentos; ' + pctx(A.ara / A.ar * 100) + '% da área (2017)'],
    ['População 2025', num(A.p25, 0), num(A.pr22 / A.p22 * 100, 0) + '% rural no Censo de 2022'],
    ['Pronaf por ano', 'R$ ' + num(A.pr3, A.pr3 >= 100 ? 0 : 1) + ' mi', A.pre == null ? 'sem estabelecimento familiar' : 'R$ ' + num(A.pre, 0) + ' por estabelecimento familiar (2023–2025)'],
    ['Pronaf no crédito rural', num(A.cr3 ? A.pr3 / A.cr3 * 100 : null, 1) + '%', 'pecuária: ' + num(A.pr3 ? A.pe3 / A.pr3 * 100 : null, 0) + '% do Pronaf (2023–2025)'],
    ['Compra pública 2022', 'R$ ' + num(A.dem, 0) + ' mil', (A.esa ? 'R$ ' + num(A.dem * 1000 / A.esa, 0) + ' por estabelecimento familiar' : '') + (pn22 != null ? ' · PNAE: ' + num(pn22, 0) + '% da agricultura familiar' : '')],
    ['Dupla safra 2025', A.dup == null ? 'sem área agrícola' : num(A.dup, 0) + '%', 'vegetação nativa suprimida 2019–2025: ' + num(A.des, 1) + ' mil ha'],
  ];
  document.getElementById('ex-fichas').innerHTML = fichas.map(([r, v, s]) => `<div class="fm"><div class="r">${r}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');
  // mapa de localização
  const set = new Set(A.cods);
  EX.mapa.pinta(c => set.has(c) ? (c === id ? '#00326a' : '#3a74b0') : '#e3e7ec');
  EX.mapa.uses && Object.entries(EX.mapa.uses).forEach(([c, el]) => el.classList.toggle('sel', ehM && c === id));
  leituraExplorador(u, A);
  dossie(u, A);
  graficosExplorador(u, A);
  document.querySelectorAll('#t-mun tbody tr').forEach(tr => tr.classList.toggle('dest', tr.dataset.id === id));
}

function leituraExplorador(u, A) {
  const ehM = u.nk === 'mun', P = [];
  const v25 = A.vbp[ix(2025)];
  const topQL = A.ql.map((q, k) => [q, k]).filter(([q, k]) => q != null && q > 1 && A.sh[k] > 0.005).sort((a, b) => b[0] - a[0]).slice(0, 3);
  const qlTxt = topQL.length ? topQL.map(([q, k]) => `${D.cad[k].toLowerCase()} (QL ${num(q, 1)})`).join(', ') : '';
  const pec = A.pr3 > 0.01 ? A.pe3 / A.pr3 * 100 : null;
  const anim = A.sh[2];
  const pn22 = A.pnae_pct[ix(2022)];
  if (ehM) {
    const c = u.id, m = M[c], i = IM[c];
    const fUF = x => M[x].uf === m.uf, fT = x => M[x].t === m.t, fA = () => true;
    const mUF = medGrupo('vbp', fUF), mT = medGrupo('vbp', fT), mA = medGrupo('vbp', fA);
    P.push(`<b>${m.n}</b> é ${PERFTXT[m.t]}, no quadrante de coexistência “${QN[m.q].toLowerCase()}”. Em 2025 o valor bruto da produção agropecuária (VBP) foi de ${fmtMi(v25)}, o ${rankM('vbp', c)}º maior entre os 337 municípios. Para comparação, o município típico (mediana) ${UFDO[m.uf]} no Matopiba produziu ${fmtMi(mUF)}, o do mesmo perfil ${fmtMi(mT)} e o do Matopiba como um todo ${fmtMi(mA)}. ${i.var != null ? `Descontada a inflação, o valor ${i.var >= 0 ? 'cresceu' : 'caiu'} ${num(Math.abs(i.var), 0)}% entre 2013 e 2025, ${cmp(1 + i.var / 100, 1 + medGrupo('var', fA) / 100, 0.1) === 'acima' ? 'acima' : cmp(1 + i.var / 100, 1 + medGrupo('var', fA) / 100, 0.1) === 'abaixo' ? 'abaixo' : 'perto'} da variação do município típico do Matopiba (${sinalP(medGrupo('var', fA))}).` : ''}`);
    const ranks = topQL.map(([q, k]) => rankQL(c, k));
    P.push(qlTxt ? `As atividades em que ${m.n} é mais especializado, medidas pelo quociente locacional (QL, que compara o peso de cada cadeia no município com o peso no Matopiba; acima de 1 indica especialização), são ${qlTxt}. ${ranks[0] ? `No QL de ${D.cad[topQL[0][1]].toLowerCase()}, o município é o ${ranks[0]}º do território.` : ''} Grãos e fibras responderam por ${num(A.gs * 100, 0)}% do valor da produção em 2023–2025.` : `Grãos e fibras responderam por ${num(A.gs * 100, 0)}% do valor da produção em 2023–2025, e nenhuma cadeia tem peso claramente acima da média do Matopiba.`);
    const mpre = medGrupo('pre', fT), mafp = medGrupo('afp', fUF);
    P.push(`A agricultura familiar reunia ${pctx(i.afp)}% dos estabelecimentos agropecuários no Censo Agropecuário de 2017 (mediana ${UFDO[m.uf]} no recorte: ${pctx(mafp)}%). ${A.pre != null ? `O crédito do Programa Nacional de Fortalecimento da Agricultura Familiar (Pronaf) somou, em média, R$ ${num(A.pre, 0)} por estabelecimento familiar por ano em 2023–2025, ${cmp(A.pre, mpre, 0.25)} da mediana dos municípios do mesmo perfil (R$ ${num(mpre, 0)}).` : ''} ${pec != null ? `${num(pec, 0)}% desse crédito foi para a pecuária${pec > 70 && anim < 0.3 ? `, embora os produtos de origem animal (leite, ovos e mel) representem ${anim < 0.01 ? 'menos de 1%' : 'só ' + num(anim * 100, 0) + '%'} do valor da produção medido pelo IBGE — que não inclui a venda de animais, por isso a diferença exagera o descompasso, mas indica um crédito familiar pouco diversificado` : ''}.` : 'O município quase não contratou Pronaf em 2023–2025.'}`);
    P.push(`Nas compras públicas, ${m.n} ${STTXT[m.s]}. ${pn22 != null ? `Em 2022, a agricultura familiar recebeu ${num(pn22, 0)}% dos recursos federais do PNAE da rede municipal de ensino, ${pn22 >= 30 ? 'o que cumpre a exigência legal de destinar ao menos 30% à agricultura familiar' : `abaixo da exigência legal de 30% (faltaram ${num(30 - pn22, 0)} pontos percentuais)`}.` : 'Não há dado do PNAE municipal para 2022.'}`);
    const mdup = medGrupo('dup', fA), mdes = medGrupo('des', fA);
    P.push(`Quanto ao uso da terra, ${A.dup == null ? 'o MapBiomas não registra área agrícola relevante no município' : `${num(A.dup, 0)}% da área agrícola teve dois ou mais cultivos no mesmo ano em 2025 (dupla safra; mediana do Matopiba: ${num(mdup, 0)}%)`}${A.ir > 0.5 ? `, e havia ${num(A.ir, 1)} mil hectares irrigados` : ''}. Entre 2019 e 2025 foram suprimidos ${num(A.des, 1)} mil hectares de vegetação nativa primária${A.des > 0 ? `, o ${rankM('des', c)}º maior volume do território (mediana: ${num(mdes, 1)} mil ha)` : ''}.`);
  } else {
    const nv = nivel(u.nk), nome = nomeU(u);
    const maior = A.cods.slice().sort((a, b) => IM[b].vbp - IM[a].vbp)[0];
    const parc = u.tot && u.tot > A.n ? ` (de ${u.tot} no total; o restante fica fora do recorte do Matopiba)` : '';
    P.push(`<b>${nome}</b> reúne ${A.n} ${A.n > 1 ? 'municípios' : 'município'} do Matopiba${parc}. Em 2025 o valor bruto da produção agropecuária (VBP) somou ${fmtMi(v25)}, ${num(v25 / MAT.vbp[ix(2025)] * 100, 1)}% do total do território${A.var != null ? `, com variação real de ${sinalP(A.var)} desde 2013 (Matopiba: ${sinalP(MAT.var)})` : ''}. ${A.n > 1 ? `O maior produtor do grupo é ${nomeM(maior)}, com ${num(IM[maior].vbp / v25 * 100, 0)}% do valor; o município típico (mediana) do grupo produziu ${fmtMi(mediana(A.cods.map(c => IM[c].vbp)))}.` : ''}`);
    P.push(qlTxt ? `Comparado ao Matopiba, o grupo é mais especializado em ${qlTxt} — o quociente locacional (QL) acima de 1 indica que a cadeia pesa mais aqui do que no território como um todo. Grãos e fibras responderam por ${num(A.gs * 100, 0)}% do valor em 2023–2025 (Matopiba: ${num(MAT.gs * 100, 0)}%).` : `Grãos e fibras responderam por ${num(A.gs * 100, 0)}% do valor em 2023–2025 (Matopiba: ${num(MAT.gs * 100, 0)}%).`);
    P.push(`A agricultura familiar reunia ${pctx(A.esa / A.est * 100)}% dos estabelecimentos (Matopiba: ${pctx(MAT.esa / MAT.est * 100)}%) e ${pctx(A.ara / A.ar * 100)}% da área em 2017. O Programa Nacional de Fortalecimento da Agricultura Familiar (Pronaf) aplicou, em média, R$ ${num(A.pre, 0)} por estabelecimento familiar por ano em 2023–2025 (Matopiba: R$ ${num(MAT.pre, 0)})${pec != null ? `, ${num(pec, 0)}% na pecuária` : ''}. O Pronaf foi ${num(A.cr3 ? A.pr3 / A.cr3 * 100 : 0, 1)}% do crédito rural do grupo (Matopiba: ${num(MAT.pr3 / MAT.cr3 * 100, 1)}%).`);
    const cnt = [0, 0, 0, 0, 0]; A.cods.forEach(c => cnt[M[c].s]++);
    const cumpre = A.cods.filter(c => IM[c].pn != null && IM[c].pn >= 30).length, comPn = A.cods.filter(c => IM[c].pn != null).length;
    P.push(`Nas compras públicas de 2022, ${cnt[0]} ${cnt[0] === 1 ? 'município estava subatendido' : 'municípios estavam subatendidos'} (muitos estabelecimentos familiares e pouca compra do Programa de Aquisição de Alimentos, PAA, e do Programa Nacional de Alimentação Escolar, PNAE) e ${cnt[1]} não ${cnt[1] === 1 ? 'teve' : 'tiveram'} nenhum acesso. ${pn22 != null ? `No conjunto, a agricultura familiar recebeu ${num(pn22, 0)}% dos recursos do PNAE municipal, e ${cumpre} de ${comPn} municípios com dado cumpriram a exigência de 30%.` : ''}`);
    P.push(`Em 2025, ${A.dup == null ? 'não havia área agrícola relevante' : `${num(A.dup, 0)}% da área agrícola do grupo teve dupla safra (Matopiba: ${num(MAT.dup, 0)}%)`}. Entre 2019 e 2025 foram suprimidos ${num(A.des, 1)} mil hectares de vegetação nativa primária, ${num(A.des / MAT.des * 100, 1)}% do total do Matopiba no período.`);
  }
  document.getElementById('ex-leit-txt').innerHTML = P.map(p => `<p>${p}</p>`).join('');
}

function dossie(u, A) {
  const ehM = u.nk === 'mun', v25 = A.vbp[ix(2025)];
  // composição por cadeia
  const cadOrd = [0, 2, 1, 3, 4, 5, 8, 6, 9, 7];
  chart('ex-comp', { type: 'bar', data: { labels: ['2025'], datasets: cadOrd.map((k, j) => ({ label: D.cad[k], data: [v25 ? (A['c' + k][ix(2025)] || 0) / v25 * 100 : 0], backgroundColor: CADC[j], stack: 's', casas: 1, sufixo: '%' })) },
    options: optsBase('', { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { stacked: true, max: 100, ticks: { callback: v => v + '%' }, grid: { display: false } }, y: { stacked: true, display: false } } }) });
  tit('ex-comp-tit', 'Composição do valor bruto da produção por cadeia em ' + nomeU(u) + ', 2025.');
  const linhas = cadOrd.map((k, j) => { const v = A['c' + k][ix(2025)] || 0; return { k, j, v, p: v25 ? v / v25 * 100 : 0, ql: A.ql[k] }; });
  document.getElementById('ex-t-cad').innerHTML = '<thead><tr><th class="l">Cadeia</th><th>R$ milhões</th><th>% do valor</th><th>QL 2023–2025</th>' + (ehM ? '<th>Posição no QL</th>' : '') + '</tr></thead><tbody>' +
    linhas.map(r => `<tr><td class="l"><i class="sw" style="background:${CADC[r.j]}"></i>${D.cad[r.k]}</td><td>${num(r.v, r.v >= 100 ? 0 : 2)}</td><td>${pctx(r.p)}</td><td>${r.ql == null ? '—' : num(r.ql, 2)}</td>` + (ehM ? `<td>${M[u.id].ql[r.k] > 0 ? rankQL(u.id, r.k) + 'º de 337' : '—'}</td>` : '') + '</tr>').join('') +
    `<tr class="tot"><td class="l">Total</td><td>${num(v25, v25 >= 100 ? 0 : 2)}</td><td>100</td><td></td>${ehM ? '<td></td>' : ''}</tr></tbody>`;
  // composição por produto
  const acc = {}; for (const c of A.cods) for (const [i, v] of M[c].pr) acc[i] = (acc[i] || 0) + v;
  const P = Object.entries(acc).map(([i, v]) => [+i, v]).sort((a, b) => b[1] - a[1]); const tp = P.reduce((s, x) => s + x[1], 0);
  const top = P.slice(0, 12), rest = P.slice(12).reduce((s, x) => s + x[1], 0);
  chart('ex-prod', { type: 'bar', data: { labels: top.map(([i]) => D.prod[i]), datasets: [{ label: 'Valor da produção 2025', data: top.map(([, v]) => v / 1000), backgroundColor: top.map(([i]) => CADC[cadOrd.indexOf(D.pcad[i])]), casas: 2, prefixo: 'R$ ', sufixo: ' mi' }] },
    options: optsBase('', { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: 'R$ milhões (2025)' }, grid: { display: false } }, y: { ticks: { autoSkip: false, font: { size: 11 } } } } }) });
  tit('ex-prod-tit', 'Principais produtos no valor da produção de ' + nomeU(u) + ', 2025.');
  document.getElementById('ex-t-prod').innerHTML = '<thead><tr><th class="l">Produto</th><th class="l">Cadeia</th><th>R$ mil</th><th>% dos produtos</th></tr></thead><tbody>' +
    top.map(([i, v]) => `<tr><td class="l">${D.prod[i]}</td><td class="l">${D.cad[D.pcad[i]]}</td><td>${num(v, 0)}</td><td>${pctx(v / tp * 100)}</td></tr>`).join('') +
    (rest > 0 ? `<tr><td class="l">Demais ${P.length - 12} produtos</td><td class="l"></td><td>${num(rest, 0)}</td><td>${pctx(rest / tp * 100)}</td></tr>` : '') + '</tbody>';
  // economia e população
  const eco = [
    ['Produto interno bruto (PIB), 2023', A.pib ? fmtMi(A.pib) : '—', 'reais de 2025'],
    ['PIB por habitante, 2023', A.pib && A.p22 ? 'R$ ' + num(A.pib * 1e6 / A.p22, 0) : '—', 'reais de 2025; população do Censo de 2022'],
    ['Agropecuária no valor adicionado, 2021', A.vab ? num(A.vaa / A.vab * 100, 0) + '%' : '—', 'parcela do valor adicionado bruto (VAB) gerada pela agropecuária'],
    ['Rebanho bovino, 2025', num(A.bov, 0) + ' cabeças', A.km2 ? num(A.bov / A.km2, 1) + ' cabeças por km²' : ''],
    ['Produção de leite, 2025', num(A.lei / 1000, A.lei >= 10000 ? 0 : 1) + ' milhões de litros', ''],
    ['População total, 2025', num(A.p25, 0) + ' habitantes', A.km2 ? num(A.p25 / A.km2, 1) + ' habitantes por km²' : ''],
    ['População rural, 2022', num(A.pr22, 0) + ' habitantes', num(A.pr22 / A.p22 * 100, 0) + '% da população'],
    ['Pessoal ocupado na agropecuária, 2017', num(A.pe, 0), pctx(A.pea / A.pe * 100) + '% em estabelecimentos familiares'],
  ];
  document.getElementById('ex-eco').innerHTML = eco.map(([r, v, s]) => `<div class="fm"><div class="r">${r}</div><div class="v sm">${v}</div><div class="s">${s}</div></div>`).join('');
  // compras públicas
  const pn22 = A.pnae_pct[ix(2022)], paa22 = A.paa[ix(2022)], paa25 = A.paa[ix(2025)];
  let st = '';
  if (ehM) { const m = M[u.id]; st = `<p><span class="chip" style="background:${STC[m.s]}">${STN[m.s]}</span></p><p>O município ${STTXT[m.s]}.</p>`; }
  else { const cnt = [0, 0, 0, 0, 0]; A.cods.forEach(c => cnt[M[c].s]++); st = '<table class="tab-pub mini"><tbody>' + STN.map((n, i) => `<tr><td class="l"><i class="sw" style="background:${STC[i]}"></i>${n}</td><td>${cnt[i]}</td></tr>`).join('') + '</tbody></table>'; }
  const comPn = A.cods.filter(c => IM[c].pn != null), cumpre = comPn.filter(c => IM[c].pn >= 30).length;
  document.getElementById('ex-compras').innerHTML = `<div class="g2i"><div>${st}</div><div class="ficha-mun one">
    <div class="fm"><div class="r">Agricultura familiar no PNAE, 2022</div><div class="v sm">${pn22 == null ? '—' : num(pn22, 0) + '%'}</div><div class="s">${pn22 == null ? 'sem dado' : ehM ? (pn22 >= 30 ? 'cumpre a exigência de 30%' : 'abaixo da exigência de 30%') : cumpre + ' de ' + comPn.length + ' municípios cumpriram os 30%'}</div></div>
    <div class="fm"><div class="r">PAA, 2022 e 2025</div><div class="v sm">R$ ${num(paa22, 0)} mil · R$ ${num(paa25, 0)} mil</div><div class="s">reais de 2025, inclui o PAA Leite</div></div>
    <div class="fm"><div class="r">Compra pública por estabelecimento familiar, 2022</div><div class="v sm">${A.esa ? 'R$ ' + num(A.dem * 1000 / A.esa, 0) : '—'}</div><div class="s">PAA + PNAE (Matopiba: R$ ${num(MAT.dem * 1000 / MAT.esa, 0)})</div></div></div></div>`;
  // membros
  const mem = document.getElementById('ex-membros-card');
  if (ehM) { mem.hidden = true; }
  else {
    mem.hidden = false;
    const L = A.cods.slice().sort((a, b) => IM[b].vbp - IM[a].vbp);
    document.getElementById('ex-membros-tit').innerHTML = `<b>Tabela.</b> Municípios de ${nomeU(u)} no Matopiba: valor da produção em 2025 e participação no grupo.`;
    document.getElementById('ex-membros').innerHTML = '<thead><tr><th class="l">Município</th><th class="l">UF</th><th class="l">Perfil</th><th>VBP 2025 (R$ mi)</th><th>% do grupo</th><th>Estab. familiares</th><th>Pronaf por estab. (R$/ano)</th></tr></thead><tbody>' +
      L.map(c => `<tr data-c="${c}"><td class="l">${M[c].n}</td><td class="l">${M[c].uf}</td><td class="l">${TIPN[M[c].t]}</td><td>${num(IM[c].vbp, 1)}</td><td>${pctx(IM[c].vbp / v25 * 100)}</td><td>${num(M[c].esa, 0)}</td><td>${IM[c].pre == null ? '—' : num(IM[c].pre, 0)}</td></tr>`).join('') + '</tbody>';
    document.querySelectorAll('#ex-membros tbody tr').forEach(tr => tr.onclick = () => abrirMun(tr.dataset.c));
  }
}

function graficosExplorador(u, A) {
  const cadOrd = [0, 2, 1, 3, 4, 5, 8, 6, 9, 7], nm = nomeU(u);
  chart('ex-vbp', { type: 'bar', data: { labels: ANOS.map(String), datasets: cadOrd.map((i, j) => ({ label: D.cad[i], data: A['c' + i], backgroundColor: CADC[j], stack: 's', casas: 2, prefixo: 'R$ ', sufixo: ' mi' })) },
    options: optsBase('R$ milhões de 2025', { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: 'R$ milhões de 2025' } } } }) });
  tit('ex-vbp-tit', 'Valor bruto da produção por cadeia em ' + nm + ', 2013–2025.');
  chart('ex-cred', { type: 'bar', data: { labels: ANOS.map(String), datasets: [['pronaf', 'Pronaf', '#00773d'], ['pronamp', 'Pronamp', '#009f5e'], ['outros', 'Outros programas', '#7ea7ce'], ['semprog', 'Sem programa específico', '#004993']].map(([k, l, col]) => ({ label: l, data: A[k], backgroundColor: col, stack: 's', casas: 2, prefixo: 'R$ ', sufixo: ' mi' })) },
    options: optsBase('R$ milhões de 2025', { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: 'R$ milhões de 2025' } } } }) });
  tit('ex-cred-tit', 'Crédito rural por programa em ' + nm + ', 2013–2025.');
  chart('ex-inst', { type: 'bar', data: { labels: ANOS.map(String), datasets: [{ label: 'PAA', data: A.paa, backgroundColor: '#f39325', casas: 0, prefixo: 'R$ ', sufixo: ' mil' }, { label: 'PNAE (agricultura familiar)', data: ANOS.map(a => a <= 2022 ? A.pnae[ix(a)] : null), backgroundColor: '#00773d', casas: 0, prefixo: 'R$ ', sufixo: ' mil' }] }, options: optsBase('R$ mil de 2025') });
  tit('ex-inst-tit', 'Compras públicas da agricultura familiar (PAA e PNAE) em ' + nm + ', 2013–2025.');
  chart('ex-terra', { type: 'bar', data: { labels: ANOS.map(String), datasets: [{ label: 'Vegetação nativa primária suprimida (mil ha)', data: A.desmat, backgroundColor: '#cf4433', yAxisID: 'y', casas: 2, sufixo: ' mil ha' }, { type: 'line', label: 'Dupla safra (% da área agrícola, eixo direito)', data: ANOS.map(a => a >= 2017 ? A.dupla[a - 2017] : null), borderColor: '#5b3a8e', backgroundColor: '#5b3a8e', yAxisID: 'y2', casas: 0, sufixo: '%' }] },
    options: optsBase('', { scales: { y: { title: { display: true, text: 'mil hectares' } }, y2: { position: 'right', min: 0, max: 100, grid: { display: false }, title: { display: true, text: '% da área agrícola' } }, x: { grid: { display: false } } } }) });
  tit('ex-terra-tit', 'Dupla safra e vegetação nativa primária suprimida em ' + nm + ', 2013–2025.');
}

/* tabela por nível */
let TB = { k: 'vbp', asc: false };
function linhasTabela() {
  const uf = document.getElementById('tb-uf').value, tp = document.getElementById('tb-tipo').value, qd = document.getElementById('tb-quad').value;
  const ok = c => (!uf || M[c].uf === uf) && (tp === '' || M[c].t === +tp) && (qd === '' || M[c].q === +qd);
  const filtrado = !!(uf || tp !== '' || qd !== '');
  return unidades(EX.nk).map(u => {
    const cods = u.cods.filter(ok); if (!cods.length) return null;
    const A = (cods.length === u.cods.length) ? aggU(u) : agg(cods);
    const v = A.vbp[ix(2025)];
    const r = { id: u.id, n: u.nome, uf: u.uf || '—', nm: cods.length, tot: u.tot, vbp: v, sh: v / MAT.vbp[ix(2025)] * 100, gs: A.gs * 100, esa: A.esa, afp: A.est ? A.esa / A.est * 100 : null, pre: A.pre, dem: A.dem, pn: A.pnae_pct[ix(2022)], dup: A.dup, des: A.des, parcial: filtrado && cods.length < u.cods.length };
    if (EX.nk === 'mun') { const m = M[u.id]; Object.assign(r, { tipo: TIPN[m.t], quad: QN[m.q], sit: STN[m.s] }); }
    return r;
  }).filter(Boolean);
}
function colunas() {
  const base = [['vbp', 'VBP 2025 (R$ mi)', 1], ['sh', '% do Matopiba', 1], ['gs', 'Grãos no VBP (%)', 0], ['esa', 'Estab. familiares', 0], ['afp', 'Familiares (% dos estab.)', 0], ['pre', 'Pronaf por estab. familiar (R$/ano)', 0], ['dem', 'Compra pública 2022 (R$ mil)', 0], ['pn', 'Agric. familiar no PNAE 2022 (%)', 0], ['dup', 'Dupla safra 2025 (%)', 0], ['des', 'Vegetação suprimida 2019–2025 (mil ha)', 1]];
  if (EX.nk === 'mun') return [['n', 'Município', 'l'], ['uf', 'UF', 'l'], ['tipo', 'Perfil', 'l'], ['quad', 'Quadrante', 'l'], ...base, ['sit', 'Situação nas compras públicas', 'l']];
  const nome = [['n', nivel(EX.nk).r, 'l']];
  if (!['uf', 'tp', 'qd'].includes(EX.nk)) nome.push(['uf', 'UF', 'l']);
  return [...nome, ['nm', 'Municípios no Matopiba', 0], ...base];
}
function montaTabela() {
  const bq = norm(document.getElementById('tb-busca').value.trim());
  const COLS = colunas();
  let L = linhasTabela().filter(r => !bq || norm(r.n).includes(bq));
  if (!COLS.some(c => c[0] === TB.k)) { TB.k = 'vbp'; TB.asc = false; }
  L.sort((a, b) => { const x = a[TB.k], y = b[TB.k]; const r = (typeof x === 'string') ? x.localeCompare(y, 'pt') : ((x ?? -1) - (y ?? -1)); return TB.asc ? r : -r; });
  const t = document.getElementById('t-mun');
  t.innerHTML = '<thead><tr>' + COLS.map(([k, l]) => `<th class="ord${k === TB.k ? ' on' : ''}" data-k="${k}" aria-sort="${k === TB.k ? (TB.asc ? 'ascending' : 'descending') : 'none'}">${l}</th>`).join('') + '</tr></thead><tbody>' +
    L.map(r => `<tr data-id="${r.id}" class="${r.id === EX.id ? 'dest' : ''}">` + COLS.map(([k, , d]) => `<td class="${d === 'l' ? 'l' : ''}">${k === 'nm' ? r.nm + (r.tot && r.tot > r.nm ? ' de ' + r.tot : '') : d === 'l' ? r[k] : (r[k] == null ? '—' : num(r[k], d))}</td>`).join('') + '</tr>').join('') + '</tbody>';
  t.querySelectorAll('th.ord').forEach(th => th.onclick = () => { const k = th.dataset.k; TB.asc = TB.k === k ? !TB.asc : (typeof L[0]?.[k] === 'string'); TB.k = k; montaTabela(); });
  t.querySelectorAll('tbody tr').forEach(tr => tr.onclick = () => { mostraUnidade(EX.nk, tr.dataset.id); window.scrollTo({ top: document.getElementById('ex-card').getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' }); });
  const f = []; const uf = document.getElementById('tb-uf').value, tp = document.getElementById('tb-tipo').value, qd = document.getElementById('tb-quad').value;
  if (uf) f.push(UFN[uf]); if (tp !== '') f.push('perfil ' + TIPN[+tp].toLowerCase()); if (qd !== '') f.push('quadrante ' + QN[+qd].toLowerCase());
  document.getElementById('t-mun-tit').innerHTML = (EX.nk === 'mun' ? 'Os municípios do Matopiba' : 'Matopiba por ' + nivel(EX.nk).r.toLowerCase()) + ': principais indicadores' + (f.length ? ' (' + (EX.nk === 'mun' ? 'filtro: ' : 'somente municípios de: ') + f.join('; ') + ')' : '') + `. <span class="small">${L.length} ${L.length === 1 ? 'linha' : 'linhas'}.</span>`;
  EX.L = L; EX.COLS = COLS;
}
['tb-uf', 'tb-tipo', 'tb-quad'].forEach(id => document.getElementById(id).onchange = montaTabela);
document.getElementById('tb-busca').oninput = montaTabela;
if (window.self !== window.top) document.getElementById('tb-csv').textContent = 'Copiar tabela (CSV)';
document.getElementById('tb-csv').onclick = () => {
  const L = EX.L || [], COLS = EX.COLS || colunas(); const esc = s => '"' + String(s).replace(/"/g, '""') + '"';
  const head = [EX.nk === 'mun' ? 'Código IBGE' : 'Identificador', ...COLS.map(x => x[1].replace(/<[^>]+>/g, ''))].map(esc).join(';');
  const body = L.map(r => [r.id, ...COLS.map(([k, , d]) => k === 'nm' ? r.nm : d === 'l' ? r[k] : (r[k] == null ? '' : Number(r[k]).toFixed(d === 0 ? 0 : 2).replace('.', ',')))].map(esc).join(';')).join('\n');
  const txt = head + '\n' + body; const btn = document.getElementById('tb-csv');
  if (window.self !== window.top) { try { navigator.clipboard.writeText(txt).then(() => { btn.textContent = 'Tabela copiada'; setTimeout(() => btn.textContent = 'Copiar tabela (CSV)', 2000); }); } catch (e) { } return; }
  const blob = new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'matopiba_' + (EX.nk === 'mun' ? 'municipios' : nivel(EX.nk).pl.replace(/\s/g, '_').normalize('NFD').replace(/[̀-ͯ]/g, '')) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
};

/* ── 10. Metodologia ──────────────────────────────────────────── */
function initMetodo() {
  const L = [['Caracterização, especialização e concentração', 'IBGE: PAM, PEVS e PPM', '2025; série 2013–2025; mapas de especialização com média 2023–2025'], ['Agricultura familiar', 'IBGE: Censo Agropecuário', '2017'], ['População', 'IBGE: Censo Demográfico e estimativas', '2022 (rural e urbana); 2025 (total)'],
    ['Decomposição do crescimento e convergência', 'IBGE: PAM, PEVS e PPM', '2013 e 2025; verificação com médias de 2013–2015 e 2023–2025'], ['Crédito rural', 'Banco Central do Brasil: Sicor', '2013 a 2025; microdados estaduais 2014–2025'],
    ['Agrodinâmica', 'IBGE e Sicor', '2005 a 2025 (produtos); 2013 a 2025 (crédito)'], ['Tipologia e coexistência', 'Diversas', 'VBP 2023–2025; uso da terra 2024; agricultura familiar 2017; valor adicionado 2021; população 2022'],
    ['Compras públicas', 'Ministério do Desenvolvimento e Assistência Social (PAA); FNDE (PNAE)', 'PAA 2013–2025; PNAE 2013–2022; comparação conjunta em 2022'], ['Intensificação e vegetação nativa', 'MapBiomas', 'cobertura 1985–2024 (Coleção 10); ciclos 2017–2025, irrigação, segunda safra e desmatamento até 2025 (Coleção 11)']];
  document.getElementById('t-anos').innerHTML = '<thead><tr><th>Bloco</th><th>Fonte</th><th>Ano de referência</th></tr></thead><tbody>' + L.map(r => '<tr>' + r.map(x => `<td class="l">${x}</td>`).join('') + '</tr>').join('') + '</tbody>';
}

const ABAS = { visao: initVisao, producao: initProducao, crescimento: initCresc, credito: initCredito, agro: initAgro, territorio: initTerritorio, compras: initCompras, intens: initIntens, explorador: initExplorador, metodo: initMetodo };
CP.numerar();
document.querySelectorAll('.fig-tit').forEach(el => { const m = el.innerHTML.match(/Figura (\d+)\./); if (m) el.dataset.n = m[1]; });
const ini = (location.hash || '').slice(1);
ir(secs.some(s => s.id === ini) ? ini : 'visao', false);
})();
