import { z } from "zod";

export type Google = {
  clientId: string;
  clientSecret: string;
  /** Diganti saat pengujian supaya tidak memanggil Google sungguhan. */
  fetch?: typeof fetch;
};

const Klaim = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1),
  email: z.email(),
  email_verified: z.literal(true),
  name: z.string().optional(),
});

export function alamatLogin(g: Google, v: { redirectUri: string; state: string; nonce: string; challenge: string }) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: g.clientId,
    redirect_uri: v.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: v.state,
    nonce: v.nonce,
    code_challenge: v.challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return u.href;
}

/**
 * Menukar kode dari Google dengan identitas pengguna. Melempar error kalau ada yang tidak cocok.
 * Tanda tangan id_token tidak diperiksa karena token diterima langsung dari Google lewat HTTPS, bukan dari browser.
 */
export async function tukarKode(g: Google, v: { kode: string; verifier: string; nonce: string; redirectUri: string }) {
  const r = await (g.fetch ?? fetch)("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code: v.kode,
      client_id: g.clientId,
      client_secret: g.clientSecret,
      redirect_uri: v.redirectUri,
      grant_type: "authorization_code",
      code_verifier: v.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Google menolak penukaran kode (${r.status})`);
  const { id_token } = z.object({ id_token: z.string() }).parse(await r.json());
  const k = Klaim.parse(JSON.parse(Buffer.from(id_token.split(".")[1] ?? "", "base64url").toString()));
  if (k.aud !== g.clientId) throw new Error("id_token bukan untuk aplikasi ini");
  if (k.nonce !== v.nonce) throw new Error("nonce id_token tidak cocok");
  if (k.exp * 1000 <= Date.now()) throw new Error("id_token kedaluwarsa");
  const email = k.email.toLowerCase();
  return { sub: k.sub, email, name: k.name?.trim() || email };
}
