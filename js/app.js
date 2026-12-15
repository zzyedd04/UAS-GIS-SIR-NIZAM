/* Titik awal aplikasi. */
(function () {
  const panel = $('panel'), btn = $('layersBtn');
  const setPanel = (open) => { panel.hidden = !open; btn.setAttribute('aria-expanded', open); };
  setPanel(innerWidth > 640);
  btn.addEventListener('click', () => { setPanel(panel.hidden); $('feature').hidden = true; });
  $('closeFeature').addEventListener('click', () => { clickSeq++; $('feature').hidden = true; });

  if (!window.maplibregl) return toast('Pustaka peta gagal dimuat. Periksa koneksi internet.');
  let map;
  try { map = createMap(); }
  catch { return toast('Peta tidak dapat dibuat. Pastikan WebGL aktif di browser.'); }

  initSearch(map);
  bindLayerControls(map);
  initBasemap(map);
  initDistricts(map);
  map.once('load', async () => {
    addInarisk(map);
    addBoundary(map);
    map.on('click', (e) => {
      if (innerWidth <= 640) setPanel(false);
      inspect(map, e);
    });
    if (CONFIG.datasetUrl) {
      try {
        const res = await fetch(CONFIG.datasetUrl);
        if (!res.ok) throw new Error('Dataset tidak ditemukan.');
        setDataset(map, await res.text(), CONFIG.datasetUrl.split('/').pop());
      } catch (err) { toast(err.message); }
    }
  });
  $('file').disabled = true;
  map.once('load', () => { $('file').disabled = false; });
})();
