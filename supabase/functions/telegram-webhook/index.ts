import { createClient } from 'npm:@supabase/supabase-js@2';
import { createTelegramWebhookHandler } from './handler.ts';

const handleWebhook = createTelegramWebhookHandler({
  getEnv: (key) => Deno.env.get(key),
  createSupabaseClient: (url, serviceRoleKey) =>
    createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
});

Deno.serve(handleWebhook);
