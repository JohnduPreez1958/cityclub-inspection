// City Club Premises Inspection – data API (Netlify Function + Netlify Blobs)
// Set TEAM_PIN (can edit) and optionally VIEW_PIN (look only) in Netlify:
// Site configuration → Environment variables.
import { getStore } from "@netlify/blobs";

const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const SEG = /^[A-Za-z0-9_\-.:@+]+$/;
const okPath = (p) =>
  typeof p === "string" && p.length < 600 && p.startsWith("inspections") && p.split("/").every((s) => SEG.test(s) && s !== "." && s !== "..");

function role(req) {
  const pin = req.headers.get("x-pin") || "";
  const T = process.env.TEAM_PIN, V = process.env.VIEW_PIN;
  if (T && pin === T) return "team";
  if (V && pin === V) return "view";
  return null;
}

export default async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api/, "");
  const docs = getStore({ name: "inspection-docs", consistency: "strong" });
  const photos = getStore({ name: "inspection-photos", consistency: "strong" });

  if (route === "/ping") return json({ ok: true, configured: !!process.env.TEAM_PIN });

  // Photos are served by their long random id so they can be shown in <img> tags.
  if (req.method === "GET" && route.startsWith("/photo/")) {
    const id = route.slice(7);
    if (!/^[A-Za-z0-9]{16,64}$/.test(id)) return json({ error: "bad id" }, 400);
    const b = await photos.get(id, { type: "arrayBuffer" });
    if (!b) return new Response("Not found", { status: 404 });
    return new Response(b, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } });
  }

  const r = role(req);
  if (!r) return json({ error: "wrong PIN" }, 401);
  if (route === "/login") return json({ role: r });

  if (route === "/col" && req.method === "GET") {
    const p = url.searchParams.get("path");
    if (!okPath(p) || p.split("/").length % 2 === 0) return json({ error: "bad path" }, 400);
    const { blobs } = await docs.list({ prefix: p + "/", directories: true });
    const keys = blobs.map((b) => b.key).filter((k) => !k.slice(p.length + 1).includes("/"));
    const out = await Promise.all(keys.map(async (k) => ({ id: k.split("/").pop(), data: await docs.get(k, { type: "json" }) })));
    return json({ docs: out.filter((d) => d.data) });
  }

  if (route === "/doc") {
    const p = url.searchParams.get("path");
    if (!okPath(p) || p.split("/").length % 2 !== 0) return json({ error: "bad path" }, 400);
    if (req.method === "GET") return json({ data: (await docs.get(p, { type: "json" })) || null });
    if (r !== "team") return json({ error: "view only" }, 403);
    if (req.method === "PUT") {
      const body = await req.text();
      if (body.length > 3_000_000) return json({ error: "too big" }, 413);
      let d;
      try { d = JSON.parse(body); } catch { return json({ error: "bad json" }, 400); }
      if (!d || typeof d !== "object" || Array.isArray(d)) return json({ error: "bad json" }, 400);
      await docs.setJSON(p, d);
      return json({ ok: true });
    }
    if (req.method === "DELETE") { await docs.delete(p); return json({ ok: true }); }
  }

  if (route === "/photo" && req.method === "POST") {
    if (r !== "team") return json({ error: "view only" }, 403);
    const b = await req.arrayBuffer();
    if (b.byteLength > 8_000_000) return json({ error: "too big" }, 413);
    const id = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
    await photos.set(id, b);
    return json({ id });
  }
  if (route.startsWith("/photo/") && req.method === "DELETE") {
    if (r !== "team") return json({ error: "view only" }, 403);
    const id = route.slice(7);
    if (/^[A-Za-z0-9]{16,64}$/.test(id)) await photos.delete(id);
    return json({ ok: true });
  }
  return json({ error: "not found" }, 404);
};

export const config = { path: "/api/*" };
