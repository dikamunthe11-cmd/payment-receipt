const $ = (id) => document.getElementById(id);
const dashboard = $("dashboard");
const searchMessage = $("searchMessage");

function todayISO() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request gagal (${response.status})`);
  return data;
}

function showDashboard() {
  dashboard.hidden = false;
  $("dateStart").value ||= todayISO();
  $("dateEnd").value ||= todayISO();
}

// Dashboard langsung terbuka tanpa halaman login.
showDashboard();

$("vendorId").addEventListener("input", (event) => {
  event.target.value = event.target.value.replace(/\s+/g, "");
});

$("searchForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  searchMessage.className = "message";
  searchMessage.textContent = "";
  $("resultSection").hidden = true;
  const button = $("searchBtn");
  button.disabled = true;
  button.textContent = "CHECKING PROVIDER...";
  try {
    const result = await api("/api/transaction/search", {
      method: "POST",
      body: JSON.stringify({
        platform: $("platform").value,
        vendorId: $("vendorId").value,
        dateStart: $("dateStart").value,
        dateEnd: $("dateEnd").value
      })
    });
    renderReceipt(result.transaction, result.source);
    searchMessage.className = "message success";
    searchMessage.textContent = "Transaksi ditemukan. Receipt berhasil dibuat.";
    $("resultSection").hidden = false;
    $("resultSection").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    searchMessage.className = "message error";
    searchMessage.textContent = error.message;
  } finally {
    button.disabled = false;
    button.innerHTML = "⌕ &nbsp; CHECK TRANSACTION";
  }
});

const bankMap = {
  "1":"BANK RAKYAT INDONESIA","2":"BANK MANDIRI","3":"BANK NEGARA INDONESIA",
  "4":"BANK DANAMON INDONESIA","5":"BANK PERMATA","6":"BANK CENTRAL ASIA",
  "7":"BANK MAYBANK INDONESIA","8":"PANIN","9":"BANK CIMB NIAGA",
  "10":"BANK UOB INDONESIA","11":"BANK OCBC NISP","12":"BANK CITIBANK",
  "14":"BANK ARTHA GRAHA INTERNASIONAL","18":"BANK CAPITAL INDONESIA",
  "19":"BANK ANZ INDONESIA","21":"BANK HSBC INDONESIA","24":"BANK MAYAPADA",
  "26":"BANK MUAMALAT","28":"BANK SINARMAS","29":"BANK MASPION","30":"BANK GANESHA",
  "31":"BANK ICBC INDONESIA","32":"BANK QNB INDONESIA","33":"BANK TABUNGAN NEGARA",
  "34":"BANK WOORI SAUDARA","36":"BANK VICTORIA SYARIAH","38":"BANK BJB SYARIAH",
  "39":"BANK MEGA","41":"BANK BUKOPIN","43":"BANK JASA JAKARTA","44":"BANK KEB HANA",
  "45":"BANK MNC INTERNASIONAL","48":"BANK SBI INDONESIA","49":"BANK DIGITAL BCA",
  "50":"BANK NATIONALNOBU","51":"BANK MEGA SYARIAH","52":"BANK INA PERDANA",
  "55":"BANK SYARIAH BUKOPIN","56":"BANK SAHABAT SAMPOERNA","59":"BANK BCA SYARIAH",
  "60":"BANK JAGO","67":"ALLO BANK INDONESIA","69":"BANK CTBC INDONESIA",
  "71":"BANK BJB","99":"BANK SEABANK INDONESIA","116":"BANK SYARIAH INDONESIA",
  "122":"BANK COMMONWEALTH","127":"BANK AMAR INDONESIA","129":"OKE INDONESIA",
  "135":"BANK ALADIN SYARIAH","142":"BANK RESONA PERDANIA","149":"BANK SHINHAN INDONESIA",
  "161":"STANDARD CHARTERED BANK","164":"OVO","165":"DANA","166":"LINKAJA",
  "167":"GOPAY","168":"SHOPEEPAY","299":"BANK NEO COMMERCE"
};

function safeText(id, value) {
  $(id).textContent = value == null || value === "" ? "-" : String(value);
}

function renderReceipt(trx, source) {
  const status = String(trx.status || "").toUpperCase();
  let normalized = "FAILED";
  if (status === "SUCCESS") normalized = "SUCCESS";
  else if (!status || status === "PENDING" || status === "PROCESSING") normalized = "PROCESSING";

  safeText("statusText", normalized);
  $("statusBadge").textContent = normalized;
  $("statusBadge").className = `status-badge ${normalized.toLowerCase()}`;
  safeText("amount", "Rp " + Number(trx.amount || 0).toLocaleString("id-ID"));
  safeText("name", String(trx.accountName || "-").replace(/\s*\d+\s*/g, " ").trim().replace(/\s+/g, " ").toUpperCase());
  safeText("bank", bankMap[String(trx.bankCode)] || trx.bankCode || "-");
  safeText("account", trx.bankNo);
  safeText("vendor", String(trx.vendorId || "-").replace(/\s+/g, ""));
  safeText("reference", trx.refId);
  safeText("trx", trx.id);
  safeText("date", formatTimestamp(trx.dateCreated));
  safeText("apiSource", source);
  safeText("sourceTag", source);
  safeText("apiStatus", "200 OK");
  safeText("platformName", getPlatformName(trx.vendorId));
}

function formatTimestamp(timestamp) {
  if (!timestamp) return "-";
  const date = new Date(Number(timestamp) * 1000);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).format(date) + " WIB";
}

function getPlatformName(vendorId) {
  const value = String(vendorId || "").trim();
  if (/^(2026|1200|EMO|BKO|03-2026|02-2026)/.test(value)) return "Trusted Payment";
  return $("platform").selectedOptions[0].textContent;
}

async function makeReceiptBlob() {
  if (typeof html2canvas !== "function") throw new Error("Library pembuat gambar belum termuat. Periksa koneksi internet lalu refresh.");
  const canvas = await html2canvas($("receipt"), {
    scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false
  });
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Gagal membuat gambar receipt.")), "image/png");
  });
}

$("downloadBtn").addEventListener("click", async () => {
  const button = $("downloadBtn");
  button.disabled = true;
  try {
    const blob = await makeReceiptBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `receipt-${$("vendor").textContent || "payment"}.png`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) { alert(error.message); }
  finally { button.disabled = false; }
});

$("copyBtn").addEventListener("click", async () => {
  const button = $("copyBtn");
  button.disabled = true;
  try {
    const blob = await makeReceiptBlob();
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
      throw new Error("Browser belum mendukung copy gambar. Gunakan Download Receipt PNG.");
    }
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    alert("Receipt berhasil disalin sebagai gambar.");
  } catch (error) { alert(error.message); }
  finally { button.disabled = false; }
});

