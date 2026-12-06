// Uso local: GOOGLE_APPLICATION_CREDENTIALS=/ruta/service-account.json node scripts/bootstrap-firebase-admin.js <UID_ANONIMO>
// No subir la cuenta de servicio al repositorio. Este script concede el rol de admin al primer UID.
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const uid = process.argv[2];
if (!uid) throw new Error('Indica el UID anónimo que será el administrador inicial.');
initializeApp({ credential: applicationDefault() });
(async () => {
  await getFirestore().doc(`users/${uid}`).set({ role: 'admin', status: 'active', linkedAt: FieldValue.serverTimestamp(), authProvider: 'anonymous' });
  await getFirestore().doc(`devices/${uid}`).set({ uid, role: 'admin', status: 'active', linkedAt: FieldValue.serverTimestamp() });
  await getAuth().setCustomUserClaims(uid, { role: 'admin', active: true });
  console.log('Administrador inicial configurado para UID:', uid);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
