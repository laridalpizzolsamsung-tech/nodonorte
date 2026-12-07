import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
export type Profile = { id: string; nome: string; email: string | null; plano: 'free' | 'rel' | 'plus'; plano_ate: string | null };
export type Chart = { id: string; nome: string; data_nasc: string; hora_nasc: string; cidade: string; lat: number; lon: number; tz: string; principal: boolean };
