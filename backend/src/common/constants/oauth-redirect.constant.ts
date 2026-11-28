/**
 * Where a pending OAuth redirect is parked on the request.
 *
 * A guard cannot set the response status directly: Nest applies the
 * route's own status code on its way to sending, so anything a guard sets
 * is overwritten before the browser sees it. The target is left here
 * instead and ResponseInterceptor applies it after the handler has run —
 * the same point at which the OAuth success path sets its own 302.
 *
 * A symbol, so it cannot collide with a real request property or be set
 * from outside by a stray query/body key.
 */
export const PENDING_OAUTH_REDIRECT = Symbol('pending_oauth_redirect');
