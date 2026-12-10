# Coffee Quest: Find Your Coffee Spot!

## Menjalankan
Ekstrak folder lalu klik dua kali `index.html`. Leaflet sudah ada di `lib/`; internet hanya dibutuhkan untuk tile OpenStreetMap. Tanpa backend atau database.

## Struktur folder
```
coffee-spot/
  index.html   struktur halaman
  style.css    tampilan (responsif)
  app.js       peta, pencarian terdekat, info, insight
  data.js      seluruh GeoJSON (const DATA = {...})
  lib/         leaflet.js, leaflet.css
```

## Cara kerja jarak
Jarak coffee shop dari kampus memakai atribut `dk` (dihitung dari koordinat di EPSG:32749, sama dengan QGIS). Jika `dk` tidak ada, browser menghitung dengan rumus haversine dari koordinat. Hasilnya **jarak garis lurus**, bukan jarak tempuh atau waktu perjalanan. Hitungan ini tidak memakai analisis jaringan jalan.

## Memasukkan GeoJSON hasil QGIS
1. Ekspor layer ke GeoJSON, CRS EPSG:4326.
2. Sederhanakan poligon berat (Vector > Geometry Tools > Simplify) dan batasi koordinat ke 5 desimal.
3. Tempel ke kunci yang sesuai di `data.js`:

| Kunci | Isi | Atribut yang dipakai |
|---|---|---|
| `pt` | titik kampus | `ID`, `Nama_PT`, `Singkatan`, `kec` |
| `cs` | titik coffee shop | `nama`, `alamat`, `kec`, `dmin` |
| `buf` | buffer kampus | `Singkatan`, `distance` (500/1000/1500) |
| `iso` | QNEAT3 Iso-Areas | `cost_level` |
| `kec` | batas kecamatan Sleman | `kec` |
| `jalan` | jalan arteri | `name` |
| `pot` | titik potensial | `KET`, `kec`, `dpt`, `npt`, `dcs`, `cs1000` |

Atribut `kec`, `dk` (jarak garis lurus tiap coffee shop ke tiap kampus, objek `{Singkatan: meter}`), `dmin` (jarak terdekat ke kampus, m), `dpt`, `npt`, `dcs`, `cs1000` dihitung dari overlay dan jarak (EPSG:32749), bukan atribut asli file. `alamat` berasal dari kolom `Address_Fu`.

## Catatan data
- Blank spot: `zona_blankspot.geojson` berisi poligon bernilai luas nol, sehingga tidak ditampilkan.
- `cost_level` pada Iso-Areas (500 sampai 3.000) ditampilkan apa adanya; satuannya tidak tertulis di file.
- Alamat coffee shop ditampilkan sesuai data (hasil scraping Google Maps), sebagian berformat bahasa Inggris.
- Kecamatan tiap titik berasal dari overlay titik dengan batas kecamatan.
- Teks insight dihitung dari data saat halaman dimuat.

## Fitur interaktif tambahan
- Layar sambutan berisi 10 kampus beserta jumlah coffee shop dalam 1,5 km.
- Medali 🥇🥈🥉 untuk 3 coffee shop terdekat, dan chip statistik (peringkat kampus, jarak terdekat, rata-rata 3 terdekat).
- Tombol "Kejutkan aku!" memilih satu coffee shop acak dari daftar hasil.
- Papan peringkat kampus berdasarkan jumlah coffee shop dalam 1.500 m. Kampus dengan jumlah sama diberi peringkat sama.
- Animasi ringan (otomatis nonaktif jika perangkat meminta pengurangan animasi).
