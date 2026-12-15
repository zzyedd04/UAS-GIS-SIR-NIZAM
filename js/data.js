/* Konfigurasi sumber data. Semua layanan di sini tanpa API key. */
const CONFIG = {
  center: [95.3222, 5.5483],            // [bujur, lintang] pusat Banda Aceh
  cityZoom: 12.3,
  globeZoom: 1.4,
  bbox: [95.26, 5.49, 95.40, 5.62],     // barat, selatan, timur, utara
  basemap: 'https://tiles.openfreemap.org/styles/liberty',
  inarisk: 'https://gis.bnpb.go.id/server/rest/services/inarisk/INDEKS_BAHAYA_BANJIR/ImageServer',
  nominatim: 'https://nominatim.openstreetmap.org',
  // Citra satelit Esri World Imagery (wajib mencantumkan atribusi).
  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  // Isi mis. 'data/banjir.geojson' agar dataset Anda dimuat otomatis.
  datasetUrl: null,
  colors: { tinggi: '#ff3b30', sedang: '#ff9f0a', rendah: '#34c759', lain: '#8e8e93' },
  kecamatan: ['Baiturrahman','Banda Raya','Jaya Baru','Kuta Alam','Kuta Raja','Lueng Bata','Meuraxa','Syiah Kuala','Ulee Kareng']
};

/* Ambang kelas indeks bahaya (0–1). */
function classFromIndex(v) {
  if (!(v > 0)) return null;
  if (v <= 0.333333) return 'rendah';
  return v <= 0.666667 ? 'sedang' : 'tinggi';
}

/* Membaca kelas dari atribut dataset; tidak menebak bila atribut tidak ada. */
function classFromProps(props) {
  for (const [key, val] of Object.entries(props || {})) {
    if (!/kelas|bahaya|tingkat|rawan|hazard|class/i.test(key)) continue;
    const s = String(val).trim().toLowerCase();
    if (s.includes('tinggi') || s === 'high' || s === '3') return 'tinggi';
    if (s.includes('sedang') || s === 'medium' || s === '2') return 'sedang';
    if (s.includes('rendah') || s === 'low' || s === '1') return 'rendah';
  }
  return 'lain';
}

/* Validasi GeoJSON: hanya poligon, koordinat WGS84. */
function parseDataset(text) {
  let json;
  try { json = JSON.parse(text.replace(/^﻿/, '')); }
  catch { throw new Error('File bukan JSON yang valid.'); }
  const list = json?.type === 'FeatureCollection' ? json.features : json?.type === 'Feature' ? [json] : null;
  if (!Array.isArray(list)) throw new Error('File bukan GeoJSON FeatureCollection.');

  const bounds = [180, 90, -180, -90];
  const walk = (c) => {
    if (!Array.isArray(c) || !c.length) throw new Error('Geometri tidak lengkap.');
    if (typeof c[0] !== 'number') return c.forEach(walk);
    const [x, y] = c;
    if (!(Math.abs(x) <= 180 && Math.abs(y) <= 90))
      throw new Error('Koordinat bukan WGS84 (EPSG:4326). Reproyeksikan dulu di QGIS.');
    bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y);
  };

  const features = list.filter(f => /^(Multi)?Polygon$/.test(f?.geometry?.type));
  if (!features.length) throw new Error('Tidak ada poligon di dalam file.');
  features.forEach(f => walk(f.geometry.coordinates));

  const counts = { tinggi: 0, sedang: 0, rendah: 0, lain: 0 };
  const out = features.map((f, i) => {
    const kelas = classFromProps(f.properties);
    counts[kelas]++;
    return { type: 'Feature', id: i, geometry: f.geometry, properties: { ...f.properties, _kelas: kelas } };
  });
  return { geojson: { type: 'FeatureCollection', features: out }, bounds, counts, skipped: list.length - features.length };
}
