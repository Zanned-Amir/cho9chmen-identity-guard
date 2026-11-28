/**
 * Names of the session cookies. COOKIE_NAME_PREFIX sets them apart per
 * environment: production's cookies scoped to `.example.com` are also sent
 * to `dev.example.com`, so with the same names pre-prod would read
 * production's refresh token and log the user out.
 * Read per request, after ConfigModule has loaded the .env file.
 */
function cookieNamePrefix(): string {
  return (process.env.COOKIE_NAME_PREFIX ?? '').trim();
}

export const authCookieName = () => `${cookieNamePrefix()}authentication`;
export const refreshCookieName = () => `${cookieNamePrefix()}refresh`;
