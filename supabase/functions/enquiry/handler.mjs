const prefix = "VC-";
const requestLimit = 32_768;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const encoder = new TextEncoder();

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readBody(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    throw new RequestError(415, "Send project details as JSON.");
  if (Number(request.headers.get("content-length")) > requestLimit)
    throw new RequestError(413, "Your enquiry is too large.");
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, "Enter your project details.");
  let bytes = 0;
  const chunks = [];
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > requestLimit) {
        await reader.cancel();
        throw new RequestError(413, "Your enquiry is too large.");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(body)); }
  catch { throw new RequestError(400, "Your enquiry could not be read."); }
}

export function createEnquiryHandler({allowedOrigins, validate, services, save, deliver, completeDelivery, rateSecret, log = console}) {
  if (!rateSecret) throw new Error("Enquiry rate-limit secret is missing.");
  const key = crypto.subtle.importKey("raw", encoder.encode(rateSecret), {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
  const digest = async (label, value) => Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", await key, encoder.encode(label+"\0"+value))), x=>x.toString(16).padStart(2,"0")).join("");
  return async request => {
    const origin = request.headers.get("origin");
    const allowed = allowedOrigins.has(origin);
    const headers = {"content-type":"application/json;charset=utf-8","cache-control":"no-store","vary":"Origin"};
    if (allowed) headers["access-control-allow-origin"] = origin;
    const send = (status, data, options={}) => new Response(JSON.stringify(data), {status, headers:{...headers,...options}});
    if (!allowed) return send(403, {message:"Submit an enquiry from the Vcretix website."});
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:{...headers,
      "access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"Content-Type, Idempotency-Key","access-control-max-age":"300"}});
    if (request.method !== "POST") return send(405,{message:"Use POST."},{allow:"POST, OPTIONS"});
    try {
      const id = request.headers.get("idempotency-key")?.toLowerCase();
      if (!uuid.test(id ?? "")) throw new RequestError(400,"Refresh the contact page and try again.");
      const body = await readBody(request);
      if (body?.fax) throw new RequestError(400,"Your enquiry could not be accepted.");
      const {data, errors} = validate(body, await services());
      if (Object.keys(errors).length) return send(422,{message:"Please check the highlighted fields.",errors});
      const [sourceHash,emailHash,requestHash] = await Promise.all([
        digest("source",request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "unknown"),
        digest("email",data.email.toLowerCase()),
        digest("payload",JSON.stringify(data)),
      ]);
      const reference = prefix + crypto.randomUUID().replaceAll("-","").slice(0,12).toUpperCase();
      const saved = await save({id,reference,sourceHash,emailHash,requestHash,data});
      if (saved.conflict) return send(409,{message:"Your enquiry changed. Please submit it again."});
      if (saved.rateLimited) return send(429,{message:"Too many enquiries. Please try again later."},{"retry-after":"900"});
      if (!saved.created) return send(200,{reference:saved.reference});
      let email = "unconfigured";
      if (deliver) {
        try { await deliver(saved.reference,data); email = "accepted"; }
        catch { email = "failed"; log.warn("Enquiry notification was not accepted"); }
      }
      try { await completeDelivery(saved.id,email); }
      catch { log.error("Enquiry notification status update failed"); }
      return send(201,{reference:saved.reference});
    } catch(error) {
      if (error instanceof RequestError) return send(error.status,{message:error.message});
      log.error("Enquiry submission could not be processed");
      return send(503,{message:"Enquiries are temporarily unavailable. Your details are still in the form. Please retry or contact us on WhatsApp."});
    }
  };
}
