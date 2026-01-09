export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isHttpUrl(value?: string | null) {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function resolveTargetUrl() {
  const candidates = [
    process.env.APP_WORKFLOW_URL,
    process.env.N8N_WORKFLOW_URL,
    process.env.NEXT_PUBLIC_WORKFLOW_URL,
  ];
  return candidates.find((candidate) => isHttpUrl(candidate)) ?? null;
}

export async function GET() {
  const targetUrl = resolveTargetUrl();
  const testPayload = {
    sessionId: "test-session",
    prompt: "Test prompt from diagnostic endpoint",
    conversation: [],
  };

  const diagnostics = {
    timestamp: new Date().toISOString(),
    targetUrl,
    envVars: {
      APP_WORKFLOW_URL: process.env.APP_WORKFLOW_URL ? "SET" : "NOT SET",
      N8N_WORKFLOW_URL: process.env.N8N_WORKFLOW_URL ? "SET" : "NOT SET",
      NEXT_PUBLIC_WORKFLOW_URL: process.env.NEXT_PUBLIC_WORKFLOW_URL
        ? "SET"
        : "NOT SET",
    },
    testPayload,
    result: null as unknown,
  };

  if (!targetUrl) {
    return Response.json(
      {
        ...diagnostics,
        error:
          "No workflow URL configured. Set APP_WORKFLOW_URL or N8N_WORKFLOW_URL in .env.local",
      },
      { status: 500 }
    );
  }

  try {
    console.info("[workflow-test] Calling", targetUrl);
    const startTime = Date.now();

    const response = await fetch(targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(testPayload),
      cache: "no-store",
    });

    const duration = Date.now() - startTime;
    const contentType = response.headers.get("content-type");

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      responseBody = await response.text().catch(() => "<empty>");
    }

    diagnostics.result = {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      contentType,
      durationMs: duration,
      body: responseBody,
    };

    console.info("[workflow-test] Result", JSON.stringify(diagnostics.result));

    return Response.json(diagnostics, {
      status: response.ok ? 200 : 500,
    });
  } catch (error) {
    console.error("[workflow-test] Error", error);
    return Response.json(
      {
        ...diagnostics,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
