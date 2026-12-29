import express from "express";
import { DatabaseSync } from "node:sqlite";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const db = new DatabaseSync(":memory:");
db.exec(`
CREATE TABLE products(sku TEXT PRIMARY KEY, product TEXT, color TEXT, price INTEGER, stock INTEGER);
INSERT INTO products VALUES
('H01','Arc Headphones','Graphite',249,12),('H02','Arc Headphones','Sand',249,4),
('S01','Beam Speaker','Cloud',149,0),('B01','Drift Earbuds','Sage',119,21),
('C01','Studio Cable','Black',29,42);
CREATE TABLE customers(id INTEGER PRIMARY KEY,name TEXT,city TEXT);
INSERT INTO customers VALUES (1,'Maya Chen','Seattle, WA'),(2,'Leo Martin','Austin, TX'),(3,'Sofia Rossi','Boston, MA'),(4,'James Park','Denver, CO'),(5,'Ava Brooks','Portland, OR');
CREATE TABLE orders(id TEXT PRIMARY KEY, customer INTEGER REFERENCES customers, sku TEXT REFERENCES products,status TEXT,delivery TEXT);
INSERT INTO orders VALUES ('10482',1,'H01','In transit','Expected May 16'),('10475',2,'B01','Delivered','Delivered May 10'),('10461',3,'S01','Delivered','Delivered May 8'),('10459',4,'C01','Processing','Expected May 19'),('10450',5,'H02','Delivered','Delivered May 4');
CREATE TABLE tickets(id INTEGER PRIMARY KEY,orderId TEXT REFERENCES orders,subject TEXT,message TEXT,topic TEXT,time TEXT);
INSERT INTO tickets VALUES
(2841,'10482','Where is my order?','Hi there! I ordered a pair of Arc Headphones last week and the tracking hasn’t updated in two days. Could you check on order #10482 and let me know when it should arrive? I’m heading out of town this weekend.','Shipping','10:42 AM'),
(2840,'10475','Exchange for another color','Can I exchange my Drift Earbuds for a different color? The box is still sealed.','Returns','10:26 AM'),
(2839,'10461','Speaker won’t charge','My Beam Speaker stopped charging after a few days. Is it covered by warranty?','Warranty','9:58 AM'),
(2838,'10459','Change delivery address','I accidentally used my previous address. Is there time to update my delivery?','Shipping','9:34 AM'),
(2837,'10450','Graphite availability','I love my Sand headphones. Do you have the Graphite version in stock as a gift?','Inventory','9:12 AM');
CREATE TABLE policies(topic TEXT PRIMARY KEY,details TEXT);
INSERT INTO policies VALUES ('Shipping','Tracking can pause for 48 hours. If the expected date passes, contact support for a carrier investigation. Address changes are possible only during processing.'),
('Returns','Unopened items may be exchanged or returned within 30 days of delivery. Contact support with the order number to request a label.'),
('Warranty','Manufacturing defects are covered for one year after delivery. Request proof of purchase and a description of the fault for assessment.');
`);
const key = z.string().trim().min(1).max(80);
function tools() {
  const server = new McpServer({ name: "soundline", version: "1.0.0" });
  function register(
    name: string,
    description: string,
    field: string,
    sql: string,
  ) {
    const query = db.prepare(sql);
    server.registerTool(
      name,
      { description, inputSchema: { [field]: key } },
      async (args) => {
        const rows = query.all(String(args[field]));
        return {
          content: [{ type: "text" as const, text: JSON.stringify(rows) }],
        };
      },
    );
  }
  register(
    "check_order",
    "Look up an order by numeric order ID without #",
    "orderId",
    "SELECT id,sku,product,color,price,status,delivery FROM orders JOIN products USING(sku) WHERE id=?",
  );
  register(
    "search_products",
    "Find products by partial name, color or SKU. Prices in USD.",
    "query",
    "SELECT sku,product,color,price FROM products WHERE instr(lower(product||' '||color||' '||sku),lower(?))>0",
  );
  register(
    "check_inventory",
    "Get available unit count by exact SKU",
    "sku",
    "SELECT sku,stock FROM products WHERE sku=upper(?)",
  );
  register(
    "get_policy",
    "Read the Shipping, Returns or Warranty policy",
    "topic",
    "SELECT topic,details FROM policies WHERE topic=? COLLATE NOCASE",
  );
  return server;
}
export const app = express();
app.get("/api/tickets", (_, res) =>
  res.json(
    db
      .prepare(
        "SELECT tickets.*,name,city FROM tickets JOIN orders ON orderId=orders.id JOIN customers ON customer=customers.id ORDER BY tickets.id DESC",
      )
      .all(),
  ),
);
app.post("/api/mcp", express.json({ limit: "64kb" }), async (req, res) => {
  const server = tools();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on("close", () => void server.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});
app.all("/api/mcp", (_, res) => res.sendStatus(405));
if (import.meta.main) {
  if (process.argv.includes("--dev")) {
    const { createServer } = await import("vite");
    app.use(
      (await createServer({ server: { middlewareMode: true } })).middlewares,
    );
  } else app.use(express.static("dist"));
  app.listen(4173, "127.0.0.1", () => console.log("http://127.0.0.1:4173"));
}
