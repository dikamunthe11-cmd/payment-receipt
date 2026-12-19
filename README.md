# Payment Receipt Dashboard

Dashboard admin untuk mencari transaksi dari MultiQRIS terlebih dahulu, lalu mencoba InstantQRIS jika transaksi tidak ditemukan. Hasil transaksi ditampilkan sebagai receipt dan dapat diunduh sebagai PNG atau disalin sebagai gambar.

## Persyaratan

- Windows 10/11, macOS, atau Linux
- Node.js 18.17 atau lebih baru
- Kredensial API resmi dari provider: API Key, RND, dan Bearer Token untuk setiap platform/provider

## Cara menjalankan di Windows

1. Extract ZIP ke folder, misalnya `C:\Payment-Receipt-Dashboard`.
2. Install Node.js versi LTS dari https://nodejs.org/ jika belum ada.
3. Buka folder project tersebut.
4. Duplikat file `.env.example`, lalu ubah nama salinannya menjadi `.env`.
5. Buka `.env` dengan Notepad dan isi:
   - `ADMIN_USERNAME` dan `ADMIN_PASSWORD`
   - `SESSION_SECRET` dengan string acak panjang
   - APIKEY, RND, dan BEARER sesuai kredensial provider untuk MultiQRIS dan InstantQRIS.
6. Buka Command Prompt/Terminal di folder project, jalankan:

   ```bash
   npm install
   npm start
   ```

7. Buka browser ke `http://localhost:3000`.
8. Login menggunakan username/password admin dari `.env`.

## Pengaturan API

Konfigurasi awal mengikuti script yang diberikan:
- MultiQRIS: `https://multiqris.com/api/adm-super/transfer-history/paging`
- InstantQRIS: `https://instantqris.com/api/adm-super/transfer-history/paging`
- User ID: MVP `839`, XPAY `841`, ELITE `842`
- Request: POST, body memuat `user_id`, `page`, `size`, `dateStartString`, `dateEndString`, `report_type`.
- Pencarian: query string `search=<Vendor ID>`.
- Header: `Authorization: Bearer ...`, `apikey`, dan `rnd`.
- Hasil transaksi dibaca dari `content.content[0]`.

**Penting:** format respons dan autentikasi di atas mengikuti potongan script yang diberikan, belum diverifikasi terhadap dokumentasi/live API provider. Jika provider mengubah format atau membutuhkan signature/header tambahan, bagian `queryProvider()` dan `extractTransaction()` di `server.js` perlu disesuaikan. Jangan mengirim kredensial API ke browser atau membagikannya lewat chat.

## Catatan keamanan

- Jangan pernah upload `.env` ke GitHub.
- Ganti password admin dan SESSION_SECRET sebelum digunakan.
- Versi ini menggunakan session MemoryStore bawaan Express; cocok untuk uji coba lokal/satu instance. Untuk penggunaan publik/produksi, pasang HTTPS, reverse proxy, persistent session store, dan pembatasan akses admin yang lebih kuat.
- Login admin ini bukan sistem multi-admin dan tidak menyimpan histori pencarian.
- Jangan gunakan receipt hasil dashboard sebagai bukti final sebelum mencocokkan data dengan catatan resmi provider.

## Struktur folder

```text
payment-receipt-dashboard/
├── public/
│   ├── app.js
│   ├── index.html
│   └── style.css
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── server.js
```


## Akses dashboard
Dashboard versi ini langsung terbuka tanpa login. Siapa pun yang dapat mengakses alamat server dapat menggunakan fitur pencarian transaksi. Gunakan hanya di komputer atau jaringan pribadi yang dipercaya.
