const fileInput = document.getElementById('file-input');
const grid = document.getElementById('grid');
const emptyMsg = document.getElementById('empty-msg');

// Modal elements
const modal = document.getElementById('modal');
const previewImg = document.getElementById('preview-img');
const categoriaSelect = document.getElementById('categoria');
const colorSelect = document.getElementById('color');
const temporadaSelect = document.getElementById('temporada');
const saveBtn = document.getElementById('save-btn');
const cancelBtn = document.getElementById('cancel-btn');

const DB_NAME = 'mi-armario-db';
const STORE = 'prendas';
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

    const info = p.categoria ? `${p.categoria} · ${p.color}` : 'Sin detalles';

    div.innerHTML = `
      <img src="${url}" alt="${p.name}">
      <span class="delete-btn" data-id="${p.id}">×</span>
      <div class="item-info">${info}</div>
    `;
    grid.appendChild(div);
  }

  // Event listeners para eliminar
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = Number(e.target.dataset.id);
      await deletePrenda(id);
      render();
    });
  });
}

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

render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js');
}
