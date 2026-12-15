/* Jenis peta: Standar, Hibrid (satelit + jalan + nama), Satelit (citra saja). */
function initBasemap(map) {
  const buttons = [...document.querySelectorAll('[data-base]')];
  buttons.forEach(b => { b.disabled = true; });

  map.once('load', () => {
    // Catat layer basemap sebelum layer data ditambahkan.
    const base = map.getStyle().layers
      .filter(l => !['inarisk', 'boundary'].includes(l.id))
      .map(l => ({ id: l.id, type: l.type, road: /^transportation/.test(l['source-layer'] || ''),
        visibility: l.layout?.visibility || 'visible' }));
    map.addSource('satellite', { type: 'raster', tiles: [CONFIG.satellite], tileSize: 256, maxzoom: 18,
      attribution: 'Citra: Esri, Maxar, Earthstar Geographics' });
    map.addLayer({ id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } }, base[0]?.id);

    const apply = (mode) => {
      map.setLayoutProperty('satellite', 'visibility', mode === 'standar' ? 'none' : 'visible');
      for (const l of base) {
        const keep = mode === 'standar' || (mode === 'hibrid' && (l.type === 'symbol' || (l.type === 'line' && l.road)));
        map.setLayoutProperty(l.id, 'visibility', keep ? l.visibility : 'none');
      }
      if (map.getLayer('boundary')) map.setPaintProperty('boundary', 'line-color', mode === 'standar' ? '#0f1b3d' : '#ffffff');
      buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.base === mode));
    };
    buttons.forEach(b => { b.disabled = false; b.addEventListener('click', () => apply(b.dataset.base)); });
  });
}
