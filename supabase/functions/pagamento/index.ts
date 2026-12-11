// NodoNorte · Cria o checkout do Mercado Pago (Pix, cartão e boleto) para um plano
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ erro: 'Entre na sua conta.' }, 401);
    const token = Deno.env.get('MP_ACCESS_TOKEN');
    if (!token) return json({ erro: 'O pagamento online ainda não foi ativado. Nenhuma cobrança foi feita.' }, 503);

    const { plano, periodo } = await req.json().catch(() => ({}));
    if (!['mensal', 'anual'].includes(periodo)) return json({ erro: 'Período inválido.' }, 400);
    const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: p } = await db.from('plans').select('*').eq('id', plano).eq('ativo', true).maybeSingle();
    const valor = p ? Number(periodo === 'anual' ? p.preco_anual : p.preco_mensal) : 0;
    if (!p || !(valor > 0)) return json({ erro: 'Plano indisponível.' }, 400);

    const app = Deno.env.get('APP_URL') ?? 'https://nodo-norte-north-star.lovable.app';
    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({
        items: [{ id: `${plano}-${periodo}`, title: `NodoNorte ${p.nome} (${periodo})`, quantity: 1, currency_id: 'BRL', unit_price: valor }],
        payer: { email: user.email },
        external_reference: `${user.id}|${plano}|${periodo}`,
        notification_url: `${url}/functions/v1/mp-webhook`,
        back_urls: { success: `${app}/?pagamento=ok`, pending: `${app}/?pagamento=pendente`, failure: `${app}/?pagamento=erro` },
        auto_return: 'approved',
        statement_descriptor: 'NODONORTE',
      }),
    });
    const out = await r.json();
    if (!r.ok) { console.log('mp', r.status, JSON.stringify(out).slice(0, 400)); return json({ erro: 'Não foi possível abrir o pagamento agora.' }, 502); }
    await db.from('subscriptions').insert({ user_id: user.id, plano, periodo, status: 'pendente', provedor: 'mercadopago', external_id: out.id });
    return json({ url: out.init_point });
  } catch (e) {
    console.log(String(e));
    return json({ erro: 'Erro inesperado. Tente de novo.' }, 500);
  }
});
