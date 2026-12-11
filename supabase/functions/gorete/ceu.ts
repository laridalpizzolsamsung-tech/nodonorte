// @ts-nocheck
// Céu do dia: trânsitos de hoje cruzados com o mapa de nascimento.
import * as Astronomy from 'npm:astronomy-engine@2.1.19';
import { compute, houses, houseOf, near, force, norm, n180 } from './engine.ts';
import { P, SG, HS, LX, LS, AREA } from './data.ts';

const D = Math.PI / 180;
const TIPOS = [[0, 'conjunção', 'intensifica'], [60, 'sextil', 'abre oportunidades para'], [90, 'quadratura', 'desafia'], [120, 'trígono', 'favorece'], [180, 'oposição', 'pede equilíbrio com']];
const sgn = (l: number) => Math.floor(norm(l) / 30);

export const hojeSP = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);

export function natalDe(chart: any) {
  const [y, m, d] = chart.data_nasc.split('-').map(Number), [h, mi] = chart.hora_nasc.split(':').map(Number);
  return compute({ y, m, d, h, mi, lat: chart.lat, lon: chart.lon, tz: chart.tz, nm: chart.nome });
}

function transitos(date: Date) {
  const t = Astronomy.MakeTime(date);
  return P.filter(p => p.k !== 'Node').map(p => {
    const lon = Astronomy.Ecliptic(Astronomy.GeoVector(p.k, t, true)).elon;
    let rx = false;
    if (p.k !== 'Sun' && p.k !== 'Moon') rx = n180(Astronomy.Ecliptic(Astronomy.GeoVector(p.k, t.AddDays(1), true)).elon - lon) < 0;
    return { ...p, lon, rx };
  });
}

function fase(el: number) {
  if (el < 22.5 || el >= 337.5) return ['Lua Nova', 'bom momento para plantar intenções e começar algo'];
  if (el < 67.5) return ['Lua Crescente inicial', 'energia de impulso: dê os primeiros passos'];
  if (el < 112.5) return ['Quarto Crescente', 'hora de agir e ajustar o rumo'];
  if (el < 157.5) return ['Lua Gibosa crescente', 'refine e aperfeiçoe o que está em andamento'];
  if (el < 202.5) return ['Lua Cheia', 'emoções à flor da pele e momento de colheita e clareza'];
  if (el < 247.5) return ['Lua Gibosa minguante', 'compartilhe o que aprendeu'];
  if (el < 292.5) return ['Quarto Minguante', 'organize, solte e faça escolhas'];
  return ['Lua Balsâmica', 'descanso e recolhimento antes do novo ciclo'];
}

export function ceuDoDia(chart: any, date = new Date()) {
  const N = natalDe(chart), T = transitos(date);
  const sol = T.find(p => p.k === 'Sun')!, lua = T.find(p => p.k === 'Moon')!;
  const [faseNome, faseTexto] = fase(norm(lua.lon - sol.lon));
  const asp: any[] = [];
  for (const t of T) {
    const orbMax = t.k === 'Moon' ? 4 : ['Sun', 'Mercury', 'Venus', 'Mars'].includes(t.k) ? 2.5 : 1.5;
    for (const n of N.pl) {
      const d = Math.abs(n180(t.lon - n.lon));
      for (const [ang, nome, verbo] of TIPOS) {
        const orb = Math.abs(d - (ang as number));
        if (orb <= orbMax) asp.push({ transito: t.n, natal: n.n, tipo: nome, verbo, orb: +orb.toFixed(1), peso: orb / orbMax + (t.k === 'Moon' ? 0.3 : 0), tema_transito: t.t, tema_natal: n.t, luz: LS[n.k].luz, sombra: LS[n.k].sombra, ativar: LS[n.k].ativar[0] });
      }
    }
  }
  asp.sort((a, b) => a.peso - b.peso);
  return {
    dia: hojeSP(date),
    lua: { signo: SG[sgn(lua.lon)], casa: houseOf(lua.lon, N.H.c), tema_casa: HS[houseOf(lua.lon, N.H.c) - 1] },
    sol: { signo: SG[sgn(sol.lon)], casa: houseOf(sol.lon, N.H.c) },
    fase: { nome: faseNome, sentido: faseTexto },
    aspectos: asp.slice(0, 5).map(({ peso, ...a }) => a),
    retrogrados: T.filter(p => p.rx).map(p => p.n),
  };
}

export function textoSimples(c: any, nome: string) {
  const primeiro = (nome || '').split(' ')[0];
  let s = `${primeiro ? 'Bom dia, ' + primeiro + '! ' : ''}🌙 Hoje a Lua está em ${c.lua.signo} e passa pela sua casa ${c.lua.casa}: o foco do dia tende a ir para ${c.lua.tema_casa}.\n\n${c.fase.nome}: ${c.fase.sentido}.`;
  const a = c.aspectos[0];
  if (a) s += `\n\n✦ Destaque: ${a.transito} de hoje ${a.verbo} ${a.natal === "Lua" ? "a sua" : "o seu"} ${a.natal} (${a.tipo}).`;
  if (c.retrogrados.length) s += `\n\nRetrógrados no céu: ${c.retrogrados.join(', ')}.`;
  return s;
}

// Resumo do mapa natal para a IA
export function resumoNatal(N: any) {
  return {
    planetas: N.pl.map((p: any) => ({ planeta: p.n, signo: SG[sgn(p.lon)], grau: Math.floor(p.lon % 30), casa: p.h, retrogrado: p.rx })),
    ascendente: SG[sgn(N.H.asc)], meio_do_ceu: SG[sgn(N.H.mc)],
    aspectos: [...N.asp].sort((a: any, b: any) => a.orb - b.orb).slice(0, 12).map((a: any) => `${a.a.n} ${a.t[1]} ${a.b.n} (orbe ${a.orb.toFixed(1)}°)`),
  };
}

// Astrocartografia de um ponto: linhas próximas e casas relocadas
export function lerLugar(N: any, nome: string, lat: number, lon: number) {
  const r = near(N, [lon, lat], 1000), H = houses(norm(N.gst + lon), lat, N.e);
  return {
    lugar: nome, lat: +lat.toFixed(2), lon: +lon.toFixed(2),
    ascendente_local: SG[sgn(H.asc)], mc_local: SG[sgn(H.mc)],
    linhas: r.slice(0, 6).map(({ L, d }: any) => ({ planeta: L.p.n, angulo: L.ang, area: AREA[L.ang], distancia_km: Math.round(d), intensidade: force(d)[0], significado: LX[L.p.k][L.ang], lado_luz: LS[L.p.k].luz, lado_sombra: LS[L.p.k].sombra, como_ativar_luz: LS[L.p.k].ativar })),
    casas_relocadas: N.pl.filter((p: any) => p.k !== 'Node').map((p: any) => `${p.n} na casa ${houseOf(p.lon, H.c)} (${HS[houseOf(p.lon, H.c) - 1]})`),
  };
}

export async function geocodificar(q: string) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=pt&format=json`);
  const j = await r.json().catch(() => ({}));
  const x = (j.results ?? [])[0];
  return x ? { nome: [x.name, x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude } : null;
}
