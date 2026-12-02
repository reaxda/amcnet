const SIPP_URL = 'http://192.168.8';

let rawJadwal = [];
let selectedJenis = '';

const elTanggal = document.getElementById('filter-tanggal');
const elRuang = document.getElementById('filter-ruang');
const elMajelis = document.getElementById('filter-majelis');
const elStatus = document.getElementById('status-bar');
const elContainer = document.getElementById('jadwal-container');

// 1. Format tanggal sistem Android -> YYYY-MM-DD
function getTodayISO() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// 2. Konversi YYYY-MM-DD -> DD/MM/YYYY (format input SIPP)
function formatToSIPPDate(isoDate) {
  const target = isoDate || getTodayISO();
  const [yyyy, mm, dd] = target.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

// 3. Helper HTTP Request Native Capacitor (Data wajib berupa Object untuk POST)
async function httpRequest(url, options = {}) {
  const isCapacitor = window.Capacitor && window.Capacitor.isNativePlatform();
  if (isCapacitor && window.Capacitor.Plugins?.CapacitorHttp) {
    const res = await window.Capacitor.Plugins.CapacitorHttp.request({
      url: url,
      method: options.method || 'GET',
      headers: options.headers || {},
      data: options.data || undefined
    });
    if (res.status >= 400) {
      throw new Error(`HTTP ${res.status}`);
    }
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  } else {
    const fetchOpts = { method: options.method || 'GET', credentials: 'include' };
    if (options.data) {
      fetchOpts.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
      fetchOpts.body = new URLSearchParams(options.data).toString();
    }
    const res = await fetch(url, fetchOpts);
    return await res.text();
  }
}

// 4. Ekstrak tabel HTML SIPP menjadi array objek
function parseTabelSIPP(htmlString) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');
  const rows = Array.from(doc.querySelectorAll('table tbody tr'));

  const data = rows.map(row => {
    const cols = row.querySelectorAll('td');
    if (cols.length < 8) return null;
    return {
      no: cols[0]?.innerText.trim(),
      tanggal: cols[1]?.innerText.trim(),
      ruangan: cols[2]?.innerText.trim(),
      nomor_perkara: cols[3]?.innerText.trim(),
      agenda: cols[4]?.innerText.trim(),
      para_pihak: cols[5]?.innerText.trim(),
      majelis_hakim: cols[6]?.innerText.trim(),
      panitera_pengganti: cols[7]?.innerText.trim()
    };
  }).filter(Boolean);

  return { doc, data };
}

// 5. Tarik data dari SIPP PN Jombang dengan filter tanggal otomatis
async function fetchSIPPJadwal(isoDate) {
  const targetTanggalSIPP = formatToSIPPDate(isoDate);
  elStatus.textContent = `Menghubungkan ke SIPP (${targetTanggalSIPP})…`;
  elContainer.innerHTML = '';

  try {
    // Tahap 1: Ambil halaman awal untuk deteksi form, input tanggal & CSRF token
    const initHtml = await httpRequest(SIPP_URL, { method: 'GET' });
    const parser = new DOMParser();
    const initDoc = parser.parseFromString(initHtml, 'text/html');

    // Cek apakah SIPP mengarahkan ke halaman login
    if (initDoc.querySelector('input[type="password"]')) {
      elStatus.textContent = 'Sesi SIPP membutuhkan login terlebih dahulu.';
      return;
    }

    const inputTgl = initDoc.querySelector('input[placeholder*="DD/MM"]');
    const form = inputTgl ? inputTgl.closest('form') : initDoc.querySelector('form');
    const payloadObj = {};

    if (form) {
      form.querySelectorAll('input[type="hidden"]').forEach(el => {
        if (el.name) payloadObj[el.name] = el.value;
      });
    }

    const fieldName = (inputTgl && inputTgl.name) ? inputTgl.name : 'tanggal';
    payloadObj[fieldName] = targetTanggalSIPP;

    const method = (form && form.method) ? form.method.toUpperCase() : 'POST';
    let resultHtml = '';

    if (method === 'GET') {
      const qs = new URLSearchParams(payloadObj).toString();
      resultHtml = await httpRequest(`${SIPP_URL}?${qs}`, { method: 'GET' });
    } else {
      resultHtml = await httpRequest(SIPP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: payloadObj // Dikirim sebagai Object agar CapacitorHttp tidak error
      });
    }

    const { data } = parseTabelSIPP(resultHtml);
    rawJadwal = data;

    populateRuanganFilter(rawJadwal);
    applyLocalFilters();
  } catch (error) {
    console.error(error);
    const errMsg = error?.message || JSON.stringify(error);
    elStatus.textContent = `Error koneksi SIPP: ${errMsg}`;
  }
}

// 6. Isi dropdown ruangan
function populateRuanganFilter(data) {
  const currentVal = elRuang.value;
  const ruangSet = [...new Set(data.map(item => item.ruangan).filter(Boolean))];
  elRuang.innerHTML = '<option value="">Semua ruang</option>';
  ruangSet.forEach(ruang => {
    const opt = document.createElement('option');
    opt.value = ruang;
    opt.textContent = ruang;
    elRuang.appendChild(opt);
  });
  if (ruangSet.includes(currentVal)) elRuang.value = currentVal;
}

// 7. Filter lokal (Ruangan, Pidana/Perdata, Majelis)
function applyLocalFilters() {
  const ruangVal = elRuang.value;
  const majelisVal = elMajelis.value.toLowerCase().trim();

  const filtered = rawJadwal.filter(item => {
    const matchRuang = !ruangVal || item.ruangan === ruangVal;
    const matchJenis = !selectedJenis || item.nomor_perkara.includes(selectedJenis);
    const matchMajelis = !majelisVal || item.majelis_hakim.toLowerCase().includes(majelisVal);
    return matchRuang && matchJenis && matchMajelis;
  });

  elStatus.textContent = `Menampilkan ${filtered.length} jadwal sidang (${formatToSIPPDate(elTanggal.value)})`;
  renderCards(filtered);
}

// 8. Render daftar jadwal
function renderCards(list) {
  if (list.length === 0) {
    elContainer.innerHTML = '<div class="card"><p>Tidak ada jadwal sidang ditemukan pada tanggal ini.</p></div>';
    return;
  }

  elContainer.innerHTML = list.map(item => `
    <article class="card">
      <div class="card-header">
        <span>${item.ruangan || '-'}</span>
        <span>${item.tanggal}</span>
      </div>
      <div class="card-title">${item.nomor_perkara}</div>
      <div class="card-detail">
        <p><strong>Agenda:</strong> ${item.agenda}</p>
        <p><strong>Majelis:</strong> ${item.majelis_hakim.replace(/\n/g, ', ')}</p>
        <p><strong>PP:</strong> ${item.panitera_pengganti}</p>
        <p><strong>Para Pihak:</strong><br>${item.para_pihak.replace(/\n/g, '<br>')}</p>
      </div>
    </article>
  `).join('');
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
  elTanggal.value = getTodayISO();
  fetchSIPPJadwal(elTanggal.value);
});

elTanggal.addEventListener('change', () => {
  if (!elTanggal.value) elTanggal.value = getTodayISO();
  fetchSIPPJadwal(elTanggal.value);
});

document.getElementById('btn-hari-ini').addEventListener('click', () => {
  elTanggal.value = getTodayISO();
  fetchSIPPJadwal(elTanggal.value);
});

document.getElementById('btn-refresh').addEventListener('click', () => {
  fetchSIPPJadwal(elTanggal.value);
});

elRuang.addEventListener('change', applyLocalFilters);
elMajelis.addEventListener('input', applyLocalFilters);

document.getElementById('btn-clear-majelis').addEventListener('click', () => {
  elMajelis.value = '';
  applyLocalFilters();
});

document.querySelectorAll('.pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedJenis = btn.dataset.jenis;
    applyLocalFilters();
  });
});
