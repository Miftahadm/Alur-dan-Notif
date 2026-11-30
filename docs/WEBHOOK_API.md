# Dokumentasi API Integrasi Webhook & Monitoring — Alur & Notif

## 1. Inbound Webhook Trigger
Memicu eksekusi alur kerja dari sistem eksternal (ERP, POS, Form, Payment Gateway).

- **Endpoint**: `POST /api/webhooks/inbound/:workflowId`
- **Headers**:
  - `Content-Type: application/json`
  - `X-Alur-Signature` *(opsional)*: HMAC-SHA256 signature payload jika secret dikonfigurasi.
- **Request Body Example**:
```json
{
  "event": "order.paid",
  "invoice_id": "INV-2026-0091",
  "amount": 1450000,
  "customer": "PT Maju Jaya",
  "timestamp": "2026-11-30T14:00:00Z"
}
```
- **Response (`202 Accepted`)**:
```json
{
  "accepted": true,
  "workflowId": "wf-order-telegram",
  "receiptId": "wh_8f1c9a2e",
  "receivedAt": "2026-11-30T14:00:01.120Z"
}
```

## 2. Outbound Webhook Proxy (SSRF-Protected)
Mengirimkan aksi HTTP POST dari alur kerja secara aman melalui backend agar token/kredensial tidak terekspos di browser.

- **Endpoint**: `POST /api/workflows/execute-webhook`
- **Headers**: `Content-Type: application/json`
- **Body**:
```json
{
  "workflowId": "wf-order-telegram",
  "targetUrl": "https://hooks.example.com/services/notify",
  "payload": {
    "status": "processed",
    "reference": "INV-2026-0091"
  }
}
```
- **Security Guard**: Backend memblokir skema non-HTTP(S), alamat loopback (`127.0.0.1`, `localhost`), jaringan privat (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), dan metadata cloud (`169.254.169.254`).

## 3. Error Monitoring & Telegram / WhatsApp Alert
Mengirimkan notifikasi kegagalan alur kerja atau exception runtime ke bot Telegram dan/atau webhook WhatsApp yang dikonfigurasi di `.env`.

- **Endpoint**: `POST /api/monitoring/alert`
- **Body**:
```json
{
  "severity": "error",
  "source": "trigger-engine",
  "workflowName": "Sinkronisasi Faktur Harian",
  "message": "Timeout saat menghubungi endpoint tujuan (HTTP 504)",
  "stack": "Error: Gateway Timeout..."
}
```

## 4. Controlled Admin White-Label Auth
- `GET /api/admin/status` — Mengecek apakah passcode admin sudah dikonfigurasi (`env` atau bootstrap claim).
- `POST /api/admin/bootstrap` — Klaim awal passcode admin (hanya aktif jika `ADMIN_PASSCODE` kosong & belum ada hash tersimpan).
- `POST /api/admin/login` — Verifikasi passcode menggunakan `crypto.scryptSync` + `crypto.timingSafeEqual`, mengembalikan Bearer token in-memory.
- `POST /api/admin/logout` — Mencabut token sesi admin.
