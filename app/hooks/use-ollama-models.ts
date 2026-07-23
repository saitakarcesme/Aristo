"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchOllama } from "../lib/ollama-client.ts";
import type { ModelsResponse, OllamaModel } from "../lib/types";

function isModel(value: unknown): value is OllamaModel {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<OllamaModel>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.model === "string" &&
    typeof candidate.backendId === "string"
  );
}

export function isAuthoritativeModelCatalog(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ModelsResponse>;
  return (
    candidate.connected === true &&
    Array.isArray(candidate.models) &&
    Array.isArray(candidate.backends) &&
    candidate.backends.length > 0 &&
    candidate.backends.every(
      (backend) =>
        Boolean(backend) &&
        typeof backend === "object" &&
        backend.connected === true,
    )
  );
}

export function useOllamaModels() {
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authoritative, setAuthoritative] = useState(false);
  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => {
    setLoading(true);
    setError("");
    setAuthoritative(false);
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchOllama({
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as Partial<ModelsResponse> & {
          error?: string;
        };
        if (!response.ok) {
          throw new Error(data.error || "Ollama could not be reached.");
        }
        const nextModels = Array.isArray(data.models)
          ? data.models.filter(isModel)
          : [];
        setModels(nextModels);
        setConnected(Boolean(data.connected));
        setAuthoritative(isAuthoritativeModelCatalog(data));
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setModels([]);
        setConnected(false);
        setAuthoritative(false);
        setError(
          reason instanceof Error
            ? reason.message
            : "Ollama could not be reached.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [revision]);

  return { models, connected, loading, error, authoritative, refresh };
}
