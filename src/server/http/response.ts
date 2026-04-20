export function json(data: unknown, init?: ResponseInit) {
  return Response.json(data, init);
}

export function text(body: string, init?: ResponseInit) {
  return new Response(body, init);
}

export function redirect(location: string, status = 302) {
  return new Response(null, {
    status,
    headers: { Location: location },
  });
}

export function notFound(message = "Data tidak ditemukan") {
  return json({ error: message }, { status: 404 });
}

export function badRequest(message: string, details?: string) {
  return json({ error: message, details }, { status: 400 });
}

export function unauthorized(message = "Tidak memiliki akses") {
  return json({ error: message }, { status: 401 });
}

export function forbidden(message = "Akses ditolak") {
  return json({ error: message }, { status: 403 });
}
