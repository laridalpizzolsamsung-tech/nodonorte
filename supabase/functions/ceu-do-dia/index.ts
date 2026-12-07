// NodoNorte · Céu do dia
// - Chamada pelo app (com login): devolve a mensagem de hoje da pessoa (gera se ainda não existe).
// - Chamada pelo agendamento das 7h (cabeçalho x-cron-key): gera e envia por e-mail para quem ativou.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { ceuDoDia, textoSimples, hojeSP } from '../_shared/ceu.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const SISTEMA = `Você é a Gorete, astróloga do NodoNorte. Escreva a mensagem diária de astrologia da pessoa, em português do Brasil, falando com ela ("você").
Use SOMENTE os dados do JSON (Lua do dia, fase, trânsitos sobre o mapa dela, retrógrados). Nunca invente posições.
Fale em tendências e convites, nunca em certezas, previsões de acontecimentos, datas, doenças, morte ou tragédias. Não dê conselhos financeiros, médicos ou jurídicos. A decisão é sempre da pessoa.
Formato: 3 parágrafos curtos, no máximo 120 palavras no total.
1) saudação pelo primeiro nome e o clima do dia (Lua e fase, ligando à casa do mapa dela);
2) o trânsito mais forte, com **☀ luz** e **◐ sombra** em uma frase cada;
3) "✦ Prática do dia:" com uma ação simples e concreta.
Sem títulos, sem listas, sem mencionar que é uma IA.`;

async function gerarIA(ceu: any, nome: string) {
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return null;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('ANTHROPIC_MODEL_RAPIDO') ?? 'claude-haiku-5-5', max_tokens: 500, system: SISTEMA, messages: [{ role: 'user', content: `Pessoa: ${nome}\nDados de hoje:\n${JSON.stringify(ceu)}` }] }),
  });
  if (!r.ok) { console.error('anthropic', r.status, await r.text()); return null; }
  const out = await r.json();
  return (out.content ?? []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n').trim() || null;
}

const planoAtivo = (p: any) => p && p.plano !== 'free' && (!p.plano_ate || new Date(p.plano_ate) > new Date()) ? p.plano : 'free';

// Devolve (ou cria) a mensagem de hoje de um mapa
async function mensagemDeHoje(profile: any, chart: any) {
  const dia = hojeSP(), nivel = planoAtivo(profile) === 'plus' ? 'ia' : 'simples';
  const { data: ja } = await admin.from('daily_messages').select('*').eq('chart_id', chart.id).eq('dia', dia).eq('nivel', nivel).maybeSingle();
  if (ja) return ja;
  const ceu = ceuDoDia(chart);
  let texto = nivel === 'ia' ? await gerarIA(ceu, profile.nome) : null;
  const nivelFinal = texto ? nivel : 'simples';
  texto ??= textoSimples(ceu, profile.nome);
  const { data, error } = await admin.from('daily_messages')
    .upsert({ user_id: profile.id, chart_id: chart.id, dia, nivel: nivelFinal, texto, dados: ceu }, { onConflict: 'chart_id,dia,nivel' }).select().single();
  if (error) throw error;
  return data;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
function emailHtml(texto: string, app: string) {
  const corpo = texto.split(/\n{2,}/).map(p => `<p style="margin:0 0 14px;line-height:1.6">${esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`).join('');
  return `<div style="background:#060a1c;padding:28px 12px;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto;background:#0c1230;border:1px solid #232c5c;border-radius:18px;padding:26px;color:#eef0fa">
<div style="font-weight:700;letter-spacing:.08em;color:#f6d27e;margin-bottom:4px">NODO NORTE</div><div style="color:#a3abd2;font-size:13px;margin-bottom:20px">Seu céu hoje</div>${corpo}
<a href="${app}" style="display:inline-block;margin-top:6px;background:#e9b44c;color:#140d02;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">Abrir meu mapa</a>
<p style="color:#7d86b3;font-size:12px;margin:22px 0 0">Conteúdo para autoconhecimento e reflexão. Para não receber mais, desligue o e-mail diário em Meu perfil, no app.</p></div></div>`;
}

async function rodarAgendamento() {
  const resendKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('RESEND_FROM') ?? 'NodoNorte <onboarding@resend.dev>';
  const app = Deno.env.get('APP_URL') ?? 'https://nodonorte.lovable.app';
  const dia = hojeSP();
  const { data: perfis } = await admin.from('profiles').select('id, nome, email, plano, plano_ate').eq('email_diario', true).not('email', 'is', null);
  let gerados = 0, enviados = 0, ignorados = 0;
  const inicio = Date.now();
  for (const p of perfis ?? []) {
    if (Date.now() - inicio > 120_000) break; // o próximo disparo continua de onde parou
    const { data: chart } = await admin.from('charts').select('*').eq('user_id', p.id).eq('principal', true).maybeSingle();
    if (!chart) { ignorados++; continue; }
    const { data: feito } = await admin.from('daily_messages').select('id').eq('user_id', p.id).eq('dia', dia).not('enviado_email_em', 'is', null).limit(1);
    if (feito?.length) continue;
    try {
      const msg = await mensagemDeHoje(p, chart); gerados++;
      if (!resendKey) continue;
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: p.email, subject: '✦ Seu céu hoje · NodoNorte', html: emailHtml(msg.texto, app) }),
      });
      if (r.ok) { enviados++; await admin.from('daily_messages').update({ enviado_email_em: new Date().toISOString() }).eq('id', msg.id); }
      else console.error('resend', p.id, r.status, await r.text());
    } catch (e) { console.error('ceu', p.id, e); }
  }
  return { dia, gerados, enviados, ignorados, email_configurado: !!resendKey };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'Método não permitido' }, 405);
  try {
    const cron = req.headers.get('x-cron-key');
    if (cron) {
      const { data: chave } = await admin.rpc('get_config', { k: 'cron_key' });
      if (!chave || cron !== chave) return json({ erro: 'Não autorizado' }, 401);
      return json(await rodarAgendamento());
    }
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ erro: 'Entre na sua conta para continuar.' }, 401);
    const { data: profile } = await admin.from('profiles').select('id, nome, plano, plano_ate').eq('id', user.id).single();
    const { data: chart } = await admin.from('charts').select('*').eq('user_id', user.id).eq('principal', true).maybeSingle();
    if (!chart) return json({ erro: 'Cadastre seus dados de nascimento primeiro.' }, 404);
    const msg = await mensagemDeHoje(profile, chart);
    return json({ texto: msg.texto, nivel: msg.nivel, dados: msg.dados, dia: msg.dia });
  } catch (e) {
    console.error(e);
    return json({ erro: 'Não foi possível montar o céu de hoje agora.' }, 500);
  }
});
