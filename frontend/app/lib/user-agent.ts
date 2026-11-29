/** "Chrome 131 · Windows" from a raw User-Agent header; enough to tell sessions and devices apart. */
export function describeUserAgent(ua: string | null | undefined): string | null {
  if (!ua) return null;

  // Order matters: Edge and Opera also send "Chrome/", and the mobile app sends "okhttp" or "Expo".
  const browsers: [RegExp, string][] = [
    [/Edg(?:e|A|iOS)?\/(\d+)/, "Edge"],
    [/OPR\/(\d+)/, "Opera"],
    [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
    [/Firefox\/(\d+)/, "Firefox"],
    [/Chrome\/(\d+)/, "Chrome"],
    [/Version\/(\d+).*Safari\//, "Safari"],
    [/Expo|okhttp|CFNetwork/i, "App mobile"],
  ];
  let browser: string | null = null;
  for (const [pattern, name] of browsers) {
    const match = ua.match(pattern);
    if (match) {
      browser = match[1] ? `${name} ${match[1]}` : name;
      break;
    }
  }

  const systems: [RegExp, string][] = [
    [/Windows NT/, "Windows"],
    [/Android/, "Android"],
    [/iPhone|iPad|iOS/, "iOS"],
    [/CrOS/, "ChromeOS"],
    [/Mac OS X|Macintosh/, "macOS"],
    [/Linux/, "Linux"],
  ];
  const os = systems.find(([pattern]) => pattern.test(ua))?.[1] ?? null;

  const parts = [browser, os].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
