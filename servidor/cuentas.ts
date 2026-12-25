// Cuentas de abogados: crear una cuenta (queda en espera) y clave nueva puesta por el administrador
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { "Access-Control-Allow-Origin": "https://juceas.github.io", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const di = (estado: number, mensaje: string) => new Response(JSON.stringify({ ok: estado == 200, mensaje }), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
const buena = (c: unknown): c is string => typeof c == "string" && c.length >= 10 && c.length <= 72;
Deno.serve(async (q) => {
  if (q.method == "OPTIONS") return new Response("ok", { headers: CORS });
  if (q.method != "POST") return di(405, "Use la app.");
  let d: Record<string, unknown>;
  try { d = await q.json(); } catch { return di(400, "Datos incompletos."); }
  if (!d || typeof d != "object") return di(400, "Datos incompletos.");
  if (d.accion == "crear") {
    const nombre = String(d.nombre ?? "").trim().slice(0, 80), correo = String(d.correo ?? "").trim().toLowerCase();
    if (!nombre || !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(correo) || correo.length > 200) return di(400, "Revise el nombre y el correo.");
    if (!buena(d.clave)) return di(400, "La contraseña debe tener de 10 a 72 caracteres.");
    const { count } = await db.from("perfiles").select("id", { count: "exact", head: true }).eq("activo", false);
    if ((count ?? 0) >= 40) return di(429, "Hay muchas cuentas en espera. Avise al administrador.");
    const { data, error } = await db.auth.admin.createUser({ email: correo, password: d.clave, email_confirm: true });
    if (error) return error.code == "email_exists" ? di(409, "Ese correo ya tiene cuenta. Entre con su contraseña.") : error.code == "weak_password" ? di(400, "Esa contraseña es muy fácil de adivinar. Use otra.") : di(500, "No se pudo crear la cuenta. Intente más tarde.");
    const r = await db.from("perfiles").insert({ id: data.user.id, nombre, correo });
    if (r.error) { await db.auth.admin.deleteUser(data.user.id); return di(500, "No se pudo crear la cuenta. Intente más tarde."); }
    return di(200, "Cuenta creada.");
  }
  if (d.accion == "clave") {
    const ficha = (q.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data: yo } = await db.auth.getUser(ficha);
    if (!yo?.user) return di(401, "Vuelva a entrar.");
    const { data: p } = await db.from("perfiles").select("activo,admin").eq("id", yo.user.id).maybeSingle();
    if (!p?.activo || !p.admin) return di(403, "Solo el administrador puede hacerlo.");
    if (!buena(d.clave) || typeof d.usuario != "string") return di(400, "La contraseña debe tener de 10 a 72 caracteres.");
    if (d.usuario == yo.user.id) return di(400, "Cambie la suya en «Cambiar contraseña».");
    const { error } = await db.auth.admin.updateUserById(d.usuario, { password: d.clave });
    return error ? di(500, "No se pudo cambiar la contraseña.") : di(200, "Contraseña cambiada.");
  }
  return di(400, "Acción desconocida.");
});
