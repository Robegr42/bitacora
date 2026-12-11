export function authConfiguration(
  environment: Readonly<Record<string, string | undefined>> = process.env,
) {
  const secret = environment.AUTH_SECRET;
  if (!secret || secret.length < 32 || !environment.NEXTAUTH_URL) return null;
  try {
    const url = new URL(environment.NEXTAUTH_URL);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      (url.protocol !== "https:" &&
        !(
          url.protocol === "http:" &&
          local &&
          environment.APP_ENV === "development"
        ))
    )
      return null;
    return {
      secret,
      origin: url.origin,
      secureCookies: url.protocol === "https:",
    };
  } catch {
    return null;
  }
}

export function safeAuthRedirect(url: string, baseUrl: string): string {
  try {
    const target = new URL(url, baseUrl);
    if (
      target.origin === baseUrl &&
      ["/dashboard", "/login"].includes(target.pathname)
    )
      return `${baseUrl}${target.pathname}`;
  } catch {}
  return `${baseUrl}/dashboard`;
}
