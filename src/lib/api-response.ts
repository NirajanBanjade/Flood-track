// Versioned API envelopes for the public /api/* routes (PRD section 7).
export const API_VERSION = "v1";

export function ok(data: unknown, maxAgeSec = 60) {
  return Response.json(
    { version: API_VERSION, generated_at: new Date().toISOString(), data },
    { headers: { "Cache-Control": `public, max-age=${maxAgeSec}` } },
  );
}

export function apiError(
  status: number,
  code: string,
  message: string,
  source_data_status = "unknown",
) {
  return Response.json(
    { version: API_VERSION, error: { code, message, source_data_status } },
    { status },
  );
}
