# Dataset GeoJSON (opsional)

Folder ini untuk dataset poligon resmi (BPBD, UPTB GIS Banda Aceh, dll.). Belum ada file di sini karena
tidak boleh mengarang data.

Syarat:
- Format GeoJSON, geometri Polygon/MultiPolygon, koordinat WGS84 (EPSG:4326).
- Kolom kelas bernama mengandung `kelas`, `bahaya`, `tingkat`, `rawan`, `hazard`, atau `class`,
  berisi Tinggi/Sedang/Rendah atau 3/2/1.

Konversi Shapefile di QGIS: klik kanan layer > Export > Save Features As > GeoJSON, CRS EPSG:4326.

Muat lewat tombol "Unggah GeoJSON", atau simpan sebagai `data/banjir.geojson` lalu ubah
`datasetUrl` di `js/data.js`.
