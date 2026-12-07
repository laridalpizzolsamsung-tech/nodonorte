-- NodoNorte: estrutura inicial
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  plano text not null default 'free' check (plano in ('free','rel','plus')),
  plano_ate timestamptz,
  created_at timestamptz not null default now()
);

create table public.charts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  nome text not null,
  relacao text not null default 'eu',
  data_nasc date not null,
  hora_nasc time not null,
  cidade text not null,
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  tz text not null,
  principal boolean not null default false,
  created_at timestamptz not null default now()
);
create index charts_user_idx on public.charts(user_id);
create unique index charts_one_principal on public.charts(user_id) where principal;

create table public.readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chart_id uuid references public.charts(id) on delete cascade,
  tipo text not null check (tipo in ('perfil','lugar','desejo','relatorio','chat')),
  assunto text,
  conteudo text not null,
  created_at timestamptz not null default now()
);
create index readings_user_idx on public.readings(user_id, created_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'asaas',
  external_id text unique,
  plano text not null check (plano in ('rel','plus')),
  valor numeric(10,2),
  status text not null default 'pendente',
  created_at timestamptz not null default now()
);
create index payments_user_idx on public.payments(user_id);

alter table public.profiles enable row level security;
alter table public.charts enable row level security;
alter table public.readings enable row level security;
alter table public.payments enable row level security;

-- perfis: cada um vê e edita só o próprio nome (plano só muda pelo servidor)
create policy "perfil proprio - ler" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "perfil proprio - editar" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated, anon;
grant update (nome) on public.profiles to authenticated;

-- mapas: CRUD do próprio usuário
create policy "mapas - ler" on public.charts for select to authenticated using (user_id = (select auth.uid()));
create policy "mapas - criar" on public.charts for insert to authenticated with check (user_id = (select auth.uid()));
create policy "mapas - editar" on public.charts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "mapas - apagar" on public.charts for delete to authenticated using (user_id = (select auth.uid()));

-- leituras e pagamentos: só leitura; quem grava é o servidor (service role)
create policy "leituras - ler" on public.readings for select to authenticated using (user_id = (select auth.uid()));
create policy "pagamentos - ler" on public.payments for select to authenticated using (user_id = (select auth.uid()));

-- cria o perfil automaticamente no cadastro
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome',''), new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- limite de mapas: Grátis e Relatório = 1 mapa; Plus = até 30
create function public.check_chart_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lim int; n int;
begin
  select case when p.plano = 'plus' and (p.plano_ate is null or p.plano_ate > now()) then 30 else 1 end
    into lim from public.profiles p where p.id = new.user_id;
  select count(*) into n from public.charts where user_id = new.user_id;
  if n >= coalesce(lim,1) then
    raise exception 'Limite de mapas do seu plano atingido' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger charts_limit before insert on public.charts
for each row execute function public.check_chart_limit();
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.check_chart_limit() from public, anon, authenticated;
