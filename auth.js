function login() {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    firebase.auth().signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            // Verificar si existe en la colección usuarios
            return db.collection('usuarios').doc(userCredential.user.uid).get();
        })
        .then((doc) => {
            if (!doc.exists) {
                // Crear documento si no existe (solo para desarrollo)
                return db.collection('usuarios').doc(userCredential.user.uid).set({
                    email: email,
                    rol: 'admin', // Rol por defecto
                    fecha_creacion: firebase.firestore.FieldValue.serverTimestamp()
                }).then(() => {
                    return db.collection('usuarios').doc(userCredential.user.uid).get();
                });
            }
            return doc;
        })
        .then((doc) => {
            const userData = doc.data();
            localStorage.setItem('userRole', userData.rol);

            switch(userData.rol) {
                case 'admin': window.location.href = 'admin.html'; break;
                case 'creador': window.location.href = 'creador.html'; break;
                case 'validador': window.location.href = 'validador.html'; break;
                default: showError('Rol no reconocido');
            }
        })
        .catch((error) => {
            showError(error.message);
        });
}