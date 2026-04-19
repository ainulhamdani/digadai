export async function parseBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return request.json();
  }

  if (contentType.includes("form-data") || contentType.includes("application/x-www-form-urlencoded")) {
    const formData = await request.formData();
    const values: Record<string, FormDataEntryValue> = {};
    for (const [key, value] of formData.entries()) {
      values[key] = value;
    }
    return values;
  }

  return {};
}

export function getQuery(request: Request) {
  return new URL(request.url).searchParams;
}
