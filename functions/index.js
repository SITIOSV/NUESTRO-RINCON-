const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
const crypto = require('node:crypto');

initializeApp();
const db = getFirestore();
const auth = getAuth();
const REGION = 'us-central1';
const CODE_TTL_MS = 15 * 60 * 1000;
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function requireAuth(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Inicia una sesión anónima primero.');
  return request.auth.uid;
}
async function requireAdmin(uid) {
  const snap = await db.doc(`users/${uid}`).get();
  if (!snap.exists || snap.get('status') !== 'active' || snap.get('role') !== 'admin') {
    throw new HttpsError('permission-denied', 'Solo el administrador puede realizar esta acción.');
  }
}
function newCode() {
  let out = '';
  for (let i = 0; i < 8; i++) out += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  return out;
}
const hashCode = (code) => crypto.createHash('sha256').update(String(code).toUpperCase()).digest('hex');

// Ejecutar una sola vez después de crear el primer usuario anónimo: usar el script
// local bootstrap-admin.js con credenciales de Admin SDK, nunca desde el navegador.
exports.createPairingCode = onCall({ region: REGION, maxInstances: 3 }, async (request) => {
  const uid = requireAuth(request);
  await requireAdmin(uid);
  const role = request.data?.role === 'admin' ? 'admin' : 'partner';
  const code = newCode();
  const codeHash = hashCode(code);
  const expiresAt = Timestamp.fromMillis(Date.now() + CODE_TTL_MS);
  await db.runTransaction(async (tx) => {
    tx.create(db.doc(`pairingCodes/${codeHash}`), {
      role, createdBy: uid, createdAt: FieldValue.serverTimestamp(), expiresAt,
      used: false, attempts: 0
    });
  });
  return { code, expiresInSeconds: CODE_TTL_MS / 1000 };
});

exports.redeemPairingCode = onCall({ region: REGION, maxInstances: 5 }, async (request) => {
  const uid = requireAuth(request);
  const code = String(request.data?.code || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(code)) throw new HttpsError('invalid-argument', 'Código inválido.');
  const codeHash = hashCode(code);
  let role = null;
  const attemptRef = db.doc(`pairingAttempts/${uid}`);
  await db.runTransaction(async (tx) => {
    const attemptSnap = await tx.get(attemptRef);
    const attempts = attemptSnap.exists ? (attemptSnap.get('count') || 0) : 0;
    const resetAt = attemptSnap.exists ? attemptSnap.get('resetAt') : null;
    const activeCount = resetAt && resetAt.toMillis() > Date.now() ? attempts : 0;
    if (activeCount >= 20) throw new HttpsError('resource-exhausted', 'Demasiados intentos. Prueba más tarde.');
    tx.set(attemptRef, { count: activeCount + 1, resetAt: Timestamp.fromMillis(Date.now() + 60 * 60 * 1000) });
    const ref = db.doc(`pairingCodes/${codeHash}`);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'El código no existe o ya venció.');
    const data = snap.data();
    if (data.used || data.expiresAt.toMillis() < Date.now()) throw new HttpsError('deadline-exceeded', 'El código ya venció o fue utilizado.');
    if ((data.attempts || 0) >= 10) throw new HttpsError('resource-exhausted', 'Demasiados intentos. Genera otro código.');
    role = data.role;
    tx.update(ref, { used: true, usedBy: uid, usedAt: FieldValue.serverTimestamp() });
    tx.set(db.doc(`users/${uid}`), {
      role, status: 'active', linkedAt: FieldValue.serverTimestamp(),
      linkedBy: data.createdBy, authProvider: 'anonymous'
    });
    tx.set(db.doc(`devices/${uid}`), {
      uid, role, status: 'active', linkedAt: FieldValue.serverTimestamp(),
      lastSeenAt: FieldValue.serverTimestamp(), userAgent: String(request.rawRequest?.headers?.['user-agent'] || '').slice(0, 180)
    });
  });
  await auth.setCustomUserClaims(uid, { role, active: true });
  return { ok: true, role };
});

exports.revokeDevice = onCall({ region: REGION, maxInstances: 3 }, async (request) => {
  const adminUid = requireAuth(request);
  await requireAdmin(adminUid);
  const targetUid = String(request.data?.uid || '');
  if (!targetUid || targetUid === adminUid) throw new HttpsError('invalid-argument', 'Dispositivo no válido.');
  await db.doc(`users/${targetUid}`).set({ status: 'revoked', revokedAt: FieldValue.serverTimestamp(), revokedBy: adminUid }, { merge: true });
  await db.doc(`devices/${targetUid}`).set({ status: 'revoked', revokedAt: FieldValue.serverTimestamp() }, { merge: true });
  try { await auth.setCustomUserClaims(targetUid, { role: 'revoked', active: false }); await auth.revokeRefreshTokens(targetUid); } catch (_) {}
  return { ok: true };
});
