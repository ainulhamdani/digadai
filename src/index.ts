import { file } from "bun";
import fs from "node:fs/promises";
import path from "node:path";
import appHtml from "./index.html";
import { config } from "./server/config";
import { handleApi } from "./server/router";

const isProduction = process.env.NODE_ENV === "production";
const distRoot = path.resolve(import.meta.dir, "../dist");

function resolveSafePath(root: string, pathname: string) {
  const relativePath = decodeURIComponent(pathname.replace(/^\/+/, ""));
  const target = path.resolve(root, relativePath);
  if (!target.startsWith(root)) {
    return null;
  }
  return target;
}

async function serveProductionAsset(pathname: string) {
  const target = resolveSafePath(distRoot, pathname);
  if (!target) {
    return new Response("Invalid path", { status: 400 });
  }

  try {
    const stat = await fs.stat(target);
    if (!stat.isFile()) {
      return null;
    }
    return new Response(file(target));
  } catch {
    return null;
  }
}

const server = Bun.serve({
  port: config.port,
  development: !isProduction
    ? {
        hmr: true,
        console: true,
      }
    : false,
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      return handleApi(request);
    }

    if (url.pathname === "/favicon.png") {
      return new Response(file(config.legacyFavicon));
    }

    if (url.pathname.startsWith("/uploads/")) {
      const relativePath = decodeURIComponent(url.pathname.replace(/^\/uploads\//, ""));
      const target = path.resolve(config.legacyUploadsRoot, relativePath);
      if (!target.startsWith(config.legacyUploadsRoot)) {
        return new Response("Invalid path", { status: 400 });
      }
      return new Response(file(target));
    }

    if (isProduction) {
      const isAssetRequest = path.extname(url.pathname) !== "";
      if (isAssetRequest) {
        const assetResponse = await serveProductionAsset(url.pathname);
        if (assetResponse) {
          return assetResponse;
        }
      }

      return new Response(file(path.join(distRoot, "index.html")));
    }

    // Dev server: Bun serves the HTML bundle directly.
    return appHtml as unknown as Response;
  },
});

console.log(`Server running at ${server.url}`);
