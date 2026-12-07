import { isIP } from 'node:net';
import { createApi } from './api.js';
import { createSupabaseVerifier } from './supabase-auth.js';
import { SupabaseStore } from './supabase-store.js';
import { securityHeaders } from './security.js';
import { supabasePublicSettings } from '../src/platform/supabase-config.js';

export function vercelSettings(env) {
  const origin = new URL(env.PUBLIC_ORIGIN);
  if (origin.protocol !== 'https:' || origin.origin !== env.PUBLIC_ORIGIN)
    throw new Error('PUBLIC_ORIGIN must be an exact HTTPS origin without a trailing slash.');
  if (!env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_') || !(env.PLAYER_ID_SECRET?.length >= 32))
    throw new Error('Check SUPABASE_SECRET_KEY and PLAYER_ID_SECRET.');
  return {
    ...supabasePublicSettings(env, { hosted: true }),
    origin: origin.origin,
    secret: env.PLAYER_ID_SECRET,
    secretKey: env.SUPABASE_SECRET_KEY,
  };
}

let handler;
export default {
  fetch(request) {
    if (!handler) {
      try {
        const settings = vercelSettings(process.env);
        handler = createApi({
          store: new SupabaseStore(settings),
          authenticate: createSupabaseVerifier(settings),
          secret: settings.secret,
          origin: settings.origin,
          getIp: (req) => {
            const ip = req.headers.get('x-vercel-forwarded-for');
            return isIP(ip ?? '') ? ip : 'unknown';
          },
        });
      } catch {
        return Response.json(
          { code: 'SERVER_NOT_CONFIGURED' },
          { status: 503, headers: securityHeaders },
        );
      }
    }
    return handler(request);
  },
};
