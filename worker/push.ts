// 웹 푸시(RFC 8030 · 8291 · 8292) 직접 구현: 서명 키는 D1 에 한 번 만들어 둔다.
const enc = new TextEncoder();
const b64u = (buf: ArrayBuffer | Uint8Array) => {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of u) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const concat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

export type Sub = { endpoint: string; p256dh: string; auth: string };

async function vapid(db: D1Database) {
  let row = await db.prepare("SELECT pub, priv FROM push_key WHERE id = 1").first<{ pub: string; priv: string }>();
  if (!row) {
    const kp = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const pub = b64u((await crypto.subtle.exportKey("raw", kp.publicKey)) as ArrayBuffer);
    const priv = JSON.stringify(await crypto.subtle.exportKey("jwk", kp.privateKey));
    await db.prepare("INSERT OR IGNORE INTO push_key (id, pub, priv) VALUES (1, ?, ?)").bind(pub, priv).run();
    row = (await db.prepare("SELECT pub, priv FROM push_key WHERE id = 1").first<{ pub: string; priv: string }>())!;
  }
  return row;
}
export const publicKey = async (db: D1Database) => (await vapid(db)).pub;

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8));
}

export async function encrypt(sub: Sub, payload: string) {
  const ua = unb64u(sub.p256dh), authSecret = unb64u(sub.auth);
  const eph = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const asPub = new Uint8Array((await crypto.subtle.exportKey("raw", eph.publicKey)) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey } as any, eph.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(enc.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, concat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, body);
}

async function authHeader(db: D1Database, endpoint: string) {
  const { pub, priv } = await vapid(db);
  const key = await crypto.subtle.importKey("jwk", JSON.parse(priv), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:noreply@baze.cloud" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${head}.${claims}`));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${pub}`;
}

/** 한 기기에 알림을 보낸다. 기기가 사라졌으면(404/410) 목록에서 지운다. */
export async function sendPush(db: D1Database, sub: Sub, msg: { title: string; body: string; url: string; tag?: string }) {
  try {
    const r = await fetch(sub.endpoint, {
      method: "POST",
      headers: { authorization: await authHeader(db, sub.endpoint), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400", urgency: "high" },
      body: await encrypt(sub, JSON.stringify(msg)),
    });
    if (r.status === 404 || r.status === 410) await db.prepare("DELETE FROM push_sub WHERE endpoint = ?").bind(sub.endpoint).run();
    else if (!r.ok) console.log("push failed", r.status);
  } catch (e) { console.log("push error", String(e)); }
}

export async function notify(db: D1Database, where: { role: "admin" } | { studentId: number }, msg: { title: string; body: string; url: string; tag?: string }) {
  const q = "role" in where ? db.prepare("SELECT endpoint, p256dh, auth FROM push_sub WHERE role = 'admin' LIMIT 20") : db.prepare("SELECT endpoint, p256dh, auth FROM push_sub WHERE student_id = ? LIMIT 10").bind(where.studentId);
  const subs = (await q.all<Sub>()).results;
  await Promise.all(subs.map(s => sendPush(db, s, msg)));
}
