// Receives the events of your journeys on a webhook.
//
//   SIGNING_SECRET=YOUR_SIGNING_SECRET node webhook-receiver.mjs
//
// Needs Node.js 22 or later. It listens on http://127.0.0.1:8080. Journey Alerts sends only
// to a public HTTPS address, so put it behind your own web server or load balancer, which
// holds the certificate and passes requests on.

import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);
const TOLERANCE_SECONDS = 5 * 60;      // refuse a request signed longer ago than this
const MAX_BODY_BYTES = 1024 * 1024;

// While you change the secret, give both, with a comma between them.
const secrets = (process.env.SIGNING_SECRET ?? "").split(",").filter(Boolean);
if (secrets.length === 0 || !secrets.every((secret) => secret.startsWith("whsec_"))) {
  console.error("Set SIGNING_SECRET to your webhook's signing secret. It begins whsec_.");
  process.exit(1);
}

/** Whether the request came from Journey Alerts, was not changed, and is recent. */
function isGenuine(headers, body) {
  const id = headers["webhook-id"];
  const timestamp = headers["webhook-timestamp"];
  const signatures = headers["webhook-signature"];
  if (!id || !timestamp || !signatures) return false;
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= TOLERANCE_SECONDS)) return false;

  // There can be several signatures, with a space between them. One match is enough.
  const received = signatures.split(" ").filter((s) => s.startsWith("v1,")).map((s) => Buffer.from(s.slice(3), "base64"));
  return secrets.some((secret) => {
    const key = Buffer.from(secret.slice("whsec_".length), "base64");
    const expected = createHmac("sha256", key).update(`${id}.${timestamp}.`).update(body).digest();
    return received.some((signature) => signature.length === expected.length && timingSafeEqual(signature, expected));
  });
}

/** The request's body, exactly as it was sent. The signature is of these bytes. */
async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error("The body is too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const seen = new Set();                // ids of the events already taken

/** Replace this with code that puts the event on a queue of your own. */
async function takeEvent(event) {
  console.log(`${event.time}  ${event["detail-type"]}  ${event.detail.journeyId ?? event.detail.trigger?.journeyId ?? ""}`);
}

createServer(async (request, response) => {
  try {
    if (request.method !== "POST") return response.writeHead(405).end();
    const body = await readBody(request);
    if (!isGenuine(request.headers, body)) return response.writeHead(401).end();
    const event = JSON.parse(body);

    // Sent by verifyWebhook. Give the challenge back to show that the address is yours.
    if (event["detail-type"] === "webhook_verification") {
      response.writeHead(200, { "Content-Type": "application/json" });
      return response.end(JSON.stringify({ challenge: event.detail.challenge }));
    }

    // The same event can arrive more than once.
    if (!seen.has(event.id)) {
      await takeEvent(event);
      seen.add(event.id);
    }
    response.writeHead(204).end();
  } catch (error) {
    // Any status but 2xx asks for the event to be sent again.
    console.error("Not taken:", error.message);
    if (!response.headersSent) response.writeHead(500).end();
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Listening on http://127.0.0.1:${PORT}`));
