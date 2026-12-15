/* Terbang halus: durasi mengikuti jarak zoom agar tidak terasa melompat. */
function smoothFly(map, center, zoom) {
  const gap = Math.abs(zoom - map.getZoom());
  map.flyTo({ center, zoom, bearing: 0, pitch: 0, curve: 1.42,
    duration: Math.min(2500 + gap * 450, 7500),
    easing: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    essential: true });   // tetap beranimasi walau efek animasi Windows dimatikan
}

/* Peta MapLibre, globe, rotasi halus, dan kontrol navigasi. */
function createMap() {
  const map = new maplibregl.Map({
    container: 'map', style: CONFIG.basemap,
    center: CONFIG.center, zoom: CONFIG.cityZoom,
    minZoom: 0.8, maxZoom: 18, attributionControl: false,
    maxTileCacheSize: 500, fadeDuration: 400
  });
  map.addControl(new maplibregl.AttributionControl({
    compact: true,
    customAttribution: 'Bahaya banjir: InaRISK BNPB · Pencarian & batas: © OpenStreetMap'
  }), 'bottom-right');

  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
  map.scrollZoom.setWheelZoomRate(1 / 600);

  map.on('style.load', () => {
    map.setProjection({ type: 'globe' });   // otomatis menjadi datar saat zoom dekat
    map.setSky({ 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0] });
  });

  const spaceMode = () => document.body.classList.toggle('space', map.getZoom() < 5);
  map.on('zoom', spaceMode);

  // Rotasi globe: hanya pada zoom global dan saat pengguna diam.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastInput = 0, lastFrame = 0, held = false;
  const el = map.getContainer();
  el.addEventListener('pointerdown', () => { held = true; });
  addEventListener('pointerup', () => { held = false; lastInput = performance.now(); });
  addEventListener('pointercancel', () => { held = false; });
  el.addEventListener('wheel', () => { lastInput = performance.now(); }, { passive: true });
  function spin(t) {
    const dt = Math.min(t - lastFrame, 100); lastFrame = t;
    if (!still && !held && t - lastInput > 4000 && map.getZoom() < 2.5 && !map.isMoving()) {
      const c = map.getCenter();
      map.jumpTo({ center: [c.lng + dt * 0.002, c.lat] });   // ±2° per detik
    }
    requestAnimationFrame(spin);
  }
  requestAnimationFrame(spin);

  const on = (id, fn) => document.getElementById(id).addEventListener('click', () => { lastInput = performance.now(); fn(); });
  on('zoomIn', () => map.zoomIn({ duration: 500 }));
  on('zoomOut', () => map.zoomOut({ duration: 500 }));
  on('home', () => smoothFly(map, CONFIG.center, CONFIG.cityZoom));
  on('globe', () => smoothFly(map, CONFIG.center, CONFIG.globeZoom));
  let me;
  on('locate', () => {
    if (!navigator.geolocation) return toast('Browser tidak mendukung lokasi.');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const at = [coords.longitude, coords.latitude];
      me?.remove();
      me = new maplibregl.Marker({ color: '#0f1b3d' }).setLngLat(at).addTo(map);
      smoothFly(map, at, 15);
    }, () => toast('Lokasi tidak dapat diakses. Izinkan akses lokasi di browser.'), { timeout: 10000 });
  });
  return map;
}
