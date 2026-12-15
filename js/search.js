/* Geocoding Nominatim: hanya saat dikirim (tanpa autocomplete), maks. 1 permintaan/detik, hasil di-cache. */
const osmCache = new Map();
let osmQueue = Promise.resolve();

function osmFetch(path) {
  if (osmCache.has(path)) return Promise.resolve(osmCache.get(path));
  const job = osmQueue.then(async () => {
    const res = await fetch(CONFIG.nominatim + path, { headers: { 'Accept-Language': 'id' } });
    if (!res.ok) throw new Error('Layanan pencarian menolak permintaan (' + res.status + ').');
    const data = await res.json();
    osmCache.set(path, data);
    return data;
  });
  osmQueue = job.catch(() => {}).then(() => new Promise(r => setTimeout(r, 1100)));
  return job;
}

function initSearch(map) {
  const input = document.getElementById('searchInput');
  const list = document.getElementById('results');
  let marker, seq = 0;

  const note = (text) => {
    const li = document.createElement('li');
    li.className = 'note'; li.textContent = text;
    list.replaceChildren(li); list.hidden = false;
  };
  const item = (title, sub, onPick) => {
    const li = document.createElement('li'), btn = document.createElement('button'), small = document.createElement('small');
    btn.type = 'button'; btn.textContent = title; small.textContent = sub;
    btn.append(small); btn.addEventListener('click', onPick); li.append(btn);
    return li;
  };

  async function run(query) {
    const mine = ++seq;
    note('Mencari…');
    const [w, s, e, n] = CONFIG.bbox;
    try {
      const data = await osmFetch(`/search?format=jsonv2&limit=6&countrycodes=id&bounded=1&viewbox=${w},${n},${e},${s}&q=${encodeURIComponent(query)}`);
      if (mine !== seq) return;
      if (!data.length) return note('Lokasi tidak ditemukan di Banda Aceh.');
      list.replaceChildren(...data.map(r => {
        const parts = r.display_name.split(', ');
        return item(parts[0], parts.slice(1, 4).join(', '), () => {
          list.hidden = true; input.value = parts[0];
          marker?.remove();
          marker = new maplibregl.Marker({ color: '#2f7cf6' }).setLngLat([+r.lon, +r.lat]).addTo(map);
          smoothFly(map, [+r.lon, +r.lat], 14.5);
        });
      }));
      list.hidden = false;
    } catch (err) {
      if (mine === seq) note('Pencarian gagal. Periksa koneksi internet lalu coba lagi.');
    }
  }

  document.getElementById('searchForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const q = input.value.trim();
    if (q) run(q);
  });
  input.addEventListener('focus', () => {
    if (input.value) return;
    list.replaceChildren(...CONFIG.kecamatan.map(k => item(k, 'Kecamatan', () => { input.value = k; list.hidden = true; selectDistrict(map, k); })));
    list.hidden = false;
  });
  input.addEventListener('input', () => {
    seq++; list.hidden = true;
    if (!input.value) { marker?.remove(); }
  });
  document.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('.search')) list.hidden = true; });
  input.closest('.search').addEventListener('keydown', (ev) => { if (ev.key === 'Escape') list.hidden = true; });
}
