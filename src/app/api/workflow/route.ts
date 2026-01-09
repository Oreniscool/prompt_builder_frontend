import { randomUUID } from "crypto";

export const runtime = "nodejs"; // ensure Node runtime so local HTTP to n8n works
export const dynamic = "force-dynamic"; // always compute on-demand

type WorkflowBody = {
  prompt: string;
  conversation: { role: string; content: string }[];
  workflowUrl?: string;
};

const requestTimeoutMs = parseInt(
  process.env.WORKFLOW_TIMEOUT_MS || "300000",
  10
); // 5 minutes default

function isHttpUrl(value?: string | null) {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function resolveTargetUrl(bodyUrl?: string) {
  const candidates = [
    bodyUrl?.trim(),
    process.env.APP_WORKFLOW_URL,
    process.env.N8N_WORKFLOW_URL,
    process.env.NEXT_PUBLIC_WORKFLOW_URL,
  ];
  return candidates.find((candidate) => isHttpUrl(candidate)) ?? null;
}

export async function POST(request: Request) {
  const sessionId = randomUUID();
  let timeoutId: NodeJS.Timeout | undefined;
  const startedAt = Date.now();

  try {
    const { prompt, conversation, workflowUrl }: WorkflowBody =
      await request.json();

    if (!prompt) {
      return Response.json(
        { error: "prompt is required", sessionId },
        { status: 400 }
      );
    }

    const targetUrl = resolveTargetUrl(workflowUrl);
    if (!targetUrl) {
      return Response.json(
        {
          error:
            "No workflow URL provided. Add one in the request body or set APP_WORKFLOW_URL/N8N_WORKFLOW_URL.",
          sessionId,
        },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    timeoutId = setTimeout(() => {
      controller.abort();
    }, requestTimeoutMs);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const token = process.env.APP_WORKFLOW_TOKEN;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    console.info(
      "[workflow-route] Dispatching",
      JSON.stringify({
        targetUrl,
        sessionId,
        promptBytes: prompt.length,
        timeoutMs: requestTimeoutMs,
      })
    );
    console.info(
      "[workflow-route] Waiting for n8n response (timeout: " +
        requestTimeoutMs / 1000 +
        "s)..."
    );

    const response = await fetch(targetUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ sessionId, prompt, conversation }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      let errorPayload: Record<string, unknown> = {};
      try {
        errorPayload = await response.json();
      } catch {
        try {
          const text = await response.text();
          if (text.trim()) {
            errorPayload = { error: text };
          }
        } catch {
          // ignore
        }
      }

      const reason =
        typeof errorPayload?.error === "string" && errorPayload.error.trim()
          ? errorPayload.error
          : `Workflow responded with ${response.status}`;
      console.error(
        "[workflow-route] Upstream error",
        JSON.stringify({ targetUrl, status: response.status, error: reason })
      );
      return Response.json(
        { error: reason, sessionId, workflowStatus: response.status },
        { status: response.status }
      );
    }

    const rawData = await response.json().catch(async () => {
      const text = await response.text().catch(() => "");
      return text ? { raw: text } : {};
    });

    // n8n may return an array with a single object - unwrap it
    const data =
      Array.isArray(rawData) && rawData.length > 0 ? rawData[0] : rawData;

    // Extract URL from n8n response (spaceUrl, appUrl, etc.)
    const url =
      data.spaceUrl ??
      data.appUrl ??
      data.url ??
      data.result ??
      data.data?.url ??
      data.projectUrl ??
      null;

    // Extract additional n8n deployment info
    const deploymentInfo = {
      spaceName: data.spaceName,
      message: data.message,
      deploymentStatus: data.deploymentStatus,
      buildTime: data.buildTime,
      framework: data.framework,
      success: data.success,
    };

    // Detect if this is a test webhook that just acknowledged receipt
    const isTestWebhook = targetUrl.includes("/webhook-test/");
    const isAckOnly =
      !url &&
      (data.message?.toLowerCase().includes("received") ||
        data.status === "received" ||
        Object.keys(data).length === 0);

    const payload = {
      url,
      sessionId,
      workflowStatus: response.status,
      workflowDurationMs: Date.now() - startedAt,
      workflowEcho: rawData,
      workflowUrl: targetUrl,
      deploymentInfo,
      warning: isTestWebhook
        ? "Using webhook-test URL. Switch to production webhook for synchronous responses."
        : isAckOnly
        ? "n8n acknowledged the request but did not return a URL. Ensure your workflow uses 'Respond to Webhook' node."
        : undefined,
    } as const;

    console.info("[workflow-route] Success", JSON.stringify(payload));
    return Response.json(payload);
  } catch (error) {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    console.error(
      "[workflow-route] Exception",
      JSON.stringify({ error: String(error) })
    );
    const message =
      error instanceof Error
        ? error.name === "AbortError"
          ? `Workflow request timed out after ${
              requestTimeoutMs / 1000
            }s. The n8n workflow may still be running. Check n8n executions or increase WORKFLOW_TIMEOUT_MS env var.`
          : error.message
        : "Unknown error";
    return Response.json(
      {
        error: message,
        sessionId,
        workflowDurationMs: Date.now() - startedAt,
        timeoutMs: requestTimeoutMs,
      },
      { status: 500 }
    );
  }
}
