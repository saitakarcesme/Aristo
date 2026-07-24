import { ReasoningStreamFilter } from "../../lib/reasoning-filter.ts";

const OLLAMA_BACKENDS = [
  {
    id: "local",
    label: "Local Ollama",
    url: "http://127.0.0.1:11434",
  },
] as const;

const TRUSTED_REMOTE_ORIGINS = new Set([
  "https://cheaplcl-rho.vercel.app",
]);

type Backend = (typeof OLLAMA_BACKENDS)[number];

type OllamaModelPayload = {
  name?: string;
  model?: string;
  modified_at?: string;
  size?: number;
  digest?: string;
  details?: {
    format?: string;
    family?: string;
    families?: string[];
    parameter_size?: string;
    quantization_level?: string;
  };
};

type ChatRequest = {
  model?: string;
  backendId?: string;
  context?: string;
  messages?: Array<{
    role?: string;
    content?: string;
  }>;
};

type OllamaChatFrame = {
  model?: string;
  message?: {
    role?: string;
    content?: string;
    thinking?: string;
  };
  done?: boolean;
  error?: string;
  prompt_eval_count?: number;
  eval_count?: number;
  total_duration?: number;
};

function backendById(id: string) {
  return OLLAMA_BACKENDS.find((backend) => backend.id === id);
}

function isLoopbackHostname(hostname: string) {
  const normalized = hostname.toLocaleLowerCase("en-US");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "[::1]" ||
    normalized === "::1"
  );
}

function securityError(error: string, status: 403 | 415) {
  return Response.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

type LocalRequestAccess = {
  corsOrigin: string | null;
  rejected: Response | null;
};

function responseWithCors(response: Response, origin: string | null) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  headers.set("Access-Control-Allow-Private-Network", "true");
  headers.set("Access-Control-Max-Age", "600");
  headers.append("Vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function validateLocalRequest(request: Request) {
  let requestUrl: URL;
  try {
    requestUrl = new URL(request.url);
  } catch {
    return {
      corsOrigin: null,
      rejected: securityError(
        "Only local CheapLCL requests are allowed.",
        403,
      ),
    } satisfies LocalRequestAccess;
  }
  if (
    (requestUrl.protocol !== "http:" && requestUrl.protocol !== "https:") ||
    !isLoopbackHostname(requestUrl.hostname)
  ) {
    return {
      corsOrigin: null,
      rejected: securityError(
        "Only local CheapLCL requests are allowed.",
        403,
      ),
    } satisfies LocalRequestAccess;
  }

  const host = request.headers.get("host")?.trim();
  if (host) {
    try {
      const hostUrl = new URL(`${requestUrl.protocol}//${host}`);
      if (
        !isLoopbackHostname(hostUrl.hostname) ||
        hostUrl.host !== requestUrl.host
      ) {
        return {
          corsOrigin: null,
          rejected: securityError(
            "Request host did not match CheapLCL.",
            403,
          ),
        } satisfies LocalRequestAccess;
      }
    } catch {
      return {
        corsOrigin: null,
        rejected: securityError(
          "Request host did not match CheapLCL.",
          403,
        ),
      } satisfies LocalRequestAccess;
    }
  }

  const fetchSite = request.headers
    .get("sec-fetch-site")
    ?.trim()
    .toLocaleLowerCase("en-US");
  const origin = request.headers.get("origin")?.trim();
  if (origin) {
    try {
      const normalizedOrigin = new URL(origin).origin;
      if (normalizedOrigin === requestUrl.origin) {
        if (
          fetchSite &&
          fetchSite !== "same-origin" &&
          fetchSite !== "none"
        ) {
          return {
            corsOrigin: null,
            rejected: securityError(
              "Cross-site Ollama requests are not allowed.",
              403,
            ),
          } satisfies LocalRequestAccess;
        }
        return {
          corsOrigin: null,
          rejected: null,
        } satisfies LocalRequestAccess;
      }
      if (TRUSTED_REMOTE_ORIGINS.has(normalizedOrigin)) {
        return {
          corsOrigin: normalizedOrigin,
          rejected: null,
        } satisfies LocalRequestAccess;
      }
      return {
        corsOrigin: null,
        rejected: securityError(
          "Request origin did not match CheapLCL.",
          403,
        ),
      } satisfies LocalRequestAccess;
    } catch {
      return {
        corsOrigin: null,
        rejected: securityError(
          "Request origin did not match CheapLCL.",
          403,
        ),
      } satisfies LocalRequestAccess;
    }
  }

  if (
    fetchSite &&
    fetchSite !== "same-origin" &&
    fetchSite !== "none"
  ) {
    return {
      corsOrigin: null,
      rejected: securityError(
        "Cross-site Ollama requests are not allowed.",
        403,
      ),
    } satisfies LocalRequestAccess;
  }

  return {
    corsOrigin: null,
    rejected: null,
  } satisfies LocalRequestAccess;
}

function abortSignal(signal: AbortSignal, timeoutMs: number) {
  return AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
}

async function errorMessage(response: Response) {
  const fallback = `Ollama returned HTTP ${response.status}.`;
  try {
    const text = (await response.text()).trim();
    if (!text) return fallback;
    try {
      const parsed = JSON.parse(text) as { error?: unknown };
      return typeof parsed.error === "string" ? parsed.error : fallback;
    } catch {
      return text.slice(0, 500);
    }
  } catch {
    return fallback;
  }
}

async function loadBackendModels(backend: Backend, signal: AbortSignal) {
  const startedAt = Date.now();
  const response = await fetch(`${backend.url}/api/tags`, {
    cache: "no-store",
    signal: abortSignal(signal, 3_000),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  const body = (await response.json()) as { models?: OllamaModelPayload[] };
  return {
    latencyMs: Date.now() - startedAt,
    models: Array.isArray(body.models) ? body.models : [],
  };
}

export async function GET(request: Request) {
  const access = validateLocalRequest(request);
  if (access.rejected) return access.rejected;

  const results = await Promise.allSettled(
    OLLAMA_BACKENDS.map((backend) =>
      loadBackendModels(backend, request.signal),
    ),
  );

  const seen = new Set<string>();
  const models = results.flatMap((result, index) => {
    if (result.status !== "fulfilled") return [];
    const backend = OLLAMA_BACKENDS[index];
    return result.value.models.flatMap((model) => {
      const name = model.name ?? model.model ?? "";
      if (!name || seen.has(name)) return [];
      seen.add(name);
      return [
        {
          id: `${backend.id}:${name}`,
          name,
          model: model.model ?? name,
          modifiedAt: model.modified_at,
          size: model.size,
          digest: model.digest,
          details: model.details,
          backendId: backend.id,
          backendLabel: backend.label,
        },
      ];
    });
  });

  models.sort((a, b) => a.name.localeCompare(b.name));

  const backends = results.map((result, index) => {
    const backend = OLLAMA_BACKENDS[index];
    if (result.status === "fulfilled") {
      return {
        id: backend.id,
        label: backend.label,
        connected: true,
        latencyMs: result.value.latencyMs,
        modelCount: result.value.models.length,
      };
    }
    return {
      id: backend.id,
      label: backend.label,
      connected: false,
      latencyMs: null,
      modelCount: 0,
      error:
        result.reason instanceof Error
          ? result.reason.message
          : "Ollama could not be reached.",
    };
  });

  return responseWithCors(
    Response.json({
      connected: backends.some((backend) => backend.connected),
      models,
      backends,
    }),
    access.corsOrigin,
  );
}

function safeMessages(value: ChatRequest["messages"]) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((message) => {
    if (
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string"
    ) {
      return [];
    }
    return [
      {
        role: message.role,
        content: message.content.slice(0, 160_000),
      },
    ];
  });
}

function encodedFrame(value: unknown) {
  return new TextEncoder().encode(`${JSON.stringify(value)}\n`);
}

export async function POST(request: Request) {
  const access = validateLocalRequest(request);
  if (access.rejected) return access.rejected;
  const finish = (response: Response) =>
    responseWithCors(response, access.corsOrigin);

  const contentType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLocaleLowerCase("en-US");
  if (contentType !== "application/json") {
    return finish(
      securityError("Content-Type must be application/json.", 415),
    );
  }

  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return finish(
      Response.json({ error: "Invalid JSON request." }, { status: 400 }),
    );
  }

  const model = body.model?.trim() ?? "";
  const backend = backendById(body.backendId?.trim() ?? "");
  const messages = safeMessages(body.messages);
  const context =
    typeof body.context === "string" ? body.context.trim().slice(0, 500_000) : "";
  if (!model || !backend || !messages.length) {
    return finish(
      Response.json(
        { error: "A valid local model and at least one message are required." },
        { status: 400 },
      ),
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${backend.url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: true,
        think: false,
        keep_alive: "30m",
        messages: [
          {
            role: "system",
            content:
              "You are CheapLCL, a capable local assistant. Answer directly and clearly. Never reveal hidden chain-of-thought, private reasoning, scratch work, or internal analysis.",
          },
          ...(context ? [{ role: "system", content: context }] : []),
          ...messages,
        ],
        options: {
          temperature: 0.7,
          num_gpu: -1,
        },
      }),
      signal: request.signal,
    });
  } catch (error) {
    return finish(
      Response.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "The local Ollama service could not be reached.",
        },
        { status: 503 },
      ),
    );
  }

  if (!upstream.ok || !upstream.body) {
    return finish(
      Response.json(
        { error: await errorMessage(upstream) },
        { status: 502 },
      ),
    );
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();
      const filter = new ReasoningStreamFilter();
      let buffer = "";
      let finished = false;

      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        let frame: OllamaChatFrame;
        try {
          frame = JSON.parse(trimmed) as OllamaChatFrame;
        } catch {
          return;
        }

        if (frame.error) {
          controller.enqueue(encodedFrame({ type: "error", error: frame.error }));
          finished = true;
          return;
        }

        const visible = filter.push(frame.message?.content ?? "");
        if (visible) {
          controller.enqueue(
            encodedFrame({ type: "content", content: visible }),
          );
        }

        if (frame.done) {
          const tail = filter.flush();
          if (tail) {
            controller.enqueue(
              encodedFrame({ type: "content", content: tail }),
            );
          }
          controller.enqueue(
            encodedFrame({
              type: "done",
              done: true,
              model: frame.model ?? model,
              promptTokens: frame.prompt_eval_count ?? 0,
              outputTokens: frame.eval_count ?? 0,
              totalDuration: frame.total_duration ?? 0,
            }),
          );
          finished = true;
        }
      };

      try {
        while (!finished) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";
          for (const line of lines) processLine(line);
        }
        buffer += decoder.decode();
        if (buffer.trim()) processLine(buffer);
        if (!finished) {
          const tail = filter.flush();
          if (tail) {
            controller.enqueue(
              encodedFrame({ type: "content", content: tail }),
            );
          }
          controller.enqueue(
            encodedFrame({
              type: "error",
              error: "The local model stopped before completing its response.",
            }),
          );
        }
        controller.close();
      } catch (error) {
        if (!request.signal.aborted) {
          controller.enqueue(
            encodedFrame({
              type: "error",
              error:
                error instanceof Error
                  ? error.message
                  : "The local response stream failed.",
            }),
          );
        }
        controller.close();
      } finally {
        reader.releaseLock();
      }
    },
    cancel() {
      upstream.body?.cancel().catch(() => undefined);
    },
  });

  return finish(
    new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }),
  );
}

export function OPTIONS(request: Request) {
  const access = validateLocalRequest(request);
  if (access.rejected) return access.rejected;
  return responseWithCors(
    new Response(null, {
      status: 204,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }),
    access.corsOrigin,
  );
}
