// @ts-nocheck
// Núcleo visual do NodoNorte (mapa, roda, painel, desejos, planos).
import * as d3 from 'd3';
import * as topojson from 'topojson-client';
import {CITIES,OUTRA,P,LT,LX,SG,SGG,SA,HS,AS,W} from './data';
import {compute,houses,houseOf,km,near as _near,force} from './engine';
export function mountApp(HOOK){

const D=Math.PI/180,norm=x=>((x%360)+360)%360,n180=x=>{x=norm(x);return x>180?x-360:x};
const sin=x=>Math.sin(x*D),cos=x=>Math.cos(x*D),tan=x=>Math.tan(x*D),asin=x=>Math.asin(Math.max(-1,Math.min(1,x)))/D,acos=x=>Math.acos(Math.max(-1,Math.min(1,x)))/D,atan2=(y,x)=>Math.atan2(y,x)/D;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const $=id=>document.getElementById(id);
let C=null,U=HOOK.profile,sel=new Set(['amor']),pin=null,hl=[],world=null,firstDraw=true;
const near=(pt,max)=>_near(C,pt,max);

const sgn=l=>Math.floor(norm(l)/30);
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),3200)}

// ---------- mapa ----------
const svg=d3.select('#map'),g=svg.append('g'),proj=d3.geoEquirectangular(),path=d3.geoPath(proj);
const off=new Set();
const zm=d3.zoom().scaleExtent([1,14]).on('zoom',ev=>{g.attr('transform',ev.transform);scaleMarks(ev.transform.k)});
svg.call(zm);
function scaleMarks(k){g.selectAll('.pl').attr('stroke-width',L=>(L.ang==='MC'||L.ang==='ASC'?2.4:1.9)/k);g.selectAll('.mk').attr('r',function(){return +this.dataset.r/k}).attr('stroke-width',2/k);g.selectAll('.mt').attr('font-size',12/k).attr('dy',-12/k)}
const segs=(L,pj)=>{let s='',prev=null;for(const q of L.pts){const [x,y]=pj(q);s+=(prev&&Math.abs(q[0]-prev[0])<180?'L':'M')+x.toFixed(1)+','+y.toFixed(1);prev=q}return s};
function drawBase(G,pj,pth,W,H){pj.fitExtent([[4,4],[W-4,H-4]],{type:'Sphere'});G.selectAll('*').remove();G.append('path').attr('class','grat').attr('d',pth(d3.geoGraticule10()));if(world)G.append('path').attr('class','land').attr('d',pth(world));
 if(C)G.selectAll('.pl').data(C.lines.filter(L=>!off.has(L.p.k))).join('path').attr('class','pl'+(firstDraw?' draw':'')).attr('d',L=>segs(L,pj)).attr('stroke',L=>L.p.c).style('--gl',L=>L.p.c).attr('stroke-dasharray',L=>L.ang==='IC'?'7 5':L.ang==='DSC'?'2 5':null).attr('stroke-width',L=>L.ang==='MC'||L.ang==='ASC'?2.4:1.9)}
function drawMap(){const box=$('mapbox'),W=box.clientWidth,H=box.clientHeight;if(!W)return;drawBase(g,proj,path,W,H);
 g.selectAll('.pl').append('title').text(L=>L.p.n+' · '+L.ang);
 for(const c of hl){const [x,y]=proj([c.lon,c.lat]);g.append('circle').attr('class','mk').attr('data-r',6).attr('cx',x).attr('cy',y).attr('fill','#9b8cff').attr('stroke','#060a1c');g.append('text').attr('class','mt').attr('x',x).attr('y',y).attr('text-anchor','middle').attr('fill','#eef0fa').text(c.n)}
 if(pin){const [x,y]=proj(pin);g.append('circle').attr('class','mk').attr('data-r',14).attr('cx',x).attr('cy',y).attr('fill','none').attr('stroke','#e9b44c').attr('opacity',.5);g.append('circle').attr('class','mk').attr('data-r',6).attr('cx',x).attr('cy',y).attr('fill','#e9b44c').attr('stroke','#060a1c')}
 scaleMarks(d3.zoomTransform(svg.node()).k);firstDraw=false}
function drawMini(){const s=$('minimap'),W=s.clientWidth,H=s.clientHeight;if(!W||!C)return;const G=d3.select(s).selectAll('g').data([0]).join('g'),pj=d3.geoEquirectangular();drawBase(G,pj,d3.geoPath(pj),W,H);G.selectAll('.pl').attr('stroke-width',1.6)}
new ResizeObserver(drawMap).observe($('mapbox'));new ResizeObserver(drawMini).observe($('minimap'));
svg.on('click',ev=>{if(!C||ev.defaultPrevented)return;const [x,y]=d3.pointer(ev,g.node()),ll=proj.invert([x,y]);if(!ll||Math.abs(ll[1])>85)return;readPlace(ll)});
$('zin').onclick=()=>svg.transition().call(zm.scaleBy,1.6);$('zout').onclick=()=>svg.transition().call(zm.scaleBy,1/1.6);
$('dx').onclick=()=>{$('drawer').classList.remove('on');pin=null;drawMap()};
function flyTo(c){const box=$('mapbox'),[x,y]=proj([c.lon,c.lat]);svg.transition().duration(900).call(zm.transform,d3.zoomIdentity.translate(box.clientWidth/2,box.clientHeight/2).scale(4).translate(-x,-y))}
$('msearch').onchange=()=>{const c=findCity($('msearch').value);if(!c)return toast('Escolha uma cidade da lista.');flyTo(c);readPlace([c.lon,c.lat],c.n);$('msearch').value=''};
function readPlace(ll,title){pin=ll;drawMap();$('tip').style.display='none';
 const nc=CITIES.map(c=>({c,d:km(ll,[c.lon,c.lat])})).sort((a,b)=>a.d-b.d)[0],nm=title||(nc.d<150?nc.c.n:(nc.d<500?'Perto de '+nc.c.n:'Ponto escolhido'));
 const r=near(ll,1000),H=houses(norm(C.gst+ll[0]),ll[1],C.e),rel=C.pl.filter(p=>p.k!=='Node').map(p=>({p,h:houseOf(p.lon,H.c)})),ang=rel.filter(x=>[1,4,7,10].includes(x.h));
 let h=`<h2 style="font-size:24px;padding-right:40px">${esc(nm)}</h2><p class="small muted" style="margin:6px 0 10px">${ll[1].toFixed(2)}°, ${ll[0].toFixed(2)}°${nc.d>=150?' · '+Math.round(nc.d)+' km de '+esc(nc.c.n):''}<br>Ascendente aqui: ${SG[sgn(H.asc)]} · Meio do Céu: ${SG[sgn(H.mc)]}</p>`;
 if(!r.length)h+=`<div class="rd"><p>Nenhuma linha planetária forte por aqui. É um lugar mais neutro: a vida segue o ritmo do seu mapa natal, sem grandes ênfases.</p></div>`;
 for(const {L,d} of r.slice(0,6)){const [f,cl]=force(d);h+=`<div class="rd"><h3><span class="dot" style="background:${L.p.c};box-shadow:0 0 8px ${L.p.c}"></span>${L.p.n} · ${L.ang}<span class="pill ${cl}">${f} · ${Math.round(d)} km</span></h3><p class="keys">${LT[L.ang]} · ${L.p.t}</p><p>${LX[L.p.k][L.ang]}</p></div>`}
 h+=`<div class="rd"><h3>Seu mapa relocado aqui</h3><p class="keys">${rel.map(x=>`${x.p.g} ${x.p.n} casa ${x.h}`).join(' · ')}</p>${ang.length?`<p>Em destaque: ${ang.map(x=>`${x.p.n} na casa ${x.h} (${HS[x.h-1]})`).join('; ')}.</p>`:''}</div>`;
 h+=isPro()?`<div class="rd"><button class="btn ghost" id="ai-lugar" style="width:100%">✦ Leitura da IA para este lugar</button><div id="ai-lugar-out"></div></div>`:`<div class="rd"><p class="keys">A leitura completa deste lugar, escrita pela IA, faz parte dos planos pagos.</p><button class="linkbtn" data-p="planos">Ver planos →</button></div>`;
 $('side').innerHTML=h;if(isPro())$('ai-lugar').onclick=()=>aiPlace(nm,ll,r,rel,H);$('drawer').classList.add('on');$('drawer').scrollTop=0}
function legend(){$('legend').innerHTML=P.map(p=>`<button type="button" class="chip" data-k="${p.k}" aria-pressed="${!off.has(p.k)}"><i style="background:${p.c};color:${p.c}"></i>${p.g} ${p.n}</button>`).join('')}
$('legend').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;const k=b.dataset.k;off.has(k)?off.delete(k):off.add(k);legend();drawMap()};

// ---------- roda ----------
function wheel(){const H=C.H,A=l=>(180+(l-H.asc))*D,pt=(l,r)=>[250+r*Math.cos(A(l)),250-r*Math.sin(A(l))];
 let s=`<defs><radialGradient id="wg"><stop offset="0" stop-color="#1b2260"/><stop offset="1" stop-color="#0a1030"/></radialGradient></defs><g class="spin"><circle cx="250" cy="250" r="240" fill="url(#wg)" stroke="rgba(233,180,76,.5)" stroke-width="1.2"/><circle cx="250" cy="250" r="205" fill="none" stroke="rgba(140,150,255,.25)"/><circle cx="250" cy="250" r="120" fill="#070b22" stroke="rgba(140,150,255,.25)"/>`;
 for(let i=0;i<12;i++){const [x1,y1]=pt(i*30,205),[x2,y2]=pt(i*30,240),[tx,ty]=pt(i*30+15,222);s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(140,150,255,.25)"/><text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="17" fill="${['#ff8a7a','#8fd18a','#f6d27e','#9fc3ff'][i%4]}">${SGG[i]}</text>`}
 for(let i=1;i<=12;i++){const l=H.c[i],[x1,y1]=pt(l,120),[x2,y2]=pt(l,205),ax=[1,4,7,10].includes(i),[tx,ty]=pt(l+norm(H.c[i%12+1]-l)/2,132);s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ax?'#e9b44c':'rgba(140,150,255,.25)'}" stroke-width="${ax?1.6:1}"/><text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="11" fill="#a3abd2">${i}</text>`}
 C.asp.forEach((a,i)=>{if(!a.t[0])return;const [x1,y1]=pt(a.a.lon,118),[x2,y2]=pt(a.b.lon,118),col=a.t[0]===90||a.t[0]===180?'#ff6b6b':'#9b8cff';s+=`<line class="asl" data-a="${a.a.k}" data-b="${a.b.k}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="1.2" opacity=".75"/>`});
 const pos=[...C.pl].sort((a,b)=>a.lon-b.lon),dl=pos.map(p=>p.lon);for(let k=0;k<3;k++)for(let i=1;i<dl.length;i++)if(dl[i]-dl[i-1]<7.5)dl[i]=dl[i-1]+7.5;
 pos.forEach((p,i)=>{const [x,y]=pt(dl[i],178),[x0,y0]=pt(p.lon,205),[x1,y1]=pt(p.lon,196);s+=`<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${p.c}" stroke-width="2"/><g class="wp" data-k="${p.k}" tabindex="0"><circle cx="${x}" cy="${y}" r="15" fill="#0a1030" stroke="${p.c}" style="filter:drop-shadow(0 0 4px ${p.c})"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="16" fill="${p.c}">${p.g}</text><title>${p.n}</title></g>`});
 for(const [l,t] of [[H.asc,'ASC'],[H.mc,'MC']]){const [x,y]=pt(l,251);s+=`<text x="${Math.min(482,Math.max(18,x))}" y="${Math.min(494,Math.max(10,y))}" text-anchor="middle" font-size="11" font-weight="700" fill="#e9b44c">${t}</text>`}
 $('wheel').innerHTML=s+'</g>'}
function focusP(k){const p=C.pl.find(x=>x.k===k);if(!p)return;$('wheelc').classList.add('hv');document.querySelectorAll('.asl').forEach(l=>l.classList.toggle('on',l.dataset.a===k||l.dataset.b===k));document.querySelectorAll('#prof tr').forEach(r=>r.classList.toggle('hl',r.id==='row-'+k));
 const as=C.asp.filter(a=>a.a.k===k||a.b.k===k).slice(0,4);
 $('pread').innerHTML=`<b style="color:${p.c}">${p.g} ${p.n} em ${SG[sgn(p.lon)]}, casa ${p.h}${p.rx?' · retrógrado':''}</b><p style="margin:6px 0">${p.n} fala de ${p.t}. No seu mapa, isso se expressa de forma ${SA[sgn(p.lon)]}, sobretudo em ${HS[p.h-1]}.</p>${as.length?`<span class="small muted">${as.map(a=>`${a.t[1]} com ${(a.a.k===k?a.b:a.a).n}`).join(' · ')}</span>`:''}`}
$('wheel').addEventListener('mouseover',e=>{const w=e.target.closest('.wp');if(w)focusP(w.dataset.k)});
$('wheel').addEventListener('click',e=>{const w=e.target.closest('.wp');if(w)focusP(w.dataset.k)});
$('wheel').addEventListener('mouseleave',()=>$('wheelc').classList.remove('hv'));
const deg=l=>`${Math.floor(l%30)}°${String(Math.floor((l%1)*60)).padStart(2,'0')}′ ${SG[sgn(l)]}`;
function profile(){const pl=C.pl,s=pl[0],m=pl[1],n=pl[10],ai=sgn(C.H.asc);
 let h=`<div class="card" style="padding:22px"><h2 style="font-size:24px;margin-bottom:10px">Quem você é</h2><p style="margin:0">Sua essência é ${SA[sgn(s.lon)]}, e ela brilha mais na área de ${HS[s.h-1]}. Emocionalmente, você precisa viver de forma ${SA[sgn(m.lon)]}, com a Lua ligada a ${HS[m.h-1]}. Para quem te conhece, você chega com uma presença ${SA[ai]}.</p></div>`;
 h+=`<div class="card" style="padding:8px 14px"><table class="stack"><thead><tr><th>Planeta</th><th>Posição</th><th>Casa</th></tr></thead><tbody>${pl.map(p=>`<tr id="row-${p.k}" data-k="${p.k}" style="cursor:pointer"><td><span style="color:${p.c}">${p.g}</span> ${p.n}${p.rx?' ℞':''}</td><td>${deg(p.lon)}</td><td>${p.h} · <span class="muted">${HS[p.h-1]}</span></td></tr>`).join('')}</tbody></table></div>`;
 const top=[...C.asp].sort((a,b)=>a.orb-b.orb).slice(0,8);
 h+=`<div class="card" style="padding:22px"><h2 style="font-size:22px;margin-bottom:6px">Aspectos principais</h2>${top.map(a=>`<div class="rd" style="padding:10px 0"><b>${a.a.g} ${a.a.n} ${a.t[1]} ${a.b.g} ${a.b.n}</b> <span class="muted small">orbe ${a.orb.toFixed(1)}°</span><p class="small" style="margin:2px 0 0;color:var(--soft)">A relação entre ${a.a.t.split(',')[0]} e ${a.b.t.split(',')[0]} ${a.t[2]}.</p></div>`).join('')}<p class="small muted" style="margin:10px 0 0">Sistema de casas: ${C.H.sys} · Zodíaco tropical</p></div>`;
 $('prof').innerHTML=h;$('prof').querySelectorAll('tr[data-k]').forEach(r=>r.onclick=()=>{focusP(r.dataset.k);$('wheelc').scrollIntoView({behavior:'smooth',block:'nearest'})})}

// ---------- início ----------
function home(){const pl=C.pl,s=pl[0],m=pl[1],n=pl[10],ai=sgn(C.H.asc),first=U.nome.split(' ')[0];
 $('ola').textContent=`Olá, ${first}`;$('hoje').textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
 $('big3').innerHTML=[['Sol','sua essência',sgn(s.lon),'#ffd86b'],['Lua','suas emoções',sgn(m.lon),'#c9d3dc'],['Ascendente','como o mundo te vê',ai,'#9b8cff']].map(([t,d,i,c])=>`<div class="card sig"><span class="gl" style="color:${c}">${SGG[i]}</span><small>${t} · ${d}</small><b>${SGG[i]} ${SG[i]}</b><p>De forma ${SA[i]}.</p></div>`).join('');
 $('nodec').innerHTML=`<span class="small gold">☊ Seu propósito de vida</span><h3>Nodo Norte em ${SG[sgn(n.lon)]}, casa ${n.h}</h3><p style="margin:0">Seu caminho de evolução pede desenvolver uma forma ${SA[sgn(n.lon)]} de ser, especialmente em ${HS[n.h-1]}.</p><p class="small muted" style="margin:10px 0 0">As linhas douradas no mapa mostram onde esse propósito se ativa.</p><button class="btn" id="ai-perfil" style="margin-top:14px;width:100%">✦ Ler meu perfil completo com a IA</button>`;$('ai-perfil').onclick=aiProfile;
 const best=scoreCities(new Set(['amor','carreira','dinheiro'])).slice(0,3);
 $('topplaces').innerHTML=best.map((r,i)=>{const w=r.why.sort((a,b)=>b.v-a.v)[0];return `<button class="place" data-i="${i}"><span class="n">${i+1}</span><span style="flex:1"><b>${r.c.n}</b><br><span class="small muted">${w?`${w.L.p.n} ${w.L.ang}: ${LX[w.L.p.k][w.L.ang]}`:''}</span></span><span class="gold">→</span></button>`}).join('');
 $('topplaces').querySelectorAll('.place').forEach(b=>b.onclick=()=>{const c=best[+b.dataset.i].c;go('mundo');setTimeout(()=>{flyTo(c);readPlace([c.lon,c.lat],c.n)},120)});
 $('upsell').style.display=isPro()?'none':'flex';requestAnimationFrame(drawMini)}

// ---------- desejos ----------
function scoreCities(S){return CITIES.map(c=>{let sc=0,why=[];for(const {L,d} of near([c.lon,c.lat],900)){let v=0;for(const k of S){const w=W[k],pw=w.p[L.p.k]||0;v+=pw*(pw>0?w.a[L.ang]:1)}v*=1-d/900;if(Math.abs(v)>.15)why.push({L,d,v});sc+=v}return{c,sc,why}}).filter(r=>r.sc>0).sort((a,b)=>b.sc-a.sc)}
function wishes(){$('wishes').innerHTML=Object.entries(W).map(([k,w])=>`<button type="button" class="chip" data-k="${k}" aria-pressed="${sel.has(k)}">${w.l}</button>`).join('')}
$('wishes').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;const k=b.dataset.k;sel.has(k)?sel.delete(k):sel.add(k);wishes();rank()};
$('askf').onsubmit=e=>{e.preventDefault();const q=$('ask').value,f=Object.keys(W).filter(k=>W[k].kw.test(q));if(f.length){sel=new Set(f);wishes()}rank(f.length?null:'Não reconheci um desejo no texto. Tente palavras como amor, carreira, dinheiro, família, saúde, espiritualidade ou recomeço.')};
function rank(msg){if(!C)return;if(!sel.size){$('rank').innerHTML='<p class="muted">Escolha pelo menos um desejo.</p>';return}
 const lim=isPro()?8:3,all=scoreCities(sel),res=all.slice(0,lim),mx=res[0]?.sc||1;hl=res.map(r=>r.c);
 $('rank').innerHTML=(msg?`<p class="muted">${msg}</p>`:'')+(res.length?res.map((r,i)=>`<div class="card rc" style="animation-delay:${i*60}ms"><h3>${i+1}. ${r.c.n}<span>${Math.round(r.sc/mx*100)}%</span></h3><div class="bar"><i style="width:${Math.round(r.sc/mx*100)}%"></i></div><ul>${r.why.sort((a,b)=>b.v-a.v).slice(0,3).map(w=>`<li>${w.v>0?'':'Atenção: '}<b style="color:var(--ink)">${w.L.p.n} ${w.L.ang}</b> (${Math.round(w.d)} km): ${LX[w.L.p.k][w.L.ang]}</li>`).join('')}</ul><button type="button" class="linkbtn" data-i="${i}">Ver no mapa →</button></div>`).join(''):'<p class="muted">Nenhuma cidade da lista recebeu linhas favoráveis para esse desejo.</p>')
  +(!isPro()&&all.length>lim?`<div class="card rc" style="display:grid;place-items:center;text-align:center;gap:10px"><h3 style="font-size:19px">+${Math.min(all.length,8)-lim} cidades no ranking completo</h3><p class="muted" style="margin:0">Veja todas as cidades com a análise da IA.</p><button class="btn" data-p="planos">Desbloquear</button></div>`:'');
 $('rank').querySelectorAll('.linkbtn[data-i]').forEach(b=>b.onclick=()=>{const c=res[+b.dataset.i].c;go('mundo');setTimeout(()=>{flyTo(c);readPlace([c.lon,c.lat],c.n)},120)})}

// ---------- planos ----------
const PLANS=[{k:'free',n:'Grátis',p:'R$ 0',s:'',f:['Mapa astral completo','Mapa do mundo com todas as linhas','Leitura básica de cada lugar','Top 3 cidades por desejo'],no:['Relatório da IA','Trânsitos mês a mês']},
{k:'rel',n:'Relatório NodoNorte',p:'R$ 67',s:' pagamento único',f:['Tudo do Grátis','Relatório completo escrito pela IA','Ranking completo de cidades','Leitura completa de cada lugar','PDF para baixar e guardar'],no:['Trânsitos mês a mês']},
{k:'plus',n:'NodoNorte Plus',p:'R$ 29',s:'/mês',best:1,f:['Tudo do Relatório','Chat ilimitado com a IA NodoNorte','Trânsitos e melhores épocas mês a mês','Mapas de família, parceiros e clientes','Novos relatórios sempre que quiser']}];
function plans(){$('plans').innerHTML=PLANS.map(p=>`<div class="card plan${p.best?' best':''}">${p.best?'<span class="tag">Mais escolhido</span>':''}<h3 style="font-size:20px">${p.n}</h3><div class="price">${p.p}<small>${p.s}</small></div><ul>${p.f.map(x=>`<li>${x}</li>`).join('')}${(p.no||[]).map(x=>`<li class="no">${x}</li>`).join('')}</ul><button class="btn${U&&U.plano===p.k?' ghost':''}" data-plan="${p.k}" style="margin-top:6px">${U&&U.plano===p.k?'Seu plano atual':p.k==='free'?'Continuar grátis':p.k==='rel'?'Comprar relatório':'Assinar agora'}</button></div>`).join('')}
$('plans').onclick=e=>{const b=e.target.closest('[data-plan]');if(!b||U.plano===b.dataset.plan)return;HOOK.onPlan(b.dataset.plan)};
const isPro=()=>U&&U.plano!=='free';
function rel(){$('relmsg').textContent=isPro()?'Seu plano inclui leituras da IA: use o botão “Leitura da IA” em cada lugar do mapa e o perfil completo no Início. O PDF do relatório entra na próxima etapa.':'';$('relbtn').style.display=isPro()?'none':''}
function me(){$('me-n').textContent=U.nome;$('me-p').textContent=PLANS.find(p=>p.k===U.plano).n;$('av').textContent=U.nome.trim()[0].toUpperCase();document.querySelector('.ni[data-p=relatorio] .lk').style.display=isPro()?'none':''}


// ---------- IA ----------
const txt=t=>t.split(/\n{2,}/).map(p=>`<p style="margin:0 0 10px">${esc(p).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>')}</p>`).join('');
const resumo=()=>({
 pessoa:U.nome,
 planetas:C.pl.map(p=>({planeta:p.n,signo:SG[sgn(p.lon)],grau:Math.floor(p.lon%30),casa:p.h,retrogrado:p.rx,tema:p.t})),
 ascendente:SG[sgn(C.H.asc)],meio_do_ceu:SG[sgn(C.H.mc)],
 aspectos:[...C.asp].sort((a,b)=>a.orb-b.orb).slice(0,10).map(a=>`${a.a.n} ${a.t[1]} ${a.b.n} (orbe ${a.orb.toFixed(1)}°)`)});
async function ai(tipo,assunto,contexto,out,btn){btn.disabled=true;const old=btn.textContent;btn.textContent='✦ A IA está lendo seu céu…';out.innerHTML='';
 try{const r=await HOOK.ai({tipo,assunto,chart_id:HOOK.chart.id,contexto});out.innerHTML=`<div class="pread" style="margin-top:12px">${txt(r.texto)}</div>`;btn.style.display='none'}
 catch(e){out.innerHTML=`<p class="err" style="margin-top:10px">${esc(e.message||'Não foi possível gerar a leitura agora.')}</p>`;btn.disabled=false;btn.textContent=old}}
function aiProfile(){if(!$('ai-perfil-out'))$('nodec').insertAdjacentHTML('beforeend','<div id="ai-perfil-out"></div>');ai('perfil','Perfil completo',{mapa:resumo()},$('ai-perfil-out'),$('ai-perfil'))}
function aiPlace(nm,ll,r,rel,H){ai('lugar',nm,{mapa:resumo(),lugar:{nome:nm,lat:+ll[1].toFixed(2),lon:+ll[0].toFixed(2),ascendente_local:SG[sgn(H.asc)],mc_local:SG[sgn(H.mc)],
 linhas:r.slice(0,6).map(({L,d})=>({planeta:L.p.n,angulo:L.ang,distancia_km:Math.round(d),intensidade:force(d)[0],significado_base:LX[L.p.k][L.ang]})),
 casas_relocadas:rel.map(x=>`${x.p.n} na casa ${x.h} (${HS[x.h-1]})`)}},$('ai-lugar-out'),$('ai-lugar'))}

// ---------- navegação ----------
function go(p){document.querySelectorAll('.pg').forEach(s=>s.classList.toggle('on',s.id==='p-'+p));document.querySelectorAll('.ni[data-p]').forEach(n=>n.dataset.p===p?n.setAttribute('aria-current','page'):n.removeAttribute('aria-current'));
 if(p==='mundo')requestAnimationFrame(drawMap);if(p==='inicio')requestAnimationFrame(drawMini);if(p==='desejos')rank();if(p==='planos')plans();scrollTo(0,0)}
$('app').addEventListener('click',e=>{const p=e.target.closest('[data-p]');if(p)go(p.dataset.p)});
$('logout').onclick=HOOK.onLogout;
function findCity(v){if(!v)return null;const a=v.toLowerCase().split(',')[0].trim();return CITIES.find(x=>`${x.n}, ${x.c}`===v||x.n.toLowerCase()===a)}
$('cities').innerHTML=CITIES.map(c=>`<option value="${c.n}, ${c.c}">`).join('');

// ---------- montar ----------
const b=HOOK.chart,[y,m,d]=b.data_nasc.split('-').map(Number),[h,mi]=b.hora_nasc.split(':').map(Number);
C=compute({y,m,d,h,mi,lat:b.lat,lon:b.lon,tz:b.tz,nm:U.nome});
$('astinfo').textContent=`${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${y} às ${b.hora_nasc.slice(0,5)} · ${b.cidade}`;
me();legend();wheel();profile();wishes();plans();rel();home();go('inicio');
fetch('/world.json').then(r=>r.json()).then(w=>{world=topojson.feature(w,w.objects.countries);drawMap();drawMini()}).catch(()=>{});
return{setPlan(k){U.plano=k;me();plans();rel();home();rank()},toast};

}
