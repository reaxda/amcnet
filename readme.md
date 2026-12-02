# ⚖ Jadwal Sidang · PN Jombang (Android / Capacitor)

Aplikasi pemantau jadwal sidang Pengadilan Negeri Jombang berbasis HTML, JavaScript, dan Capacitor Android yang terhubung langsung ke server SIPP lokal (`http://192.168.8`).

## Fitur Utama
- **Batas Tanggal Otomatis:** Otomatis mengirimkan parameter tanggal hari ini sesuai sistem perangkat Android (`DD/MM/YYYY`) saat aplikasi dibuka.
- **Filter Lengkap:** Filter berdasarkan tanggal sidang, ruang sidang, jenis perkara (Pidana/Perdata), dan nama Majelis Hakim.
- **Bebas CORS:** Menggunakan `CapacitorHttp` untuk permintaan jaringan lokal HTTP.

## Cara Build APK Android
1. Install dependensi:
   ```bash
   npm install
   ```
2. Tambahkan platform Android:
   ```bash
   npx cap add android
   ```
3. Pastikan `android:usesCleartextTraffic="true"` aktif di `android/app/src/main/AndroidManifest.xml` agar akses ke `http://192.168.8.100` diizinkan.
4. Sinkronisasi dan buka di Android Studio:
   ```bash
   npx cap sync android
   npx cap open android
   ```
