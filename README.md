# NodoNorte · Astrocartografia

App de mapa astral + astrocartografia com login, mapas salvos e leituras por IA.

- **Front-end:** React + TypeScript + Vite (`src/`)
- **Cálculo astronômico:** `astronomy-engine` (planetas, casas Placidus, aspectos, linhas MC/IC/ASC/DSC) em `src/legacy/engine.ts`
- **Visual do app:** `src/legacy/` (painel, mapa do mundo com d3, roda do mapa astral, desejos, planos)
- **Banco, login e servidor:** Supabase (`supabase/migrations`, `supabase/functions/leitura`)
- **IA:** API do Claude, chamada pela função `leitura` (a chave fica só no servidor)

## Rodar localmente
```
npm install
npm run dev
```
As variáveis públicas do Supabase estão em `.env`.

## Configuração no Supabase
1. **Edge Functions → Secrets:** criar `ANTHROPIC_API_KEY` com a chave da API do Claude.
2. **Authentication → URL Configuration:** colocar o endereço publicado do app em *Site URL* e em *Redirect URLs*.
