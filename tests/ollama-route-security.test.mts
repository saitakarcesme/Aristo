import assert from "node:assert/strict";
import test from "node:test";
import { GET, OPTIONS, POST } from "../app/api/ollama/route.ts";

const trustedOrigin = "https://cheaplcl-rho.vercel.app";

const chatBody = JSON.stringify({
  model: "qwen:test",
  backendId: "local",
  messages: [{ role: "user", content: "Hello" }],
});

function postRequest(
  url = "http://localhost:3002/api/ollama",
  headers: Record<string, string> = {},
) {
  return new Request(url, {
    method: "POST",
    headers,
    body: chatBody,
  });
}

test("rejects non-local, cross-site, and non-JSON Ollama mutations", async () => {
  const nonLocal = await POST(
    postRequest("https://cheaplcl.example/api/ollama", {
      "content-type": "application/json",
    }),
  );
  assert.equal(nonLocal.status, 403);

  const crossSite = await POST(
    postRequest(undefined, {
      "content-type": "application/json",
      origin: "https://attacker.invalid",
      "sec-fetch-site": "cross-site",
    }),
  );
  assert.equal(crossSite.status, 403);

  const wrongOrigin = await POST(
    postRequest(undefined, {
      "content-type": "application/json",
      origin: "http://127.0.0.1:3002",
      "sec-fetch-site": "same-origin",
    }),
  );
  assert.equal(wrongOrigin.status, 403);

  const plainText = await POST(
    postRequest(undefined, {
      "content-type": "text/plain",
    }),
  );
  assert.equal(plainText.status, 415);
});

test("allows local discovery and same-origin or curl-style JSON requests", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/api/tags")) {
      return Response.json({
        models: [{ name: "qwen:test", model: "qwen:test" }],
      });
    }
    return new Response(
      `${JSON.stringify({
        model: "qwen:test",
        message: { role: "assistant", content: "Hello" },
        done: true,
      })}\n`,
      { status: 200 },
    );
  };

  try {
    const discovery = await GET(
      new Request("http://127.0.0.1:3002/api/ollama"),
    );
    assert.equal(discovery.status, 200);
    const catalog = (await discovery.json()) as {
      connected?: boolean;
      models?: Array<{ name?: string }>;
    };
    assert.equal(catalog.connected, true);
    assert.equal(catalog.models?.[0]?.name, "qwen:test");

    const sameOrigin = await POST(
      postRequest(undefined, {
        "content-type": "application/json; charset=utf-8",
        origin: "http://localhost:3002",
        "sec-fetch-site": "same-origin",
      }),
    );
    assert.equal(sameOrigin.status, 200);
    assert.match(await sameOrigin.text(), /"type":"done"/);

    const curlStyle = await POST(
      postRequest("http://127.0.0.1:3002/api/ollama", {
        "content-type": "application/json",
      }),
    );
    assert.equal(curlStyle.status, 200);
    assert.match(await curlStyle.text(), /"type":"content"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects cross-site model discovery without affecting local GET", async () => {
  const response = await GET(
    new Request("http://localhost:3002/api/ollama", {
      headers: { "sec-fetch-site": "cross-site" },
    }),
  );
  assert.equal(response.status, 403);
});

test("allows only the canonical production origin to reach the local bridge", async () => {
  const preflight = OPTIONS(
    new Request("http://127.0.0.1:3002/api/ollama", {
      method: "OPTIONS",
      headers: {
        origin: trustedOrigin,
        "sec-fetch-site": "cross-site",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
        "access-control-request-private-network": "true",
      },
    }),
  );
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers.get("access-control-allow-origin"),
    trustedOrigin,
  );
  assert.equal(
    preflight.headers.get("access-control-allow-private-network"),
    "true",
  );
  assert.match(
    preflight.headers.get("access-control-allow-methods") ?? "",
    /POST/,
  );
  assert.notEqual(
    preflight.headers.get("access-control-allow-origin"),
    "*",
  );

  const rejected = OPTIONS(
    new Request("http://127.0.0.1:3002/api/ollama", {
      method: "OPTIONS",
      headers: {
        origin: "https://attacker.invalid",
        "sec-fetch-site": "cross-site",
        "access-control-request-method": "POST",
      },
    }),
  );
  assert.equal(rejected.status, 403);
  assert.equal(
    rejected.headers.get("access-control-allow-origin"),
    null,
  );
});

test("streams only to the allowlisted production origin", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/api/tags")) {
      return Response.json({
        models: [{ name: "qwen:test", model: "qwen:test" }],
      });
    }
    return new Response(
      `${JSON.stringify({
        model: "qwen:test",
        message: { role: "assistant", content: "Hello" },
        done: true,
      })}\n`,
      { status: 200 },
    );
  };

  try {
    const discovery = await GET(
      new Request("http://127.0.0.1:3002/api/ollama", {
        headers: {
          origin: trustedOrigin,
          "sec-fetch-site": "cross-site",
        },
      }),
    );
    assert.equal(discovery.status, 200);
    assert.equal(
      discovery.headers.get("access-control-allow-origin"),
      trustedOrigin,
    );

    const streamed = await POST(
      postRequest("http://127.0.0.1:3002/api/ollama", {
        "content-type": "application/json",
        origin: trustedOrigin,
        "sec-fetch-site": "cross-site",
      }),
    );
    assert.equal(streamed.status, 200);
    assert.equal(
      streamed.headers.get("access-control-allow-origin"),
      trustedOrigin,
    );
    assert.match(await streamed.text(), /"type":"content"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
