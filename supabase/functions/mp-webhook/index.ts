// NodoNorte · Recebe avisos do Mercado Pago. Não confia no aviso: consulta o pagamento direto na API.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ok = () => new Response('ok', { status: 200 });

Deno.serve(async (req) => {
  try {
    const token = Deno.env.get('MP_ACCESS_TOKEN');
    if (!token) return ok();
    const u = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const tipo = body.type ?? body.topic ?? u.searchParams.get('type') ?? u.searchParams.get('topic');
    const id = body.data?.id ?? u.searchParams.get('data.id') ?? u.searchParams.get('id');
    if (tipo !== 'payment' || !id) return ok();

    const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(id))}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) { console.log('mp get', r.status); return new Response('retry', { status: 500 }); }
    const pg = await r.json();
    const [userId, plano, periodo] = String(pg.external_reference ?? '').split('|');
    if (!userId || !plano || !['mensal', 'anual'].includes(periodo)) return ok();

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: ja } = await db.from('payments').select('id, status').eq('provider', 'mercadopago').eq('external_id', String(pg.id)).maybeSingle();
    if (ja) await db.from('payments').update({ status: pg.status }).eq('id', ja.id);
    else await db.from('payments').insert({ user_id: userId, provider: 'mercadopago', external_id: String(pg.id), plano, valor: pg.transaction_amount, status: pg.status });

    if (pg.status === 'approved' && ja?.status !== 'approved') {
      // Soma o período ao que a pessoa já tem (renovação antecipada não perde dias)
      const { data: prof } = await db.from('profiles').select('plano, plano_ate').eq('id', userId).single();
      const base = prof?.plano === plano && prof?.plano_ate && new Date(prof.plano_ate) > new Date() ? new Date(prof.plano_ate) : new Date();
      const ate = new Date(base.getTime() + (periodo === 'anual' ? 365 : 31) * 864e5).toISOString();
      await db.from('profiles').update({ plano, plano_ate: ate }).eq('id', userId);
      const { data: sub } = await db.from('subscriptions').select('id').eq('user_id', userId).eq('plano', plano).eq('periodo', periodo).eq('status', 'pendente').order('created_at', { ascending: false }).limit(1).maybeSingle();
      const dados = { status: 'ativa', proxima_cobranca: ate, updated_at: new Date().toISOString() };
      if (sub) await db.from('subscriptions').update(dados).eq('id', sub.id);
      else await db.from('subscriptions').insert({ user_id: userId, plano, periodo, provedor: 'mercadopago', external_id: String(pg.id), ...dados });
      await db.from('subscriptions').update({ status: 'expirada' }).eq('user_id', userId).eq('status', 'ativa').neq('plano', plano);
      await db.from('notifications').insert({ user_id: userId, tipo: 'assinatura', titulo: 'Pagamento aprovado ✦', corpo: `Seu plano ${plano} está ativo até ${new Date(ate).toLocaleDateString('pt-BR')}.` });
    } else if (['rejected', 'cancelled'].includes(pg.status)) {
      await db.from('notifications').insert({ user_id: userId, tipo: 'assinatura', titulo: 'Pagamento não aprovado', corpo: 'Nenhum valor foi cobrado. Você pode tentar de novo em Minha conta.' });
    }
    return ok();
  } catch (e) {
    console.log(String(e));
    return new Response('erro', { status: 500 });
  }
});
