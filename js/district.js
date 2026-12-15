/* Kecamatan: batas (OpenStreetMap), luas, dan komposisi kelas bahaya dari raster InaRISK. */
const districtCache = new Map();
const polygonsOf = (g) => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;

/* Luas pada bola bumi (km²); ring pertama = luar, sisanya lubang. */
function areaKm2(geometry) {
  const rad = Math.PI / 180, R = 6371.0088;
  const ring = (c) => {
    let sum = 0;
    for (let i = 0; i < c.length - 1; i++)
      sum += (c[i + 1][0] - c[i][0]) * rad * (2 + Math.sin(c[i][1] * rad) + Math.sin(c[i + 1][1] * rad));
    return Math.abs(sum * R * R / 2);
  };
  return polygonsOf(geometry).reduce((t, p) => t + ring(p[0]) - p.slice(1).reduce((h, r) => h + ring(r), 0), 0);
}

function boundsOf(geometry) {
  const b = [180, 90, -180, -90];
  polygonsOf(geometry).forEach(p => p[0].forEach(([x, y]) => {
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
  }));
  return b;
}

const mercator = ([lng, lat]) => [lng * 20037508.342789244 / 180,
  Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 6378137];

/* Hitung piksel berwarna di dalam poligon. Hasil: persen luas per kelas. */
async function hazardShare(geometry) {
  const b = boundsOf(geometry), [x0, y0] = mercator([b[0], b[1]]), [x1, y1] = mercator([b[2], b[3]]);
  const scale = 600 / Math.max(x1 - x0, y1 - y0);
  const w = Math.max(1, Math.round((x1 - x0) * scale)), h = Math.max(1, Math.round((y1 - y0) * scale));
  const url = inariskTiles().replace('{bbox-epsg-3857}', [x0, y0, x1, y1].join(',')).replace('size=256,256', `size=${w},${h}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error('InaRISK');
  const image = await createImageBitmap(await res.blob());

  const ctxOf = () => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  const data = ctxOf(), mask = ctxOf();
  data.drawImage(image, 0, 0, w, h);
  mask.beginPath();
  polygonsOf(geometry).forEach(p => p.forEach(r => r.forEach((pt, i) => {
    const [x, y] = mercator(pt);
    mask[i ? 'lineTo' : 'moveTo']((x - x0) / (x1 - x0) * w, (y1 - y) / (y1 - y0) * h);
  })));
  mask.fill('evenodd');

  const px = data.getImageData(0, 0, w, h).data, inside = mask.getImageData(0, 0, w, h).data;
  const colors = { tinggi: [255, 59, 48], sedang: [255, 159, 10], rendah: [52, 199, 89] };
  const count = { tinggi: 0, sedang: 0, rendah: 0 };
  let total = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (inside[i + 3] < 128) continue;
    total++;
    if (px[i + 3] < 128) continue;
    for (const [k, c] of Object.entries(colors))
      if (Math.abs(px[i] - c[0]) + Math.abs(px[i + 1] - c[1]) + Math.abs(px[i + 2] - c[2]) < 30) { count[k]++; break; }
  }
  if (!total) throw new Error('kosong');
  const pct = (n) => Math.round(n / total * 1000) / 10;
  return { persen_tinggi: pct(count.tinggi), persen_sedang: pct(count.sedang), persen_rendah: pct(count.rendah) };
}

async function getDistrict(name) {
  const cached = districtCache.get(name);
  if (cached && 'persen_tinggi' in cached.properties) return cached;
  let geometry = cached?.geometry;
  if (!geometry) {
    const list = await osmFetch(`/search?format=jsonv2&limit=5&countrycodes=id&polygon_geojson=1&q=${encodeURIComponent(name + ', Banda Aceh')}`);
    geometry = list.find(r => r.category === 'boundary' && /Polygon/.test(r.geojson?.type))?.geojson;
    if (!geometry) throw new Error('batas');
  }
  const feature = { type: 'Feature', geometry, properties: {
    nama: name, kota: 'Banda Aceh', luas_km2: Math.round(areaKm2(geometry) * 100) / 100,
    sumber_batas: 'OpenStreetMap' } };
  try {
    Object.assign(feature.properties, await hazardShare(geometry), { sumber_bahaya: 'InaRISK BNPB (perkiraan dari piksel)' });
  } catch { /* batas tetap ditampilkan tanpa persentase */ }
  districtCache.set(name, feature);
  return feature;
}

let districtSeq = 0;
async function selectDistrict(map, name) {
  const seq = ++districtSeq;
  clickSeq++;
  $('district').value = name;
  showFeature(`Kecamatan ${name}`, [['Status', 'Memuat batas dan data bahaya…']]);
  try {
    const f = await getDistrict(name);
    if (seq !== districtSeq) return;
    const data = { type: 'FeatureCollection', features: [f] };
    if (map.getSource('district')) map.getSource('district').setData(data);
    else {
      map.addSource('district', { type: 'geojson', data });
      map.addLayer({ id: 'district-line', type: 'line', source: 'district', paint: { 'line-color': '#2f7cf6', 'line-width': 3 } });
    }
    const b = boundsOf(f.geometry);
    const view = map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: innerWidth > 640 ? 120 : 50 });
    if (view) smoothFly(map, view.center, Math.min(view.zoom, 15));

    const p = f.properties, num = (v) => v.toLocaleString('id-ID');
    const rows = [['Luas (perkiraan)', `${num(p.luas_km2)} km²`]];
    if ('persen_tinggi' in p) rows.push(['Bahaya tinggi', `${num(p.persen_tinggi)}% wilayah`],
      ['Bahaya sedang', `${num(p.persen_sedang)}% wilayah`], ['Bahaya rendah', `${num(p.persen_rendah)}% wilayah`]);
    else rows.push(['Data bahaya', 'Server InaRISK tidak dapat diakses']);
    rows.push(['Sumber', 'Batas: OpenStreetMap · Bahaya: InaRISK BNPB']);
    showFeature(`Kecamatan ${name}`, rows);
  } catch {
    if (seq === districtSeq) showFeature(`Kecamatan ${name}`, [['Status', 'Batas kecamatan tidak dapat dimuat.']]);
  }
}

/* Dataset GeoJSON (spasial + atribut) untuk dikumpulkan bersama laporan. */
async function downloadDistricts() {
  const btn = $('download'), label = btn.textContent, features = [];
  btn.disabled = true;
  for (const [i, name] of CONFIG.kecamatan.entries()) {
    btn.textContent = `Menyiapkan ${i + 1}/${CONFIG.kecamatan.length}…`;
    try { features.push(await getDistrict(name)); } catch {}
  }
  btn.disabled = false; btn.textContent = label;
  if (!features.length) return toast('Dataset gagal dibuat. Periksa koneksi internet.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ type: 'FeatureCollection', features })], { type: 'application/geo+json' }));
  a.download = 'kecamatan_banda_aceh.geojson';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  const noHazard = features.filter(f => !('persen_tinggi' in f.properties)).length;
  toast(`${features.length} dari ${CONFIG.kecamatan.length} kecamatan diunduh` + (noHazard ? `, ${noHazard} tanpa data bahaya.` : '.'));
}

function initDistricts(map) {
  const select = $('district');
  CONFIG.kecamatan.forEach(k => select.add(new Option(k, k)));
  select.disabled = $('download').disabled = true;
  map.once('load', () => { select.disabled = $('download').disabled = false; });
  select.addEventListener('change', () => select.value && selectDistrict(map, select.value));
  $('download').addEventListener('click', downloadDistricts);
}
