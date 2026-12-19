require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "https://cdn.jsdelivr.net"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: null
    }
  }
}));
app.use(express.json({ limit: "20kb" }));
const platformIds = { mvp: 839, xpay: 841, elite: 842 };

function getProviderConfig(source, platform) {
  const prefix = source === "instantqris" ? "INSTANTQRIS" : "MULTIQRIS";
  const key = `${prefix}_${platform.toUpperCase()}`;
  const defaultUrl = source === "instantqris"
    ? "https://instantqris.com/api/adm-super/transfer-history/paging"
    : "https://multiqris.com/api/adm-super/transfer-history/paging";

  return {
    url: process.env[`${prefix}_URL`] || defaultUrl,
    apikey: process.env[`${key}_APIKEY`] || "",
    rnd: process.env[`${key}_RND`] || "",
    bearer: process.env[`${key}_BEARER`] || "",
    user_id: Number(process.env[`${key}_USER_ID`] || platformIds[platform])
  };
}

function extractTransaction(json) {
  // Mengikuti struktur respons pada script yang kamu kirim:
  // json.content.content[0]
  return json?.content?.content?.[0] || null;
}

async function queryProvider(source, platform, vendor, dateStart, dateEnd) {
  const cfg = getProviderConfig(source, platform);
  if (!cfg.apikey || !cfg.rnd || !cfg.bearer) {
    const err = new Error(`Kredensial ${source.toUpperCase()} / ${platform.toUpperCase()} belum lengkap di .env`);
    err.status = 503;
    throw err;
  }

  const body = {
    user_id: cfg.user_id,
    page: 1,
    size: 20,
    dateStartString: formatDate(dateStart),
    dateEndString: formatDate(dateEnd),
    report_type: "INSTALL"
  };

  const url = new URL(cfg.url);
  url.searchParams.set("user_id", String(cfg.user_id));
  url.searchParams.set("search", vendor);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${cfg.bearer}`,
        "apikey": cfg.apikey,
        "rnd": cfg.rnd
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    const raw = await response.text();
    let json;
    try { json = JSON.parse(raw); }
    catch { throw new Error(`${source.toUpperCase()} mengembalikan respons yang bukan JSON (HTTP ${response.status}).`); }

    if (!response.ok) {
      const err = new Error(json?.message || `${source.toUpperCase()} HTTP ${response.status}`);
      err.status = 502;
      throw err;
    }
    return extractTransaction(json);
  } catch (error) {
    if (error.name === "AbortError") {
      const err = new Error(`Permintaan ke ${source.toUpperCase()} timeout setelah 20 detik.`);
      err.status = 504;
      throw err;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function formatDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return "";
  const [year, month, day] = value.split("-");
  return `${day}-${month}-${year}`;
}

app.post("/api/transaction/search", async (req, res) => {
  const { platform, vendorId, dateStart, dateEnd } = req.body || {};
  if (!Object.hasOwn(platformIds, platform)) {
    return res.status(400).json({ error: "Platform tidak valid." });
  }
  const vendor = String(vendorId || "").replace(/\s+/g, "").trim();
  if (!vendor) return res.status(400).json({ error: "Vendor ID wajib diisi." });
  if (vendor.length > 120) return res.status(400).json({ error: "Vendor ID terlalu panjang." });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStart || "") || !/^\d{4}-\d{2}-\d{2}$/.test(dateEnd || "")) {
    return res.status(400).json({ error: "Tanggal mulai dan tanggal akhir wajib diisi." });
  }

  try {
    let trx = await queryProvider("multiqris", platform, vendor, dateStart, dateEnd);
    let source = "MultiQRIS";

    if (!trx) {
      trx = await queryProvider("instantqris", platform, vendor, dateStart, dateEnd);
      source = "InstantQRIS";
    }

    if (!trx) return res.status(404).json({ error: "Data transaksi tidak ditemukan di MultiQRIS maupun InstantQRIS." });
    return res.json({ ok: true, source, transaction: trx });
  } catch (error) {
    console.error("Transaction lookup error:", error.message);
    return res.status(error.status || 502).json({ error: error.message || "Gagal menghubungi provider." });
  }
});

const publicDir = path.join(__dirname, "public");

app.use(express.static(publicDir, {
  etag: true,
  maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
}));

app.get("/", (req, res) => {
  const indexPath = path.join(publicDir, "index.html");

  res.sendFile(indexPath, (error) => {
    if (error) {
      console.error("Index HTML tidak ditemukan:", error.message);
      if (!res.headersSent) {
        res.status(404).send("File public/index.html tidak ditemukan.");
      }
    }
  });
});

app.listen(PORT, () => {
  console.log(`Payment Receipt Dashboard berjalan di port ${PORT}`);
});
