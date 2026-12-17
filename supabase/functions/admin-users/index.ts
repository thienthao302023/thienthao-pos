// Quản lý tài khoản (chủ tiệm yêu cầu 16/12/2026): xem danh sách, tạo tài khoản, đổi mật khẩu, đổi email (tên đăng nhập), xóa tài khoản (17/12/2026).
// Chạy trên máy chủ Supabase (Edge Function) nên dùng được chìa khóa quản trị SUPABASE_SERVICE_ROLE_KEY (Supabase tự cấp, KHÔNG nằm trong trang app).
// Chỉ email trong OWNERS mới được dùng. Muốn thêm chủ: thêm email vào OWNERS rồi cài lại (Deploy) hàm này.
import { createClient } from "npm:@supabase/supabase-js@2";

const OWNERS = ["thienthao302023@gmail.com"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const isOwner = (e?: string | null) => OWNERS.includes(String(e || "").trim().toLowerCase());
const okPw = (p: unknown) => typeof p === "string" && p.length >= 6;
const okEmail = (e: unknown) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: me, error: meErr } = await admin.auth.getUser(tok);
    if (meErr || !me?.user) return out({ error: "Chưa đăng nhập" }, 401);
    if (!isOwner(me.user.email)) return out({ error: "Chỉ chủ tiệm được quản lý tài khoản" }, 403);
    const b = await req.json().catch(() => ({}));

    if (b.act === "whoami") return out({ owner: true });

    if (b.act === "list") {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      if (error) throw error;
      return out({
        users: data.users
          .map((u) => ({ id: u.id, email: u.email, created: u.created_at, last: u.last_sign_in_at, owner: isOwner(u.email), me: u.id === me.user.id }))
          .sort((a, c) => Number(c.owner) - Number(a.owner) || String(a.email).localeCompare(String(c.email))),
      });
    }

    if (b.act === "create") {
      if (!okEmail(b.email)) return out({ error: "Email không hợp lệ" }, 400);
      if (!okPw(b.password)) return out({ error: "Mật khẩu phải từ 6 ký tự" }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email: b.email.trim().toLowerCase(), password: b.password, email_confirm: true });
      if (error) throw error;
      return out({ ok: true, id: data.user?.id });
    }

    if (b.act === "update") {
      const t = await admin.auth.admin.getUserById(String(b.id || ""));
      if (t.error || !t.data?.user) return out({ error: "Không tìm thấy tài khoản" }, 404);
      const attrs: Record<string, unknown> = {};
      if (b.password != null) { if (!okPw(b.password)) return out({ error: "Mật khẩu phải từ 6 ký tự" }, 400); attrs.password = b.password; }
      if (b.email != null) {
        if (!okEmail(b.email)) return out({ error: "Email không hợp lệ" }, 400);
        const ne = b.email.trim().toLowerCase();
        if (isOwner(t.data.user.email) && ne !== String(t.data.user.email).toLowerCase())
          return out({ error: "Không đổi email chủ tiệm ở đây (sẽ mất quyền quản lý)" }, 400);
        attrs.email = ne; attrs.email_confirm = true;
      }
      if (!Object.keys(attrs).length) return out({ error: "Không có gì để đổi" }, 400);
      const { error } = await admin.auth.admin.updateUserById(t.data.user.id, attrs);
      if (error) throw error;
      return out({ ok: true });
    }

    // Xóa tài khoản nhân viên (17/12/2026): xóa hẳn, sau này tạo lại cùng email vẫn được. Không xóa chủ tiệm và chính mình.
    if (b.act === "delete") {
      const t = await admin.auth.admin.getUserById(String(b.id || ""));
      if (t.error || !t.data?.user) return out({ error: "Không tìm thấy tài khoản" }, 404);
      if (isOwner(t.data.user.email)) return out({ error: "Không xóa được tài khoản chủ tiệm" }, 400);
      if (t.data.user.id === me.user.id) return out({ error: "Không tự xóa tài khoản đang dùng" }, 400);
      const { error } = await admin.auth.admin.deleteUser(t.data.user.id);
      if (error) throw error;
      return out({ ok: true });
    }

    return out({ error: "Lệnh không hợp lệ" }, 400);
  } catch (e) {
    const m = String((e as Error)?.message || e);
    return out({ error: /already.*registered|already exists/i.test(m) ? "Email này đã có tài khoản" : m }, 500);
  }
});
