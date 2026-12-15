// Where to send someone after they log in or sign up. Only paths on this site
// are allowed, so a crafted ?next= link can't send a customer somewhere else.
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\\\u0000-\u001f]/.test(next)) return fallback;
  return next;
}
