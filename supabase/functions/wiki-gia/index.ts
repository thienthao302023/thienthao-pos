// (19/12/2026) Lấy giá từ wiki.dov.vn cho mã hàng không có giá đề xuất (chủ tiệm yêu cầu).
// Trình duyệt không được đọc thẳng trang wiki (khác trang) nên hàm này chạy trên máy chủ Supabase, đọc trang
// https://wiki.dov.vn/san-pham/<mã> rồi chỉ trả về giá lẻ + bảng giá sỉ C04..C01 (~300 byte) cho app.
// Chỉ người đã đăng nhập app gọi được (Supabase tự kiểm chìa khóa đăng nhập). Sửa hàm này phải Deploy lại.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const num = (s: string) => parseInt(s.replace(/[^\d]/g, ""), 10) || 0;
const ent: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", minus: "−", ndash: "–", mdash: "—" };
const txt = (h: string) =>
  h.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ent[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ").trim();

export function parse(h: string) {
  const t = txt(h);
  const le = t.match(/([\d.,]+)\s*đ\s*[—–-]?\s*giá lẻ tham khảo/i);
  const tiers: { c: string; pct: string; p: number; lb: string }[] = [];
  const re = /\b(C0[1-9])\s*[−–-]\s*([\d.,]+)\s*%\s*([\d.,]+)\s*đ\s*(Đại lý (?:cấp \d+|[^\s\d]+))?/gi;
  for (const m of t.matchAll(re)) {
    if (!tiers.some((x) => x.c === m[1].toUpperCase()))
      tiers.push({ c: m[1].toUpperCase(), pct: m[2], p: num(m[3]), lb: (m[4] || "").trim() });
  }
  if (!le && !tiers.length) return null;
  return { le: le ? num(le[1]) : 0, tiers: tiers.slice(0, 6) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json().catch(() => ({}));
    const code = String(b.code || "").replace(/[^0-9a-z]/gi, "").toUpperCase();
    if (code.length < 3 || code.length > 40) return out({ error: "Mã không hợp lệ" }, 400);
    const r = await fetch("https://wiki.dov.vn/san-pham/" + encodeURIComponent(code), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; TTPOS)" },
      signal: AbortSignal.timeout(10000),
    });
    if (r.status === 404) return out({ none: true });
    if (!r.ok) {
      console.log("wiki", code, r.status, r.headers.get("server"), (await r.text()).slice(0, 300).replace(/\s+/g, " "));
      return out({ error: "Trang wiki lỗi " + r.status }, 502);
    }
    const g = parse(await r.text());
    return out(g ? { code, ...g } : { none: true });
  } catch (e) {
    return out({ error: String((e as Error)?.message || e) }, 500);
  }
});
