// @ts-nocheck
import * as Astronomy from 'npm:astronomy-engine@2.1.19';
import {P,AS} from './data.ts';
const D=Math.PI/180,norm=x=>((x%360)+360)%360,n180=x=>{x=norm(x);return x>180?x-360:x};
const sin=x=>Math.sin(x*D),cos=x=>Math.cos(x*D),tan=x=>Math.tan(x*D),asin=x=>Math.asin(Math.max(-1,Math.min(1,x)))/D,acos=x=>Math.acos(Math.max(-1,Math.min(1,x)))/D,atan2=(y,x)=>Math.atan2(y,x)/D;
// fuso horário histórico via Intl
function tzOff(ms,tz){const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ms)))p[x.type]=x.value;return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute,+p.second)-ms}
function toUTC(y,m,d,h,mi,tz){const g=Date.UTC(y,m-1,d,h,mi);if(/^UTC/.test(tz))return g-parseFloat(tz.slice(3)||0)*3600e3;let u=g-tzOff(g,tz);u=g-tzOff(u,tz);return u}

function ascMc(ramc,lat,e){return[norm(atan2(cos(ramc),-(sin(ramc)*cos(e)+tan(lat)*sin(e)))),norm(atan2(sin(ramc),cos(ramc)*cos(e)))]}
export function houses(ramc,lat,e){const[asc,mc]=ascMc(ramc,lat,e);let c=[];
 if(Math.abs(lat)>66){for(let i=0;i<12;i++)c[i+1]=norm(asc+30*i);return{c,asc,mc,sys:'Casas Iguais'}}
 const cu=(f,up)=>{let ra=up?ramc+f*90:ramc+180-f*90,l=0;for(let i=0;i<30;i++){l=norm(atan2(sin(ra),cos(ra)*cos(e)));const dec=asin(sin(e)*sin(l)),ad=asin(tan(lat)*tan(dec));ra=up?ramc+f*(90+ad):ramc+180-f*(90-ad)}return l};
 const h11=cu(1/3,1),h12=cu(2/3,1),h2=cu(2/3,0),h3=cu(1/3,0);
 c=[0,asc,h2,h3,norm(mc+180),norm(h11+180),norm(h12+180),norm(asc+180),norm(h2+180),norm(h3+180),mc,h11,h12];return{c,asc,mc,sys:'Placidus'}}
export const houseOf=(l,c)=>{for(let i=1;i<=12;i++){const a=c[i],b=c[i%12+1];if(norm(l-a)<norm(b-a))return i}return 1};

export function compute(inp){
 const ms=toUTC(inp.y,inp.m,inp.d,inp.h,inp.mi,inp.tz),t=Astronomy.MakeTime(new Date(ms)),T=t.tt/36525,e=23.4392911-.0130042*T,o=new Astronomy.Observer(0,0,0);
 const gst=Astronomy.SiderealTime(t)*15,pl=[];
 for(const p of P){let lon,ra,dec,rx=false;
  if(p.k==='Node'){lon=norm(125.04452-1934.136261*T);ra=norm(atan2(sin(lon)*cos(e),cos(lon)));dec=asin(sin(e)*sin(lon))}
  else{lon=Astronomy.Ecliptic(Astronomy.GeoVector(p.k,t,true)).elon;const q=Astronomy.Equator(p.k,t,o,true,true);ra=q.ra*15;dec=q.dec;
   if(p.k!=='Sun'&&p.k!=='Moon'){const l2=Astronomy.Ecliptic(Astronomy.GeoVector(p.k,t.AddDays(1),true)).elon;rx=n180(l2-lon)<0}}
  pl.push({...p,lon,ra,dec,rx})}
 const H=houses(norm(gst+inp.lon),inp.lat,e);pl.forEach(p=>p.h=houseOf(p.lon,H.c));
 const asp=[];for(let i=0;i<10;i++)for(let j=i+1;j<11;j++){const d=Math.abs(n180(pl[i].lon-pl[j].lon));for(const a of AS)if(Math.abs(d-a[0])<=a[3]&&!(j===10&&a[0]%180))asp.push({a:pl[i],b:pl[j],t:a,orb:Math.abs(d-a[0])})}
 const lines=[];for(const p of pl){const mc=n180(p.ra-gst),add=(ang,pts)=>lines.push({p,ang,pts});
  const v=[],w=[];for(let la=-80;la<=80;la+=2){v.push([mc,la]);w.push([n180(mc+180),la])}add('MC',v);add('IC',w);
  const a=[],s=[];for(let la=-78;la<=78;la+=1){const x=-tan(la)*tan(p.dec);if(Math.abs(x)>1)continue;const h0=acos(x);a.push([n180(p.ra-h0-gst),la]);s.push([n180(p.ra+h0-gst),la])}add('ASC',a);add('DSC',s)}
 return{inp,pl,H,asp,lines,gst,e}}

export function km(a,b){const dl=(b[1]-a[1])*D,dn=(b[0]-a[0])*D,h=Math.sin(dl/2)**2+Math.cos(a[1]*D)*Math.cos(b[1]*D)*Math.sin(dn/2)**2;return 12742*Math.asin(Math.sqrt(h))}
export function near(C,pt,max){const r=[];for(const L of C.lines){let m=1e9;for(const q of L.pts){const d=km(pt,q);if(d<m)m=d}if(m<max)r.push({L,d:m})}return r.sort((x,y)=>x.d-y.d)}
const force=d=>d<300?['forte','f3']:d<650?['moderada','f2']:['leve','f1'];


export {norm,n180,force};
