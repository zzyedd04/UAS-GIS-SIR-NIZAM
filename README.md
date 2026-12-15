# FLOODMAP
Flood Hazard Mapping System — Pemetaan Daerah Rawan Banjir Kota Banda Aceh (UAS SIG).

## Menjalankan (Windows, VS Code)
1. Ekstrak ZIP, lalu buka folder `floodmap` di VS Code (File > Open Folder).
2. Pasang ekstensi **Live Server** (Ritwick Dey).
3. Klik kanan `index.html` > **Open with Live Server**.

Perlu internet dan Chrome/Edge dengan WebGL aktif. Tidak perlu instalasi lain atau API key.

## Sumber data dan layanan
| Data | Sumber |
|---|---|
| Indeks bahaya banjir (raster, resolusi 100 m) | [InaRISK BNPB](https://gis.bnpb.go.id/server/rest/services/inarisk/INDEKS_BAHAYA_BANJIR/ImageServer) |
| Basemap | [OpenFreeMap](https://openfreemap.org) (© OpenStreetMap contributors) |
| Pencarian, nama wilayah, batas kota | [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) (© OpenStreetMap) |
| Citra satelit | Esri World Imagery (Esri, Maxar, Earthstar Geographics) |
| Pustaka peta | MapLibre GL JS 5.8.0 |

## Metode
- Raster indeks (0–1) diklasifikasikan untuk tampilan: rendah ≤ 0,333; sedang ≤ 0,666; tinggi > 0,666.
  Cocokkan ambang ini dengan pedoman BNPB (Perka BNPB No. 2/2012 dan petunjuk teknis KRB) sebelum
  dikutip di laporan.
- Aplikasi hanya menampilkan data; tidak melakukan analisis bahaya sendiri.
- Data unggahan divalidasi (poligon, rentang koordinat WGS84) dan diwarnai dari atribut kelasnya.

## Fitur tambahan
- Jenis peta Standar, Hibrid, Satelit.
- Jelajah kecamatan: batas, luas, dan persentase kelas bahaya.
- Unduh dataset kecamatan (GeoJSON, spasial + atribut).
- Lokasi saya, skala peta, pengatur transparansi.

Persentase dihitung dengan mencacah piksel raster InaRISK di dalam batas kecamatan (perkiraan, bukan data resmi BNPB).

## Struktur
    index.html        antarmuka
    css/style.css     gaya glassmorphism dan responsif
    js/data.js        konfigurasi, klasifikasi, validasi GeoJSON
    js/map.js         peta, globe, rotasi, navigasi
    js/layers.js      InaRISK, batas, unggahan, informasi fitur
    js/basemap.js     Standar / Hibrid / Satelit
    js/district.js    data per kecamatan dan unduhan
    js/search.js      pencarian lokasi
    js/app.js         inisialisasi
    assets/logo.svg   logo
    data/             tempat dataset opsional

## Daftar uji manual
| No | Uji | Hasil |
|---|---|---|
| 1 | Zoom out / tombol globe menampilkan globe | |
| 2 | Tombol Banda Aceh: transisi mulus ke kota | |
| 3 | Cari "Ulee Kareng" lalu pilih hasil | |
| 4 | Layer InaRISK tampil dan bisa dimatikan | |
| 5 | Klik area berwarna memunculkan atribut | |
| 6 | Warna layer sesuai legenda | |
| 7 | Tampilan di laptop dan ponsel | |
