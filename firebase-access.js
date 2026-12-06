/* Acceso por dispositivo: Firebase Anonymous Auth + código de un solo uso. */
(async function () {
  const cfg = window.NR_FIREBASE_CONFIG;
  const status = document.getElementById('fb-status');
  const codeInput = document.getElementById('fb-code');
  const redeemBtn = document.getElementById('fb-redeem');
  const createBtn = document.getElementById('fb-create');
  const codeOut = document.getElementById('fb-code-out');
  const say = (s) => { if (status) status.textContent = s; };
  if (!cfg || !cfg.apiKey || cfg.apiKey === 'TU_API_KEY') { say('Falta configurar Firebase: crea firebase-config.js a partir del ejemplo.'); return; }
  try {
    const [appMod, authMod, fnMod, dbMod] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js'),
      import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js')
    ]);
    const app = appMod.initializeApp(cfg);
    const auth = authMod.getAuth(app);
    const functions = fnMod.getFunctions(app, 'us-central1');
    const createCode = fnMod.httpsCallable(functions, 'createPairingCode');
    const redeemCode = fnMod.httpsCallable(functions, 'redeemPairingCode');
    const me = auth.currentUser || (await authMod.signInAnonymously(auth)).user;
    window.NR_FIREBASE = { app, auth, functions, db: dbMod.getFirestore(app), uid: me.uid };
    const userRef = dbMod.doc(dbMod.getFirestore(app), 'users', me.uid);
    const userSnap = await dbMod.getDoc(userRef);
    if (userSnap.exists() && userSnap.data().status === 'active') {
      const role = userSnap.data().role;
      say(role === 'admin' ? 'Dispositivo autorizado: administrador.' : 'Dispositivo autorizado: ella.');
      document.documentElement.dataset.firebaseRole = role;
    } else say('Este dispositivo aún no está vinculado. Introduce el código que te compartieron.');
    if (redeemBtn) redeemBtn.addEventListener('click', async () => {
      redeemBtn.disabled = true; say('Verificando código…');
      try {
        const result = await redeemCode({ code: codeInput.value });
        await auth.currentUser.getIdToken(true);
        say(result.data.role === 'admin' ? 'Dispositivo vinculado como administrador.' : 'Dispositivo vinculado correctamente.');
        document.documentElement.dataset.firebaseRole = result.data.role;
      } catch (e) { say(e.message || 'No se pudo vincular. Revisa el código.'); }
      finally { redeemBtn.disabled = false; }
    });
    if (createBtn) createBtn.addEventListener('click', async () => {
      createBtn.disabled = true; say('Generando código…');
      try {
        const result = await createCode({ role: 'partner' });
        codeOut.textContent = result.data.code + ' · válido por 15 minutos';
        say('Código creado. Compártelo con el otro dispositivo.');
      } catch (e) { say(e.message || 'No se pudo generar el código. Solo el administrador puede hacerlo.'); }
      finally { createBtn.disabled = false; }
    });
  } catch (e) { console.error(e); say('No se pudo conectar con Firebase. Revisa la configuración del proyecto.'); }
})();
