import postgres from "postgres";

/** Membaca DATABASE_URL, termasuk saat kata sandinya berisi simbol seperti @ ? # /. */
export function bacaAlamat(url: string) {
  const m = /^postgres(?:ql)?:\/\/([^:]+):(.*)@([^@/:?#]+)(?::(\d+))?\/([^@/?#]+)(?:\?[^@]*)?$/.exec(url.trim());
  if (!m) return null;
  const [, username, mentah, host, port, database] = m as unknown as string[];
  let password = mentah;
  // Hanya diurai kalau memang sudah di-encode penuh, misalnya p%40ss.
  if (/^[\w.~!*'()-]*(%[0-9A-Fa-f]{2}[\w.~!*'()-]*)+$/.test(mentah)) {
    try { password = decodeURIComponent(mentah); } catch {}
  }
  return { username: decodeURIComponent(username), password, host, port: Number(port ?? 5432), database };
}

export function buatKoneksi(alamat: NonNullable<ReturnType<typeof bacaAlamat>>, max: number) {
  const lokal = alamat.host === "localhost" || alamat.host === "127.0.0.1";
  return postgres({ ...alamat, max, ssl: lokal ? false : "require", connect_timeout: 15, onnotice: () => {} });
}
