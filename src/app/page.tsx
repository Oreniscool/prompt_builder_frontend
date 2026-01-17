"use client";

import { useMemo, useState, useEffect } from "react";
import { clsx } from "clsx";
import { Gauge, Play, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Feature = {
  id: string;
  category: string;
  title: string;
  description: string;
  color?: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  intent?: "final" | "workflow";
  features?: Feature[];
};

const initialMessages: ChatMessage[] = [
  {
    id: "intro",
    role: "assistant",
    content:
      "I'm your AI prompt architect. Tell me about the app you're building—audience, platform, features, and any technical constraints. I'll gather requirements and generate a detailed specification for building your Streamlit app.\n\n**Important:** The builder uses **Streamlit 1.28.0**. I'll ensure compatibility by avoiding newer features like `border` parameters.",
  },
];

const steps = ["Gather", "Draft", "Approve", "Build"];

type ModelProvider = "gemini" | "openai" | "anthropic";

const modelConfig = {
  gemini: {
    name: "Google Gemini",
    defaultModel: "gemini-2.0-flash-exp",
    instruction:
      "Enter your Google AI Studio API key. Get one at https://aistudio.google.com/apikey",
    envKey: "GEMINI_API_KEY",
  },
  openai: {
    name: "OpenAI GPT",
    defaultModel: "gpt-4o",
    instruction:
      "Enter your OpenAI API key from https://platform.openai.com/api-keys",
    envKey: "OPENAI_API_KEY",
  },
  anthropic: {
    name: "Anthropic Claude",
    defaultModel: "claude-3-5-sonnet-20241022",
    instruction:
      "Enter your Anthropic API key from https://console.anthropic.com/settings/keys",
    envKey: "ANTHROPIC_API_KEY",
  },
};

const makeId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 10);

const pruneMessages = (items: ChatMessage[], limit = 14): ChatMessage[] => {
  const pinnedIds = new Set(
    items
      .filter(
        (m) =>
          m.id === "intro" || m.intent === "final" || m.intent === "workflow"
      )
      .map((m) => m.id)
  );

  const allowance = Math.max(limit - pinnedIds.size, 0);
  const recent = items.filter((m) => !pinnedIds.has(m.id)).slice(-allowance);

  const allowedIds = new Set<string>([
    ...pinnedIds,
    ...recent.map((m) => m.id),
  ]);
  return items.filter((m) => allowedIds.has(m.id));
};

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [finalPrompt, setFinalPrompt] = useState<string | null>(null);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [savedFeatures, setSavedFeatures] = useState<Feature[]>([]);
  const [approved, setApproved] = useState(false);
  const [projectUrl, setProjectUrl] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modelProvider, setModelProvider] = useState<ModelProvider>("gemini");
  const [apiKey, setApiKey] = useState("");
  const [temperature, setTemperature] = useState(0.7);

  const pushMessages = (next: ChatMessage | ChatMessage[]) => {
    const batch = Array.isArray(next) ? next : [next];
    setMessages((prev) => pruneMessages([...prev, ...batch]));
  };

  // Load saved features from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("savedFeatures");
    if (saved) {
      try {
        setSavedFeatures(JSON.parse(saved));
      } catch (err) {
        console.error("Failed to load saved features:", err);
      }
    }
  }, []);

  const phase = finalPrompt ? "Prompt drafted" : "Collecting";
  const approval = finalPrompt
    ? approved
      ? "Approved"
      : "Pending review"
    : "Not ready";
  const workflowStatus = projectUrl ? "URL ready" : "Pending";
  const workflowReady = useMemo(
    () => Boolean(finalPrompt && approved),
    [finalPrompt, approved]
  );

  const handleSend = async () => {
    if (!draft.trim() || isThinking || isFinalizing) {
      return;
    }

    const content = draft.trim();
    const userMessage: ChatMessage = { id: makeId(), role: "user", content };
    const updatedMessages = pruneMessages([...messages, userMessage]);
    setMessages(updatedMessages);
    setDraft("");
    setFinalPrompt(null);
    setApproved(false);
    setProjectUrl(null);
    setSessionId(null);
    setError(null);
    setIsThinking(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages, mode: "followup" }),
      });

      if (!response.ok) {
        throw new Error("Gemini call failed");
      }

      const data = (await response.json()) as { content?: string };
      const assistantMessage: ChatMessage = {
        id: makeId(),
        role: "assistant",
        content:
          data.content?.trim() ?? "I ran into an issue, can you try again?",
      };
      pushMessages(assistantMessage);
    } catch (err) {
      console.error(err);
      setError("Gemini could not respond. Verify GEMINI_API_KEY and retry.");
    } finally {
      setIsThinking(false);
    }
  };

  const handleFinalize = async () => {
    if (
      isThinking ||
      isFinalizing ||
      messages.every((msg) => msg.role !== "user")
    ) {
      setError("Share at least one requirement before drafting a prompt.");
      return;
    }

    setIsFinalizing(true);
    setError(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, mode: "final" }),
      });

      if (!response.ok) {
        throw new Error("Gemini finalize request failed");
      }

      const data = (await response.json()) as {
        prompt: string;
        summary?: string;
        checklist?: string[];
        features?: Array<{
          category: string;
          title: string;
          description: string;
        }>;
      };

      setFinalPrompt(data.prompt);
      setApproved(false);
      setProjectUrl(null);
      setSessionId(null);

      // Extract and save features
      const extractedFeatures: Feature[] = (data.features || []).map(
        (f, idx) => ({
          id: makeId(),
          category: f.category,
          title: f.title,
          description: f.description,
          color: getCategoryColor(f.category),
        })
      );

      setFeatures(extractedFeatures);

      // Save to local storage
      if (extractedFeatures.length > 0) {
        setSavedFeatures((prev) => {
          const updated = [...prev, ...extractedFeatures];
          localStorage.setItem("savedFeatures", JSON.stringify(updated));
          return updated;
        });
      }

      const checklistBlock = data.checklist?.length
        ? data.checklist.map((item) => `• ${item}`).join("\n")
        : "• Confirm scope";

      const assistantMessage: ChatMessage = {
        id: makeId(),
        role: "assistant",
        intent: "final",
        content: [
          `### Final Prompt`,
          data.prompt,
          "",
          "### Checklist",
          checklistBlock,
        ].join("\n"),
        features: extractedFeatures,
      };

      pushMessages(assistantMessage);
    } catch (err) {
      console.error(err);
      setError(
        "Couldn't finalize the prompt. Ensure Gemini access is configured."
      );
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleApprove = () => {
    if (!finalPrompt) {
      setError("Draft the prompt first.");
      return;
    }
    setApproved(true);
    setError(null);
  };

  const handleSavePrompt = async () => {
    if (!finalPrompt || !approved || isSaving) {
      setError("Approve the prompt before saving.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const requestBody = {
        prompt: finalPrompt,
        features: features,
        conversation: messages,
      };

      const response = await fetch("/api/save-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      console.log("[handleBuild] Response received", {
        status: response.status,
        ok: response.ok,
      });

      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        const reason =
          typeof errorPayload?.error === "string"
            ? errorPayload.error
            : `Request failed with ${response.status}`;
        throw new Error(reason);
      }

      const data = (await response.json()) as {
        url?: string;
        sessionId?: string;
        workflowUrl?: string;
        workflowStatus?: number;
        workflowEcho?: unknown;
        warning?: string;
        deploymentInfo?: {
          spaceName?: string;
          message?: string;
          deploymentStatus?: string;
          buildTime?: string;
          framework?: string;
          success?: boolean;
        };
      };
      console.log("[handleBuild] Parsed response data", data);

      const url = data.url ?? null;
      const currentSession = data.sessionId ?? null;
      setProjectUrl(url);
      setSessionId(currentSession);

      const contentParts: string[] = [];

      if (url) {
        contentParts.push("## ✅ Prompt saved to Google Sheet!");
        contentParts.push(`### [View Your Saved Data →](${url})`);
      } else {
        contentParts.push("## ✅ Prompt saved successfully!");
      }

      const assistantMessage: ChatMessage = {
        id: makeId(),
        role: "assistant",
        intent: "workflow",
        content: contentParts.join("\n\n"),
      };
      pushMessages(assistantMessage);
    } catch (err) {
      console.error(err);
      const message =
        err instanceof Error
          ? err.message
          : "Workflow endpoint was unreachable.";
      setError(`Workflow call failed: ${message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const getCategoryColor = (category: string): string => {
    const colors: Record<string, string> = {
      functional: "bg-purple-500/20 border-purple-500/40 text-purple-100",
      functionality: "bg-indigo-500/20 border-indigo-500/40 text-indigo-100",
      ui: "bg-cyan-500/20 border-cyan-500/40 text-cyan-100",
      data: "bg-green-500/20 border-green-500/40 text-green-100",
      vectorisation: "bg-teal-500/20 border-teal-500/40 text-teal-100",
      report: "bg-pink-500/20 border-pink-500/40 text-pink-100",
      classification: "bg-orange-500/20 border-orange-500/40 text-orange-100",
      user: "bg-blue-500/20 border-blue-500/40 text-blue-100",
    };
    const key = Object.keys(colors).find((k) =>
      category.toLowerCase().includes(k)
    );
    return colors[key || "functional"];
  };

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-12">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="glass-panel panel-strong rounded-3xl p-6">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.35em] text-muted">
            <Sparkles className="h-3.5 w-3.5" />
            AI Prompt Builder
          </div>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <StatPill label="Phase" value={phase} />
            <StatPill label="Approval" value={approval} />
            <StatPill label="Workflow" value={workflowStatus} />
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
          <section className="glass-panel rounded-3xl p-6">
            <h3 className="mb-4 text-xs uppercase tracking-[0.3em] text-muted">
              AI Configuration
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-white/90">
                  Provider
                </label>
                <select
                  value={modelProvider}
                  onChange={(e) =>
                    setModelProvider(e.target.value as ModelProvider)
                  }
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm outline-none transition focus:border-accent"
                >
                  <option value="gemini">{modelConfig.gemini.name}</option>
                  <option value="openai">{modelConfig.openai.name}</option>
                  <option value="anthropic">
                    {modelConfig.anthropic.name}
                  </option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-white/90">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Enter ${modelConfig[modelProvider].name} API key`}
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm outline-none transition focus:border-accent"
                />
                <p className="mt-2 text-xs text-muted">
                  {modelConfig[modelProvider].instruction}
                </p>
              </div>
            </div>
          </section>

          <section className="glass-panel rounded-3xl p-6">
            <h3 className="mb-4 text-xs uppercase tracking-[0.3em] text-muted">
              Generation Parameters
            </h3>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-white/90">
                    Temperature
                  </label>
                  <span className="text-sm font-semibold text-accent">
                    {temperature.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.01"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="mt-3 w-full"
                />
                <div className="mt-2 flex justify-between text-xs text-muted">
                  <span>0 (Focused)</span>
                  <span>2 (Creative)</span>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/80">
                  💡 Quick Guide
                </h4>
                <ul className="space-y-1.5 text-xs text-muted">
                  <li>
                    <strong className="text-white/70">Temperature:</strong>{" "}
                    Controls randomness. Lower = precise, Higher = creative
                  </li>
                  <li>
                    <strong className="text-white/70">For Apps:</strong> Use
                    0.3-0.5 for consistent, production-ready code
                  </li>
                  <li>
                    <strong className="text-white/70">For Ideas:</strong> Use
                    0.7-1.0 for exploratory brainstorming
                  </li>
                  <li>
                    <strong className="text-white/70">API Keys:</strong> Stored
                    in browser only, never sent to our servers
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </div>

        <section className="glass-panel panel-strong flex min-h-[560px] flex-col rounded-3xl">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/5 p-6 text-xs tracking-[0.3em] text-muted">
            {steps.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-white/10 px-3 py-1"
              >
                {chip}
              </span>
            ))}
          </div>
          <div className="scroll-pad flex-1 space-y-4 overflow-y-auto px-6 py-6">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
            {isThinking && (
              <div className="text-xs text-muted">Gemini is thinking...</div>
            )}
          </div>
          <div className="border-t border-white/5 p-5">
            <div className="rounded-3xl border border-white/10 bg-black/25 p-4">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleKeyDown}
                rows={3}
                placeholder="Describe the project, tech stack, goals, tone..."
                className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted"
              />
              <div className="mt-4 space-y-3 text-xs text-muted">
                <div className="flex items-center gap-2">
                  <Gauge className="h-4 w-4" />
                  Gemini 3 Pro favors specifics: target users, channels,
                  constraints, brand voice.
                </div>
                <div className="flex flex-col gap-2 text-muted md:flex-row md:items-center md:justify-between">
                  <span>Shift + Enter for a newline</span>
                  <button
                    onClick={handleSend}
                    disabled={isThinking || isFinalizing}
                    className={clsx(
                      "flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold transition",
                      isThinking || isFinalizing
                        ? "bg-white/20 text-white/70"
                        : "bg-white/90 text-black hover:bg-white"
                    )}
                  >
                    <Play className="h-4 w-4" />
                    Send to Gemini
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
              <button
                onClick={handleFinalize}
                disabled={isFinalizing || isThinking}
                className={clsx(
                  "rounded-2xl px-4 py-3 text-center font-medium transition",
                  isFinalizing || isThinking
                    ? "bg-white/10 text-muted"
                    : "bg-white/20 text-white hover:bg-white/30"
                )}
              >
                {isFinalizing ? "Drafting..." : "Draft Prompt"}
              </button>
              <button
                onClick={handleApprove}
                disabled={!finalPrompt}
                className={clsx(
                  "rounded-2xl px-4 py-3 text-center font-medium transition",
                  finalPrompt
                    ? "bg-white/10 text-white hover:bg-white/20"
                    : "bg-white/5 text-muted"
                )}
              >
                Approve Prompt
              </button>
              <button
                onClick={handleSavePrompt}
                disabled={!finalPrompt || !approved || isSaving}
                className={clsx(
                  "flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-center font-medium transition",
                  finalPrompt && approved && !isSaving
                    ? "bg-blue-400/20 text-blue-100 hover:bg-blue-400/30"
                    : "bg-white/5 text-muted"
                )}
              >
                <Sparkles className="h-4 w-4" />
                {isSaving ? "Saving..." : "Save Prompt"}
              </button>
            </div>
            {error && (
              <p className="mt-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-100">
                {error}
              </p>
            )}
            {projectUrl && (
              <p className="mt-3 rounded-2xl border border-blue-400/40 bg-blue-400/10 px-4 py-3 text-xs text-blue-100">
                Saved to Google Sheet:{" "}
                <a
                  className="underline"
                  href={projectUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  View Sheet
                </a>
              </p>
            )}
          </div>
        </section>

        {(features.length > 0 || savedFeatures.length > 0) && (
          <section className="glass-panel rounded-3xl p-6">
            <h3 className="mb-6 text-xs uppercase tracking-[0.3em] text-muted">
              Extracted Features
            </h3>

            {features.length > 0 && (
              <div className="mb-8">
                <h4 className="mb-4 text-sm font-semibold text-white">
                  Current Session
                </h4>
                <div className="space-y-3">
                  {features.map((feature) => (
                    <FeatureCard key={feature.id} feature={feature} />
                  ))}
                </div>
              </div>
            )}

            {savedFeatures.length > 0 && (
              <div>
                <h4 className="mb-4 text-sm font-semibold text-white">
                  All Saved Features ({savedFeatures.length})
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  {savedFeatures.map((feature) => (
                    <FeatureCard key={feature.id} feature={feature} />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function FeatureCard({ feature }: { feature: Feature }) {
  return (
    <div
      className={clsx(
        "rounded-2xl border p-4 transition hover:scale-105",
        feature.color || "bg-purple-500/20 border-purple-500/40 text-purple-100"
      )}
    >
      <div className="mb-2 flex items-start justify-between">
        <div className="flex-1">
          <h5 className="font-semibold">{feature.title}</h5>
          <p className="text-xs opacity-75">{feature.category}</p>
        </div>
      </div>
      <p className="text-sm opacity-90">{feature.description}</p>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  const intentClass =
    message.intent === "final"
      ? "border-accent/40 bg-accent/10"
      : message.intent === "workflow"
      ? "border-emerald-400/40 bg-emerald-400/10"
      : isUser
      ? "border-white/15 bg-white/5"
      : "border-white/5 bg-black/25";

  return (
    <div
      className={clsx(
        "flex flex-col gap-3 rounded-2xl border px-5 py-4 text-sm",
        intentClass
      )}
    >
      <div className="flex items-center gap-2 text-xs text-muted">
        {isUser ? "You" : "Gemini"}
        <span className="h-1 w-1 rounded-full bg-white/30" />
        {message.intent === "final"
          ? "Final prompt"
          : message.intent === "workflow"
          ? "Workflow"
          : "Conversation"}
      </div>
      <div className="markdown-body">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {message.content}
        </ReactMarkdown>
      </div>
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3">
      <p className="text-[0.65rem] uppercase tracking-[0.3em] text-muted">
        {label}
      </p>
      <p className="text-base font-semibold text-white">{value}</p>
    </div>
  );
}
