// Cuentas de abogados: crear una cuenta (queda en espera), rechazarla y poner clave nueva
// Se publica sin exigir sesión porque crear una cuenta ocurre antes de entrar; lo del administrador se verifica aquí mismo
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { "Access-Control-Allow-Origin": "https://juceas.github.io", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const di = (estado: number, mensaje: string) => new Response(JSON.stringify({ ok: estado == 200, mensaje }), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });
const buena = (c: unknown): c is string => typeof c == "string" && c.length >= 10 && c.length <= 72;
// La conexión se anota revuelta con la llave del servidor: sirve para contar intentos, no para saber de quién es
async function conexion(q: Request) {
  const ip = q.headers.get("cf-connecting-ip") ?? (q.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const llave = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", llave, new TextEncoder().encode(ip || "sin dato")))].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}
Deno.serve(async (q) => {
  if (q.method == "OPTIONS") return new Response("ok", { headers: CORS });
  if (q.method != "POST") return di(405, "Use la app.");
  if (+(q.headers.get("content-length") ?? 0) > 5000) return di(413, "Datos incompletos.");
  let d: Record<string, unknown>;
  try { d = await q.json(); } catch { return di(400, "Datos incompletos."); }
  if (!d || typeof d != "object") return di(400, "Datos incompletos.");
  if (d.accion == "crear") {
    const { data: paso, error: ef } = await db.rpc("frena", { p_quien: await conexion(q) });
    if (ef) return di(500, "No se pudo crear la cuenta. Intente más tarde.");
    if (paso != "pasa") return di(429, paso == "uno" ? "Demasiados intentos desde esta conexión. Intente dentro de una hora." : "Hay muchas solicitudes de cuentas en este momento. Intente más tarde.");
    const nombre = String(d.nombre ?? "").trim().slice(0, 80), correo = String(d.correo ?? "").trim().toLowerCase();
    let whatsapp = String(d.whatsapp ?? "").replace(/\D/g, ""); if (whatsapp.length == 8) whatsapp = "504" + whatsapp;
    const colegiado = String(d.colegiado ?? "").trim().slice(0, 30) || null;
    if (!nombre || !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(correo) || correo.length > 200) return di(400, "Revise el nombre y el correo.");
    if (!/^\d{8,15}$/.test(whatsapp)) return di(400, "Revise el número de WhatsApp.");
    if (!buena(d.clave)) return di(400, "La contraseña debe tener de 10 a 72 caracteres.");
    const { count } = await db.from("perfiles").select("id", { count: "exact", head: true }).is("aprobado", null);
    if ((count ?? 0) >= 100) return di(429, "Hay muchas cuentas en espera. Avise al administrador.");
    const { data, error } = await db.auth.admin.createUser({ email: correo, password: d.clave, email_confirm: true });
    if (error) return error.code == "email_exists" ? di(409, "Ese correo ya tiene cuenta. Entre con su contraseña.") : error.code == "weak_password" ? di(400, "Esa contraseña es muy fácil de adivinar. Use otra.") : di(500, "No se pudo crear la cuenta. Intente más tarde.");
    const r = await db.from("perfiles").insert({ id: data.user.id, nombre, correo, whatsapp, colegiado });
    if (r.error) { await db.auth.admin.deleteUser(data.user.id); return di(500, "No se pudo crear la cuenta. Intente más tarde."); }
    return di(200, "Cuenta creada.");
  }
  if (d.accion == "clave" || d.accion == "rechazar") {
    const ficha = (q.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data: yo } = await db.auth.getUser(ficha);
    if (!yo?.user) return di(401, "Vuelva a entrar.");
    const { data: p } = await db.from("perfiles").select("activo,admin").eq("id", yo.user.id).maybeSingle();
    if (!p?.activo || !p.admin) return di(403, "Solo el administrador puede hacerlo.");
    // La firma de la ficha ya la revisó getUser; aquí se lee si la sesión pasó por el código
    const nivel = JSON.parse(atob(ficha.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal;
    const doble = (yo.user.factors ?? []).some((f) => f.status == "verified");
    if (doble && nivel != "aal2") return di(403, "Falta el código de verificación. Vuelva a entrar.");
    if (typeof d.usuario != "string") return di(400, "Datos incompletos.");
    if (d.usuario == yo.user.id) return di(400, "Cambie la suya en «Cambiar contraseña».");
    if (d.accion == "rechazar") {
      const { data: o } = await db.from("perfiles").select("aprobado,nombre").eq("id", d.usuario).maybeSingle();
      if (!o || o.aprobado) return di(400, "Solo se rechazan solicitudes nuevas. A los demás se les suspende.");
      const { error } = await db.auth.admin.deleteUser(d.usuario);
      if (error) return di(500, "No se pudo rechazar.");
      await db.rpc("anota_admin", { p_admin: yo.user.id, p_usuario: null, p_accion: "Rechazó la solicitud de " + o.nombre });
      return di(200, "Solicitud rechazada.");
    }
    if (!doble) return di(403, "Primero active la verificación en dos pasos en Admin. > Cuenta.");
    if (!buena(d.clave)) return di(400, "La contraseña debe tener de 10 a 72 caracteres.");
    // Primero se anota: si no queda registro, no se cambia
    const a = await db.rpc("anota_admin", { p_admin: yo.user.id, p_usuario: d.usuario, p_accion: "Puso una contraseña nueva" });
    if (a.error) return di(500, "No se pudo cambiar la contraseña.");
    const { error } = await db.auth.admin.updateUserById(d.usuario, { password: d.clave });
    return error ? di(500, "No se pudo cambiar la contraseña.") : di(200, "Contraseña cambiada.");
  }
  return di(400, "Acción desconocida.");
});
