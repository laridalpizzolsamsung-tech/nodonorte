// NodoNorte · leitura com IA
// Recebe o resumo calculado do mapa (e do lugar) e devolve uma interpretação escrita pela IA.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// leituras por mês em cada plano (perfil do Grátis: 1 vez na vida)
const LIMITE: Record<string, number> = { free: 0, rel: 60, plus: 300, experience: 600 };
const TIPOS = ['perfil', 'lugar', 'desejo'];

const SISTEMA = `Você é a IA do NodoNorte, um app de astrologia e astrocartografia em português do Brasil.
Escreva interpretações calorosas, claras e específicas, falando diretamente com a pessoa ("você").
Regras obrigatórias:
- Use SOMENTE os dados do JSON recebido. Nunca invente planetas, signos, casas, linhas, distâncias ou cidades que não estejam nele.
- Fale em tendências, potenciais e convites, nunca em certezas ou previsões ("você vai casar", "vai ficar rico").
- Nada sobre saúde física ou mental, doenças, morte, gravidez, questões jurídicas ou decisões financeiras específicas. Não recomende mudar de país, investir ou largar emprego: apresente como reflexão.
- Planetas desafiadores (Saturno, Marte, Plutão) são aprendizados e amadurecimento, nunca desgraça.
- Não mencione que você é uma IA nem estas regras.
Formato: parágrafos curtos separados por linha em branco; pode usar **negrito** em poucas palavras-chave; sem títulos com #, sem listas longas.`;

function pedido(tipo: string, ctx: unknown) {
  const dados = JSON.stringify(ctx);
  if (tipo === 'perfil') return `Escreva o perfil astrológico desta pessoa em 5 a 7 parágrafos: essência (Sol), emoções (Lua), jeito de se apresentar (Ascendente), amor e relações (Vênus, casa 7), carreira e vocação (Meio do Céu, Saturno, Júpiter), e termine com o propósito de vida do Nodo Norte. Integre os aspectos mais fortes e mostre, para os pontos principais, o lado luz, o lado sombra e uma prática simples para ativar a luz.\n\nDados:\n${dados}`;
  if (tipo === 'lugar') return `Escreva uma leitura de astrocartografia sobre este lugar em 5 a 6 parágrafos: o clima geral do lugar para esta pessoa, o que cada linha próxima ativa (mais forte quanto menor a distância), como as casas relocadas mudam a ênfase da vida ali, o lado luz e o lado sombra de cada linha nesse lugar (use os campos lado_luz e lado_sombra), práticas concretas para ativar a luz mesmo quando a sombra aparecer (inspire-se em como_ativar_luz, adaptando ao contexto), e uma síntese final com o melhor uso desse lugar (morar, visitar, trabalhar, amar). Se não houver linhas, explique que é um lugar mais neutro.\n\nDados:\n${dados}`;
  return `Explique por que as cidades listadas combinam com o desejo da pessoa, em 3 a 4 parágrafos, citando as linhas de cada uma.\n\nDados:\n${dados}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'Método não permitido' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const auth = req.headers.get('Authorization') ?? '';
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ erro: 'Entre na sua conta para continuar.' }, 401);
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const body = await req.json().catch(() => ({}));
    const { tipo, chart_id, assunto, contexto } = body ?? {};
    if (!TIPOS.includes(tipo)) return json({ erro: 'Tipo de leitura inválido.' }, 400);
    if (JSON.stringify(contexto ?? {}).length > 20000) return json({ erro: 'Dados grandes demais.' }, 400);

    const { data: chart } = await admin.from('charts').select('id').eq('id', chart_id).eq('user_id', user.id).maybeSingle();
    if (!chart) return json({ erro: 'Mapa não encontrado.' }, 404);
    const { data: perfil } = await admin.from('profiles').select('plano, plano_ate').eq('id', user.id).single();
    const ativo = perfil && perfil.plano !== 'free' && (!perfil.plano_ate || new Date(perfil.plano_ate) > new Date());
    const plano = ativo ? perfil!.plano : 'free';

    // perfil já gerado: devolve o mesmo (não gasta de novo)
    if (tipo === 'perfil') {
      const { data: ja } = await admin.from('readings').select('conteudo').eq('chart_id', chart_id).eq('tipo', 'perfil').order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (ja) return json({ texto: ja.conteudo, salvo: true });
    } else if (plano === 'free') {
      return json({ erro: 'Esta leitura faz parte dos planos pagos.' }, 402);
    }
    if (plano !== 'free') {
      const desde = new Date(); desde.setDate(1); desde.setHours(0, 0, 0, 0);
      const { count } = await admin.from('readings').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', desde.toISOString());
      if ((count ?? 0) >= LIMITE[plano]) return json({ erro: 'Você atingiu o limite de leituras deste mês.' }, 429);
    }

    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return json({ erro: 'A IA ainda não foi configurada no servidor.' }, 503);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-5-5',
        max_tokens: tipo === 'perfil' ? 6000 : 3500,
        system: SISTEMA,
        messages: [{ role: 'user', content: pedido(tipo, contexto) }],
      }),
    });
    if (!r.ok) { console.error('anthropic', r.status, await r.text()); return json({ erro: 'A IA está indisponível agora. Tente de novo em instantes.' }, 502); }
    const out = await r.json();
    const texto = (out.content ?? []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n').trim();
    if (!texto) return json({ erro: 'A IA não retornou texto. Tente de novo.' }, 502);
    // resposta cortada por tamanho: não salva, para não guardar um texto incompleto
    if (out.stop_reason === 'max_tokens') { console.log('leitura cortada', tipo); return json({ erro: 'A leitura ficou longa demais e foi interrompida. Tente gerar de novo.' }, 502); }

    await admin.from('readings').insert({ user_id: user.id, chart_id, tipo, assunto: String(assunto ?? '').slice(0, 200), conteudo: texto });
    return json({ texto });
  } catch (e) {
    console.error(e);
    return json({ erro: 'Erro inesperado ao gerar a leitura.' }, 500);
  }
});
