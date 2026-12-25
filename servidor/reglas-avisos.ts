// Reglas de los avisos de la agenda. Aquí no se consulta nada: solo se decide qué toca mandar a esta hora
export type Ev = { t: string; f: string; h?: string; i?: boolean };
export type Usuario = { n?: string; m?: string; ev: Ev[] };
export type Aviso = { clase: string; fecha: string; titulo: string; texto: string; ttl: number; fuerte: boolean };
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const min = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
export const h12 = (s: string) => `${+s.slice(0, 2) % 12 || 12}:${s.slice(3, 5)} ${+s.slice(0, 2) < 12 ? "a. m." : "p. m."}`;
export const mas = (f: string, n: number) => new Date(Date.parse(f + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const son = (n: number, uno: string, varios: string) => n == 1 ? "1 " + uno : n + " " + varios;
export function cuenta(l: Ev[]) {
  const a = l.filter((e) => e.t == "Audiencia"), h = a.map((e) => e.h ?? "").filter((x) => HORA.test(x)).sort()[0], p = l.filter((e) => e.t == "Plazo").length, o = l.length - a.length - p, r: string[] = [];
  if (a.length) r.push(son(a.length, "audiencia", "audiencias") + (h ? (a.length > 1 ? ", la primera" : "") + " a las " + h12(h) : ""));
  if (p) r.push(son(p, "plazo", "plazos"));
  if (o) r.push(son(o, "pendiente", "pendientes"));
  return r.length > 1 ? r.slice(0, -1).join(", ") + " y " + r.at(-1) : r[0] ?? "";
}
// hecho(clase, fecha): el aviso ya mandado, si lo hay
export function decide(u: Usuario, hoy: string, ahora: number, hecho: (c: string, f: string) => { enterado: boolean } | undefined): Aviso[] {
  const n = min(HORA.test(u.n ?? "") ? u.n! : "18:00"), m = min(HORA.test(u.m ?? "") ? u.m! : "06:00"), r: Aviso[] = [], ma = mas(hoy, 1);
  const en = (d: number, h: number) => ahora >= d && ahora < h, dia = (f: string) => u.ev.filter((e) => e.f == f), especial = (e: Ev) => e.t == "Audiencia" || !!e.i;
  const l = dia(ma), v3 = dia(mas(hoy, 3)).filter((e) => e.t == "Plazo").length, t3 = v3 ? `En 3 días ${v3 == 1 ? "vence 1 plazo" : `vencen ${v3} plazos`}` : "";
  if (en(n, Math.min(n + 120, 1440)) && !hecho("noche", ma) && (l.length || v3)) r.push({ clase: "noche", fecha: ma, titulo: l.length ? "Mañana: " + cuenta(l) : t3, texto: (l.some((e) => e.i) ? "Hay algo importante. " : "") + (l.length && t3 ? t3 + ". " : "") + "Toque para ver la lista.", ttl: 36000, fuerte: l.some(especial) });
  const rep = Math.min(n + 120, 1410), no = hecho("noche", ma);
  if (en(rep, 1440) && no && !no.enterado && l.some(especial) && !hecho("repite", ma)) r.push({ clase: "repite", fecha: ma, titulo: "Recuerde. Mañana: " + cuenta(l), texto: "Toque «Enterado» para confirmar que lo vio.", ttl: 28800, fuerte: true });
  const d = dia(hoy), at = u.ev.filter((e) => e.f < hoy).length, ta = at ? son(at, "asunto atrasado", "asuntos atrasados") : "";
  if (en(m, m + 180) && !hecho("manana", hoy) && (d.length || at)) r.push({ clase: "manana", fecha: hoy, titulo: d.length ? "Hoy: " + cuenta(d) : "Tiene " + ta, texto: (d.length && at ? "Además, " + ta + ". " : "") + "Toque para ver la lista e ir tachando.", ttl: 28800, fuerte: d.some(especial) });
  for (const h of new Set(d.filter((e) => especial(e) && HORA.test(e.h ?? "")).map((e) => e.h!))) {
    const x = min(h), c = "antes" + h; if (x - 120 < m + 30 && m < x) continue;
    if (en(x - 120, x - 10) && !hecho(c, hoy)) { const q = d.filter((e) => e.h == h && especial(e)); r.push({ clase: c, fecha: hoy, titulo: (q.some((e) => e.t == "Audiencia") ? "Audiencia" : "Asunto importante") + " hoy a las " + h12(h), texto: "Toque para ver los detalles.", ttl: (x - ahora) * 60, fuerte: true }); }
  }
  return r;
}
