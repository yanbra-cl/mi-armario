const fileInput = document.getElementById('file-input');
const grid = document.getElementById('grid');
const emptyMsg = document.getElementById('empty-msg');

const DB_NAME = 'mi-armario-db';
const STORE = 'prendas';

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

async function addPrenda(file) {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).add({ blob: file, name: file.name, createdAt: Date.now() });
  return new Promise((resolve) => { tx.oncomplete = resolve; });
}

async function getPrendas() {
  const db = await openDB();
  const tx = db.transaction(STORE, 'readonly');
  const req = tx.objectStore(STORE).getAll();
  return new Promise((resolve) => { req.onsuccess = () => resolve(req.result); });
}

async function render() {
  const prendas = await getPrendas();
  grid.innerHTML = '';
  emptyMsg.style.display = prendas.length ? 'none' : 'block';

  for (const p of prendas) {
    const url = URL.createObjectURL(p.blob);
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = `<img src="${url}" alt="${p.name}">`;
    grid.appendChild(div);
  }
}

fileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files);
  for (const f of files) await addPrenda(f);
  fileInput.value = '';
  render();
});

render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js');
}
