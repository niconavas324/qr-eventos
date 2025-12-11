// En functions/index.js
const admin = require('firebase-admin');
const functions = require('firebase-functions');

admin.initializeApp();

exports.createUser = functions.https.onCall(async (data, context) => {
  // Verificar si el usuario actual es admin
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Debe iniciar sesión');
  }

  const adminDoc = await admin.firestore()
    .collection('usuarios')
    .doc(context.auth.uid)
    .get();

  if (!adminDoc.exists || adminDoc.data().rol !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Requiere privilegios de administrador');
  }

  try {
    const userRecord = await admin.auth().createUser({
      email: data.email,
      password: data.password
    });

    // Crear el documento del usuario en Firestore
    await admin.firestore()
      .collection('usuarios')
      .doc(userRecord.uid)
      .set({
        email: data.email,
        rol: data.role,
        fecha_creacion: admin.firestore.FieldValue.serverTimestamp()
      });

    return { success: true, uid: userRecord.uid };
  } catch (error) {
    throw new functions.https.HttpsError('internal', error.message);
  }
});