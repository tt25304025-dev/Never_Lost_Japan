import { createServer } from "node:http";
import { createApp } from "../src/app";
import { seedAdmin, seedStudent } from "../src/bootstrap";

const app = createApp();
const env = {
  ENVIRONMENT: "test",
  AUTH_MODE: "synthetic",
  DEV_EXPOSE_CATALOGUE_METADATA: "true",
  RATE_LIMIT_PER_MINUTE: "10000",
};
const server = createServer(async (request, response) => {
  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(",") : value);
    }
    const result = await app.fetch(new Request(new URL(request.url!, "http://127.0.0.1"), { headers }), env);
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    response.writeHead(500).end();
  }
});
function account(user: typeof seedStudent) {
  return { "X-Test-User": JSON.stringify({ sub: user.id, email: user.email, fullName: user.fullName }) };
}
function summarize(latency: number[], total: number, succeeded: number, limited: number, elapsed: number) {
  latency.sort((a, b) => a - b);
  const round = (n: number) => Number(n.toFixed(2));
  const percentile = (p: number) => round(latency[Math.ceil(p * latency.length) - 1]);
  const failures = total - succeeded - limited;
  return {
    total, succeeded, limited, failures, errorPercent: round(failures * 100 / total),
    averageMs: round(latency.reduce((sum, value) => sum + value, 0) / total),
    p50Ms: percentile(0.5), p95Ms: percentile(0.95), p99Ms: percentile(0.99),
    requestsPerSecond: round(total * 1000 / elapsed),
  };
}

async function main() {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const endpoint = server.address();
    if (!endpoint || typeof endpoint === "string") throw new Error("Loopback listener unavailable");
    const base = "http://127.0.0.1:" + endpoint.port + "/api/v1";
    await (await fetch(base + "/health")).text();
    const requests = [
      ["/health"], ["/resources?page=2&pageSize=5"], ["/search?q=demo"], ["/pdfs?page=2&pageSize=5"],
      ["/me", account(seedStudent)], ["/resources/MOCK-VID-001/access?op=watch", account(seedStudent)],
      ["/search?q=%E6%96%B0%E5%AE%8C%E5%85%A8"], ["/admin/users?pageSize=10", account(seedAdmin)],
    ] as const;
    for (const clients of [1, 5, 10, 25]) {
      const latency: number[] = [];
      const start = performance.now();
      let succeeded = 0;
      let limited = 0;
      await Promise.all(Array.from({ length: clients }, async (_, client) => {
        for (let turn = 0; turn < 48; turn++) {
          const [path, headers] = requests[(client + turn) % (requests.length - 1)];
          const chosen = turn === 47 && client === 0 ? requests[7] : [path, headers] as const;
          const sent = performance.now();
          try {
            const response = await fetch(base + chosen[0], { headers: chosen[1], signal: AbortSignal.timeout(5000) });
            await response.arrayBuffer();
            if (response.ok) succeeded++;
            if (response.status === 429) limited++;
          } catch {
            // Timeouts and transport errors count as unexpected failures.
          } finally { latency.push(performance.now() - sent); }
        }
      }));
      const result = summarize(latency, clients * 48, succeeded, limited, performance.now() - start);
      console.log(JSON.stringify({ clients, ...result }));
      if (result.failures) process.exitCode = 1;
    }
  } finally { server.close(); }
}
void main().catch((error) => { console.error(error.message); process.exitCode = 1; });
