const SIPP_URL = 'http://192.168.8';

let rawJadwal = [];
let selectedJenis = '';

const elTanggal = document.getElementById('filter-tanggal');
const elRuang = document.getElementById('filter-ruang');
const elMajelis = document.getElementById('filter-majelis');
const elStatus = document.getElementById('status-bar');
const elContainer = document.getElementById('jadwal-container');

// 1. Format tanggal sistem Android -> YYYY-MM-DD (untuk <input type="date">)
function getTodayISO() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// 2. Konversi YYYY-MM-DD -> DD/MM/YYYY (untuk parameter filter SIPP)
function formatToSIPPDate(isoDate) {
  const target = isoDate || getTodayISO();
  const [yyyy, mm, dd] = target.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

// 3. Helper HTTP Request (mendukung CapacitorHttp & Fetch WebView)
async function httpRequest(url, options = {}) {
  const isCapacitor = window.Capacitor && window.Capacitor.isNativePlatform();
  if (isCapacitor && window.Capacitor.Plugins?.CapacitorHttp) {
    const res = await window.Capacitor.Plugins.CapacitorHttp.request({
      url,
      method: options.method || 'GET',
      headers: options.headers || {},
      data: options.body || null,
      webFetchExtra: { credentials: 'include' }
    });
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  } else {
    const res = await fetch(url, { ...options, credentials: 'include' });
    return await res.text();
  }
}

// 4. Scraper SIPP PN Jombang dengan batas tanggal otomatis
async function fetchSIPPJadwal(isoDate) {
  const targetTanggalSIPP = formatToSIPPDate(isoDate);
  elStatus.textContent = `Memuat jadwal sidang tanggal ${targetTanggalSIPP}…`;
  elContainer.innerHTML = '';

  try {
    // Ambil halaman awal untuk membaca form & token CSRF
    const initHtml = await httpRequest(SIPP_URL);
    const parser = new DOMParser();
    const initDoc = parser.parseFromString(initHtml, 'text/html');

    const inputTgl = initDoc.querySelector('input[placeholder*="DD/MM"]');
    const form = inputTgl ? inputTgl.closest('form') : initDoc.querySelector('form');
    const params = new URLSearchParams();

    if (form) {
      form.querySelectorAll('input[type="hidden"]').forEach(el => {
        if (el.name) params.append(el.name, el.value);
      });
    }

    const fieldName = (inputTgl && inputTgl.name) ? inputTgl.name : 'tanggal';
    params.set(fieldName, targetTanggalSIPP);

    const method = (form && form.method) ? form.method.toUpperCase() : 'POST';
    let resultHtml = '';

    if (method === 'GET') {
      resultHtml = await httpRequest(`${SIPP_URL}?${params.toString()}`, { method: 'GET' });
    } else {
      resultHtml = await httpRequest(SIPP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });
    }

    const doc = parser.parseFromString(resultHtml, 'text/html');
    const rows = Array.from(doc.querySelectorAll('table tbody tr'));

    rawJadwal = rows.map(row => {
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

    populateRuanganFilter(rawJadwal);
    applyLocalFilters();
  } catch (error) {
    console.error(error);
    elStatus.textContent = 'Gagal terhubung ke server SIPP (192.168.8.100). Pastikan terhubung ke Wi-Fi kantor.';
  }
}

// 5. Isi opsi dropdown ruangan secara dinamis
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

// 6. Filter lanjutan (Ruangan, Pidana/Perdata, Majelis Hakim)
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

// 7. Render kartu jadwal sidang
function renderCards(list) {
  if (list.length === 0) {
    elContainer.innerHTML = '<div class="card"><p>Tidak ada jadwal sidang ditemukan.</p></div>';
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
