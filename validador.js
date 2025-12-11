document.addEventListener('DOMContentLoaded', () => {
    const video = document.getElementById('scanner');
    const resultElement = document.getElementById('result');
    const entradaInfo = document.getElementById('entrada-info');
    const popup = document.getElementById('popup-error');
    const popupMessage = document.getElementById('popup-message');
    let scanning = true;
    let hideInfoTimeout = null;


    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.jsQR) {
        resultElement.textContent = "Navegador no compatible. Usa Chrome, Firefox o Safari movil.";
        return;
    }

    resultElement.textContent = "Solicitando acceso a la camara...";

    navigator.mediaDevices.getUserMedia({
        video: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 }
        }
    }).then(function(stream) {
        resultElement.textContent = "Escaneando codigo QR...";
        video.srcObject = stream;
        video.setAttribute('playsinline', true);

        video.onloadedmetadata = () => {
            video.play();
            tick();
        };
    }).catch(err => {
        resultElement.innerHTML = '<p class="error">No se pudo acceder a la cámara</p>';
    });

    function tick() {
        if (!scanning) return;

        if (video.readyState === video.HAVE_ENOUGH_DATA) {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            try {
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, canvas.width, canvas.height);

                if (code) {
                    scanning = false;
                    validateEntrada(code.data);
                    return;
                }
            } catch (e) {
                console.error("Error jsQR:", e);
            }
        }

        requestAnimationFrame(tick);
    }

    async function validateEntrada(numero) {
        try {
            const doc = await db.collection("entradas").doc(numero).get();
            if (doc.exists) {
                const data = doc.data();
                if (!data.usado) {
                    entradaInfo.innerHTML = `
                    <h2>ENTRADA #${data.numero}</h2>
                    <p class="tipo-${data.tipo}">${data.tipo.toUpperCase()}</p>
                     <p>✅ ENTRADA VÁLIDA</p>
                    `;
                    entradaInfo.classList.remove('invalid', 'hidden');
                    entradaInfo.classList.add('valid');

                    // Limpiar cualquier temporizador anterior
                    clearTimeout(hideInfoTimeout);

                    // Iniciar nuevo temporizador para ocultar después de 10 segundos
                    hideInfoTimeout = setTimeout(() => {
                        entradaInfo.classList.add('hidden');
                        entradaInfo.classList.remove('valid');
                    }, 10000); // 10000 milisegundos = 10 segundos


                    window.playSuccessSound?.();
                    await db.collection("entradas").doc(numero).update({
                        usado: true,
                        fecha_validacion: firebase.firestore.FieldValue.serverTimestamp()
                    });

                    setTimeout(() => {
                        entradaInfo.classList.add('hidden');
                        scanning = true;
                        requestAnimationFrame(tick);
                    }, 3000);

                    if (navigator.vibrate){
                        navigator.vibrate(100);
                    }


                } else {
                    showPopup("ENTRADA YA USADA");
                }
            } else {
                showPopup("ENTRADA NO VÁLIDA");
            }
        } catch (error) {
            console.error("Error validando:", error);
            showPopup("Error al validar");
        }
    }

    function showPopup(message) {
        popupMessage.textContent = message;
        popup.classList.remove('hidden');
        entradaInfo.classList.remove('valid');
        entradaInfo.classList.add('hidden');

        // Vibrar en error
        if (navigator.vibrate) {
            navigator.vibrate([150, 100, 150]); // vibración con patrón
        }

        window.playErrorSound?.();
    }

    window.cerrarPopup = function() {
        popup.classList.add('hidden');
        scanning = true;
        requestAnimationFrame(tick);
    };
});

function mostrarSeccion(seccion) {
    const scannerSection = document.getElementById('scanner-section');
    const estadisticasSection = document.getElementById('estadisticas-section');

    if (seccion === 'scanner') {
        scannerSection.classList.remove('hidden');
        estadisticasSection.classList.add('hidden');
    } else if (seccion === 'estadisticas') {
        scannerSection.classList.add('hidden');
        estadisticasSection.classList.remove('hidden');
    }
}

function actualizarEstadisticas() {
    db.collection("entradas").onSnapshot((querySnapshot) => {
        let total = 0;
        let usadas = 0;

        querySnapshot.forEach((doc) => {
            total++;
            if (doc.data().usado) usadas++;
        });

        document.getElementById('total-entradas').textContent = total;
        document.getElementById('entradas-validadas').textContent = usadas;
        document.getElementById('entradas-restantes').textContent = total - usadas;
    });
}

actualizarEstadisticas(); // Inicia el listener de estadísticas