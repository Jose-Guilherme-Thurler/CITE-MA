/* Painel CITE-MA · Babaçu e quebradeiras de coco
   Reúne os módulos ICBQ 1 (monitor), 2 (diagnóstico analítico) e 3 (análise
   estrutural). Todos os indicadores são calculados aqui a partir de
   ../../dados/babacu-data.json, atualizado automaticamente pelo coletor. */
'use strict';
const {num,brl,sinal,per,perExt}=CitePub;
CitePub.graficos(Chart);
CitePub.topo('#topo',{raiz:'../'});
CitePub.rodape('#rodape',{raiz:'../'});
CitePub.autor('#autor');

const UFS=['MA','PA','TO','PI','CE'];
const NOME={MA:'Maranhão',PA:'Pará',TO:'Tocantins',PI:'Piauí',CE:'Ceará'};
const CAP={MA:'São Luís',PA:'Belém',TO:'Palmas',PI:'Teresina',CE:'Fortaleza'};
const COR={MA:'#004993',PA:'#d95f02',TO:'#00773d',PI:'#7570b3',CE:'#b8860b'};
const K={jovem:10,padrao:7.5,idosa:5}, DIAS_MES=22;
const CEN_TXT={jovem:'jovem (10 kg/dia)',padrao:'padrão (7,5 kg/dia)',idosa:'idosa (5 kg/dia)'};
const st={cen:'padrao',uni:'dias',suav:3,ufs:new Set(UFS),ufDec:'MA',real:'nom',ufPg:new Set(['MA','PI','CE']),ufDiv:'MA'};
let D=null,S=null;const charts={};
const GRADE='rgba(128,128,128,.16)';

/* ───────── utilidades ───────── */
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1));};
const toMap=arr=>{const m={};(arr||[]).forEach(d=>m[d.p]=d.v);return m;};
function meses(ini,fim){const o=[];let [y,m]=ini.split('-').map(Number);const [yf,mf]=fim.split('-').map(Number);
  while(y<yf||(y===yf&&m<=mf)){o.push(`${y}-${String(m).padStart(2,'0')}`);m++;if(m>12){m=1;y++;}}return o;}
const desloca=(p,k)=>{let [y,m]=p.split('-').map(Number);m+=k;while(m<1){m+=12;y--;}while(m>12){m-=12;y++;}return `${y}-${String(m).padStart(2,'0')}`;};
function movel(arr,w){if(w<=1)return arr.slice();return arr.map((v,i)=>{const j=arr.slice(Math.max(0,i-w+1),i+1).filter(x=>x!=null);return (v==null||j.length<Math.ceil(w/2))?null:mean(j);});}
function mk(id,cfg){if(charts[id])charts[id].destroy();const el=document.getElementById(id);if(!el)return;
  const temBarra=cfg.type==='bar'||cfg.type==='doughnut'||(cfg.data.datasets||[]).some(d=>d.type==='bar'||d.fill===true);
  cfg.options=cfg.options||{};cfg.options.plugins=cfg.options.plugins||{};
  if(temBarra){const lg=cfg.options.plugins.legend=cfg.options.plugins.legend||{};lg.labels=Object.assign({},lg.labels,{usePointStyle:false,boxWidth:14,boxHeight:10});}
  charts[id]=new Chart(el,cfg);}
const optLinha=(yTit,extra={})=>Object.assign({responsive:true,maintainAspectRatio:false,
  plugins:{legend:{labels:{usePointStyle:true,pointStyle:'line',boxWidth:28,font:{size:12}}}},
  scales:{x:{ticks:{autoSkip:true,maxTicksLimit:14,maxRotation:0,font:{size:11}},grid:{display:false}},
          y:{title:{display:!!yTit,text:yTit,font:{size:12}},ticks:{font:{size:11}},grid:{color:GRADE}}}},extra);
const empilhado=(yTit)=>optLinha(yTit,{scales:{x:{stacked:true,grid:{display:false}},y:{stacked:true,title:{display:true,text:yTit},grid:{color:GRADE}}}});
function ols1(x,y){const n=x.length,mx=mean(x),my=mean(y);let sxx=0,sxy=0;for(let i=0;i<n;i++){sxx+=(x[i]-mx)**2;sxy+=(x[i]-mx)*(y[i]-my);}
  const b=sxy/sxx,a=my-b*mx;let rss=0;for(let i=0;i<n;i++)rss+=(y[i]-a-b*x[i])**2;
  const seb=n>2?Math.sqrt(rss/(n-2)/sxx):NaN;const tss=y.reduce((s,v)=>s+(v-my)**2,0);return {a,b,rss,seb,r2:1-rss/tss,n};}
function lgamma(x){const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];
  let y=x,t=x+5.5;t-=(x+.5)*Math.log(t);let s=1.000000000190015;for(const ci of c)s+=ci/++y;return -t+Math.log(2.5066282746310005*s/x);}
function betacf(a,b,x){let qab=a+b,qap=a+1,qam=a-1,c=1,d=1-qab*x/qap;if(Math.abs(d)<1e-30)d=1e-30;d=1/d;let h=d;
  for(let m=1;m<=200;m++){const m2=2*m;let aa=m*(b-m)*x/((qam+m2)*(a+m2));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;h*=d*c;
  aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));d=1+aa*d;if(Math.abs(d)<1e-30)d=1e-30;c=1+aa/c;if(Math.abs(c)<1e-30)c=1e-30;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<3e-12)break;}return h;}
function ibeta(a,b,x){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(lgamma(a+b)-lgamma(a)-lgamma(b)+a*Math.log(x)+b*Math.log(1-x));
  return x<(a+1)/(a+b+2)?bt*betacf(a,b,x)/a:1-bt*betacf(b,a,1-x)/b;}
const pF=(F,d1,d2)=>F<=0?1:ibeta(d2/2,d1/2,d2/(d2+d1*F));
const pT=(t,df)=>ibeta(df/2,.5,df/(df+t*t));
const estrelas=p=>p<.01?'***':p<.05?'**':p<.1?'*':'';
const corEscala=(t)=>{t=Math.max(0,Math.min(1,t));const st=[[255,245,230],[243,147,37],[145,76,21],[59,26,5]];const x=t*3,i=Math.min(2,Math.floor(x)),f=x-i;
  const c=st[i].map((v,k)=>Math.round(v+(st[i+1][k]-v)*f));return {bg:`rgb(${c.join(',')})`,fg:t>.45?'#fff':'#272833'};};

/* ───────── preparação dos dados ───────── */
function preparar(J){
  const ult=UFS.map(u=>{const a=J.amendoa[u]||[];return a.length?a[a.length-1].p:'2014-01';}).sort().pop();
  const M=meses('2014-01',ult);
  const P={},Cobs={},C={},Cest={};
  UFS.forEach(u=>{P[u]=toMap(J.amendoa[u]);Cobs[u]=toMap(J.cesta[u]);});
  const ref={};M.forEach(p=>{const v=['PA','CE'].map(u=>Cobs[u][p]).filter(x=>x!=null);if(v.length)ref[p]=mean(v);});
  UFS.forEach(u=>{C[u]={};Cest[u]={};
    const obs=M.filter(p=>Cobs[u][p]!=null&&ref[p]!=null);const rat=q=>Cobs[u][q]/ref[q];
    M.forEach(p=>{
      if(Cobs[u][p]!=null){C[u][p]=Cobs[u][p];return;}
      if(ref[p]==null||!obs.length)return;
      const i=obs.findIndex(q=>q>p);let r;
      if(i===-1)r=rat(obs[obs.length-1]);else if(i===0)r=rat(obs[0]);
      else{const a=obs[i-1],b=obs[i],ia=M.indexOf(a),ib=M.indexOf(b),ip=M.indexOf(p);r=rat(a)+(rat(b)-rat(a))*(ip-ia)/(ib-ia);}
      C[u][p]=r*ref[p];Cest[u][p]=true;});});
  const SM={};let smUlt=null;M.forEach(p=>{if(J.sm[p]!=null)smUlt=J.sm[p];SM[p]=J.sm[p]??smUlt;});
  const IPCA=J.ipca;
  const PMIN={};UFS.forEach(u=>{PMIN[u]={};(J.pgpm[u]||[]).forEach(v=>{meses(v.vi,v.vf).forEach(p=>PMIN[u][p]=v.p);});});
  const R={};UFS.forEach(u=>{R[u]=M.map(p=>{const pr=P[u][p],ce=C[u][p];if(pr==null||ce==null)return {p,ok:false};
    return {p,ok:true,preco:pr,cesta:ce,est:!!Cest[u][p],kg:ce/pr,sm:SM[p],pmin:PMIN[u][p]??null,ipca:IPCA[p]};});});
  return {M,P,C,Cest,SM,IPCA,PMIN,R,ult};
}
const val=(r,uni=st.uni,cen=st.cen)=>!r||!r.ok?null:uni==='kg'?r.kg:uni==='dias'?r.kg/K[cen]:100*r.preco*K[cen]*DIAS_MES/r.sm;
const fmtU=(v,uni=st.uni)=>v==null?'…':uni==='kg'?num(v,0)+' kg':uni==='dias'?num(v,1)+' dias':num(v,1)+'%';
const unidTxt=(uni=st.uni)=>uni==='dias'?'dias de trabalho':uni==='kg'?'kg de amêndoa':'% do salário mínimo';
const ultimoOk=u=>{const a=S.R[u].filter(r=>r.ok);return a[a.length-1];};
const daqui12=(u,p)=>S.R[u].find(r=>r.p===desloca(p,-12)&&r.ok);
const pior=uni=>uni==='sm'?(a,b)=>a-b:(a,b)=>b-a; // ordenação do maior para o menor esforço

/* ───────── abas e controles ───────── */
const secs=[...document.querySelectorAll('.sec')];const feito={};
function abrir(id,push){
  secs.forEach(s=>s.classList.toggle('on',s.id===id));
  document.querySelectorAll('#abas button').forEach(b=>b.setAttribute('aria-selected',b.dataset.id===id?'true':'false'));
  if(push)history.replaceState(null,'','#'+id);
  if(S&&!feito[id]){feito[id]=true;RENDER[id]&&RENDER[id]();}
}
const abaAtual=()=>(secs.find(s=>s.classList.contains('on'))||{}).id;
document.getElementById('abas').innerHTML=secs.map(s=>`<button role="tab" data-id="${s.id}" aria-selected="false">${s.dataset.aba}</button>`).join('');
document.querySelectorAll('#abas button').forEach(b=>b.onclick=()=>{abrir(b.dataset.id,true);const t=document.querySelector('.abas').offsetTop;if(window.scrollY>t)window.scrollTo({top:t});});
// controles compartilhados entre abas (cenário, unidade, suavização, visualização)
document.querySelectorAll('.seg[data-ctl]').forEach(el=>el.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  const k=el.dataset.ctl;st[k]=k==='suav'?+b.dataset.v:b.dataset.v;
  document.querySelectorAll(`.seg[data-ctl="${k}"] button`).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===b.dataset.v?'true':'false'));
  Object.keys(feito).forEach(i=>delete feito[i]);const a=abaAtual();feito[a]=true;RENDER[a]&&RENDER[a]();}));
function selUF(id,multi,get,set,onChange){const el=document.getElementById(id);
  el.innerHTML=UFS.map(u=>`<button data-v="${u}" aria-pressed="${multi?get().has(u):get()===u}" title="${NOME[u]}">${u}</button>`).join('');
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>{const u=b.dataset.v;
    if(multi){const s=get();s.has(u)?s.delete(u):s.add(u);if(!s.size)s.add('MA');el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',s.has(x.dataset.v)));}
    else{set(u);el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===u));}
    onChange();});}
const renumerar=()=>CitePub.numerar(document.querySelector('main'));

/* ───────── 1. AGORA ───────── */
function rAgora(){
  const ult={};UFS.forEach(u=>ult[u]=ultimoOk(u));
  const ma=ult.MA,ce=ult.CE,vMA=val(ma),vCE=val(ce);
  const smV=ma.sm;
  const difTxt=st.uni==='sm'?`${sinal(vMA-vCE,1)} p.p.`:fmtU(vMA-vCE);
  document.getElementById('kpis').innerHTML=[
    {c:'alerta',r:'Maranhão',v:fmtU(vMA),d:per(ma.p),s:`Amêndoa a ${brl(ma.preco)}/kg · cesta de ${brl(ma.cesta)}${ma.est?' (estimada)':''}`},
    {c:'ok',r:'Ceará',v:fmtU(vCE),d:per(ce.p),s:`Amêndoa a ${brl(ce.preco)}/kg · cesta de ${brl(ce.cesta)}`},
    {c:'alerta',r:'Diferença MA − CE',v:difTxt,d:st.uni==='sm'?'renda menor no Maranhão':'(MA penalizado)',s:st.uni==='sm'?'Quanto a renda da quebradeira maranhense fica abaixo, em relação ao salário mínimo':`Quanto a quebradeira maranhense trabalha a mais (${num(vMA/vCE,1)} vez${vMA/vCE>=2?'es':''} o esforço do Ceará)`},
    {c:'',r:'Salário mínimo',v:brl(smV,0),d:'vigente · '+per(ma.p),s:'Referência para a renda em % do salário mínimo'},
  ].map(k=>`<div class="kpi ${k.c}"><div class="r">${k.r}</div><div class="v">${k.v}</div><div class="d">${k.d}</div><div class="s">${k.s}</div></div>`).join('');
  const rk=UFS.map(u=>({u,r:ult[u],v:val(ult[u])})).sort((a,b)=>pior(st.uni)(a.v,b.v));
  const prodTxt={jovem:'produtividade jovem 10 kg/dia',padrao:'produtividade padrão 7,5 kg/dia',idosa:'produtividade idosa 5 kg/dia'}[st.cen];
  document.getElementById('rank-sub').textContent=st.uni==='sm'?`Renda mensal de cada quebradeira em % do salário mínimo (${prodTxt}) — da menor para a maior renda.`
    :st.uni==='kg'?'Quantos quilos de amêndoa cada quebradeira precisa vender para adquirir uma cesta básica — do maior para o menor esforço.'
    :`Quantos dias de trabalho cada quebradeira precisa para adquirir uma cesta básica (${prodTxt}) — do maior para o menor esforço.`;
  document.getElementById('rank').innerHTML=rk.map((x,i)=>`<div class="rk" style="--c:${COR[x.u]}"><div class="pos">${i+1}</div>
    <div><div class="uf">${x.u} · ${NOME[x.u]}</div><div class="cap">${CAP[x.u]}</div></div>
    <div class="val"><b>${fmtU(x.v)}</b><span>${brl(x.r.preco)}/kg · cesta ${brl(x.r.cesta)} · ${per(x.r.p)}</span></div></div>`).join('');
  document.getElementById('t-agora').innerHTML=`<thead><tr><th>Estado (capital)</th><th>Mês</th><th>Preço (R$/kg)</th><th>Cesta (R$)</th><th>SM (R$)</th><th>ICBQ (kg)</th><th>Dias</th><th>% SM</th><th>Mínimo PGPM-Bio (R$/kg)</th></tr></thead><tbody>`+
    rk.map(({u,r})=>`<tr${u==='MA'?' class="dest"':''}><td>${NOME[u]} (${CAP[u]})</td><td>${per(r.p)}</td><td>${num(r.preco)}</td><td>${num(r.cesta)}${r.est?'<sup>(1)</sup>':''}</td><td>${num(r.sm,0)}</td><td>${num(r.kg,1)}</td><td>${num(r.kg/K[st.cen],1)}</td><td>${num(val(r,'sm'),1)}</td><td>${r.pmin?num(r.pmin):'…'}</td></tr>`).join('')+
    `</tbody><tfoot><tr><td colspan="9" style="font-size:12px;color:var(--pub-txt3);text-align:left;border:none;padding-top:6px;background:none">Dias e % SM no cenário ${CEN_TXT[st.cen]}. (1) Cesta estimada: mês sem pesquisa na capital (ver Metodologia).</td></tr></tfoot>`;
  // leitura do mês
  const pev=D.pevs||{};const anoP=Object.keys(pev).filter(a=>pev[a].MA&&pev[a].BR).sort().pop();
  const shareMA=anoP?100*pev[anoP].MA.q/pev[anoP].BR.q:null;
  const precos=UFS.map(u=>ult[u].preco);const maMenor=ma.preco<=Math.min(...precos);
  const dMA=ma.kg/K[st.cen],dCE=ce.kg/K[st.cen];
  document.getElementById('leitura-mes').innerHTML=`<div class="rot">A leitura do mês</div>
    <p>Em <b>${perExt(ma.p)}</b>, a quebradeira maranhense — no cenário de produtividade <b>${CEN_TXT[st.cen]}</b> — precisava de <span class="dest">${num(dMA,1)} dias</span> de quebra de coco para comprar a cesta básica de São Luís (${brl(ma.cesta)}). Em Fortaleza, ${ce.p===ma.p?'no mesmo mês':'em '+perExt(ce.p)}, a tarefa exigia <b>${num(dCE,1)} dias</b> — uma diferença de <b>${num(dMA/dCE,1)} vez${dMA/dCE>=2?'es':''}</b>.</p>
    <p>${shareMA?`Esse é o paradoxo central da economia maranhense do babaçu: o estado que <b>mais produz</b> amêndoa no Brasil (${num(shareMA,0)}% da produção nacional, ${num(pev[anoP].MA.q/1000,1)} mil toneladas em ${anoP}, segundo o IBGE) `:'O Maranhão, maior produtor nacional, '}${maMenor?'é o que <b>menos remunera</b>':'está entre os que <b>menos remuneram</b>'} o esforço da quebradeira. O preço pago no Maranhão (${brl(ma.preco)}/kg) equivale a ${num(100*ma.preco/ce.preco,0)}% do pago no Ceará (${brl(ce.preco)}/kg) — padrão compatível com um mercado comprador concentrado, em que poucas indústrias e intermediários definem o preço.</p>`;
  rResumoTexto();
  // figuras
  const r=S.R.MA.filter(x=>x.p>='2018-01');
  mk('f-resumo-pgpm',{type:'line',data:{labels:r.map(x=>x.p),datasets:[
    {label:'Preço pago (MA)',data:r.map(x=>S.P.MA[x.p]??null),borderColor:COR.MA,borderWidth:2.6,pointRadius:0,spanGaps:true,prefixo:'R$ '},
    {label:'Preço mínimo PGPM-Bio',data:r.map(x=>S.PMIN.MA[x.p]??null),borderColor:'#c0392b',borderWidth:2,borderDash:[6,4],stepped:true,pointRadius:0,prefixo:'R$ '}]},
    options:optLinha('R$/kg')});
  const anos=Object.keys(pev).filter(a=>+a>=2005);
  mk('f-pevs',{data:{labels:anos,datasets:[
    ...UFS.map(u=>({type:'bar',label:NOME[u],data:anos.map(a=>pev[a][u]?pev[a][u].q/1000:0),backgroundColor:COR[u],stack:'s',casas:2,sufixo:' mil t',yAxisID:'y'})),
    {type:'line',label:'Participação do Maranhão (%)',data:anos.map(a=>pev[a].MA&&pev[a].BR?100*pev[a].MA.q/pev[a].BR.q:null),borderColor:'#272833',borderWidth:2,pointRadius:2,casas:0,sufixo:'%',yAxisID:'y2'}]},
    options:optLinha('Mil toneladas',{scales:{x:{stacked:true,grid:{display:false},ticks:{maxRotation:0,autoSkip:true,maxTicksLimit:11}},y:{stacked:true,title:{display:true,text:'Mil toneladas'},grid:{color:GRADE}},
      y2:{position:'right',min:0,max:100,title:{display:true,text:'% do Brasil'},grid:{display:false}}}})});
}
function rResumoTexto(){
  const ma=ultimoOk('MA'),ma12=daqui12('MA',ma.p);
  const dias=ma.kg/7.5,dias12=ma12?ma12.kg/7.5:null;
  const outros=UFS.filter(u=>u!=='MA').map(u=>({u,r:ultimoOk(u)}));const melhor=outros.reduce((a,b)=>b.r.kg<a.r.kg?b:a);
  const gap=ma.pmin?100*(ma.preco/ma.pmin-1):null;
  const prox=(D.pgpm.MA||[]).filter(v=>v.vi>ma.p).sort((a,b)=>a.vi<b.vi?-1:1)[0];
  const abaixo=S.R.MA.filter(r=>r.ok&&r.pmin);const pAb=100*abaixo.filter(r=>r.preco<r.pmin).length/abaixo.length;
  const diasMin=ma.pmin?ma.cesta/ma.pmin/7.5:null;
  const ch=cadeiaAnual();const ultC=ch.filter(c=>c.share_fob!=null).pop();
  const cestas=UFS.map(u=>ultimoOk(u).cesta),cestaAmp=Math.max(...cestas)/Math.min(...cestas);
  const precos=UFS.map(u=>ultimoOk(u).preco),precoAmp=Math.max(...precos)/Math.min(...precos);
  const melhora=UFS.filter(u=>{const ok=S.R[u].filter(r=>r.ok);return ok.length>=24&&mean(ok.slice(-12).map(r=>r.kg))<mean(ok.slice(0,12).map(r=>r.kg));});
  document.getElementById('txt-resumo').innerHTML=`<div class="rot">Leitura integrada para o público · dados até ${perExt(S.ult)}</div>
  <p>No cenário padrão (7,5 kg de amêndoa por dia), a cesta básica de São Luís custava <strong>${num(dias,1)} dias de trabalho</strong> em ${perExt(ma.p)}${dias12?` — ${dias<dias12?'menos':'mais'} que os ${num(dias12,1)} dias de um ano antes`:''}. No ${NOME[melhor.u]}, onde a amêndoa é mais bem paga (${brl(melhor.r.preco)}/kg), bastavam ${num(melhor.r.kg/7.5,1)} dias.</p>
  <p>${precoAmp>cestaAmp?`A diferença entre os estados vem menos do custo de vida — a cesta mais cara custa ${num(100*(cestaAmp-1),0)}% mais que a mais barata — e mais do <strong>preço pago pela amêndoa</strong>, que varia ${num(100*(precoAmp-1),0)}% entre o estado que paga mais e o que paga menos`:`A diferença entre os estados vem tanto do custo de vida quanto do <strong>preço pago pela amêndoa</strong>`}. No Maranhão, a amêndoa (${brl(ma.preco)}/kg) está ${gap!=null&&gap<0?`<strong>${num(-gap,0)}% abaixo</strong>`:'acima'} do preço mínimo da PGPM-Bio (${brl(ma.pmin)}/kg); desde que o mínimo existe, ficou abaixo dele em <strong>${num(pAb,0)}% dos meses</strong>. Se a quebradeira recebesse o mínimo, a cesta custaria ${num(diasMin,1)} dias de trabalho em vez de ${num(dias,1)}.${prox?` Para ${prox.vi.slice(0,4)}, o mínimo sobe para ${brl(prox.p)}/kg: sem mecanismos que levem a política até a ponta (acesso à subvenção, compras públicas, venda coletiva), a distância entre o mercado e o mínimo tende a aumentar.`:''}</p>
  ${ultC?`<p>Na cadeia, a amêndoa necessária para produzir 1 kg de óleo exportado representou cerca de <strong>${num(100*ultC.share_fob,0)}% do preço de exportação</strong> em ${ultC.ano}${ultC.share_az!=null?`; no azeite artesanal, feito pelas próprias comunidades, ${num(100*ultC.share_az,0)}%`:''}. Agregar valor localmente devolve mais renda às famílias.</p>`:''}
  <p><strong>Em resumo:</strong> ${melhora.length===UFS.length?'o poder de compra das quebradeiras melhorou desde o início da série em todos os estados, porque o preço da amêndoa subiu mais que a cesta':melhora.length?`o poder de compra melhorou desde o início da série em ${melhora.map(u=>NOME[u]).join(', ')}`:'o poder de compra não melhorou desde o início da série'}. Mas o Maranhão — maior produtor — continua pagando menos pela amêndoa e exigindo mais trabalho por cesta, e a política de preço mínimo não tem funcionado como piso efetivo no estado.</p>`;
}

/* ───────── 2. SÉRIE HISTÓRICA ───────── */
function rSerie(){
  if(!document.getElementById('c-ufs').innerHTML)selUF('c-ufs',true,()=>st.ufs,null,rSerie);
  const ds=UFS.filter(u=>st.ufs.has(u)).map(u=>({label:NOME[u],data:movel(S.R[u].map(r=>val(r)),st.suav),borderColor:COR[u],borderWidth:u==='MA'?3:1.7,pointRadius:0,casas:1,sufixo:st.uni==='sm'?'%':st.uni==='dias'?' dias':' kg'}));
  mk('f-icbq',{type:'line',data:{labels:S.M,datasets:ds},options:optLinha(unidTxt().replace(/^./,c=>c.toUpperCase()))});
  document.getElementById('tit-icbq').setAttribute('data-titulo',`Índice da Cesta Básica da Quebradeira (ICBQ) por estado, expresso em ${unidTxt()} (cenário ${CEN_TXT[st.cen]}${st.suav>1?`; média móvel de ${st.suav} meses`:'; valores mensais'}). ${st.uni==='sm'?'Linha mais alta = maior renda.':'Linha mais alta = maior esforço da quebradeira.'}`);
  renumerar();
  const ma=toMap(S.R.MA.filter(r=>r.ok).map(r=>({p:r.p,v:r.kg})));
  mk('f-gapma',{type:'line',data:{labels:S.M,datasets:UFS.filter(u=>u!=='MA').map(u=>({label:'MA − '+u,data:movel(S.M.map(p=>{const r=S.R[u].find(x=>x.p===p);return r&&r.ok&&ma[p]!=null?ma[p]-r.kg:null;}),12),borderColor:COR[u],borderWidth:2,pointRadius:0,casas:0,sufixo:' kg'}))},options:optLinha('kg de amêndoa por cesta')});
  const m=ultimoOk('MA'),ini=S.R.MA.find(r=>r.ok);
  const tend=UFS.map(u=>{const ok=S.R[u].filter(r=>r.ok);if(ok.length<24)return null;const a=mean(ok.slice(0,12).map(r=>r.kg/7.5)),b=mean(ok.slice(-12).map(r=>r.kg/7.5));return {u,a,b};}).filter(Boolean);
  const pior12=tend.reduce((x,y)=>y.b>x.b?y:x),melhor12=tend.reduce((x,y)=>y.b<x.b?y:x);
  const smMA=val(m,'sm','padrao'),salarioEq=smMA/100;
  document.getElementById('txt-icbq').innerHTML=`<div class="rot">Como ler</div>
  <p>Cada linha é um estado e mostra, mês a mês, quanto trabalho uma quebradeira precisa fazer para comprar a cesta básica da capital do seu estado. Na medida “dias”, <strong>linha mais alta significa situação pior</strong>: é preciso quebrar coco por mais dias para pôr a mesma comida na mesa. Na medida “% SM” a leitura se inverte: é a renda de um mês de trabalho (22 dias) como porcentagem do salário mínimo, e mais alto é melhor. Use os botões para escolher os estados, o cenário de produtividade (uma quebradeira idosa extrai menos amêndoa por dia que uma jovem) e a suavização — as médias de 3, 6 ou 12 meses tiram o “ruído” de um mês isolado e deixam a tendência mais visível.</p>
  <div class="rot">O que os dados mostram</div>
  <p>No Maranhão, o esforço passou de ${num(ini.kg/7.5,0)} dias em ${per(ini.p).toLowerCase()} para <strong>${num(m.kg/7.5,1)} dias</strong> em ${per(m.p).toLowerCase()} (cenário padrão). Comparando a média dos primeiros 12 meses da série com a dos últimos 12, ${tend.map(t=>`${NOME[t.u]} foi de ${num(t.a,0)} para ${num(t.b,0)} dias`).join('; ')}. Hoje, o maior esforço é o do ${NOME[pior12.u]} e o menor, o do ${NOME[melhor12.u]}.</p>
  <p>Trabalhando 22 dias no mês, a quebradeira maranhense em condição média obtém uma renda equivalente a <strong>${num(smMA,0)}% do salário mínimo</strong>${salarioEq<1?` — ou seja, mesmo trabalhando o mês inteiro, não alcança um salário mínimo`:''}. O gráfico de baixo mostra quantos quilos de amêndoa a mais a quebradeira do Maranhão precisa vender, por cesta, em comparação com cada vizinho.</p>
  <div class="rot">O que isso significa</div>
  <p>A queda do esforço ao longo dos anos é uma boa notícia: a amêndoa ganhou valor e a renda das quebradeiras rendeu mais comida. Mas a distância entre os estados mostra que o mesmo trabalho vale menos no Maranhão, o maior produtor. Para as famílias, isso significa mais horas de quebra para garantir o básico e menos tempo para outras atividades; para as políticas públicas, indica que melhorar o preço pago na ponta — e não só aumentar a produção — é o caminho mais direto para a renda dessas mulheres. Se a linha do Maranhão estiver subindo nos últimos meses, é sinal de que a comida está encarecendo mais rápido que a amêndoa.</p>`;
}

/* ───────── 3. MAPA DE CALOR ───────── */
function rCalor(){
  let mx=-1e9,mn=1e9;UFS.forEach(u=>S.R[u].forEach(r=>{const v=val(r);if(v!=null){mx=Math.max(mx,v);mn=Math.min(mn,v);}}));
  const inv=st.uni==='sm';
  let h='<table><thead><tr><th style="left:0;position:sticky;z-index:2">UF</th>'+S.M.map(p=>`<th title="${per(p)}">${p.endsWith('-01')?p.slice(0,4):p.endsWith('-07')?'·':''}</th>`).join('')+'</tr></thead><tbody>';
  UFS.forEach(u=>{h+=`<tr><td class="uf" style="border-left:4px solid ${COR[u]}">${u}</td>`+S.R[u].map(r=>{const v=val(r);if(v==null)return `<td class="na" title="${NOME[u]} · ${per(r.p)}: sem dado"></td>`;
    let t=(v-mn)/(mx-mn);if(inv)t=1-t;const c=corEscala(t);return `<td style="background:${c.bg}" title="${NOME[u]} · ${per(r.p)}: ${fmtU(v)}${r.est?' (cesta estimada)':''}"></td>`;}).join('')+'</tr>';});
  document.getElementById('calor-m').innerHTML=h+'</tbody></table>';
  document.getElementById('tit-calor').setAttribute('data-titulo',`Esforço da quebradeira por estado e mês, em ${unidTxt()} (cenário ${CEN_TXT[st.cen]}). Tons mais escuros indicam maior penalização da quebradeira.`);
  const anos=[...new Set(S.M.map(p=>p.slice(0,4)))];const med={};let amx=0,amn=1e9;
  UFS.forEach(u=>{med[u]={};anos.forEach(a=>{const v=S.R[u].filter(r=>r.ok&&r.p.startsWith(a)).map(r=>r.kg/7.5);if(v.length){med[u][a]=mean(v);amx=Math.max(amx,med[u][a]);amn=Math.min(amn,med[u][a]);}});});
  document.getElementById('t-calor').innerHTML=`<thead><tr><th>Estado</th>${anos.map(a=>`<th>${a}</th>`).join('')}</tr></thead><tbody>`+
    UFS.map(u=>`<tr><td>${NOME[u]}</td>${anos.map(a=>{const v=med[u][a];if(v==null)return '<td>…</td>';const c=corEscala((v-amn)/(amx-amn));return `<td style="background:${c.bg};color:${c.fg}">${num(v,0)}</td>`;}).join('')}</tr>`).join('')+'</tbody>';
  renumerar();
  // piores janelas
  const piores=UFS.map(u=>{const ok=S.R[u].filter(r=>r.ok);const w=ok.reduce((a,b)=>b.kg>a.kg?b:a);return `${NOME[u]} (${per(w.p)})`;});
  const ma24=S.R.MA.filter(r=>r.ok).slice(-24);const n30=ma24.filter(r=>r.kg/7.5>=25).length;
  const anosMA=[...new Set(S.M.map(p=>p.slice(0,4)))].map(a=>{const v=S.R.MA.filter(r=>r.ok&&r.p.startsWith(a)).map(r=>r.kg/7.5);return v.length?{a,v:mean(v)}:null;}).filter(Boolean);
  const aPior=anosMA.reduce((x,y)=>y.v>x.v?y:x),aMelhor=anosMA.reduce((x,y)=>y.v<x.v?y:x);
  document.getElementById('txt-calor').innerHTML=`<div class="rot">Como ler</div>
  <p>O mapa de calor resume toda a série em uma só imagem: cada linha é um estado, cada coluna um mês, e a cor indica o tamanho do esforço da quebradeira — <strong>quanto mais escura a célula, mais dias de trabalho para comprar a cesta</strong>. Faixas escuras verticais (vários estados ao mesmo tempo) apontam choques gerais, como alta nacional dos alimentos; faixas escuras em uma só linha apontam problemas de um estado específico. Células hachuradas são meses sem preço publicado pela Conab. Passe o cursor para ver o valor exato. A tabela de baixo traz a média de cada ano.</p>
  <div class="rot">O que os dados mostram</div>
  <p>O pior mês da série em cada estado foi: ${piores.join('; ')}. No Maranhão, o ano mais difícil foi ${aPior.a} (média de ${num(aPior.v,0)} dias por cesta) e o mais favorável, ${aMelhor.a} (${num(aMelhor.v,0)} dias). Nos últimos 24 meses, em ${n30} meses a quebradeira maranhense precisou de 25 dias ou mais de trabalho para comprar a cesta — praticamente um mês inteiro de trabalho.</p>
  <div class="rot">O que isso significa</div>
  <p>Os períodos escuros coincidem, em geral, com momentos em que o preço dos alimentos subiu rápido e o preço da amêndoa não acompanhou. São justamente os meses em que as famílias extrativistas ficam mais vulneráveis à insegurança alimentar. Identificar esses períodos ajuda a planejar ações de apoio (compras públicas, crédito, estoques de alimentos) para os momentos em que elas são mais necessárias.</p>`;
}

/* ───────── 4. DECOMPOSIÇÃO ───────── */
function decUF(u,modo){
  const rs=S.R[u].filter(r=>r.ok&&r.ipca);const r0=rs[0],r1=rs[rs.length-1];
  const def=(r,v)=>v*r0.ipca/r.ipca;
  const idx=rs.map(r=>({p:r.p,P:100*r.preco/r0.preco,C:100*r.cesta/r0.cesta,Pr:100*def(r,r.preco)/r0.preco,Cr:100*def(r,r.cesta)/r0.cesta,I:100*r.ipca/r0.ipca,Q:100*r.kg/r0.kg}));
  const anos=[...new Set(rs.map(r=>r.p.slice(0,4)))];const am={};anos.forEach(a=>{const v=rs.filter(r=>r.p.startsWith(a));am[a]={P:mean(v.map(r=>r.preco)),C:mean(v.map(r=>r.cesta)),I:mean(v.map(r=>r.ipca)),Q:mean(v.map(r=>r.kg)),n:v.length};});
  const ann=anos.slice(1).filter(a=>am[a]&&am[String(+a-1)]).map(a=>{const b=am[String(+a-1)],c=am[a];const dI=Math.log(c.I/b.I),dP=Math.log(c.P/b.P),dC=Math.log(c.C/b.C);
    const re=modo==='real';return {a,P:c.P,C:c.C,Q:c.Q,n:c.n,dP:100*dP,dC:100*dC,dI:100*dI,dPr:100*(dP-dI),dCr:100*(dC-dI),cP:-100*(dP-(re?dI:0)),cC:100*(dC-(re?dI:0)),tot:100*(dC-dP)};});
  return {rs,r0,r1,idx,ann};
}
function rDec(){
  if(!document.getElementById('c-ufdec').innerHTML)selUF('c-ufdec',false,()=>st.ufDec,u=>st.ufDec=u,rDec);
  const d=decUF(st.ufDec,st.real);const L=d.idx.map(x=>x.p);
  const ds=[];
  if(st.real!=='real'){ds.push({label:'Preço da amêndoa'+(st.real==='sobre'?' (nominal)':''),data:d.idx.map(x=>x.P),borderColor:'#00773d',borderWidth:2.2,pointRadius:0,casas:0,borderDash:st.real==='sobre'?[5,4]:[]},
    {label:'Cesta básica'+(st.real==='sobre'?' (nominal)':''),data:d.idx.map(x=>x.C),borderColor:'#b2182b',borderWidth:2.2,pointRadius:0,casas:0,borderDash:st.real==='sobre'?[5,4]:[]},
    {label:'Inflação (IPCA)',data:d.idx.map(x=>x.I),borderColor:'#888',borderWidth:1.5,borderDash:[2,3],pointRadius:0,casas:0});}
  if(st.real!=='nom'){ds.push({label:'Preço da amêndoa (real)',data:d.idx.map(x=>x.Pr),borderColor:'#00773d',borderWidth:2.6,pointRadius:0,casas:0},
    {label:'Cesta básica (real)',data:d.idx.map(x=>x.Cr),borderColor:'#b2182b',borderWidth:2.6,pointRadius:0,casas:0});}
  ds.push({label:'ICBQ (kg por cesta)',data:d.idx.map(x=>x.Q),borderColor:COR.MA,borderWidth:2.8,pointRadius:0,casas:0});
  mk('f-dec-idx',{type:'line',data:{labels:L,datasets:ds},options:optLinha('Índice (início = 100)')});
  mk('f-dec-ano',{data:{labels:d.ann.map(x=>x.a),datasets:[
    {type:'bar',label:'Contribuição do preço da amêndoa',data:d.ann.map(x=>x.cP),backgroundColor:'#00773d',stack:'s',casas:1,sufixo:' p.p.'},
    {type:'bar',label:'Contribuição da cesta',data:d.ann.map(x=>x.cC),backgroundColor:'#c0392b',stack:'s',casas:1,sufixo:' p.p.'},
    {type:'line',label:'Variação total do ICBQ',data:d.ann.map(x=>x.tot),borderColor:'#272833',backgroundColor:'#272833',pointRadius:3,borderWidth:1.5,casas:1,sufixo:' p.p.'}]},
    options:empilhado('Pontos percentuais')});
  const modoTxt={nom:'nominais',real:'reais (descontada a inflação)',sobre:'nominais e reais sobrepostos'}[st.real];
  document.getElementById('tit-dec-idx').setAttribute('data-titulo',`Evolução do preço da amêndoa, do custo da cesta básica e do ICBQ no ${NOME[st.ufDec]}, em valores ${modoTxt} (índice, ${per(d.r0.p)} = 100).`);
  document.getElementById('tit-tab-ano').setAttribute('data-titulo',`Médias anuais e variações nominais e reais do preço da amêndoa, da cesta básica, da inflação e do ICBQ no ${NOME[st.ufDec]}.`);
  document.getElementById('t-ano').innerHTML=`<thead><tr><th>Ano</th><th>Meses</th><th>Amêndoa (R$/kg)</th><th>Cesta (R$)</th><th>ICBQ (kg)</th><th>Δ amêndoa</th><th>Δ cesta</th><th>Δ IPCA</th><th>Δ amêndoa real</th><th>Δ cesta real</th><th>Δ ICBQ</th></tr></thead><tbody>`+
    d.ann.map(x=>`<tr><td>${x.a}</td><td>${x.n}</td><td>${num(x.P)}</td><td>${num(x.C)}</td><td>${num(x.Q,1)}</td><td>${sinal(x.dP,1)}</td><td>${sinal(x.dC,1)}</td><td>${sinal(x.dI,1)}</td><td>${sinal(x.dPr,1)}</td><td>${sinal(x.dCr,1)}</td><td>${sinal(x.tot,1)}</td></tr>`).join('')+'</tbody>';
  const rows=UFS.map(u=>{const x=decUF(u,'nom');const dl=(a,b)=>100*Math.log(b/a);const dI=dl(x.r0.ipca,x.r1.ipca);
    return {u,ini:x.r0.p,fim:x.r1.p,P:dl(x.r0.preco,x.r1.preco),C:dl(x.r0.cesta,x.r1.cesta),I:dI,Q:dl(x.r0.kg,x.r1.kg)};});
  document.getElementById('t-dec').innerHTML=`<thead><tr><th>Estado</th><th>Período</th><th>Amêndoa</th><th>Cesta</th><th>IPCA</th><th>Amêndoa real</th><th>Cesta real</th><th>ICBQ</th></tr></thead><tbody>`+
    rows.map(r=>`<tr${r.u==='MA'?' class="dest"':''}><td>${NOME[r.u]}</td><td>${per(r.ini)} a ${per(r.fim).toLowerCase()}</td><td>${sinal(r.P,1)}</td><td>${sinal(r.C,1)}</td><td>${sinal(r.I,1)}</td><td>${sinal(r.P-r.I,1)}</td><td>${sinal(r.C-r.I,1)}</td><td>${sinal(r.Q,1)}</td></tr>`).join('')+'</tbody>';
  renumerar();
  const m=rows.find(r=>r.u===st.ufDec);const piorA=d.ann.reduce((a,b)=>b.tot>a.tot?b:a),melhorA=d.ann.reduce((a,b)=>b.tot<a.tot?b:a);
  document.getElementById('txt-dec').innerHTML=`<div class="rot">Como ler</div>
  <p>O esforço da quebradeira depende de duas coisas: o preço da amêndoa (o que ela recebe) e o preço da cesta (o que ela precisa comprar). Esta aba separa o peso de cada uma. No gráfico da esquerda, todas as linhas começam em 100: se a linha verde (amêndoa) termina acima da vermelha (cesta), a amêndoa subiu mais que a comida e a quebradeira ganhou poder de compra. Em “Real”, os valores são corrigidos pela inflação geral (IPCA), para mostrar se cada preço subiu de verdade ou só acompanhou a inflação; em “Sobreposto”, as linhas tracejadas são nominais e as contínuas, reais. No gráfico da direita, cada barra mostra quanto cada fator mexeu no esforço em um ano: <strong>barras abaixo de zero ajudaram a quebradeira; acima de zero, atrapalharam</strong>. A linha preta é o resultado dos dois juntos.</p>
  <div class="rot">O que os dados mostram</div>
  <p>No ${NOME[st.ufDec]}, entre ${per(m.ini).toLowerCase()} e ${per(m.fim).toLowerCase()}, a amêndoa subiu ${num(m.P,0)} pontos percentuais (em logaritmo, medida que permite somar as contribuições) e a cesta, ${num(m.C,0)}. Descontada a inflação, a amêndoa ${m.P-m.I>=0?'ganhou':'perdeu'} ${num(Math.abs(m.P-m.I),0)} pontos e a cesta ${m.C-m.I<0?'perdeu':'ganhou'} ${num(Math.abs(m.C-m.I),0)}. O ano mais favorável foi ${melhorA.a} (o esforço mudou ${sinal(melhorA.tot,0)} p.p.) e o mais desfavorável, ${piorA.a} (${sinal(piorA.tot,0)} p.p.).</p>
  <div class="rot">O que isso significa</div>
  <p>${m.P>m.C?`A melhora de longo prazo veio do <strong>preço da amêndoa</strong>, que cresceu mais que o da comida — e não de alimentos mais baratos.`:`A comida encareceu mais que a amêndoa: o poder de compra da quebradeira foi corroído pelo custo dos alimentos.`} Isso importa porque mostra onde a política pode agir: o preço da cesta depende de fatores nacionais (clima, câmbio, inflação), sobre os quais a quebradeira não tem controle; já o preço da amêndoa pode melhorar com organização para venda coletiva, beneficiamento local, compras públicas e o cumprimento do preço mínimo. Anos com barras vermelhas altas indicam choques de alimentos que exigem atenção especial às famílias extrativistas.</p>`;
}

/* ───────── 5. CONVERGÊNCIA ───────── */
function rConv(){
  const sig=S.M.map(p=>{const v=UFS.map(u=>S.R[u].find(r=>r.p===p)).filter(r=>r&&r.ok).map(r=>Math.log(r.kg));return v.length>=4?sd(v):null;});
  mk('f-sigma',{type:'line',data:{labels:S.M,datasets:[
    {label:'Dispersão mensal',data:sig,borderColor:'rgba(0,73,147,.35)',borderWidth:1.2,pointRadius:0,casas:3},
    {label:'Média móvel de 12 meses',data:movel(sig,12),borderColor:COR.MA,borderWidth:2.6,pointRadius:0,casas:3}]},options:optLinha('Desvio-padrão do log(ICBQ)')});
  const pts=UFS.map(u=>{const ok=S.R[u].filter(r=>r.ok);const anos=[...new Set(ok.map(r=>r.p.slice(0,4)))].filter(a=>ok.filter(r=>r.p.startsWith(a)).length>=6);
    if(anos.length<2)return null;const a0=anos[0],a1=anos[anos.length-1];const y0=mean(ok.filter(r=>r.p.startsWith(a0)).map(r=>r.kg)),y1=mean(ok.filter(r=>r.p.startsWith(a1)).map(r=>r.kg));
    return {u,a0,a1,y0,y1,x:Math.log(y0),g:Math.log(y1/y0)/(a1-a0)};}).filter(Boolean);
  const reg=ols1(pts.map(p=>p.x),pts.map(p=>p.g));const t=reg.b/reg.seb,pv=pT(t,reg.n-2);const meia=reg.b<0?-Math.log(2)/reg.b:null;
  const xs=pts.map(p=>p.x),xmin=Math.min(...xs)-.05,xmax=Math.max(...xs)+.05;
  mk('f-beta',{type:'scatter',data:{datasets:[
    ...pts.map(p=>({label:NOME[p.u],data:[{x:p.x,y:100*p.g}],backgroundColor:COR[p.u],pointRadius:9,casas:2})),
    {type:'line',label:'Reta de regressão',data:[{x:xmin,y:100*(reg.a+reg.b*xmin)},{x:xmax,y:100*(reg.a+reg.b*xmax)}],borderColor:'#555',borderDash:[5,4],pointRadius:0,semTooltip:true}]},
    options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'nearest',intersect:true},plugins:{legend:{labels:{usePointStyle:true}}},
      scales:{x:{type:'linear',title:{display:true,text:'log do ICBQ no ano inicial'},grid:{color:GRADE}},y:{title:{display:true,text:'Variação anual do ICBQ (%)'},grid:{color:GRADE}}}}});
  document.getElementById('tit-beta').setAttribute('data-titulo',`Taxa anual de variação do ICBQ em relação ao nível do ano inicial, por estado (convergência beta; β = ${num(reg.b,3)}; p = ${num(pv,2)}; R² = ${num(reg.r2,2)}${meia?`; meia-vida = ${num(meia,0)} anos`:''}).`);
  renumerar();
  const mm=movel(sig,12).filter(v=>v!=null),s0=mm[0],s1=mm[mm.length-1],pk=Math.max(...mm);
  document.getElementById('txt-conv').innerHTML=`<div class="rot">Como ler</div>
  <p>Esta aba pergunta se as quebradeiras dos cinco estados estão ficando em situações mais parecidas. O gráfico da esquerda mede a <strong>dispersão</strong> entre os estados mês a mês: se a linha desce, as diferenças entre os estados estão diminuindo (os mais atrasados se aproximam dos demais); se sobe, as diferenças aumentam. No gráfico da direita, cada ponto é um estado: quanto mais à direita, maior era o esforço no início da série; quanto mais abaixo, mais rápido esse esforço caiu. Se os pontos formarem uma reta descendente, os estados em pior situação estão melhorando mais depressa.</p>
  <div class="rot">O que os dados mostram</div>
  <p>A dispersão média de 12 meses foi de ${num(s0,2)} no início da série para ${num(s1,2)} no período mais recente (pico de ${num(pk,2)}): ${s1<s0*0.9?'os estados ficaram <strong>mais parecidos</strong>':s1>s0*1.1?'os estados ficaram <strong>mais diferentes</strong>':'a distância entre os estados <strong>praticamente não mudou</strong>'}. A inclinação da reta (β = ${num(reg.b,3)}, p = ${num(pv,2)}) ${pv<0.1?`é estatisticamente significativa${meia?`: mantido o ritmo, a diferença entre os estados cairia à metade em cerca de ${num(meia,0)} anos`:''}`:'<strong>não é estatisticamente significativa</strong> — com apenas cinco estados, não há evidência firme de que os mais atrasados estejam alcançando os demais'}.</p>
  <div class="rot">O que isso significa</div>
  <p>Se não há convergência, a diferença entre o Maranhão e os vizinhos não vai se resolver sozinha com o tempo: é estrutural, ligada à forma como a amêndoa é comprada em cada estado (número de compradores, organização das quebradeiras, distância até as indústrias). Isso reforça a necessidade de ações específicas para o Maranhão. Picos isolados de dispersão costumam vir de choques que atingem um estado mais que os outros, como uma mudança brusca de preço em um mercado local.</p>`;
}

/* ───────── 6. PGPM-BIO ───────── */
function regimes(){const out=[];let ant=null;(D.pgpm.MA||[]).forEach(v=>{if(!ant||v.p!==ant.p){ant={p:v.p,vi:v.vi,vf:v.vf};out.push(ant);}else ant.vf=v.vf;});return out;}
function rPGPM(){
  if(!document.getElementById('c-ufpg').innerHTML)selUF('c-ufpg',true,()=>st.ufPg,null,rPGPM);
  if(!document.getElementById('c-ufdiv').innerHTML)selUF('c-ufdiv',false,()=>st.ufDiv,u=>st.ufDiv=u,rPGPM);
  const M2=S.M.filter(p=>p>='2014-07');const lastPm=(D.pgpm.MA||[]).map(v=>v.vf).sort().pop();const Mx=meses('2014-07',lastPm>S.ult?lastPm:S.ult);
  const ds=[...st.ufPg].map(u=>({label:NOME[u],data:Mx.map(p=>S.P[u][p]??null),borderColor:COR[u],borderWidth:u==='MA'?2.8:1.8,pointRadius:0,prefixo:'R$ '}));
  ds.push({label:'Preço mínimo PGPM-Bio',data:Mx.map(p=>S.PMIN.MA[p]??null),borderColor:'#c0392b',borderWidth:2.2,borderDash:[6,4],stepped:true,pointRadius:0,prefixo:'R$ '});
  mk('f-pgpm',{type:'line',data:{labels:Mx,datasets:ds},options:optLinha('R$/kg')});
  const gapS={};UFS.forEach(u=>gapS[u]=M2.map(p=>{const v=S.P[u][p],m=S.PMIN[u][p];return v!=null&&m?100*Math.log(v/m):null;}));
  mk('f-hiato',{type:'line',data:{labels:M2,datasets:UFS.map(u=>({label:NOME[u],data:gapS[u],borderColor:COR[u],borderWidth:u==='MA'?2.8:1.4,pointRadius:0,casas:0,sufixo:'%'}))},options:optLinha('% (diferença de log × 100)')});
  const est=UFS.map(u=>{const v=M2.map((p,i)=>({p,g:gapS[u][i],b:S.P[u][p]!=null&&S.PMIN[u][p]?S.P[u][p]<S.PMIN[u][p]:null})).filter(x=>x.g!=null);
    const u12=v.filter(x=>x.p>desloca(S.ult,-12));return {u,n:v.length,abaixo:100*v.filter(x=>x.b).length/v.length,gm:mean(v.map(x=>x.g)),g12:u12.length?mean(u12.map(x=>x.g)):null,ult:v[v.length-1]};});
  mk('f-abaixo',{type:'bar',data:{labels:est.map(e=>NOME[e.u]),datasets:[{label:'Meses abaixo do mínimo',data:est.map(e=>e.abaixo),backgroundColor:est.map(e=>COR[e.u]),casas:0,sufixo:'%'}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:0,max:100,title:{display:true,text:'% dos meses'},grid:{color:GRADE}},x:{grid:{display:false}}}}});
  const u=st.ufDiv;const rD=S.R[u].filter(r=>r.ok&&r.pmin);
  mk('f-dividendo',{type:'line',data:{labels:rD.map(r=>r.p),datasets:[
    {label:'Com o preço pago',data:rD.map(r=>r.kg/7.5),borderColor:COR[u],borderWidth:2.6,pointRadius:0,casas:1,sufixo:' dias'},
    {label:'Com o preço mínimo',data:rD.map(r=>r.cesta/r.pmin/7.5),borderColor:'#c0392b',borderDash:[6,4],borderWidth:2,pointRadius:0,fill:'-1',backgroundColor:'rgba(192,57,43,.12)',casas:1,sufixo:' dias'}]},options:optLinha('Dias de trabalho')});
  document.getElementById('tit-div').setAttribute('data-titulo',`Dias de trabalho para comprar a cesta básica no ${NOME[u]}: com o preço efetivamente pago e com o preço mínimo da PGPM-Bio (produtividade de 7,5 kg por dia). A área entre as curvas são os dias de trabalho que a quebradeira poderia economizar se a política fosse efetiva.`);
  document.getElementById('t-pgpm').innerHTML=`<thead><tr><th>Estado</th><th>Meses com dados</th><th>Meses abaixo do mínimo (%)</th><th>Distância média (%)</th><th>Últimos 12 meses (%)</th><th>Último mês</th><th>Distância no último mês (%)</th></tr></thead><tbody>`+
    est.map(e=>`<tr${e.u==='MA'?' class="dest"':''}><td>${NOME[e.u]}</td><td>${e.n}</td><td>${num(e.abaixo,0)}</td><td>${sinal(e.gm,1)}</td><td>${e.g12!=null?sinal(e.g12,1):'…'}</td><td>${per(e.ult.p)}</td><td>${sinal(e.ult.g,1)}</td></tr>`).join('')+'</tbody>';
  const reg=regimes().filter(r=>r.vi<=S.ult);
  const cg=g=>{if(g==null)return '';const t=Math.max(-1,Math.min(1,g/80));return t<0?`background:rgba(192,57,43,${(-t*.75).toFixed(2)});color:${-t>.5?'#fff':'inherit'}`:`background:rgba(0,119,61,${(t*.7).toFixed(2)});color:${t>.5?'#fff':'inherit'}`;};
  document.getElementById('t-regime').innerHTML=`<thead><tr><th>Fase do preço mínimo</th><th>Mínimo (R$/kg)</th>${UFS.map(u=>`<th>${u}</th>`).join('')}</tr></thead><tbody>`+
    reg.map(r=>{const ms=meses(r.vi,r.vf<S.ult?r.vf:S.ult);return `<tr><td>${per(r.vi)} a ${per(r.vf).toLowerCase()}</td><td>${num(r.p)}</td>${UFS.map(u=>{const g=ms.map(p=>{const v=S.P[u][p];return v!=null?100*Math.log(v/r.p):null;}).filter(x=>x!=null);const m=g.length?mean(g):null;return `<td style="${cg(m)}">${m!=null?sinal(m,0):'…'}</td>`;}).join('')}</tr>`;}).join('')+'</tbody>';
  const brk=[];let antP=null;(D.pgpm.MA||[]).forEach(v=>{if(antP!=null&&v.p!==antP&&v.vi<=S.ult)brk.push({p:v.vi,v:v.p,ant:antP});antP=v.p;});
  const chow=(u,bp)=>{const ok=S.R[u].filter(r=>S.P[u][r.p]!=null);const tt=ok.map(r=>S.M.indexOf(r.p)),y=ok.map(r=>Math.log(S.P[u][r.p]));
    const i1=ok.filter(r=>r.p<bp).length,n=y.length;if(i1<6||n-i1<6)return null;const f=ols1(tt,y),a=ols1(tt.slice(0,i1),y.slice(0,i1)),b=ols1(tt.slice(i1),y.slice(i1));
    const rs=a.rss+b.rss;const F=((f.rss-rs)/2)/(rs/(n-4));return {F,p:pF(F,2,n-4)};};
  const cc=p=>p<.01?'background:#c0392b;color:#fff':p<.05?'background:#ffcd1c':p<.1?'background:#fff2c2':'';
  document.getElementById('t-chow').innerHTML=`<thead><tr><th>Estado</th>${brk.map(b=>`<th>${per(b.p)}<br><span style="font-weight:400">${brl(b.ant)} → ${brl(b.v)}</span></th>`).join('')}</tr></thead><tbody>`+
    UFS.map(u=>`<tr><td>${NOME[u]}</td>${brk.map(b=>{const c=chow(u,b.p);return c?`<td style="${cc(c.p)}">${num(c.F,1)}${estrelas(c.p)}</td>`:'<td>–</td>';}).join('')}</tr>`).join('')+'</tbody>';
  renumerar();
  const ma=est.find(e=>e.u==='MA');const prox=(D.pgpm.MA||[]).filter(v=>v.vi>S.ult)[0];const r=ultimoOk('MA');
  const perto=est.filter(e=>e.u!=='MA'&&e.g12!=null&&e.g12>-10).map(e=>NOME[e.u]);
  const reaj=(D.pgpm.MA||[]);const pIni=reaj.length?reaj[0].p:null,pAt=r.pmin;
  document.getElementById('txt-pgpm').innerHTML=`<div class="rot">Como ler</div>
  <p>A PGPM-Bio é uma política do governo federal que garante um <strong>preço mínimo</strong> para produtos extrativistas. Funciona assim: se a quebradeira vende a amêndoa abaixo do mínimo, ela pode pedir à Conab o pagamento da diferença (a “subvenção”). No gráfico principal, a linha vermelha em degraus é o preço mínimo de cada ano e as outras linhas são os preços efetivamente pagos nos estados (escolha quais ver nos botões). <strong>Linha do estado abaixo do degrau = quebradeira recebendo menos que o mínimo.</strong> Os gráficos seguintes medem essa distância em porcentagem, a proporção de meses abaixo do mínimo e quantos dias de trabalho a quebradeira economizaria se recebesse o mínimo (a área sombreada).</p>
  <div class="rot">O que os dados mostram</div>
  <p>No Maranhão, o preço ficou abaixo do mínimo em <strong>${num(ma.abaixo,0)}% dos meses</strong> desde a criação da política, em média ${num(-ma.gm,0)}% abaixo. ${perto.length?`Nos últimos 12 meses, ${perto.join(', ')} ${perto.length>1?'operaram':'operou'} perto ou acima do mínimo, enquanto o Maranhão seguiu ${num(-ma.g12,0)}% abaixo.`:''} Recebendo o mínimo, a quebradeira maranhense compraria a cesta de ${per(r.p).toLowerCase()} com ${num(r.cesta/r.pmin/7.5,1)} dias de trabalho, e não ${num(r.kg/7.5,1)}.${pIni?` O mínimo passou de ${brl(pIni)}/kg na primeira vigência para ${brl(pAt)}/kg hoje.`:''} O teste de Chow (última tabela) mostra que, em vários reajustes, o preço de mercado mudou de patamar junto com o mínimo.</p>
  <div class="rot">O que isso significa</div>
  <p>O preço mínimo funciona como <strong>referência</strong> — os compradores ajustam o preço quando ele sobe —, mas não como <strong>piso</strong>: na prática, a maioria das quebradeiras maranhenses não recebe a subvenção, porque o acesso exige documentos, nota fiscal, cadastro e organização coletiva que muitas não têm. O dinheiro previsto pela política existe, mas não chega à ponta.${prox?` Com o novo mínimo de <strong>${brl(prox.p)}/kg</strong> a partir de ${prox.vi.slice(0,4)} — ${num(prox.p/r.preco,1)} vezes o preço hoje pago no Maranhão —, a distância tende a aumentar se nada mudar no acesso.`:''} Ampliar a emissão de documentos, apoiar cooperativas e associações e divulgar a subvenção são formas de fazer a política funcionar como foi desenhada.</p>`;
}

/* ───────── 7. CADEIA DE VALOR ───────── */
function cadeiaAnual(){
  const anos=[...new Set(S.M.map(p=>p.slice(0,4)))];
  const ptaxA={};Object.entries(D.ptax||{}).forEach(([p,v])=>{(ptaxA[p.slice(0,4)]=ptaxA[p.slice(0,4)]||[]).push(v);});
  const exp=D.exportacoes||[];
  return anos.map(a=>{
    const am=Object.entries(S.P.MA).filter(([p])=>p.startsWith(a)).map(([,v])=>v);
    const az=(D.azeite.MA||[]).filter(d=>d.p.startsWith(a)).map(d=>d.v);
    const ol=(D.oleo.MA||[]).filter(d=>d.p.startsWith(a)).map(d=>d.v);
    const eMA=exp.find(e=>e.ano==+a&&e.uf==='Maranhão'&&e.kg>0);const eAll=exp.filter(e=>e.ano==+a&&e.kg>0);
    let usd=eMA?eMA.usd_kg:null;if(usd==null&&eAll.length)usd=eAll.reduce((s,e)=>s+e.fob,0)/eAll.reduce((s,e)=>s+e.kg,0);
    const fx=ptaxA[a]?mean(ptaxA[a]):null;const fob=usd&&fx?usd*fx:null;
    const P=am.length?mean(am):null;const eqOleo=P?P/0.6:null;
    return {ano:a,P,azeite:az.length?mean(az):null,oleo:ol.length?mean(ol):null,fob,usd,fx,eqOleo,
      share_az:P&&az.length?(P/0.4)/mean(az):null,share_ol:P&&ol.length?(P/0.6)/mean(ol):null,share_fob:fob&&P?eqOleo/fob:null,margem:fob&&P?fob-eqOleo:null};
  }).filter(c=>c.P);
}
function rCadeia(){
  const ch=cadeiaAnual();
  const c=ch.filter(x=>x.fob&&x.azeite&&x.oleo).pop()||ch[ch.length-1];
  document.getElementById('tit-cadeia').textContent=`A cadeia do babaçu, do extrativismo à exportação · médias de ${c.ano} (Maranhão)`;
  document.getElementById('sub-cadeia').textContent='Preço recebido em cada elo da cadeia e quanto o valor da amêndoa representa no preço de cada produto.';
  document.getElementById('cadeia-elos').innerHTML=[
    {c:'#914c15',l:'Amêndoa · quebradeira',v:brl(c.P),u:'por kg de amêndoa',sh:''},
    {c:'#f39325',l:'Azeite artesanal',v:c.azeite?brl(c.azeite):'…',u:'por kg (produtor)',sh:c.share_az!=null?`Amêndoa = ${num(100*c.share_az,0)}% do preço`:''},
    {c:'#00773d',l:'Óleo de babaçu',v:c.oleo?brl(c.oleo):'…',u:'por kg (produtor)',sh:c.share_ol!=null?`Amêndoa = ${num(100*c.share_ol,0)}% do preço`:''},
    {c:'#004993',l:'Óleo exportado (FOB)',v:c.fob?brl(c.fob):'…',u:c.usd?`por kg · US$ ${num(c.usd)}`:'por kg',sh:c.share_fob!=null?`Amêndoa = ${num(100*c.share_fob,0)}% do preço`:''},
  ].map(e=>`<div class="elo" style="--c:${e.c}"><div class="l">${e.l}</div><div class="v">${e.v}</div><div class="u">${e.u}</div>${e.sh?`<div class="sh">${e.sh}</div>`:''}</div>`).join('');
  mk('f-share',{type:'line',data:{labels:ch.map(x=>x.ano),datasets:[
    {label:'No azeite artesanal',data:ch.map(x=>x.share_az!=null?100*x.share_az:null),borderColor:'#f39325',borderWidth:2.4,pointRadius:3,casas:0,sufixo:'%'},
    {label:'No óleo (produtor)',data:ch.map(x=>x.share_ol!=null?100*x.share_ol:null),borderColor:'#00773d',borderWidth:2.4,pointRadius:3,casas:0,sufixo:'%'},
    {label:'No óleo exportado',data:ch.map(x=>x.share_fob!=null?100*x.share_fob:null),borderColor:COR.MA,borderWidth:2.4,pointRadius:3,casas:0,sufixo:'%'}]},options:optLinha('% do preço final')});
  const cm=ch.filter(x=>x.fob);
  mk('f-margem',{data:{labels:cm.map(x=>x.ano),datasets:[
    {type:'bar',label:'Custo da amêndoa (1,67 kg por kg de óleo)',data:cm.map(x=>x.eqOleo),backgroundColor:'#914c15',stack:'s',prefixo:'R$ '},
    {type:'bar',label:'Margem industrial e comercial',data:cm.map(x=>x.margem),backgroundColor:'#7ea7ce',stack:'s',prefixo:'R$ '}]},options:empilhado('R$/kg de óleo')});
  const exp=D.exportacoes||[];const anos=[...new Set(exp.map(e=>e.ano))].sort();
  const vol={};exp.forEach(e=>{vol[e.uf]=(vol[e.uf]||0)+e.kg;});const ufsE=Object.keys(vol).filter(u=>vol[u]>0).sort((a,b)=>vol[b]-vol[a]);
  const corE=['#004993','#d95f02','#00773d','#7570b3','#b8860b','#666'];
  mk('f-fob',{type:'line',data:{labels:anos,datasets:ufsE.slice(0,3).map((u,i)=>({label:u,data:anos.map(a=>{const e=exp.find(x=>x.ano===a&&x.uf===u&&x.kg>0);return e?e.usd_kg:null;}),borderColor:corE[i],borderWidth:2.4,pointRadius:3,spanGaps:true,prefixo:'US$ '}))},options:optLinha('US$/kg (FOB)')});
  mk('f-basis',{data:{labels:cm.map(x=>x.ano),datasets:[
    {type:'bar',label:'Basis (FOB − custo da amêndoa)',data:cm.map(x=>x.margem),backgroundColor:'#7ea7ce',prefixo:'R$ ',yAxisID:'y'},
    {type:'line',label:'FOB ÷ custo da amêndoa (vezes)',data:cm.map(x=>x.fob/x.eqOleo),borderColor:'#272833',borderWidth:2,pointRadius:3,casas:1,sufixo:'×',yAxisID:'y2'}]},
    options:optLinha('R$/kg de óleo',{scales:{x:{grid:{display:false}},y:{title:{display:true,text:'R$/kg de óleo'},grid:{color:GRADE}},y2:{position:'right',title:{display:true,text:'vezes'},grid:{display:false},min:0}}})});
  const serieUF=(obj,ufs)=>{const lab=meses('2014-01',S.ult);return {labels:lab,datasets:ufs.filter(u=>obj[u]&&obj[u].length>3).map(u=>{const m=toMap(obj[u]);return {label:NOME[u],data:lab.map(p=>m[p]??null),borderColor:COR[u],borderWidth:u==='MA'?2.6:1.6,pointRadius:0,spanGaps:true,prefixo:'R$ '};})};};
  mk('f-azeite',{type:'line',data:serieUF(D.azeite,['MA','PI','CE','TO']),options:optLinha('R$/kg')});
  mk('f-oleo',{type:'line',data:serieUF(D.oleo,['MA','PI']),options:optLinha('R$/kg')});
  mk('f-export',{type:'bar',data:{labels:anos,datasets:ufsE.map((u,i)=>({label:u,data:anos.map(a=>{const e=exp.find(x=>x.ano===a&&x.uf===u);return e?e.kg/1000:0;}),backgroundColor:corE[i%6],stack:'s',casas:1,sufixo:' t'}))},options:empilhado('Toneladas')});
  const anoMax=Math.max(...anos);const parcial=anoMax==new Date().getFullYear();
  document.getElementById('nota-export').textContent=`dados até ${anoMax}${parcial?' (ano em curso, parcial)':''}.${(D.erros||[]).some(e=>e.startsWith('comexstat'))?' A API do Comexstat estava indisponível na última coleta; os valores são da coleta anterior.':''}`;
  const u=ch.filter(x=>x.share_fob!=null).pop(),uaz=ch.filter(x=>x.share_az!=null).pop();
  const ma=exp.filter(e=>e.uf==='Maranhão'&&e.ano===anoMax-(parcial?1:0))[0];
  const cEl=ch.filter(x=>x.fob&&x.azeite&&x.oleo).pop()||ch[ch.length-1];
  document.getElementById('txt-cadeia').innerHTML=`<div class="rot">Como ler</div>
  <p>Da amêndoa saem dois produtos principais: o <strong>azeite</strong>, feito de forma artesanal pelas próprias comunidades, e o <strong>óleo</strong>, extraído pela indústria e vendido para alimentos, sabonetes e cosméticos, inclusive no exterior. Os quadros no alto mostram o preço em cada elo da cadeia e quanto o valor da amêndoa representa no preço final de cada produto — a fatia que fica com quem coleta e quebra o coco. Os gráficos acompanham essas fatias ano a ano, a margem da indústria, o preço de exportação (em dólar) e o volume exportado por estado.</p>
  <div class="rot">O que os dados mostram</div>
  <p>${u?`Em ${u.ano}, para produzir 1 kg de óleo eram necessários cerca de 1,67 kg de amêndoa, que custavam ${brl(u.eqOleo)} à indústria; o mesmo quilo de óleo foi exportado por ${brl(u.fob)}. A quebradeira ficou com <strong>${num(100*u.share_fob,0)}%</strong> do valor final; os outros ${num(100-100*u.share_fob,0)}% pagam extração, refino, transporte, comercialização e margens. `:''}${uaz?`Quando a própria comunidade produz o azeite, a amêndoa representou ${num(100*uaz.share_az,0)}% do preço em ${uaz.ano}. `:''}${ma?`Em ${ma.ano}, o Maranhão exportou ${num(ma.kg/1000,1)} toneladas de óleo de babaçu, a US$ ${num(ma.usd_kg)} por quilo.`:''}</p>
  <div class="rot">O que isso significa</div>
  <p>A maior parte do valor do babaçu é gerada depois da quebra do coco — no processamento, na marca e no acesso ao mercado. Quanto mais etapas ficam nas mãos das comunidades (azeite, sabonete, farinha de mesocarpo, alimentos), maior a parcela que retorna às famílias: é o que se chama de <strong>agregar valor</strong>. O preço de exportação em dólar também mostra que existe demanda externa pagando bem pelo óleo; o desafio é que esse valor chegue a quem está na base da cadeia, por meio de cooperativas, certificações de origem e comércio justo.</p>`;
}

/* ───────── 8. USO DA TERRA ───────── */
function rTerra(){
  const E=D.estatico;const ag=E.uso_terra;
  const cls=[['forest','Floresta','#2d6a3e'],['savanna','Cerrado','#9bae4a'],['mosaic','Mosaico de usos','#d4a373'],['pasture','Pastagem','#e3c16f'],['soybean','Soja','#a05a2c']];
  mk('f-mapb',{type:'line',data:{labels:ag.map(r=>String(r.y)),datasets:cls.map(([k,l,c])=>({label:l,data:ag.map(r=>r[k]),borderColor:c,backgroundColor:c+'cc',fill:true,pointRadius:0,borderWidth:1,casas:2,sufixo:' Mha'}))},
    options:optLinha('Milhões de hectares',{scales:{x:{ticks:{maxTicksLimit:14},grid:{display:false}},y:{stacked:true,min:0,title:{display:true,text:'Milhões de hectares'},grid:{color:GRADE}}}})});
  const pf=E.perfis;const pfLab={pasto:'Pasto',mosaico:'Mosaico de usos',soja:'Soja','estável':'Estável'};
  mk('f-perfis',{type:'doughnut',data:{labels:Object.keys(pf).map(k=>pfLab[k]||k),datasets:[{data:Object.values(pf),backgroundColor:['#e3c16f','#d4a373','#a05a2c','#2d6a3e'],borderWidth:2,borderColor:'#fff',sufixo:' municípios',casas:0}]},
    options:{responsive:true,maintainAspectRatio:false,cutout:'58%',plugins:{legend:{position:'right'},tooltip:{callbacks:{label:c=>c.label+': '+c.parsed+' municípios'}}}}});
  const iso=E.iso;const ps=[];for(let p=1;p<=12;p+=0.5)ps.push(+p.toFixed(1));
  const soja=(iso.preco_med_soja_2025-iso.custo_total_soja_saca)*iso.rend_soja_sacas_ha,pasto=iso.arrendamento_pasto_ha_mes*12,cvar=iso.custo_var_babacu_kg;
  mk('f-iso',{type:'line',data:{labels:ps.map(p=>num(p,1)),datasets:[
    {label:'Babaçu — renda bruta',data:ps.map(p=>p*iso.rend_babacu_kg_ha),borderColor:'#00773d',borderWidth:2.6,pointRadius:0,casas:0,prefixo:'R$ '},
    {label:'Babaçu — com trabalho valorado',data:ps.map(p=>(p-cvar)*iso.rend_babacu_kg_ha),borderColor:'#00773d',borderDash:[6,4],borderWidth:2,pointRadius:0,casas:0,prefixo:'R$ '},
    {label:`Soja — renda líquida`,data:ps.map(()=>soja),borderColor:'#a05a2c',borderWidth:2,pointRadius:0,casas:0,prefixo:'R$ '},
    {label:'Arrendamento para pasto',data:ps.map(()=>pasto),borderColor:'#888',borderDash:[2,3],borderWidth:2,pointRadius:0,casas:0,prefixo:'R$ '}]},
    options:optLinha('R$ por hectare por ano',{scales:{x:{title:{display:true,text:'Preço da amêndoa (R$/kg)'},grid:{display:false}},y:{title:{display:true,text:'R$/ha/ano'},grid:{color:GRADE}}}})});
  const ex=E.expansores.slice(0,15);
  mk('f-expans',{type:'bar',data:{labels:ex.map(r=>r.mun),datasets:[
    {label:'Soja (ganho)',data:ex.map(r=>r.d_soja/1000),backgroundColor:'#a05a2c',stack:'g',casas:1,sufixo:' mil ha'},
    {label:'Pasto (variação)',data:ex.map(r=>r.d_pasto/1000),backgroundColor:'#e3c16f',stack:'g',casas:1,sufixo:' mil ha'},
    {label:'Floresta (variação)',data:ex.map(r=>r.d_floresta/1000),backgroundColor:'#2d6a3e',stack:'p',casas:1,sufixo:' mil ha'},
    {label:'Cerrado (variação)',data:ex.map(r=>r.d_cerrado/1000),backgroundColor:'#9bae4a',stack:'p',casas:1,sufixo:' mil ha'}]},
    options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'top'}},scales:{x:{stacked:true,title:{display:true,text:'Mil hectares'},grid:{color:GRADE}},y:{stacked:true,grid:{display:false}}}}});
  const cb=E.custos_babacu;
  mk('f-custo',{type:'bar',data:{labels:cb.map(r=>r.data.slice(0,7)),datasets:[
    {label:'Custo variável (com mão de obra)',data:cb.map(r=>r.custo_v),backgroundColor:'#b2182b',prefixo:'R$ '},
    {label:'Preço de mercado',data:cb.map(r=>r.preco_mkt),backgroundColor:COR.MA,prefixo:'R$ '},
    {label:'Preço mínimo',data:cb.map(r=>r.preco_min),backgroundColor:'#bbb',prefixo:'R$ '}]},options:optLinha('R$/kg')});
  const cd=E.custo_decomp;
  if(cd){const tot=cd.itens.reduce((s,x)=>s+x[1],0);
    mk('f-custo-dec',{type:'doughnut',data:{labels:cd.itens.map(x=>x[0]),datasets:[{data:cd.itens.map(x=>x[1]),backgroundColor:['#914c15','#f39325','#7570b3','#00773d','#004993','#b8860b','#03979d'],borderWidth:2,borderColor:'#fff'}]},
      options:{responsive:true,maintainAspectRatio:false,cutout:'55%',plugins:{legend:{position:'right'},tooltip:{callbacks:{label:c=>`${c.label}: R$ ${num(c.parsed)}/kg (${num(100*c.parsed/tot,0)}%)`}}}}});
    document.getElementById('tit-custo-dec').setAttribute('data-titulo',`Composição do custo variável da amêndoa de babaçu (${cd.referencia}), total de ${brl(tot)} por quilograma; a mão de obra da quebradeira responde por ${num(100*cd.itens[0][1]/tot,0)}% do custo.`);}
  const cs=E.custos_soja;
  mk('f-soja',{type:'line',data:{labels:cs.map(r=>r.p),datasets:[
    {label:'Margem líquida',data:cs.map(r=>r.mg_liq),borderColor:'#00773d',borderWidth:2.5,pointRadius:0,fill:'origin',backgroundColor:'rgba(0,119,61,.12)',prefixo:'R$ '},
    {label:'Margem bruta',data:cs.map(r=>r.mg_bruta),borderColor:'#a05a2c',borderWidth:1.6,borderDash:[4,3],pointRadius:0,prefixo:'R$ '}]},options:optLinha('R$ por saca')});
  renumerar();
  const ma=ultimoOk('MA');const prox=(D.pgpm.MA||[]).filter(v=>v.vi>S.ult)[0];
  const pBruta=soja/iso.rend_babacu_kg_ha,pLiq=cvar+soja/iso.rend_babacu_kg_ha,pPasto=pasto/iso.rend_babacu_kg_ha;const a0=ag[0],a1=ag[ag.length-1];
  const perdaNat=(a0.forest+a0.savanna)-(a1.forest+a1.savanna);const mgB=mean(cb.map(r=>r.preco_mkt-r.custo_v));
  document.getElementById('txt-terra').innerHTML=`<div class="rot">Como ler</div>
  <p>Os babaçuais estão em áreas de floresta secundária e em mosaicos de uso, muitas vezes dentro de propriedades privadas. O primeiro gráfico mostra como a cobertura da terra no Maranhão mudou desde 1985 (floresta, cerrado, pasto, soja e mosaicos). Os seguintes mostram que tipo de conversão domina nos municípios, onde a soja mais avançou e, no gráfico de renda por hectare, quanto cada uso da terra rende conforme o preço da amêndoa. Os dois últimos comparam o custo de produção da amêndoa calculado pela Conab — que dá um valor ao dia de trabalho da quebradeira — com o preço de mercado, e a margem da soja.</p>
  <div class="rot">O que os dados mostram</div>
  <p>Entre ${a0.y} e ${a1.y}, o Maranhão perdeu ${num(perdaNat,2)} milhões de hectares de floresta e cerrado, enquanto pasto e soja se expandiram. Em ${pf.pasto} municípios o pasto é o principal vetor de conversão — justamente nas regiões dos babaçuais —, e a soja domina em ${pf.soja} municípios do sul do estado. Considerando ${num(iso.rend_babacu_kg_ha,0)} kg de amêndoa por hectare por ano, o babaçu supera o arrendamento para pasto acima de ${brl(pPasto)}/kg e a soja acima de ${brl(pBruta)}/kg, <em>se o trabalho da quebradeira não for remunerado</em>. Valorando o dia de trabalho como faz a Conab, só se igualaria à soja com a amêndoa a <strong>${brl(pLiq)}/kg</strong> — ${num(pLiq/ma.preco,1)} vezes o preço hoje pago no Maranhão (${brl(ma.preco)}/kg)${prox?`, valor próximo do preço mínimo de ${prox.vi.slice(0,4)} (${brl(prox.p)}/kg)`:''}. Pelos custos da Conab, a margem da quebradeira foi negativa em todos os meses observados (em média ${brl(mgB)} por kg).</p>
  <div class="rot">O que isso significa</div>
  <p>É a “contabilidade impossível” do babaçu: a palmeira em pé gera renda, mas essa renda é paga quase toda com trabalho familiar mal remunerado. Para o dono da terra, derrubar o babaçual e plantar soja ou formar pasto quase sempre rende mais — e, quando isso acontece, as quebradeiras perdem o acesso ao coco. Por isso o preço da amêndoa não é só uma questão de renda: é também o que pode tornar a conservação dos babaçuais economicamente viável. Leis de “babaçu livre” (que garantem o acesso às palmeiras), preço mínimo efetivo e pagamento por serviços ambientais são instrumentos que atuam nessa disputa.</p>`;
}

/* ───────── 9. MACRORREGIÕES ───────── */
function rFrete(){
  const F=D.estatico.fretes_macro;const ord=['Sul','Centro','Oeste','Leste'];const cor={Sul:'#b2182b',Centro:'#00773d',Oeste:'#d95f02',Leste:'#004993'};
  const rows=ord.map(m=>{const a=F[m]||[];return {m,a,n:a.length,fr:mean(a.map(r=>r.frete)),pb:mean(a.map(r=>r.preco)),pl:mean(a.map(r=>r.preco_liq)),d:mean(a.map(r=>r.d_p)),ini:a[0].p,fim:a[a.length-1].p};});
  const maB=S.R.MA.filter(r=>r.ok&&r.p>=rows.reduce((a,b)=>a<b.ini?a:b.ini,'9999')&&r.p<=rows.reduce((a,b)=>a>b.fim?a:b.fim,''));const dB=mean(maB.map(r=>r.kg/7.5));
  document.getElementById('kpis-macro').innerHTML=rows.map(r=>`<div class="kpi" style="border-top-color:${cor[r.m]}"><div class="r">${r.m} Maranhense</div><div class="v">${num(r.d,1)} dias</div><div class="d">frete médio ${brl(r.fr*1000,0)}/t</div><div class="s">Preço bruto ${brl(r.pb)}/kg → líquido ${brl(r.pl)}/kg (${sinal(r.d-dB,1)} dias frente à média estadual)</div></div>`).join('');
  const lab=[...new Set(ord.flatMap(m=>(F[m]||[]).map(r=>r.p)))].sort();
  const maMap=toMap(S.R.MA.filter(r=>r.ok).map(r=>({p:r.p,v:r.kg/7.5})));
  mk('f-frete',{type:'line',data:{labels:lab,datasets:[...ord.map(m=>{const mm={};(F[m]||[]).forEach(r=>mm[r.p]=r.d_p);return {label:m+' Maranhense',data:lab.map(p=>mm[p]??null),borderColor:cor[m],borderWidth:2,pointRadius:3,spanGaps:true,casas:1,sufixo:' dias'};}),
    {label:'Maranhão (preço bruto)',data:lab.map(p=>maMap[p]??null),borderColor:'#272833',borderDash:[5,4],borderWidth:1.6,pointRadius:0,spanGaps:true,casas:1,sufixo:' dias'}]},options:optLinha('Dias de trabalho')});
  mk('f-frete-dec',{type:'bar',data:{labels:rows.map(r=>r.m),datasets:[
    {label:'Preço líquido',data:rows.map(r=>r.pl),backgroundColor:'#004993',stack:'s',prefixo:'R$ ',casas:2},
    {label:'Frete até o norte',data:rows.map(r=>r.fr),backgroundColor:'#f39325',stack:'s',prefixo:'R$ ',casas:3}]},options:empilhado('R$/kg')});
  const linhas=ord.flatMap(m=>(F[m]||[]).map(r=>({m,...r}))).sort((a,b)=>a.p<b.p?-1:a.p>b.p?1:ord.indexOf(a.m)-ord.indexOf(b.m));
  document.getElementById('t-frete').innerHTML=`<thead><tr><th>Mês</th><th>Mesorregião de origem</th><th>Frete (R$/t)</th><th>Preço bruto (R$/kg)</th><th>Preço líquido (R$/kg)</th><th>ICBQ líquido (kg)</th><th>Dias (7,5 kg/dia)</th></tr></thead><tbody>`+
    linhas.map(r=>`<tr><td>${per(r.p)}</td><td>${r.m} Maranhense</td><td>${num(r.frete*1000,0)}</td><td>${num(r.preco)}</td><td>${num(r.preco_liq)}</td><td>${num(r.icbq_kg,1)}</td><td>${num(r.d_p,1)}</td></tr>`).join('')+'</tbody>';
  renumerar();
  const s=rows.reduce((a,b)=>b.fr>a.fr?b:a),l=rows.reduce((a,b)=>b.fr<a.fr?b:a);
  document.getElementById('txt-frete').innerHTML=`<div class="rot">Como ler</div>
  <p>O preço que a Conab registra é o praticado nos centros de comercialização. Para a quebradeira que vive longe deles, o comprador desconta o custo do transporte. Os quadros mostram, para cada mesorregião do Maranhão, o frete médio até o norte do estado e quantos dias de trabalho a quebradeira precisa para comprar a cesta quando esse frete é descontado. O primeiro gráfico acompanha esse esforço mês a mês (a linha tracejada é o Maranhão sem desconto de frete); o segundo divide o preço em parte que fica com a quebradeira e parte que vai para o frete; a tabela traz os dados mensais.</p>
  <div class="rot">O que os dados mostram</div>
  <p>No período com dados de frete (${per(rows[0].ini).toLowerCase()} a ${per(rows[0].fim).toLowerCase()}), a mesorregião <strong>${s.m} Maranhense</strong> enfrenta o frete mais alto (${brl(s.fr*1000,0)} por tonelada, ou ${brl(s.fr,2)} por quilo) e a ${l.m} Maranhense, o mais baixo (${brl(l.fr*1000,0)} por tonelada). Descontado o frete, o esforço vai de ${num(Math.min(...rows.map(r=>r.d)),1)} a ${num(Math.max(...rows.map(r=>r.d)),1)} dias de trabalho por cesta entre as mesorregiões, contra ${num(dB,1)} dias, em média no mesmo período, usando o preço estadual sem desconto (as mesorregiões têm meses diferentes com dados de frete, por isso as médias não são exatamente comparáveis).</p>
  <div class="rot">O que isso significa</div>
  <p>As diferenças de frete são pequenas perto da distância entre o preço pago e o preço mínimo, mas mostram que, mesmo dentro do Maranhão, a renda efetiva depende de onde a quebradeira mora. Em regiões distantes, com poucos compradores, o atravessador tem mais poder para baixar o preço. Estradas, pontos de coleta comunitários e venda coletiva reduzem esse custo. Os dados de frete são atualizados manualmente, quando o Sistema de Informações de Fretes divulga novas observações.</p>`;
}

const RENDER={agora:rAgora,serie:rSerie,calor:rCalor,decomposicao:rDec,convergencia:rConv,pgpm:rPGPM,cadeia:rCadeia,terra:rTerra,frete:rFrete,metodo:()=>{}};

/* ───────── carga ───────── */
function iniciar(J){
  D=J;S=preparar(J);
  const ini=UFS.map(u=>(J.amendoa[u]||[])[0]?.p).filter(Boolean).sort()[0];
  const prox=(J.pgpm.MA||[]).filter(v=>v.vi>S.ult)[0];const ma=ultimoOk('MA');
  document.getElementById('h-stats').innerHTML=[
    {v:S.M.length,r:'Meses de série',s:`${per(ini).toLowerCase()} a ${per(S.ult).toLowerCase()}`},
    {v:'5',r:'Estados produtores',s:'MA, PA, TO, PI e CE'},
    {v:num(ma.kg/7.5,1),r:'Dias por cesta no MA',s:`${per(ma.p)} · cenário padrão`},
    {v:prox?brl(prox.p):brl(ma.pmin),r:prox?`Preço mínimo em ${prox.vi.slice(0,4)}`:'Preço mínimo vigente',s:'PGPM-Bio, por kg de amêndoa'},
  ].map(x=>`<div class="cm-stat"><div class="v">${x.v}</div><div class="r">${x.r}</div><div class="s">${x.s}</div></div>`).join('');
  document.querySelectorAll('.acesso').forEach(e=>e.textContent=CitePub.hojeRef());
  const erros=J.erros||[];document.getElementById('txt-erros').textContent=`Última coleta: ${J.atualizado_em||'…'}.${erros.length?' Avisos da coleta: '+erros.join('; ')+'.':''}`;
  CitePub.ficha('#ficha',{titulo:'Babaçu e quebradeiras de coco',subtitulo:'Poder de compra, política de preços mínimos e captura de valor na cadeia do babaçu',ano:2026,atualizado:J.atualizado_em,
    notaFontes:'Fontes dos dados: Conab, DIEESE, IBGE, Banco Central do Brasil, Ministério da Agricultura e Pecuária, Comexstat/MDIC, MapBiomas e Sifreca/Esalq.'});
  renumerar();
  const alvo=(location.hash||'#agora').slice(1);abrir(document.getElementById(alvo)?alvo:'agora',false);
}
let embutido=null;try{const t=document.getElementById('dados-embutidos').textContent.trim();if(t.startsWith('{'))embutido=JSON.parse(t);}catch(e){}
fetch('../../dados/babacu-data.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null).then(j=>{
  const J=(j&&j.amendoa)?j:embutido;if(!J){document.querySelector('main').insertAdjacentHTML('afterbegin','<div class="leitura alerta"><p>Não foi possível carregar os dados.</p></div>');return;}
  iniciar(J);});
window.addEventListener('hashchange',()=>{const a=location.hash.slice(1);if(document.getElementById(a))abrir(a,false);});
