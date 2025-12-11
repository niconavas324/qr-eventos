let currentQR = null;

function generarQR() {
  const tipo = document.getElementById('tipo-entrada').value;
  if (!tipo) { alert("Por favor seleccione un tipo de entrada"); return; }

  const campoNombre = document.getElementById('campo-nombre');
  if (tipo === "specialguest") {
    campoNombre.classList.remove('hidden');
  } else {
    campoNombre.classList.add('hidden');
  }

  const nombreInvitado = (tipo === "specialguest")
    ? document.getElementById('nombre-invitado').value.trim()
    : '';

  if (tipo === "specialguest" && !nombreInvitado) {
    alert("Por favor ingrese el nombre del invitado");
    return;
  }

  const qrElement = document.getElementById('qr-code');
  while (qrElement.firstChild) qrElement.removeChild(qrElement.firstChild);

  if (!db) { alert("Error: Base de datos no disponible"); return; }

  db.collection('contador').doc('entradas').get()
    .then((doc) => {
      const ultimoNumero = doc.exists ? (doc.data().ultimo || 0) : 0;
      const nuevoNumero = ultimoNumero + 1;
      const nuevoNumeroFormateado = String(nuevoNumero).padStart(5, '0');

      const img = new Image();
      img.src = `assets/backgrounds/${tipo}.png`;

      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width; canvas.height = img.height;
        const ctx = canvas.getContext('2d');

        // Fondo
        ctx.drawImage(img, 0, 0);

        // QR temporal
        const qrTempCanvas = document.createElement('canvas');
        QRCode.toCanvas(qrTempCanvas, nuevoNumeroFormateado, { width: 650, margin: 1 }, (err) => {
          if (err) { alert("Error al generar QR"); return; }

          const x = (canvas.width - qrTempCanvas.width) / 2;
          const y = (canvas.height - qrTempCanvas.height) / 2;
          ctx.drawImage(qrTempCanvas, x, y);

          // Nombre (special guest)
          if (tipo === "specialguest" && nombreInvitado) {
            ctx.font = 'bold 90px "Playfair Display", serif';
            ctx.fillStyle = '#557f4b';
            ctx.textAlign = 'center';
            ctx.fillText(nombreInvitado, canvas.width / 2, y + qrTempCanvas.height + 180);
          }

          // Número
          ctx.font = '900 90px Arial Black, Helvetica Neue, sans-serif';
          ctx.fillStyle = '#222';
          ctx.textAlign = 'center';
          let numeroPosY = y + qrTempCanvas.height + 80;
          if (tipo === "specialguest" && nombreInvitado) numeroPosY += 10;
          ctx.fillText(nuevoNumeroFormateado, canvas.width / 2, numeroPosY);

          qrElement.appendChild(canvas);

          currentQR = { numero: nuevoNumeroFormateado, tipo, nombre: nombreInvitado };
          document.getElementById('numero-entrada').textContent = `Numero: ${nuevoNumeroFormateado}`;
          document.getElementById('qr-result').classList.remove('hidden');

          const entradaData = {
            numero: nuevoNumero,
            tipo,
            usado: false,
            fecha: firebase.firestore.FieldValue.serverTimestamp(),
            ...(tipo === "specialguest" && { nombre: nombreInvitado })
          };

          // Guarda entrada y actualiza contador
          db.collection('entradas').doc(nuevoNumeroFormateado).set(entradaData)
            .then(() => db.collection('contador').doc('entradas').set({ ultimo: nuevoNumero }, { merge: true }))
            .then(() => {
              // Refresca contadores por si el usuario tiene abierta la sección
              loadGeneratedStats();
            })
            .catch((e) => alert("Error al guardar: " + e.message));
        });
      };

      img.onerror = () => {
        alert(`No se pudo cargar assets/backgrounds/${tipo}.png`);
      };
    })
    .catch((error) => {
      alert("Error al generar QR: " + error.message);
    });
}

function descargarQR() {
  if (!currentQR) { alert("Primero debe generar un código QR"); return; }
  const canvas = document.querySelector('#qr-code canvas');
  if (!canvas) { alert("No se encontró el código QR para descargar"); return; }
  const link = document.createElement('a');
  link.download = `entrada-${currentQR.numero}.png`;
  link.href = canvas.toDataURL();
  link.click();
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('tipo-entrada').addEventListener('change', function() {
    const campoNombre = document.getElementById('campo-nombre');
    (this.value === "specialguest") ? campoNombre.classList.remove('hidden') : campoNombre.classList.add('hidden');
  });
});

/* --------- ESTADÍSTICAS --------- */
function loadGeneratedStats() {
  if (!db) return;
  db.collection("entradas").get()
    .then((qs) => {
      let total = 0, preventa = 0, fase1 = 0, fase2 = 0, specialguest = 0;
      qs.forEach((d) => {
        const { tipo } = d.data();
        total++;
        if (tipo === "preventa") preventa++;
        else if (tipo === "fase1") fase1++;
        else if (tipo === "fase2") fase2++;
        else if (tipo === "specialguest") specialguest++;
      });
      // Pinta los contadores
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set("total-entradas", total);
      set("total-preventa", preventa);
      set("total-fase1", fase1);
      set("total-fase2", fase2);
      set("total-specialguest", specialguest);
    })
    .catch((e) => console.error("Error al obtener estadísticas:", e));
}

/* Alterna secciones: estadísticas aparece DEBAJO del ticket */
function mostrarSeccion(seccion) {
  const estadisticas = document.getElementById('estadisticas-section');
  const formGrid = document.querySelector('.form-grid');
  const resultadoQR = document.getElementById('qr-result');

  if (seccion === 'estadisticas') {
    estadisticas.classList.toggle('hidden');   // alternar
    if (!estadisticas.classList.contains('hidden')) {
      loadGeneratedStats();
      // desplazarse para verla debajo del ticket
      setTimeout(() => estadisticas.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  } else {
    // Mostrar generador siempre
    if (formGrid) formGrid.classList.remove('hidden');
    if (resultadoQR) resultadoQR.classList.remove('hidden');
    estadisticas.classList.add('hidden');
  }
}
