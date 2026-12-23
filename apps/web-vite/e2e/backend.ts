
import { createServer } from "node:http";
import { createApp } from "../../api/src/app";

const port = Number(process.env.PLAYWRIGHT_API_PORT || 18787);
const app = createApp();
createServer(async (incoming, outgoing) => {
  try {
    const parts: Buffer[] = [];
    for await (const part of incoming) parts.push(Buffer.from(part));
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    }
    const response = await app.fetch(new Request(`http://127.0.0.1:${port}` + incoming.url, {
      method: incoming.method,
      headers,
      ...(parts.length ? { body: Buffer.concat(parts) } : {}),
    }), {
      ENVIRONMENT: "test", AUTH_MODE: "synthetic", DEV_EXPOSE_CATALOGUE_METADATA: "true",
      RATE_LIMIT_PER_MINUTE: "10000",
    });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    outgoing.writeHead(500).end("Test server error");
  }
}).listen(port, "127.0.0.1");
