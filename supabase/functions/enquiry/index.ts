import postgres from "npm:postgres@3.4.7";
import validator from "npm:validator@13.15.35";
import nodemailer from "npm:nodemailer@10.6.1";
import { createEnquiryHandler } from "./handler.mjs";
import { validate } from "./validation.mjs";
import { serviceNames } from "./services.mjs";

const env = (name: string) => Deno.env.get(name);
const connection = env("SUPABASE_DB_URL");
if (!connection) throw new Error("Project database connection is missing");
const sql = postgres(connection, {prepare:false, max:1, connect_timeout:6, idle_timeout:10});
const origins = new Set(["https://vcretixtechnology.github.io", ...(env("VCRETIX_ALLOWED_ORIGINS") ?? "")
  .split(",").map(x=>x.trim()).filter(Boolean).map(x=>new URL(x).origin)]);

const mailHost=env("SMTP_HOST"), mailUser=env("SMTP_USER"), mailPassword=env("SMTP_PASS");
const mailPort=Number(env("SMTP_PORT") || "465");
const recipient="vcretixtechnology@gmail.com";
const sender=env("MAIL_FROM") || mailUser;
const transport=mailHost&&mailUser&&mailPassword&&sender&&validator.isEmail(sender)&&mailPort===465
  ? nodemailer.createTransport({host:mailHost,port:mailPort,secure:true,
    auth:{user:mailUser,pass:mailPassword},connectionTimeout:6000,greetingTimeout:6000,socketTimeout:8000})
  : undefined;

type Submission = {
  id: string; reference: string; sourceHash: string; emailHash: string; requestHash: string;
  data: Record<string, string>;
};
async function save(input: Submission) {
  return await sql.begin(async tx=>{
    // Serialize matching submission, email and IP windows before checking counters.
    for (const key of ["enquiry:"+input.id,"source:"+input.sourceHash,"email:"+input.emailHash])
      await tx`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`;
    const [previous]=await tx`SELECT reference,request_hash FROM vcretix.enquiries WHERE id=${input.id}`;
    if(previous) return previous.request_hash===input.requestHash ? {reference:previous.reference} : {conflict:true};
    const [limits]=await tx`SELECT
      (SELECT count(*)::int FROM vcretix.enquiries WHERE source_hash=${input.sourceHash} AND created_at>now()-interval '15 minutes') AS source,
      (SELECT count(*)::int FROM vcretix.enquiries WHERE email_hash=${input.emailHash} AND created_at>now()-interval '15 minutes') AS email`;
    if(limits.source>=10||limits.email>=4) return {rateLimited:true};
    const {fullName,email,phone,service,requirements,...details}=input.data;
    await tx`INSERT INTO vcretix.enquiries(id,reference,request_hash,source_hash,email_hash,full_name,email,phone,service,requirements,details)
      VALUES (${input.id},${input.reference},${input.requestHash},${input.sourceHash},${input.emailHash},${fullName},${email},${phone},${service},${requirements},${tx.json(details)})`;
    const [row]=await tx`INSERT INTO vcretix.enquiry_email_deliveries(enquiry_id,status)
       VALUES(${input.id},'pending') RETURNING id`;
    return {id:row.id,created:true,reference:input.reference};
  });
}
const escaped = (value: string) => String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] ?? c));
const deliver = transport ? async (reference: string, data: Record<string,string>) => {
  const fields = Object.entries({Reference:reference, Received:new Date().toISOString(), Name:data.fullName, Email:data.email,
    Phone:data.phone, Service:data.service, "Project requirements":data.requirements, Company:data.company, Website:data.website,
    "Preferred contact":data.method, Timeline:data.timeline, Additional:data.additional}).filter(([,v])=>v);
  const result=await transport.sendMail({from:sender,to:recipient,replyTo:data.email,subject:"Vcretix project enquiry "+reference,
    text:fields.map(([k,v])=>k+": "+v).join("\n\n"),
    html:"<h1>Vcretix Technology</h1><h2>New project enquiry</h2>"+fields.map(([k,v])=>"<p><strong>"+escaped(k)+"</strong><br>"+escaped(v).replaceAll("\n","<br>")+"</p>").join("")});
  if(!result.accepted.includes(recipient)) throw new Error("Mail server did not accept the recipient");
} : undefined;
const services=async()=>{
  const [catalogue]=await sql`SELECT to_regclass('vcretix.records') IS NOT NULL AS available`;
  if (!catalogue.available) return serviceNames;
  const rows=await sql`SELECT doc->>'name' AS name FROM vcretix.records WHERE kind='services' AND doc->>'status'='published'`;
  return ["Other Requirements",...rows.map(x=>x.name)];
};
Deno.serve(createEnquiryHandler({allowedOrigins:origins, validate, services, save, deliver,
  rateSecret:env("VCRETIX_ENQUIRY_RATE_SECRET") || "",
  completeDelivery:async (id:string,email:string)=>{await sql`UPDATE vcretix.enquiry_email_deliveries SET status=${email},completed_at=now() WHERE id=${id} AND status='pending'`;},
}));
