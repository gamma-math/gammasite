const base = "/api/guesswho2026";

async function request(path, body) {
  const headers = { "Content-Type": "application/json" };
  if (body !== undefined) {
    const csrf = await fetch(`${base}/csrf`, { credentials: "same-origin", cache: "no-store" });
    if (!csrf.ok) throw new Error("Kunne ikke kontakte arkivet. Prøv igen om lidt.");
    headers["X-CSRF-TOKEN"] = (await csrf.json()).token;
  }
  const response = await fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(response.status === 429 ? "Vent et øjeblik, før I prøver igen."
      : payload?.error || Object.values(payload?.errors || {}).flat()[0] || "Arkivet kunne ikke behandle forespørgslen. Prøv igen.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

export const gameApi = {
  session: () => request("/session"),
  login: (teamName, code) => request("/login", { teamName, code }),
  logout: () => request("/logout", {}),
  tickets: () => request("/tickets"),
  answer: (questionId, answer, requestId) => request("/answer", { questionId, answer, requestId }),
  admin: () => request("/admin"),
  help: (id, delta) => request(`/admin/teams/${id}/help`, { delta })
};

export function newRequestId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
