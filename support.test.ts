import { app } from "./server.ts";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { McpToolSource } from "@tensorpass/aiconnect";
const http = app.listen(0, "127.0.0.1");
await once(http, "listening");
after(() => http.close());
const address = http.address();
if (!address || typeof address === "string") throw Error();
const base = "http://127.0.0.1:" + address.port;
const source = new McpToolSource(base + "/api/mcp");
async function call(name: string, args: Record<string, string>) {
  return JSON.parse(String(await source.callTool(name, args)));
}
test("four tools discoverable through TensorPass", async () => {
  assert.equal((await source.listTools()).length, 4);
});
test("every sample ticket maps to an order and inventory", async () => {
  const tickets = await (await fetch(base + "/api/tickets")).json();
  assert.equal(tickets.length, 5);
  for (const { orderId } of tickets) {
    const [order] = await call("check_order", { orderId });
    assert.equal(order.id, orderId);
    const [item] = await call("check_inventory", { sku: order.sku });
    assert.ok(item.stock >= 0);
  }
});
test("color search, zero stock and missing order", async () => {
  assert.equal(
    (await call("search_products", { query: "sand" }))[0].sku,
    "H02",
  );
  assert.equal((await call("check_inventory", { sku: "s01" }))[0].stock, 0);
  assert.deepEqual(await call("check_order", { orderId: "999" }), []);
});
test("case independent policies and literal SQL input", async () => {
  assert.match(
    (await call("get_policy", { topic: "returns" }))[0].details,
    /30 days/,
  );
  assert.deepEqual(await call("search_products", { query: "' OR 1=1 --" }), []);
});
test("rejects empty tool parameters", async () => {
  assert.match(
    String(await source.callTool("check_order", { orderId: "  " })),
    /^Tool error: MCP error -32602: .*orderId/,
  );
});
