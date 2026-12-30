// Keep only a directive name. Never store the
// document URL, query string, referrer, or sample of the blocked code.
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (
    !request.headers.get("content-type")?.startsWith("application/csp-report") ||
    !length || length > 8192
  ) return new Response(null, { status: 204 });

  const body = await request.json().catch(() => null);
  const report = body?.["csp-report"];
  const directive = report?.["effective-directive"];
  if (typeof directive === "string" && /^[a-z-]{1,40}$/.test(directive)) {
    console.warn(JSON.stringify({ event: "craveo.csp", directive }));
  }
  return new Response(null, { status: 204 });
}
