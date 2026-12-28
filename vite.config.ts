import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin, type PluginOption, type ViteDevServer } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";

const PROJECT_ROOT = import.meta.dirname;
const LOG_DIR = path.join(PROJECT_ROOT, ".fitness-logs");
const MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024;
const TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6);

type LogSource = "browserConsole" | "networkRequests" | "sessionReplay";

function writeToLogFile(source: LogSource, entries: unknown[]) {
  if (entries.length === 0) return;
  if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
  const logPath = path.join(LOG_DIR, `${source}.log`);
  const lines = entries.map(
    entry => `[${new Date().toISOString()}] ${JSON.stringify(entry)}`
  );
  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf-8");
  try {
    if (fs.statSync(logPath).size <= MAX_LOG_SIZE_BYTES) return;
    const allLines = fs.readFileSync(logPath, "utf-8").split("\n");
    const kept: string[] = [];
    let bytes = 0;
    for (let i = allLines.length - 1; i >= 0; i--) {
      const b = Buffer.byteLength(`${allLines[i]}\n`, "utf-8");
      if (bytes + b > TRIM_TARGET_BYTES) break;
      kept.unshift(allLines[i]);
      bytes += b;
    }
    fs.writeFileSync(logPath, kept.join("\n"), "utf-8");
  } catch {
    // ignore trim errors
  }
}

function vitePluginDevLogSink(): Plugin {
  return {
    name: "kinetiq-dev-log-sink",
    apply: "serve",
    configureServer(server: ViteDevServer) {
      server.middlewares.use("/__fitness__/logs", (req, res, next) => {
        if (req.method !== "POST") return next();
        let body = "";
        req.on("data", chunk => {
          body += chunk.toString();
        });
        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            if (payload.consoleLogs?.length > 0)
              writeToLogFile("browserConsole", payload.consoleLogs);
            if (payload.networkRequests?.length > 0)
              writeToLogFile("networkRequests", payload.networkRequests);
            if (payload.sessionEvents?.length > 0)
              writeToLogFile("sessionReplay", payload.sessionEvents);
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: true }));
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    },
  };
}

function vitePluginConditionalAnalytics(): Plugin {
  return {
    name: "kinetiq-conditional-analytics",
    transformIndexHtml(html) {
      const endpoint = process.env.VITE_ANALYTICS_ENDPOINT?.trim();
      const websiteId = process.env.VITE_ANALYTICS_WEBSITE_ID?.trim();
      if (!endpoint || !websiteId) return html;
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              defer: true,
              src: `${endpoint.replace(/\/+$/, "")}/umami`,
              "data-website-id": websiteId,
            },
            injectTo: "head",
          },
        ],
      };
    },
  };
}

function vitePluginReleaseSwVersion(): Plugin {
  const releaseId =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || String(Date.now());
  return {
    name: "kinetiq-sw-version",
    apply: "build",
    closeBundle() {
      const distDir = path.resolve(PROJECT_ROOT, "dist");
      if (fs.existsSync(path.join(distDir, "__fitness__"))) {
        throw new Error(
          "Build security check failed: dist/__fitness__ must not exist in production."
        );
      }
      const swPath = path.join(distDir, "sw.js");
      if (fs.existsSync(swPath)) {
        const sw = fs.readFileSync(swPath, "utf-8");
        fs.writeFileSync(
          swPath,
          sw.replace("kinetiq-pwa-v1", `kinetiq-pwa-${releaseId}`),
          "utf-8"
        );
      }
    },
  };
}

const isProd = process.env.NODE_ENV === "production";

const plugins: PluginOption[] = [
  react(),
  tailwindcss(),
  ...(!isProd ? [jsxLocPlugin(), vitePluginManusRuntime()] : []),
  vitePluginDevLogSink(),
  vitePluginConditionalAnalytics(),
  vitePluginReleaseSwVersion(),
];

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(PROJECT_ROOT, "client", "src"),
      "@shared": path.resolve(PROJECT_ROOT, "shared"),
      "@assets": path.resolve(PROJECT_ROOT, "attached_assets"),
    },
  },
  envDir: path.resolve(PROJECT_ROOT),
  root: path.resolve(PROJECT_ROOT, "client"),
  publicDir: path.resolve(PROJECT_ROOT, "client", "public"),
  build: {
    outDir: path.resolve(PROJECT_ROOT, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-motion": ["framer-motion"],
          "vendor-charts": ["recharts"],
        },
      },
    },
  },
  server: {
    host: true,
    allowedHosts: ["localhost", "127.0.0.1"],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
