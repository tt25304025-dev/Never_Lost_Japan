import { createApp } from "./app";
import type { WorkerBindings } from "./lib/env";

const app = createApp();

export default {
  async fetch(request: Request, env: WorkerBindings, ctx: ExecutionContext) {
    const url = new URL(request.url);

    // Same-origin SPA: non-API paths go to static assets when bound
    if (
      env.ASSETS &&
      !url.pathname.startsWith("/api/") &&
      url.pathname !== "/api"
    ) {
      return env.ASSETS.fetch(request);
    }

    return app.fetch(request, env, ctx);
  },
};

export { app, createApp };
