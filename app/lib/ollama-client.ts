const LOCAL_OLLAMA_BRIDGE_URL =
  "http://127.0.0.1:3002/api/ollama";

type LoopbackRequestInit = RequestInit & {
  targetAddressSpace?: "loopback";
};

function isLoopbackHostname(hostname: string) {
  const normalized = hostname.toLocaleLowerCase("en-US");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "[::1]" ||
    normalized === "::1"
  );
}

export function resolveOllamaApiUrl(
  hostname =
    typeof window === "undefined" ? "localhost" : window.location.hostname,
) {
  return isLoopbackHostname(hostname)
    ? "/api/ollama"
    : LOCAL_OLLAMA_BRIDGE_URL;
}

export async function fetchOllama(init: RequestInit = {}) {
  const url = resolveOllamaApiUrl();
  const usesLocalBridge = url === LOCAL_OLLAMA_BRIDGE_URL;
  const requestInit: LoopbackRequestInit = usesLocalBridge
    ? {
        ...init,
        credentials: "omit",
        mode: "cors",
        targetAddressSpace: "loopback",
      }
    : init;

  try {
    return await fetch(url, requestInit);
  } catch (error) {
    if (!usesLocalBridge || init.signal?.aborted) throw error;
    throw new Error(
      "Local Ollama bridge is unavailable. Keep CheapGPT running at localhost:3002, allow local network access, then refresh.",
      { cause: error },
    );
  }
}
