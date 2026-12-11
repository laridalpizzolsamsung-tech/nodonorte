// NodoNorte · Painel de administração (só para quem está em admin_users)
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const PLANOS = ['free', 'rel', 'plus', 'experience'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ erro: 'Entre na sua conta.' }, 401);
    const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: adm } = await db.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
    const body = await req.json().catch(() => ({}));
    if (body.acao === 'eu') return json({ admin: !!adm });
    if (!adm) return json({ erro: 'Acesso restrito à administração.' }, 403);

    switch (body.acao) {
      case 'resumo': {
        const c = async (t: string, f?: (q: any) => any) => { let q = db.from(t).select('*', { count: 'exact', head: true }); if (f) q = f(q); return (await q).count ?? 0; };
        const mes = new Date(); mes.setDate(1); mes.setHours(0, 0, 0, 0);
        const { data: porPlano } = await db.from('profiles').select('plano');
        const planos: Record<string, number> = {}; for (const p of porPlano ?? []) planos[p.plano] = (planos[p.plano] ?? 0) + 1;
        const { data: pags } = await db.from('payments').select('valor').eq('status', 'approved').gte('created_at', mes.toISOString());
        return json({
          usuarios: porPlano?.length ?? 0, planos,
          novos_mes: await c('profiles', q => q.gte('created_at', mes.toISOString())),
          leituras_mes: await c('readings', q => q.gte('created_at', mes.toISOString())),
          mensagens_mes: await c('chat_messages', q => q.eq('role', 'user').gte('created_at', mes.toISOString())),
          receita_mes: (pags ?? []).reduce((s, p) => s + Number(p.valor || 0), 0),
        });
      }
      case 'usuarios': {
        let q = db.from('profiles').select('id, nome, email, plano, plano_ate, created_at').order('created_at', { ascending: false }).limit(200);
        const b = String(body.busca ?? '').trim().replace(/[,%()]/g, ' ');
        if (b) q = q.or(`nome.ilike.%${b}%,email.ilike.%${b}%`);
        const { data, error } = await q; if (error) throw error;
        const { data: adms } = await db.from('admin_users').select('user_id');
        const set = new Set((adms ?? []).map(a => a.user_id));
        return json({ usuarios: (data ?? []).map(u => ({ ...u, admin: set.has(u.id) })) });
      }
      case 'definir_plano': {
        if (!PLANOS.includes(body.plano)) return json({ erro: 'Plano inválido.' }, 400);
        const ate = body.dias ? new Date(Date.now() + Number(body.dias) * 864e5).toISOString() : null;
        const { error } = await db.from('profiles').update({ plano: body.plano, plano_ate: body.plano === 'free' ? null : ate }).eq('id', body.id);
        if (error) throw error;
        if (body.plano !== 'free') await db.from('notifications').insert({ user_id: body.id, tipo: 'assinatura', titulo: 'Seu plano foi atualizado', corpo: `Você agora tem acesso ao plano ${body.plano}${ate ? ' até ' + new Date(ate).toLocaleDateString('pt-BR') : ''}.` });
        return json({ ok: true });
      }
      case 'notificar': {
        const titulo = String(body.titulo ?? '').trim().slice(0, 120), corpo = String(body.corpo ?? '').trim().slice(0, 500);
        if (!titulo) return json({ erro: 'Escreva um título.' }, 400);
        let ids: string[] = body.id ? [body.id] : [];
        if (!body.id) { let q = db.from('profiles').select('id'); if (body.plano && body.plano !== 'todos') q = q.eq('plano', body.plano); ids = ((await q).data ?? []).map(p => p.id); }
        for (let i = 0; i < ids.length; i += 500) await db.from('notifications').insert(ids.slice(i, i + 500).map(id => ({ user_id: id, tipo: 'aviso', titulo, corpo: corpo || null })));
        return json({ enviados: ids.length });
      }
      case 'pagamentos': {
        const { data } = await db.from('payments').select('*').order('created_at', { ascending: false }).limit(100);
        const ids = [...new Set((data ?? []).map(p => p.user_id))];
        const { data: ps } = ids.length ? await db.from('profiles').select('id, nome, email').in('id', ids) : { data: [] };
        const m = new Map((ps ?? []).map(p => [p.id, p]));
        return json({ pagamentos: (data ?? []).map(p => ({ ...p, pessoa: m.get(p.user_id) ?? null })) });
      }
      case 'salvar_plano': {
        const p = body.dados ?? {};
        const { error } = await db.from('plans').update({ nome: p.nome, descricao: p.descricao, preco_mensal: Number(p.preco_mensal), preco_anual: Number(p.preco_anual), recursos: p.recursos, ativo: !!p.ativo, updated_at: new Date().toISOString() }).eq('id', p.id);
        if (error) throw error; return json({ ok: true });
      }
      case 'faq': return json({ faq: (await db.from('faq').select('*').order('ordem')).data ?? [] });
      case 'salvar_faq': {
        const f = body.dados ?? {};
        const row = { pergunta: String(f.pergunta ?? '').trim(), resposta: String(f.resposta ?? '').trim(), ordem: Number(f.ordem ?? 0), ativo: f.ativo !== false };
        if (!row.pergunta || !row.resposta) return json({ erro: 'Preencha pergunta e resposta.' }, 400);
        const { error } = f.id ? await db.from('faq').update(row).eq('id', f.id) : await db.from('faq').insert(row);
        if (error) throw error; return json({ ok: true });
      }
      case 'apagar_faq': { await db.from('faq').delete().eq('id', body.id); return json({ ok: true }); }
      default: return json({ erro: 'Ação desconhecida.' }, 400);
    }
  } catch (e) {
    console.log(String(e));
    return json({ erro: 'Erro no servidor: ' + String((e as any)?.message ?? e).slice(0, 200) }, 500);
  }
});
