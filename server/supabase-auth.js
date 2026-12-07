import { ApiError } from './security.js';

export function createSupabaseVerifier({ url, publishableKey, lookup = fetch }) {
  const endpoint = new URL('/auth/v1/user', url);
  return async (request) => {
    const authorization = request.headers.get('authorization') ?? '';
    if (!authorization.startsWith('Bearer ') || authorization.length > 8200)
      throw new ApiError(401, 'AUTH_REQUIRED', 'Google 로그인이 필요해요.');

    let response;
    try {
      response = await lookup(endpoint, {
        headers: { apikey: publishableKey, authorization },
        signal: AbortSignal.timeout(5500),
        redirect: 'error',
      });
    } catch {
      throw new ApiError(503, 'AUTH_UNAVAILABLE', '로그인 서버에 연결하지 못했어요.');
    }
    if ([400, 401, 403, 404].includes(response.status))
      throw new ApiError(401, 'AUTH_INVALID', '다시 Google로 로그인해 주세요.');
    if (!response.ok)
      throw new ApiError(503, 'AUTH_UNAVAILABLE', '로그인 서버에 연결하지 못했어요.');

    const user = await response.json();
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user?.id ?? '') ||
      !user.email_confirmed_at ||
      user.app_metadata?.provider !== 'google' ||
      !user.identities?.some((identity) => identity.provider === 'google') ||
      Date.parse(user.banned_until) > Date.now()
    )
      throw new ApiError(401, 'AUTH_INVALID', 'Google로 로그인한 계정이 필요해요.');
    return `supabase:${user.id}`;
  };
}
