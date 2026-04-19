export function parseCookies(request: Request) {
  const header = request.headers.get("cookie") ?? "";
  return header
    .split(";")
    .map(part => part.trim())
    .filter(Boolean)
    .reduce<Record<string, string>>((accumulator, part) => {
      const index = part.indexOf("=");
      if (index === -1) return accumulator;
      const key = part.slice(0, index);
      const value = part.slice(index + 1);
      accumulator[key] = decodeURIComponent(value);
      return accumulator;
    }, {});
}

export function serializeCookie(name: string, value: string, options: Record<string, string | number | boolean>) {
  const segments = [`${name}=${encodeURIComponent(value)}`];
  for (const [key, option] of Object.entries(options)) {
    if (option === false || option === undefined || option === null) continue;
    if (option === true) {
      segments.push(key);
      continue;
    }
    segments.push(`${key}=${option}`);
  }
  return segments.join("; ");
}
