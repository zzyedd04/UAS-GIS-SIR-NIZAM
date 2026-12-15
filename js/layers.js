/* Layer InaRISK, batas kota, data unggahan, dan panel informasi. */
const $ = (id) => document.getElementById(id);

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}

function showFeature(title, rows) {
  $('featureTitle').textContent = title;
  const dl = $('featureBody');
  dl.replaceChildren();
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k;
    dd.textContent = v === null || v === '' ? '–' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    dl.append(dt, dd);
  }
  $('feature').hidden = false;
}

/* Server InaRISK mewarnai indeks menjadi 3 kelas; piksel tanpa data transparan. */
function inariskTiles() {
  const rule = {
    rasterFunction: 'Colormap',
    rasterFunctionArguments: {
      Colormap: [[1, 52, 199, 89], [2, 255, 159, 10], [3, 255, 59, 48]],
      Raster: {
        rasterFunction: 'Remap', outputPixelType: 'U8',
        rasterFunctionArguments: {
          InputRanges: [0.000001, 0.333333, 0.333333, 0.666667, 0.666667, 1.01],
          OutputValues: [1, 2, 3], AllowUnmatched: false, Raster: '$$'
        }
      }
    }
  };
  return `${CONFIG.inarisk}/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256` +
    `&format=png32&interpolation=RSP_NearestNeighbor&f=image&renderingRule=${encodeURIComponent(JSON.stringify(rule))}`;
}

const HIDE = (on) => (on ? 'visible' : 'none');
const classColor = ['match', ['get', '_kelas'], 'tinggi', CONFIG.colors.tinggi, 'sedang', CONFIG.colors.sedang,
  'rendah', CONFIG.colors.rendah, CONFIG.colors.lain];

/* Lapisan data ditempatkan di bawah label agar nama tempat tetap terbaca. */
const firstLabel = (map) => map.getStyle().layers.find(l => l.type === 'symbol')?.id;

function addInarisk(map) {
  map.addSource('inarisk', { type: 'raster', tiles: [inariskTiles()], tileSize: 256, minzoom: 8, maxzoom: 15, bounds: CONFIG.bbox });
  map.addLayer({ id: 'inarisk', type: 'raster', source: 'inarisk', paint: { 'raster-opacity': $('opacity').value / 100 },
    layout: { visibility: HIDE($('toggleInarisk').checked) } }, firstLabel(map));
  let warned = false;
  map.on('error', (e) => {
    if (e.sourceId === 'inarisk' && !warned) {
      warned = true;
      toast('Layer InaRISK gagal dimuat. Server BNPB mungkin sedang tidak dapat diakses.');
    }
  });
}

async function addBoundary(map) {
  try {
    let geo = null;
    try { geo = JSON.parse(localStorage.getItem('floodmap-boundary')); } catch {}
    if (!geo) {
      const list = await osmFetch('/search?format=jsonv2&limit=5&countrycodes=id&polygon_geojson=1&q=' + encodeURIComponent('Kota Banda Aceh'));
      geo = list.find(r => r.category === 'boundary' && /Polygon/.test(r.geojson?.type))?.geojson;
      if (!geo) throw new Error('batas tidak ditemukan');
      try { localStorage.setItem('floodmap-boundary', JSON.stringify(geo)); } catch {}
    }
    map.addSource('boundary', { type: 'geojson', data: { type: 'Feature', geometry: geo, properties: {} } });
    map.addLayer({ id: 'boundary', type: 'line', source: 'boundary',
      paint: { 'line-color': '#0f1b3d', 'line-width': 1.8, 'line-dasharray': [3, 2] },
      layout: { visibility: HIDE($('toggleBoundary').checked) } });
  } catch {
    $('toggleBoundary').checked = false;
    $('toggleBoundary').disabled = true;
    toast('Batas kota tidak dapat dimuat dari OpenStreetMap.');
  }
}

function setDataset(map, text, name) {
  const { geojson, bounds, counts, skipped } = parseDataset(text);
  if (map.getSource('upload')) map.getSource('upload').setData(geojson);
  else {
    map.addSource('upload', { type: 'geojson', data: geojson });
    const below = firstLabel(map);
    map.addLayer({ id: 'upload-fill', type: 'fill', source: 'upload', paint: { 'fill-color': classColor, 'fill-opacity': $('opacity').value / 100 } }, below);
    map.addLayer({ id: 'upload-line', type: 'line', source: 'upload', paint: { 'line-color': classColor, 'line-width': 1.2 } }, below);
  }
  const toggle = $('toggleUpload');
  toggle.disabled = false; toggle.checked = true;
  ['upload-fill', 'upload-line'].forEach(id => map.setLayoutProperty(id, 'visibility', 'visible'));
  $('legendOther').hidden = !counts.lain;
  $('dataInfo').textContent = `${name}\n${geojson.features.length} poligon: ${counts.tinggi} tinggi, ${counts.sedang} sedang, ${counts.rendah} rendah` +
    (counts.lain ? `, ${counts.lain} tanpa kelas` : '') + (skipped ? `\n${skipped} objek non-poligon diabaikan` : '');
  $('feature').hidden = true;
  map.fitBounds([[bounds[0], bounds[1]], [bounds[2], bounds[3]]], { padding: 60, duration: 1800, maxZoom: 15 });
}

function bindLayerControls(map) {
  $('opacity').addEventListener('input', (e) => {
    const v = e.target.value / 100;
    if (map.getLayer('inarisk')) map.setPaintProperty('inarisk', 'raster-opacity', v);
    if (map.getLayer('upload-fill')) map.setPaintProperty('upload-fill', 'fill-opacity', v);
  });
  const bind = (id, layers) => $(id).addEventListener('change', (e) => {
    layers.forEach(l => map.getLayer(l) && map.setLayoutProperty(l, 'visibility', HIDE(e.target.checked)));
    $('feature').hidden = true;
  });
  bind('toggleInarisk', ['inarisk']);
  bind('toggleUpload', ['upload-fill', 'upload-line']);
  bind('toggleBoundary', ['boundary']);

  $('file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 20e6) throw new Error('File lebih dari 20 MB. Sederhanakan geometri di QGIS.');
      setDataset(map, await file.text(), file.name);
    } catch (err) { toast(err.message); }
    e.target.value = '';
  });
}

/* Klik peta: atribut poligon unggahan, atau nilai piksel InaRISK. */
let clickSeq = 0;
async function inspect(map, e) {
  const seq = ++clickSeq;
  if (map.getLayer('upload-fill') && $('toggleUpload').checked) {
    const f = map.queryRenderedFeatures(e.point, { layers: ['upload-fill'] })[0];
    if (f) {
      const p = f.properties;
      const nameKey = Object.keys(p).find(k => /^(nama|name|desa|gampong|wadmkd|namobj)/i.test(k));
      const rows = Object.entries(p).filter(([k]) => k !== '_kelas');
      rows.unshift(['Kelas bahaya', p._kelas === 'lain' ? 'Tidak terklasifikasi' : p._kelas.toUpperCase()]);
      showFeature(nameKey ? String(p[nameKey]) : 'Informasi poligon', rows);
      return;
    }
  }
  const { lng, lat } = e.lngLat, [w, s, x, n] = CONFIG.bbox;
  if (!$('toggleInarisk').checked || map.getZoom() < 9 || lng < w || lng > x || lat < s || lat > n) {
    $('feature').hidden = true;
    return;
  }
  const coord = ['Koordinat', `${lat.toFixed(5)}, ${lng.toFixed(5)}`];
  showFeature('Memuat informasi…', [coord]);

  const params = new URLSearchParams({
    geometry: JSON.stringify({ x: lng, y: lat, spatialReference: { wkid: 4326 } }),
    geometryType: 'esriGeometryPoint', returnGeometry: 'false', f: 'json'
  });
  const [hazard, place] = await Promise.allSettled([
    fetch(`${CONFIG.inarisk}/identify?${params}`).then(r => { if (!r.ok) throw new Error(); return r.json(); }),
    osmFetch(`/reverse?format=jsonv2&zoom=14&lat=${lat}&lon=${lng}`)
  ]);
  if (seq !== clickSeq) return;                       // ada klik yang lebih baru

  let value = NaN, failed = true;
  if (hazard.status === 'fulfilled' && !hazard.value.error) {
    failed = false;
    value = parseFloat(String(hazard.value.value).replace(',', '.'));
  }
  const kelas = classFromIndex(value);
  const a = (place.status === 'fulfilled' && place.value.address) || {};
  const rows = [
    ['Kelas bahaya banjir', failed ? 'Server InaRISK tidak dapat diakses' : kelas ? kelas.toUpperCase() : 'Tidak ada data bahaya di titik ini']
  ];
  if (kelas) rows.push(['Indeks bahaya (0–1)', value.toFixed(3)]);
  const village = a.village || a.suburb || a.neighbourhood;
  const district = a.city_district || a.district || a.municipality;
  if (village) rows.push(['Desa/Gampong (OpenStreetMap)', village]);
  if (district) rows.push(['Kecamatan (OpenStreetMap)', district]);
  rows.push(coord, ['Sumber', 'InaRISK BNPB – Indeks Bahaya Banjir']);
  showFeature(village || 'Informasi lokasi', rows);
}
