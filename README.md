# Mina Padi 3D — Short 6 frame (render di GitHub)

Dunia 3D sungguhan (terasering, padi, kolam, karakter 3D, ikan 3D) dirender dengan *raymarching* GLSL di Chromium headless.
Tidak butuh GPU. Semua dirender di GitHub Actions, bukan di HP.

## Cara pakai dari HP
1. Buat repo GitHub baru, unggah semua isi folder ini (termasuk folder `.github`).
2. Buka tab **Actions** → **render-mina-padi-3d** → **Run workflow**.
   - `ss` = 1 (cepat). Pakai 2 hanya jika ingin tepi lebih halus (±4x lebih lama).
   - `audio` (opsional) = path file narasi di repo, mis. `voice.mp3`.
3. Tunggu selesai. Unduh artifact **hasil-mina-padi**: `f01.png … f06.png` dan `mina_padi.mp4`.

24 job berjalan paralel (6 frame × 4 potongan). Perkiraan: 5–15 menit per job.

## Ubah adegan
Semua pengaturan ada di `tools/gen_scenes.py` (kamera, arah matahari, pose karakter, posisi ikan, kadar padi menguning).
Jalankan `python tools/gen_scenes.py` untuk membuat ulang `scenes/*.json`, atau edit JSON langsung.
- `pose`: 0 = menebar ikan dari ember, 1 = melambai, 2 = memegang cangkul.
- `gold`: 0 = hijau, 1 = menguning semua.
- `fish`: maks 6 ikan; y di bawah ±-0.1 = berenang di bawah air kolam (terlihat tembus air).

## Tes cepat lokal / di Codespaces
`python render.py scenes/f01.json out/tes.png --w 270 --h 480` (±35 detik, hanya untuk cek komposisi).

## Frame
1. Hook: Pak Darto menebar ikan ke sawah.
2. Ikan berenang di kolam jernih.
3. Ikan di perairan memakan hama (tambahkan ikon hama/teks saat editing video).
4. Pak Darto ngobrol dengan tetangga.
5. Panen, sawah menguning.
6. Pemandangan lebar terasering senja (penutup).

Catatan jujur: ini gaya 3D semirealistis hasil kode. Wajah/tangan masih sederhana, dan rumput/padi masih terlihat low-poly.
