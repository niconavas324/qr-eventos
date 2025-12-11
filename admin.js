document.addEventListener('DOMContentLoaded', () => {
    // Verificar autenticación y rol
    firebase.auth().onAuthStateChanged((user) => {
        if (!user) {
            window.location.href = 'index.html';
            return;
        }

        db.collection('usuarios').doc(user.uid).get()
            .then((doc) => {
                if (!doc.exists || doc.data().rol !== 'admin') {
                    window.location.href = 'index.html';
                } else {
                    initAdminPanel();
                }
            });
    });

    // Botón de cerrar sesión
    document.getElementById('logout-btn').addEventListener('click', () => {
        firebase.auth().signOut().then(() => {
            window.location.href = 'index.html';
        });
    });
    document.getElementById('btn-generate-qr').addEventListener('click', () => {
        window.location.href = 'creador.html'; // ruta para generar QR
    });

    document.getElementById('btn-validate-qr').addEventListener('click', () => {
        window.location.href = 'validador.html'; // ruta para validar QR
    });
});

function initAdminPanel() {
    loadUsers();
    loadStatistics();

    // Crear nuevo usuario
    document.getElementById('create-user-btn').addEventListener('click', createUser);
}

function loadUsers() {
    const usersTable = document.getElementById('users-list-body');
    usersTable.innerHTML = '';

    db.collection('usuarios').get()
        .then((querySnapshot) => {
            querySnapshot.forEach((doc) => {
                const user = doc.data();
                const row = document.createElement('tr');

                row.innerHTML = `
                    <td>${user.email}</td>
                    <td>${user.rol}</td>
                    <td>${user.fecha_creacion?.toDate().toLocaleDateString() || 'N/A'}</td>
                    <td>
                        <button class="btn-edit" data-id="${doc.id}">Editar</button>
                        <button class="btn-delete" data-id="${doc.id}">Eliminar</button>
                    </td>
                `;

                usersTable.appendChild(row);
            });

            // Agregar event listeners a los botones
            document.querySelectorAll('.btn-edit').forEach(btn => {
                btn.addEventListener('click', (e) => editUser(e.target.dataset.id));
            });

            document.querySelectorAll('.btn-delete').forEach(btn => {
                btn.addEventListener('click', (e) => deleteUser(e.target.dataset.id));
            });
        })
        .catch((error) => {
            console.error("Error cargando usuarios:", error);
        });
}

function loadStatistics() {
    // Total de entradas
    db.collection('entradas').get()
        .then((querySnapshot) => {
            document.getElementById('total-entries').textContent = querySnapshot.size;

            // Entradas validadas
            const validated = querySnapshot.docs.filter(doc => doc.data().usado).length;
            document.getElementById('validated-entries').textContent = validated;

            // Entradas por tipo
            const types = {};
            querySnapshot.forEach(doc => {
                const type = doc.data().tipo;
                types[type] = (types[type] || 0) + 1;
            });

            const typeList = document.getElementById('entries-by-type');
            typeList.innerHTML = '';
            for (const [type, count] of Object.entries(types)) {
                const li = document.createElement('li');
                li.textContent = `${type}: ${count}`;
                typeList.appendChild(li);
            }
        });
}

function createUser() {
    const email = document.getElementById('new-user-email').value;
    const password = document.getElementById('new-user-password').value;
    const role = document.getElementById('new-user-role').value;
    const message = document.getElementById('user-creation-message');

    if (!email || !password) {
        message.textContent = 'Email y contraseña son requeridos';
        message.style.color = 'red';
        return;
    }

    message.textContent = 'Creando usuario...';
    message.style.color = 'blue';

    // Crear usuario en Authentication
    firebase.auth().createUserWithEmailAndPassword(email, password)
        .then((userCredential) => {
            // Crear documento en Firestore
            return db.collection('usuarios').doc(userCredential.user.uid).set({
                email: email,
                rol: role,
                fecha_creacion: firebase.firestore.FieldValue.serverTimestamp()
            });
        })
        .then(() => {
            message.textContent = 'Usuario creado exitosamente!';
            message.style.color = 'green';
            loadUsers(); // Recargar lista de usuarios
        })
        .catch((error) => {
            message.textContent = `Error: ${error.message}`;
            message.style.color = 'red';
        });
}

function editUser(userId) {
    // Obtener datos del usuario
    db.collection('usuarios').doc(userId).get()
        .then((doc) => {
            if (!doc.exists) {
                throw new Error('Usuario no encontrado');
            }

            const user = doc.data();

            // Crear modal de edición
            const modalHtml = `
                <div id="edit-modal" class="modal">
                    <div class="modal-content">
                        <span class="close-modal">&times;</span>
                        <h2>Editar Usuario</h2>
                        <div class="form-group">
                            <label>Email:</label>
                            <input type="email" id="edit-email" value="${user.email}" disabled>
                        </div>
                        <div class="form-group">
                            <label>Rol:</label>
                            <select id="edit-role">
                                <option value="admin" ${user.rol === 'admin' ? 'selected' : ''}>Administrador</option>
                                <option value="creador" ${user.rol === 'creador' ? 'selected' : ''}>Creador</option>
                                <option value="validador" ${user.rol === 'validador' ? 'selected' : ''}>Validador</option>
                            </select>
                        </div>
                        <button id="save-changes">Guardar Cambios</button>
                        <p id="edit-message"></p>
                    </div>
                </div>
            `;

            // Insertar modal en el DOM
            document.body.insertAdjacentHTML('beforeend', modalHtml);

            // Configurar eventos del modal
            const modal = document.getElementById('edit-modal');
            const closeBtn = document.querySelector('.close-modal');
            const saveBtn = document.getElementById('save-changes');
            const message = document.getElementById('edit-message');

            // Mostrar modal
            modal.style.display = 'block';

            // Cerrar modal al hacer clic en X
            closeBtn.addEventListener('click', () => {
                modal.remove();
            });

            // Cerrar modal al hacer clic fuera
            window.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.remove();
                }
            });

            // Guardar cambios
            saveBtn.addEventListener('click', () => {
                const newRole = document.getElementById('edit-role').value;

                message.textContent = 'Guardando cambios...';
                message.style.color = 'blue';

                db.collection('usuarios').doc(userId).update({
                    rol: newRole
                })
                    .then(() => {
                        message.textContent = 'Cambios guardados correctamente!';
                        message.style.color = 'green';

                        // Cerrar modal y recargar después de 1.5 segundos
                        setTimeout(() => {
                            modal.remove();
                            loadUsers();
                        }, 1500);
                    })
                    .catch((error) => {
                        message.textContent = 'Error: ' + error.message;
                        message.style.color = 'red';
                    });
            });
        })
        .catch((error) => {
            console.error("Error al editar usuario:", error);
            alert('Error al cargar datos del usuario');
        });
}

function deleteUser(userId) {
    if (!confirm('¿Estás seguro de eliminar este usuario? Esta acción no se puede deshacer.')) {
        return;
    }

    // Mostrar indicador de carga
    const button = document.querySelector(`.btn-delete[data-id="${userId}"]`);
    const originalText = button.textContent;
    button.textContent = 'Eliminando...';
    button.disabled = true;

    // Eliminar directamente de Firestore
    db.collection('usuarios').doc(userId).delete()
        .then(() => {
            // Recargar lista de usuarios
            loadUsers();
            alert('Usuario eliminado exitosamente');
        })
        .catch((error) => {
            console.error("Error eliminando usuario:", error);
            alert('Error al eliminar usuario: ' + error.message);
            button.textContent = originalText;
            button.disabled = false;
        });
}