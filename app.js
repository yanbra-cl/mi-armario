const fileInput = document.getElementById('file-input');
const grid = document.getElementById('grid');
const emptyMsg = document.getElementById('empty-msg');

const modal = document.getElementById('modal');
const previewImg = document.getElementById('preview-img');
const categoriaSelect = document.getElementById('categoria');
const colorSelect = document.getElementById('color');
const temporadaSelect = document.getElementById('temporada');
const saveBtn = document.getElementById('save-btn');
const cancelBtn = document.getElementById('cancel-btn');

const apiKeyBtn = document.getElementById('api-key-btn');
const apiModal = document.getElementById('api-modal');
const apiKeyInput = document.getElementById('api-key-input');
const apiSaveBtn = document.getElementById('api-save-btn');
const apiCancelBtn = document.getElementById('api-cancel-btn');

const recommendBtn = document.getElementById('recommend-btn');
const climaSelect = document.getElementById('clima');
const ocasionInput = document.getElementById('ocasion');
const recommendResult = document.getElementById('recommend-result');
const recommendText = document.getElementById('recommend-text');
const clearHighlightBtn = document.getElementById('clear-highlight-btn');

const DB_NAME = 'mi-armario-db';
const STORE = 'prendas';
const API_KEY_STORAGE = 'gemini-api-key';
let archivoPendiente = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addPrenda(prenda) {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).add(prenda);
  return new Promise((resolve) => { tx.oncomplete = resolve; });
}

async function getPrendas() {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readonly');
  const req = tx.objectStore(STORE).getAll();
  return new Promise((resolve) => { req.onsuccess = () => resolve(req.result); });
}

async function deletePrenda(id) {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).delete(id);
  return new Promise((resolve) => { tx.oncomplete = resolve; });
}

async function render() {
  const prendas = await getPrendas();
  grid.innerHTML = '';
  emptyMsg.style.display = prendas.length ? 'none' : 'block';

  for (const p of prendas) {
    const url = URL.createObjectURL(p.blob);
    const div = document.createElement('div');
    div.className = 'item';
    div.dataset.id = p.id;
    const info = p.categoria ? `${p.categoria} · ${p.color}` : 'Sin detalles';

    div.innerHTML = `
      <img src="${url}" alt="${p.name}">
      <span class="delete-btn" data-id="${p.id}">×</span>
      <div class="item-info">${info}</div>
    `;
    grid.appendChild(div);
  }

  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = Number(e.target.dataset.id);
      await deletePrenda(id);
      render();
    });
  });
}

function clearHighlight() {
  document.querySelectorAll('.item').forEach(el => {
    el.classList.remove('highlighted', 'dimmed');
  });
  recommendResult.classList.add('hidden');
}

// --- Subida de prenda ---
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  archivoPendiente = file;
  previewImg.src = URL.createObjectURL(file);
  modal.classList.remove('hidden');
  fileInput.value = '';
});

cancelBtn.addEventListener('click', () => {
  modal.classList.add('hidden');
  archivoPendiente = null;
});

saveBtn.addEventListener('click', async () => {
  if (!archivoPendiente) return;
  await addPrenda({
    blob: archivoPendiente,
    name: archivoPendiente.name,
    categoria: categoriaSelect.value,
    color: colorSelect.value,
    temporada: temporadaSelect.value,
    createdAt: Date.now()
  });
  modal.classList.add('hidden');
  archivoPendiente = null;
  render();
});

// --- API Key ---
apiKeyBtn.addEventListener('click', () => {
  apiKeyInput.value = localStorage.getItem(API_KEY_STORAGE) || '';
  apiModal.classList.remove('hidden');
});

apiCancelBtn.addEventListener('click', () => {
  apiModal.classList.add('hidden');
});

apiSaveBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (key) localStorage.setItem(API_KEY_STORAGE, key);
  apiModal.classList.add('hidden');
});

// --- Recomendación con Gemini ---
async function recomendarOutfit() {
  const apiKey = localStorage.getItem(API_KEY_STORAGE);
  if (!apiKey) {
    alert('Primero configura tu API Key en el engranaje ⚙️');
    return;
  }

  const prendas = await getPrendas();
  if (prendas.length < 2) {
    alert('Agrega al menos 2 prendas para poder recomendar.');
    return;
  }

  const clima = climaSelect.value;
  const ocasion = ocasionInput.value.trim() || 'uso diario';

  const lista = prendas
    .filter(p => p.categoria)
    .map(p => `ID ${p.id}: ${p.categoria}, color ${p.color}, temporada ${p.temporada}`)
    .join('\n');

  const prompt = `Eres un estilista personal. Elige un outfit combinando prendas de esta lista:
${lista}

Contexto: clima ${clima}, ocasión: ${ocasion}.

Responde SOLO con un JSON válido con esta estructura exacta:
{"ids": [lista de IDs elegidos], "explicacion": "breve explicación en español de por qué combinan"}`;

  recommendText.textContent = 'Pensando...';
  recommendResult.classList.remove('hidden');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7 }
        })
      }
    );

    if (!res.ok) {
      const err = await res.text();
      throw new Error('Error API: ' + err);
    }

    const data = await res.json();
    let text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    // Limpiar posibles bloques markdown
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();

    const parsed = JSON.parse(text);
    const ids = parsed.ids || [];
    const explicacion = parsed.explicacion || 'Combinación recomendada.';

    clearHighlight();
    recommendResult.classList.remove('hidden');
    recommendText.textContent = explicacion;

    document.querySelectorAll('.item').forEach(el => {
      const id = Number(el.dataset.id);
      if (ids.includes(id)) el.classList.add('highlighted');
      else el.classList.add('dimmed');
    });
  } catch (err) {
    recommendText.textContent = 'No se pudo obtener recomendación: ' + err.message;
  }
}

recommendBtn.addEventListener('click', recomendarOutfit);
clearHighlightBtn.addEventListener('click', clearHighlight);

render();

// Desactivado temporalmente para pruebas
// if ('serviceWorker' in navigator) {
//   navigator.serviceWorker.register('service-worker.js');
// }
