// Where online matches live. By default the game talks to its Supabase project straight from the browser
// (see supabase/ladder_online.sql). The anon key is a public, browser-safe key: the database only lets it
// call the one ladder_online function, never read or write tables.
// Override with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY; set VITE_SUPABASE_URL=off to use /api/online instead.
const DEFAULT_URL = 'https://csruslsttlrnafqesoev.supabase.co';
const DEFAULT_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNzcnVzbHN0dGxybmFmcWVzb2V2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMDc3MzYsImV4cCI6MjExMjc4MzczNn0.Q27CQJYFaxn6Z2Mkjv2Iv6IyJT54rHUSBrjr6JQzynM';

const env = import.meta.env as Record<string, string | undefined>;
const url = (env.VITE_SUPABASE_URL ?? DEFAULT_URL).trim().replace(/\/+$/, '');
export const SUPABASE = url && url !== 'off' ? { url, key: (env.VITE_SUPABASE_ANON_KEY ?? DEFAULT_KEY).trim() } : null;
