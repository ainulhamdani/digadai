export class HttpError extends Error {
  status: number;
  payload: unknown;

  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

async function parseResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  if (contentType.includes("text/")) {
    return response.text();
  }

  return response.arrayBuffer();
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    credentials: "include",
    ...init,
  });

  const payload = await parseResponse(response);
  if (!response.ok) {
    const message =
      typeof payload === "object" && payload && "error" in payload
        ? String((payload as { error: string }).error)
        : response.statusText;
    throw new HttpError(response.status, message, payload);
  }

  return payload as T;
}

export async function apiPostForm<T>(input: string, formData: FormData, method = "POST") {
  return apiFetch<T>(input, {
    method,
    body: formData,
  });
}

export async function apiPostJson<T>(input: string, body: unknown, method = "POST") {
  return apiFetch<T>(input, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
