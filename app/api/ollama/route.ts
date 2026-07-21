const OLLAMA_URL = "http://127.0.0.1:11434";

type ResearchRequest = {
  topic?: string;
  model?: string;
  duration?: string;
  output?: string;
  attachments?: Array<{ name: string; content?: string }>;
  previousDraft?: string;
  passNumber?: number;
};

export async function GET() {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });

    if (!response.ok) {
      throw new Error(`Ollama returned ${response.status}`);
    }

    const data = (await response.json()) as {
      models?: Array<{
        name: string;
        size?: number;
        details?: {
          parameter_size?: string;
          quantization_level?: string;
        };
      }>;
    };

    return Response.json({ connected: true, models: data.models ?? [] });
  } catch {
    return Response.json({ connected: false, models: [] });
  }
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

  if (!topic || !model) {
    return Response.json(
      { error: "A research topic and local model are required." },
      { status: 400 },
    );
  }

  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  const attachmentContext = attachments
    .filter((file) => file.content)
    .map((file) => `\n--- ${file.name} ---\n${file.content}`)
    .join("\n")
    .slice(0, 120_000);

  const previousDraft = body.previousDraft?.trim().slice(0, 100_000) ?? "";
  const passNumber = Math.max(1, Number(body.passNumber) || 1);
  const systemPrompt = `You are Aristo, a rigorous local-first research assistant running pass ${passNumber} of a ${body.duration ?? "Instant"} research session. Create or improve a polished research brief without revealing private chain-of-thought. You do not have live web access, so never invent citations or imply that you browsed the internet. Clearly separate established knowledge, reasoned synthesis, uncertainties, and claims that require fresh source verification. Use clean Markdown with these sections: Executive brief, Key findings, Competing perspectives, Evidence and confidence, Open questions, and Recommended next steps. On later passes, challenge weak claims, remove repetition, improve structure, and preserve stronger material from the prior draft. Make the result useful for export as ${body.output ?? "Markdown"}.`;

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Research topic: ${topic}${attachmentContext}${
              previousDraft
                ? `\n\n--- Current draft to improve ---\n${previousDraft}`
                : ""
            }`,
          },
        ],
        options: {
          temperature: 0.35,
        },
      }),
      signal: request.signal,
    });

    if (!response.ok) {
      const detail = await response.text();
      return Response.json(
        { error: detail || `Ollama returned ${response.status}.` },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
      total_duration?: number;
    };

    return Response.json({
      content: data.message?.content ?? "",
      promptTokens: data.prompt_eval_count ?? 0,
      outputTokens: data.eval_count ?? 0,
      totalDuration: data.total_duration ?? 0,
    });
  } catch (error) {
    if (request.signal.aborted) {
      return Response.json({ error: "Research stopped." }, { status: 499 });
    }

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The local model could not be reached.",
      },
      { status: 503 },
    );
  }
}
