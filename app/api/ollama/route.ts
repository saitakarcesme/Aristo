const OLLAMA_BACKENDS = {
  wsl: {
    id: "wsl",
    label: "WSL",
    url: "http://127.0.0.1:11434",
  },
  windows: {
    id: "windows",
    label: "Windows",
    url: "http://[::1]:11434",
  },
} as const;

type BackendId = keyof typeof OLLAMA_BACKENDS;
type OllamaBackend = (typeof OLLAMA_BACKENDS)[BackendId];

type ResearchRequest = {
  topic?: string;
  model?: string;
  backendId?: string;
  duration?: string;
  output?: string;
  attachments?: Array<{ name: string; content?: string }>;
  previousDraft?: string;
  passNumber?: number;
};

type OllamaModel = {
  name: string;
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

type GpuDiagnostics = {
  checked: boolean;
  loaded: boolean | null;
  percent: number | null;
  fullyLoaded: boolean | null;
  backendLabel: string;
  sizeBytes?: number;
  vramBytes?: number;
  error?: string;
};

class OllamaHttpError extends Error {
  constructor(
    message: string,
    readonly upstreamStatus: number,
  ) {
    super(message);
    this.name = "OllamaHttpError";
  }
}

// Both local Ollama daemons ultimately share the same physical GPU. Keeping one
// module-level queue prevents concurrent research calls from forcing partial
// offload or repeatedly evicting each other's model from VRAM.
let gpuQueueTail: Promise<void> = Promise.resolve();

function isBackendId(value: string): value is BackendId {
  return Object.prototype.hasOwnProperty.call(OLLAMA_BACKENDS, value);
}

function signalWithTimeout(signal: AbortSignal, timeoutMs: number) {
  return AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
}

function abortException() {
  return new DOMException("The request was aborted.", "AbortError");
}

function waitForTurn(turn: Promise<void>, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(abortException());
      return;
    }

    const onAbort = () => {
      reject(abortException());
    };

    signal.addEventListener("abort", onAbort, { once: true });
    turn.then(
      () => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

async function withGpuSlot<T>(
  signal: AbortSignal,
  task: (queueWaitMs: number) => Promise<T>,
) {
  const queuedAt = Date.now();
  const previousTurn = gpuQueueTail.catch(() => undefined);
  let releaseSlot = () => {};
  const slot = new Promise<void>((resolve) => {
    releaseSlot = resolve;
  });

  gpuQueueTail = previousTurn.then(() => slot);

  try {
    await waitForTurn(previousTurn, signal);
    if (signal.aborted) {
      throw abortException();
    }
    return await task(Date.now() - queuedAt);
  } finally {
    releaseSlot();
  }
}

async function readOllamaError(response: Response) {
  const fallback = `Ollama returned ${response.status}.`;
  try {
    const text = (await response.text()).trim();
    if (!text) return fallback;
    try {
      const json = JSON.parse(text) as { error?: unknown };
      return typeof json.error === "string" ? json.error : fallback;
    } catch {
      return text.slice(0, 1_000);
    }
  } catch {
    return fallback;
  }
}

async function fetchBackendModels(
  backend: OllamaBackend,
  signal: AbortSignal,
) {
  const startedAt = Date.now();
  const response = await fetch(`${backend.url}/api/tags`, {
    cache: "no-store",
    signal: signalWithTimeout(signal, 3_000),
  });

  if (!response.ok) {
    throw new OllamaHttpError(
      await readOllamaError(response),
      response.status,
    );
  }

  const data = (await response.json()) as { models?: OllamaModel[] };
  return {
    latencyMs: Date.now() - startedAt,
    models: Array.isArray(data.models) ? data.models : [],
  };
}

async function probeGpu(
  backend: OllamaBackend,
  model: string,
  signal: AbortSignal,
): Promise<GpuDiagnostics> {
  try {
    const response = await fetch(`${backend.url}/api/ps`, {
      cache: "no-store",
      signal: signalWithTimeout(signal, 3_000),
    });

    if (!response.ok) {
      return {
        checked: false,
        loaded: null,
        percent: null,
        fullyLoaded: null,
        backendLabel: backend.label,
        error: await readOllamaError(response),
      };
    }

    const data = (await response.json()) as {
      models?: Array<{
        name?: string;
        model?: string;
        size?: number;
        size_vram?: number;
      }>;
    };
    const loadedModel = (data.models ?? []).find(
      (candidate) => candidate.name === model || candidate.model === model,
    );

    if (!loadedModel) {
      return {
        checked: true,
        loaded: false,
        percent: null,
        fullyLoaded: null,
        backendLabel: backend.label,
      };
    }

    const sizeBytes =
      typeof loadedModel.size === "number" ? loadedModel.size : null;
    const sizeVramBytes =
      typeof loadedModel.size_vram === "number"
        ? loadedModel.size_vram
        : null;
    const rawPercent =
      sizeBytes && sizeVramBytes !== null
        ? (sizeVramBytes / sizeBytes) * 100
        : null;
    const percent =
      rawPercent === null
        ? null
        : Math.round(Math.min(100, Math.max(0, rawPercent)) * 10) / 10;

    return {
      checked: true,
      loaded: true,
      percent,
      fullyLoaded: rawPercent === null ? null : rawPercent >= 99,
      backendLabel: backend.label,
      ...(sizeBytes === null ? {} : { sizeBytes }),
      ...(sizeVramBytes === null ? {} : { vramBytes: sizeVramBytes }),
    };
  } catch (error) {
    if (signal.aborted) throw error;
    return {
      checked: false,
      loaded: null,
      percent: null,
      fullyLoaded: null,
      backendLabel: backend.label,
      error:
        error instanceof Error
          ? error.message
          : "GPU residency could not be checked.",
    };
  }
}

export async function GET(request: Request) {
  const backends = Object.values(OLLAMA_BACKENDS);
  const results = await Promise.allSettled(
    backends.map((backend) => fetchBackendModels(backend, request.signal)),
  );

  const health = results.map((result, index) => {
    const backend = backends[index];
    if (result.status === "fulfilled") {
      return {
        id: backend.id,
        label: backend.label,
        connected: true,
        modelCount: result.value.models.length,
        latencyMs: result.value.latencyMs,
      };
    }

    return {
      id: backend.id,
      label: backend.label,
      connected: false,
      modelCount: 0,
      latencyMs: null,
      error:
        result.reason instanceof Error
          ? result.reason.message
          : "Ollama could not be reached.",
    };
  });

  const models = results.flatMap((result, index) => {
    if (result.status !== "fulfilled") return [];
    const backend = backends[index];
    return result.value.models.map((model) => ({
      ...model,
      id: `${backend.id}:${model.name}`,
      backendId: backend.id,
      backendLabel: backend.label,
    }));
  });

  models.sort(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      a.backendLabel.localeCompare(b.backendLabel),
  );

  return Response.json({
    connected: health.some((backend) => backend.connected),
    models,
    backends: health,
  });
}

export async function POST(request: Request) {
  let body: ResearchRequest;
  try {
    body = (await request.json()) as ResearchRequest;
  } catch {
    return Response.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const topic = body.topic?.trim();
  const model = body.model?.trim();
  const backendId = body.backendId?.trim() ?? "";

  if (!topic || !model) {
    return Response.json(
      { error: "A research topic and local model are required." },
      { status: 400 },
    );
  }

  if (!isBackendId(backendId)) {
    return Response.json(
      {
        error: "A valid local Ollama backend is required.",
        allowedBackendIds: Object.keys(OLLAMA_BACKENDS),
      },
      { status: 400 },
    );
  }

  const backend = OLLAMA_BACKENDS[backendId];
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  const attachmentContext = attachments
    .filter((file) => file.content)
    .map((file) => `\n--- Attached source: ${file.name} ---\n${file.content}`)
    .join("\n")
    .slice(0, 120_000);

  const previousDraft = body.previousDraft?.trim().slice(0, 100_000) ?? "";
  const passNumber = Math.max(1, Number(body.passNumber) || 1);
  const systemPrompt = `You are Aristo, a rigorous local-first research editor. This is pass ${passNumber} of a ${body.duration ?? "Instant"} research session. Produce a substantial, decision-ready brief; do not reveal hidden chain-of-thought or narrate private reasoning.

Evidence rules:
- You have no live web access. Never claim that you browsed, searched, opened, or verified a web source.
- Never invent citations, URLs, authors, dates, quotations, measurements, or benchmark results.
- Never use vague source-sounding claims such as "studies show" or "research proves" unless an attached source is named directly.
- When no attached source supports a number, do not output percentages, measured deltas, benchmark scores, paper counts, or quantitative comparison tables. Describe the verification method and evidence gap instead.
- Do not invent illustrative statistics or placeholder citations, even when labelled hypothetical.
- Treat attached files as primary supplied evidence and identify them by filename when they support a claim.
- Distinguish supplied evidence, broadly established background knowledge, reasoned synthesis, and claims that still require current source verification.
- State uncertainty and confidence precisely. Prefer an explicit verification gap to a confident unsupported statement.
- On later passes, challenge weak claims, resolve contradictions where the evidence permits, remove repetition, and preserve the strongest supported material.

Write clean Markdown without an enclosing code fence. Use descriptive headings and readable paragraphs. Include: Executive brief, Research scope and method, Key findings, Evidence assessment, Competing explanations or limitations, Open questions, and Recommended next steps. Use real Markdown tables only when comparison materially improves clarity. Optimize the structure for a polished ${body.output ?? "Markdown"} export.`;

  try {
    const result = await withGpuSlot(request.signal, async (queueWaitMs) => {
      const evidenceMode = attachments.some((file) => file.content)
        ? "EVIDENCE MODE: Use only the attached files for document-specific factual claims and cite each supporting filename."
        : "EVIDENCE MODE: NO SOURCES ARE ATTACHED. Write exactly 'No source evidence was supplied' in the evidence assessment. Do not imply supplied evidence, and do not name papers, authors, years, URLs, measured results, percentages, benchmark scores, or study counts as findings. Provide a conceptual synthesis plus a concrete verification plan instead.";
      const response = await fetch(`${backend.url}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          keep_alive: "30m",
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `${evidenceMode}\n\nResearch topic: ${topic}${attachmentContext}${
                previousDraft
                  ? `\n\n--- Current draft to improve ---\n${previousDraft}`
                  : ""
              }`,
            },
          ],
          options: {
            temperature: 0.2,
            num_gpu: -1,
          },
        }),
        signal: request.signal,
      });

      if (!response.ok) {
        throw new OllamaHttpError(
          await readOllamaError(response),
          response.status,
        );
      }

      const data = (await response.json()) as {
        message?: { content?: string };
        prompt_eval_count?: number;
        eval_count?: number;
        total_duration?: number;
        load_duration?: number;
        prompt_eval_duration?: number;
        eval_duration?: number;
      };
      const gpu = await probeGpu(backend, model, request.signal);

      return {
        content: data.message?.content ?? "",
        promptTokens: data.prompt_eval_count ?? 0,
        outputTokens: data.eval_count ?? 0,
        totalDuration: data.total_duration ?? 0,
        loadDuration: data.load_duration ?? 0,
        promptEvalDuration: data.prompt_eval_duration ?? 0,
        evalDuration: data.eval_duration ?? 0,
        queueWaitMs,
        model,
        backendId: backend.id,
        backendLabel: backend.label,
        gpu,
      };
    });

    return Response.json(result);
  } catch (error) {
    if (request.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      return Response.json({ error: "Research stopped." }, { status: 499 });
    }

    if (error instanceof OllamaHttpError) {
      return Response.json(
        {
          error: error.message,
          backendId: backend.id,
          upstreamStatus: error.upstreamStatus,
        },
        { status: 502 },
      );
    }

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The local model could not be reached.",
        backendId: backend.id,
      },
      { status: 503 },
    );
  }
}
