import { execFile } from "node:child_process";
import os from "node:os";
import { promisify } from "node:util";
import vinext from "vinext";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { sites } from "./build/sites-vite-plugin";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const execFileAsync = promisify(execFile);

type CpuSnapshot = { idle: number; total: number };

function readCpuSnapshot(): CpuSnapshot {
  return os.cpus().reduce(
    (snapshot, cpu) => {
      const total = Object.values(cpu.times).reduce(
        (sum, value) => sum + value,
        0,
      );
      return {
        idle: snapshot.idle + cpu.times.idle,
        total: snapshot.total + total,
      };
    },
    { idle: 0, total: 0 },
  );
}

function localTelemetry(): Plugin {
  let previousCpu = readCpuSnapshot();

  return {
    name: "cheaplcl-local-telemetry",
    configureServer(server) {
      server.middlewares.use("/api/system-metrics", async (request, response) => {
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");

        if (request.method !== "GET") {
          response.statusCode = 405;
          response.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        try {
          if (process.platform === "win32" || process.platform === "linux") {
            const { stdout } = await execFileAsync("nvidia-smi", [
              "--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu",
              "--format=csv,noheader,nounits",
            ]);
            const firstGpu = stdout.trim().split(/\r?\n/)[0];
            const [name, usage, memoryUsed, memoryTotal, temperature] = firstGpu
              .split(",")
              .map((value) => value.trim());

            response.end(
              JSON.stringify({
                available: true,
                source: "nvidia-smi",
                kind: "GPU",
                name,
                usage: Number(usage),
                memoryUsedMB: Number(memoryUsed),
                memoryTotalMB: Number(memoryTotal),
                temperature: Number(temperature),
              }),
            );
            return;
          }
        } catch {
          // Fall through to portable CPU telemetry when no NVIDIA tool exists.
        }

        const currentCpu = readCpuSnapshot();
        const idleDelta = currentCpu.idle - previousCpu.idle;
        const totalDelta = currentCpu.total - previousCpu.total;
        previousCpu = currentCpu;
        const usage =
          totalDelta > 0 ? Math.round((1 - idleDelta / totalDelta) * 100) : 0;
        let name = os.cpus()[0]?.model ?? "Local processor";

        if (process.platform === "darwin") {
          try {
            const result = await execFileAsync("sysctl", [
              "-n",
              "machdep.cpu.brand_string",
            ]);
            name = result.stdout.trim() || name;
          } catch {
            // The portable CPU model above remains useful on restricted Macs.
          }
        }

        response.end(
          JSON.stringify({
            available: true,
            source: "system-cpu",
            kind: process.platform === "darwin" ? "Apple processor" : "CPU",
            name,
            usage,
            memoryUsedMB: Math.round((os.totalmem() - os.freemem()) / 1024 / 1024),
            memoryTotalMB: Math.round(os.totalmem() / 1024 / 1024),
            temperature: null,
          }),
        );
      });
    },
  };
}

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      cors: {
        origin: "https://cheaplcl-rho.vercel.app",
        methods: ["GET", "HEAD", "POST", "OPTIONS"],
        allowedHeaders: ["Content-Type"],
        preflightContinue: true,
      },
      headers: {
        "Access-Control-Allow-Private-Network": "true",
      },
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      localTelemetry(),
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        config: localBindingConfig,
      }),
    ],
  };
});
