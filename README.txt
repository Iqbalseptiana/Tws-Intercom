TWS Wi-Fi Intercom (Offline Termux + 2 HP + Bluetooth TWS)
==========================================================

DAFTAR FILE:
1. index.html  -> Halaman web interkom dengan ikon mengambang 1-klik
2. server.js   -> Server lokal offline (tanpa npm install / tanpa internet)
3. start.sh    -> Script pintas untuk menjalankan server di Termux

CARA PASANG DI HP 1 (PENGEMUDI / HOTSPOT):
1. Pasang Termux dari F-Droid (disarankan) atau GitHub Releases.
2. Buka Termux dan pasang Node.js (sekali saja saat ada internet):
   pkg update && pkg install nodejs
3. Taruh index.html, server.js, dan start.sh dalam satu folder, misalnya:
   ~/tws-intercom/
4. Nyalakan Hotspot di HP 1 (data seluler boleh dimatikan / hemat baterai).
5. Sambungkan TWS Bluetooth masing-masing ke HP 1 dan HP 2.
6. Di Termux jalankan:
   cd ~/tws-intercom && sh start.sh
   (atau langsung: node server.js)
7. Catat alamat yang tampil di layar Termux, contohnya:
   - HP 1 (Pengemudi) buka : http://localhost:3000
   - HP 2 (Pembonceng) buka: http://192.168.43.1:3000

CARA PAKAI:
- Di HP 1: Ketuk ikon mengambang "Ketuk untuk Standby".
- Di HP 2: Sambungkan Wi-Fi ke Hotspot HP 1, buka alamat IP yang tampil di Termux,
  lalu ketuk 1x ikon mengambang nama HP 1 -> otomatis terhubung 2 arah!

TIPS IZIN MIKROFON CHROME DI HP 2 (HTTPS / FLAG):
Jika Chrome di HP 2 menolak izin mic saat membuka http://192.168.x.x:3000:
Opsi A (Paling cepat, sekali saja di HP 2):
  1. Buka chrome://flags/#unsafely-treat-insecure-origin-as-secure
  2. Masukkan http://192.168.43.1:3000 (sesuaikan dengan IP HP 1)
  3. Ubah menjadi Enabled, lalu restart Chrome.

Opsi B (Aktifkan HTTPS otomatis di server.js):
  Di Termux: pkg install openssl-tool
  openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 365 -nodes -subj "/CN=tws-intercom"
  Setelah key.pem & cert.pem ada di folder yang sama, node server.js otomatis berjalan di HTTPS!
