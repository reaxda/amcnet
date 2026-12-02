# Jadwal Sidang PN Jombang (Web App)

Aplikasi web ringan (Single Page Application) untuk melihat jadwal sidang di Pengadilan Negeri Jombang. Aplikasi ini dirancang agar bisa berjalan otomatis baik sebagai *hosting* online (GitHub Pages) maupun dibuka langsung dari penyimpanan lokal (HP/Android).

## Fitur Utama
- **Auto-Detect Lingkungan:** Mendeteksi apakah dibuka via `file://`, `localhost`, atau `https://`.
- **Mode Ganda:** 
  - Jika di-host di GitHub Pages (HTTPS), otomatis beralih ke mode **Online** (Scraping SIPP Publik via CORS Proxy).
  - Jika dibuka via `file://` (Android), mode **Lokal** aktif dan dapat terhubung ke server SIPP lokal (`192.168.8.100`).
- **Kirim Tanggal Otomatis:** Pada mode lokal, aplikasi secara otomatis mendeteksi tanggal sistem Android dan mengirimkannya ke server untuk memfilter jadwal hari ini.
- **PWA Ready:** Tampilan responsif, mendukung *Dark Mode*, dan filter pencarian (Perkara, Ruang, Majelis, Tanggal).
- **Offline Fallback:** Menyimpan data terakhir di `localStorage`. Jika server mati, data terakhir atau data contoh (snapshot) akan ditampilkan.

## Cara Menggunakan

### A. Buka via GitHub Pages (Online)
1. Buka URL GitHub Pages Anda (misal: `https://reaxda.github.io/amcnet/`).
2. Aplikasi akan menampilkan badge **HTTPS**.
3. Data akan ditarik langsung dari SIPP Publik PN Jombang.
*(Catatan: Server lokal 192.168.8.100 tidak dapat diakses dari sini karena alasan keamanan browser / Mixed Content).*

### B. Buka via HP Android (Lokal / Server Internal)
1. Unduh file `index.html` dari repositori ini.
2. Simpan di folder HP (misal: `Download`).
3. Buka aplikasi **File Manager**, cari `index.html`, lalu pilih **Buka dengan Chrome**.
4. Aplikasi akan menampilkan badge **Lokal (file://)**.
5. Buka menu ⚙ (Pengaturan), masukkan Username & Password SIPP lokal.
6. Aplikasi akan terhubung ke `http://192.168.8.100` dan otomatis menampilkan jadwal hari ini sesuai tanggal HP.

## Pengaturan (Menu ⚙)
- **Mode:** Auto, Server Lokal, atau SIPP Online.
- **Kirim Tanggal Otomatis:** Mengaktifkan/menonaktifkan pengiriman tanggal sistem ke server lokal.
- **Alamat Server:** Mengubah URL target server lokal jika IP berubah.
- **Lihat Respons:** Fitur *debug* untuk melihat respon HTML/JSON dari server.

---
*Dibuat untuk memudahkan akses informasi jadwal sidang secara cepat dan mobile-friendly.*