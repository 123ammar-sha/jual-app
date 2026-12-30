<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';
import { Html5Qrcode } from 'html5-qrcode';
import Chart from 'chart.js/auto';
import { Plus, Pencil, Trash2, Upload, X, MapPin, Copy, Check, Calendar } from 'lucide-vue-next';
import MapViewerModal from '../components/MapViewerModal.vue';
import MapPicker from '../components/MapPicker.vue';
import { formatIDR } from '../stores/cart.js';
import { BRAND_NAME } from '../stores/settings.js';
import { getTodayDateStr, getTomorrowDateStr, formatDateID } from '../utils/schedule.js';

const adminToken = ref(localStorage.getItem('namabray_admin_token') || '');
const usernameInput = ref('admin');
const passwordInput = ref('');
const loginError = ref('');
const isLoggedIn = ref(false);

const activeTab = ref('summary'); // 'summary' | 'orders' | 'catalog' | 'settings'
const summarySubTab = ref('daily'); // 'daily' | 'monthly'
const settingsSubTab = ref('operational'); // 'operational' | 'shipping' | 'pickup' | 'users'
const summaryDate = ref(getTomorrowDateStr());
const copiedRecap = ref(false);

const nowForMonth = new Date();
const defaultMonthStr = `${nowForMonth.getFullYear()}-${String(nowForMonth.getMonth() + 1).padStart(2, '0')}`;
const monthlyFilter = ref({
  month: defaultMonthStr,
  status: 'ALL',
  payment_method: 'ALL',
  delivery_method: 'ALL'
});
const monthlyRecap = ref({
  month: defaultMonthStr,
  total_revenue: 0,
  total_orders: 0,
  total_pouches: 0,
  total_boxes: 0,
  transactions: []
});
const loadingMonthly = ref(false);

// BI Analytics State
const biMonth = ref(defaultMonthStr);
const biTargetRevenue = ref(5000000);
const biData = ref(null);
const loadingBi = ref(false);
const purchaseChartMode = ref('daily'); // 'daily' | 'monthly'
const trendChartCanvas = ref(null);
const categoryChartCanvas = ref(null);
const monthlyForecastCanvas = ref(null);
const purchaseBarCanvas = ref(null);
let trendChartInstance = null;
let categoryChartInstance = null;
let monthlyForecastInstance = null;
let purchaseBarInstance = null;
const summary = ref({
  selected_date: '',
  online_revenue: 0,
  cash_revenue: 0,
  retail_items: [],
  bundle_boxes: [],
  grand_total_by_variant: [],
  total_pouches: 0,
  total_boxes: 0
});
const orders = ref([]);
const products = ref([]);
const bundles = ref([]);
const pickupLocations = ref([]);
const orderFilter = ref('PENDING_CONFIRMATION');

// Map Viewer Modal
const mapOrder = ref(null);

// QR Scanner & Manual Complete
const manualOrderCode = ref('');
const scannerActive = ref(false);
let html5Qr = null;

// Product Modal & Form
const showProductModal = ref(false);
const uploadingImage = ref(false);
const uploadError = ref('');
const prodForm = ref({
  id: null,
  name: '',
  description: '',
  weight_info: '100gr',
  price: 25000,
  image_url: '',
  story_image_url: '',
  story_text: '',
  is_featured_story: true,
  is_active: true
});

// Bundle Modal & Form
const showBundleModal = ref(false);
const bundleForm = ref({
  id: null,
  name: '',
  description: '',
  required_qty: 20,
  bundle_price: 450000,
  allowed_product_ids: [],
  is_active: true
});

// Store Settings Form
const settingsForm = ref({
  admin_wa: '6281234567890',
  is_po_open: true,
  auto_schedule_enabled: true,
  po_open_time: '08:00',
  po_close_time: '20:00',
  time_slots: ['Pagi (09.00–12.00)', 'Siang (13.00–17.00)', 'Malam (18.00–20.00)'],
  cutoff_hour: 20,
  po_schedule_text: '',
  pickup_schedule_text: '',
  marquee_text: '',
  origin_lat: -7.5666,
  origin_lng: 110.8167,
  base_delivery_fee: 3000,
  free_radius_km: 2.0,
  price_per_km: 2000,
  max_delivery_km: 15.0,
  free_shipping_bundle: false
});
const newTimeSlot = ref('');
const settingsSaved = ref(false);

// Toggle Kesiapan Barang (Frontend / localStorage)
const readyOrdersMap = ref(JSON.parse(localStorage.getItem('namabray_ready_orders') || '{}'));
function toggleOrderReady(orderCode) {
  readyOrdersMap.value = {
    ...readyOrdersMap.value,
    [orderCode]: !readyOrdersMap.value[orderCode]
  };
  localStorage.setItem('namabray_ready_orders', JSON.stringify(readyOrdersMap.value));
}
function isOrderReady(orderCode) {
  return Boolean(readyOrdersMap.value[orderCode]);
}

// Pickup Location Modal & Form
const showPickupModal = ref(false);
const pickupForm = ref({
  id: null,
  name: '',
  address_detail: '',
  operational_hours: 'Jumat, 13.00–17.00 WIB',
  maps_link: '',
  latitude: -7.5666,
  longitude: 110.8167,
  is_active: true
});

// Manajemen Akun Admin
const adminUsers = ref([]);
const currentAdminUsername = ref(localStorage.getItem('namabray_admin_username') || '');
const userActionMsg = ref({ type: '', text: '' });
const showUserModal = ref(false);
const userForm = ref({ username: '', full_name: '', role: 'ADMIN', password: '' });
const showResetModal = ref(false);
const resetTarget = ref(null);
const resetPasswordInput = ref('');

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken.value}`,
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request gagal');
  return data;
}

async function handleLogin() {
  loginError.value = '';
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameInput.value, password: passwordInput.value })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login gagal');
    adminToken.value = data.token;
    localStorage.setItem('namabray_admin_token', data.token);
    if (data.user?.username) {
      currentAdminUsername.value = data.user.username;
      localStorage.setItem('namabray_admin_username', data.user.username);
    }
    isLoggedIn.value = true;
    await loadAll();
  } catch (err) {
    loginError.value = err.message;
  }
}

function logout() {
  localStorage.removeItem('namabray_admin_token');
  localStorage.removeItem('namabray_admin_username');
  adminToken.value = '';
  currentAdminUsername.value = '';
  isLoggedIn.value = false;
}

async function loadSummaryOnly() {
  summary.value = await apiFetch(`/api/admin/summary?date=${encodeURIComponent(summaryDate.value)}`);
}

async function loadMonthlyRecap() {
  loadingMonthly.value = true;
  try {
    const q = new URLSearchParams(monthlyFilter.value).toString();
    monthlyRecap.value = await apiFetch(`/api/admin/recap-monthly?${q}`);
  } catch (err) {
    alert(err.message || 'Gagal memuat rekap bulanan');
  } finally {
    loadingMonthly.value = false;
  }
}

function renderBiCharts() {
  if (!biData.value) return;
  if (trendChartInstance) {
    trendChartInstance.destroy();
    trendChartInstance = null;
  }
  if (categoryChartInstance) {
    categoryChartInstance.destroy();
    categoryChartInstance = null;
  }
  if (monthlyForecastInstance) {
    monthlyForecastInstance.destroy();
    monthlyForecastInstance = null;
  }
  if (purchaseBarInstance) {
    purchaseBarInstance.destroy();
    purchaseBarInstance = null;
  }

  // Line Chart: Tren & Peramalan Penjualan Bulanan (#6B3E26 solid + #D4AF37 dashed)
  if (monthlyForecastCanvas.value && biData.value.monthly) {
    const actualMonths = biData.value.monthly;
    const forecastMonths = biData.value.forecasting?.monthlyRevenueNext3Months || [];
    const labels = [...actualMonths.map((m) => m.label), ...forecastMonths.map((m) => m.label)];
    const actualData = [...actualMonths.map((m) => m.revenue), ...forecastMonths.map(() => null)];
    const forecastData = [
      ...actualMonths.map((_, idx) => (idx === actualMonths.length - 1 ? actualMonths[idx].revenue : null)),
      ...forecastMonths.map((m) => m.revenue)
    ];

    monthlyForecastInstance = new Chart(monthlyForecastCanvas.value, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Omzet Aktual (Rp)',
            data: actualData,
            borderColor: '#6B3E26',
            backgroundColor: 'rgba(107, 62, 38, 0.1)',
            borderWidth: 2.5,
            tension: 0.3,
            spanGaps: false
          },
          {
            label: 'Forecast 3 Bulan (Rp)',
            data: forecastData,
            borderColor: '#D4AF37',
            borderDash: [6, 6],
            borderWidth: 2.5,
            tension: 0.3,
            spanGaps: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false
      }
    });
  }

  // Bar Chart: Jumlah Pembelian (Harian 30 hari + 7 hari forecast / Bulanan)
  renderPurchaseBarChart();

  if (trendChartCanvas.value) {
    const labels = biData.value.time_trend.map((t) => t.date.slice(5));
    const revenues = biData.value.time_trend.map((t) => t.revenue);
    trendChartInstance = new Chart(trendChartCanvas.value, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Omzet Harian (Rp)',
            data: revenues,
            borderColor: '#59321A',
            backgroundColor: 'rgba(89, 50, 26, 0.12)',
            fill: true,
            tension: 0.35,
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  }

  if (categoryChartCanvas.value) {
    const cat = biData.value.category_comparison;
    categoryChartInstance = new Chart(categoryChartCanvas.value, {
      type: 'doughnut',
      data: {
        labels: ['Satuan (Pouch)', 'Paket Kardus', 'QRIS (Tx)', 'Cash (Tx)'],
        datasets: [
          {
            data: [
              cat.retail_pouch.revenue,
              cat.bundle_box.revenue,
              cat.payment_method.QRIS * 10000,
              cat.payment_method.CASH * 10000
            ],
            backgroundColor: ['#59321A', '#B86B35', '#D9A066', '#E5DEC9'],
            borderWidth: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false
      }
    });
  }
}

function renderPurchaseBarChart() {
  if (!biData.value || !purchaseBarCanvas.value) return;
  if (purchaseBarInstance) {
    purchaseBarInstance.destroy();
    purchaseBarInstance = null;
  }

  if (purchaseChartMode.value === 'daily') {
    const last30 = (biData.value.daily || []).slice(-30);
    const next7 = biData.value.forecasting?.dailyOrdersNext7Days || [];
    const labels = [...last30.map((d) => d.label.slice(5)), ...next7.map((d) => `${d.label.slice(5)}*`)];
    const values = [...last30.map((d) => d.orders), ...next7.map((d) => d.orders)];
    const colors = [...last30.map(() => '#6B3E26'), ...next7.map(() => '#D4AF37')];

    purchaseBarInstance = new Chart(purchaseBarCanvas.value, {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: 'Jumlah Pesanan', data: values, backgroundColor: colors, borderRadius: 4 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  } else {
    const monthly = biData.value.monthly || [];
    purchaseBarInstance = new Chart(purchaseBarCanvas.value, {
      type: 'bar',
      data: {
        labels: monthly.map((m) => m.label),
        datasets: [{ label: 'Jumlah Pesanan', data: monthly.map((m) => m.orders), backgroundColor: '#6B3E26', borderRadius: 4 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
  }
}

async function loadBiAnalytics() {
  loadingBi.value = true;
  try {
    const q = new URLSearchParams({
      month: biMonth.value,
      target_revenue: String(biTargetRevenue.value || 0)
    }).toString();
    biData.value = await apiFetch(`/api/admin/bi-analytics?${q}`);
    await nextTick();
    renderBiCharts();
  } catch (err) {
    alert(err.message || 'Gagal memuat BI Analytics');
  } finally {
    loadingBi.value = false;
  }
}

async function setSummaryDate(dateVal) {
  summaryDate.value = dateVal;
  await loadSummaryOnly();
}

async function copyRecapToWa() {
  const s = summary.value;
  const dateLabel = s.selected_date === 'all' ? 'Semua Jadwal Aktif' : formatDateID(s.selected_date);
  const retailSubtotal = (s.retail_items || []).reduce((acc, i) => acc + i.total_qty, 0);
  const boxPouches = (s.bundle_boxes || []).reduce(
    (acc, b) => acc + b.items.reduce((x, it) => x + it.qty, 0),
    0
  );

  const lines = [
    `*REKAP PENGAMBILAN PABRIK — ${BRAND_NAME.toUpperCase()}*`,
    `Jadwal Ambil/Antar: *${dateLabel}*`,
    ``,
    `*A. PESANAN SATUAN (ECERAN)*`
  ];

  if (s.retail_items.length === 0) {
    lines.push('- (Tidak ada pesanan satuan)');
  } else {
    for (const r of s.retail_items) {
      lines.push(`- ${r.variant_name}: ${r.total_qty} pouch`);
    }
  }
  lines.push(`_Subtotal Satuan: ${retailSubtotal} pouch_`, ``, `*B. PAKET PO KARDUS (PARTAI)*`);

  if (s.bundle_boxes.length === 0) {
    lines.push('- (Tidak ada paket kardus)');
  } else {
    s.bundle_boxes.forEach((b, idx) => {
      lines.push(`${idx + 1}. *${b.bundle_name}* (${b.order_code} - ${b.customer_name})`);
      for (const it of b.items) {
        lines.push(`   • ${it.variant_name}: ${it.qty} pouch`);
      }
    });
  }
  lines.push(
    `_Subtotal Kardus: ${s.total_boxes} kardus (${boxPouches} pouch)_`,
    ``,
    `--------------------------------`,
    `*TOTAL KESELURUHAN AMBIL PABRIK:*`
  );

  for (const g of s.grand_total_by_variant) {
    lines.push(`• ${g.variant_name}: ${g.total_qty} pouch`);
  }
  lines.push(`*GRAND TOTAL: ${s.total_pouches} POUCH (+ ${s.total_boxes} Kardus)*`);

  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    copiedRecap.value = true;
    setTimeout(() => (copiedRecap.value = false), 2500);
  } catch {
    // ignore
  }
}

async function loadAll() {
  const [sumData, ordData, prodData, bunData, setData, pickData, usersData] = await Promise.all([
    apiFetch(`/api/admin/summary?date=${encodeURIComponent(summaryDate.value)}`),
    apiFetch('/api/admin/orders'),
    apiFetch('/api/admin/products'),
    apiFetch('/api/admin/bundles'),
    apiFetch('/api/admin/settings'),
    apiFetch('/api/admin/pickup-locations'),
    apiFetch('/api/admin/users')
  ]);
  summary.value = sumData;
  orders.value = ordData.orders || [];
  products.value = prodData.products || [];
  bundles.value = bunData.bundles || [];
  if (setData.settings) settingsForm.value = { ...setData.settings };
  pickupLocations.value = pickData.pickup_locations || [];
  adminUsers.value = usersData.users || [];
}

function openNewUserModal() {
  userActionMsg.value = { type: '', text: '' };
  userForm.value = { username: '', full_name: '', role: 'ADMIN', password: '' };
  showUserModal.value = true;
}

async function saveNewUser() {
  userActionMsg.value = { type: '', text: '' };
  try {
    await apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(userForm.value)
    });
    showUserModal.value = false;
    userActionMsg.value = { type: 'ok', text: 'Akun admin baru berhasil dibuat.' };
    await loadAll();
  } catch (err) {
    userActionMsg.value = { type: 'err', text: err.message };
  }
}

function openResetPasswordModal(u) {
  userActionMsg.value = { type: '', text: '' };
  resetTarget.value = u;
  resetPasswordInput.value = '';
  showResetModal.value = true;
}

async function submitResetPassword() {
  if (!resetTarget.value) return;
  userActionMsg.value = { type: '', text: '' };
  try {
    await apiFetch(`/api/admin/users/${resetTarget.value.id}/reset-password`, {
      method: 'PATCH',
      body: JSON.stringify({ password: resetPasswordInput.value })
    });
    showResetModal.value = false;
    userActionMsg.value = { type: 'ok', text: `Password untuk ${resetTarget.value.username} berhasil direset.` };
  } catch (err) {
    userActionMsg.value = { type: 'err', text: err.message };
  }
}

async function deleteAdminUser(u) {
  if (!window.confirm(`Hapus akun admin "${u.username}"?`)) return;
  userActionMsg.value = { type: '', text: '' };
  try {
    await apiFetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
    userActionMsg.value = { type: 'ok', text: `Akun ${u.username} berhasil dihapus.` };
    await loadAll();
  } catch (err) {
    userActionMsg.value = { type: 'err', text: err.message };
  }
}

onMounted(async () => {
  if (adminToken.value) {
    try {
      await loadAll();
      isLoggedIn.value = true;
    } catch {
      logout();
    }
  }
});

onUnmounted(() => {
  stopScanner();
});

const filteredOrders = computed(() => {
  if (orderFilter.value === 'ALL') return orders.value;
  return orders.value.filter((o) => o.order_status === orderFilter.value);
});

async function approveCash(id) {
  await apiFetch(`/api/admin/orders/${id}/approve-cash`, { method: 'PATCH' });
  await loadAll();
}

async function sendWaReceipt(order) {
  const cleanWa = (order.customer_wa || '').replace(/\D/g, '');
  const ticketUrl = `${window.location.origin}/ticket/${order.order_code}`;
  const statusText =
    order.payment_status === 'PAID'
      ? 'LUNAS (Online)'
      : `BAYAR TUNAI SAAT AMBIL (${formatIDR(order.total_amount)})`;

  const schedText = order.scheduled_date
    ? `${formatDateID(order.scheduled_date)}${order.scheduled_note ? ` (${order.scheduled_note})` : ''}`
    : '-';

  const lines = [
    `Halo ${order.customer_name}, terima kasih telah memesan di ${BRAND_NAME}.`,
    `Kode Pesanan: *${order.order_code}*`,
    `Jadwal Ambil/Antar: *${schedText}*`,
    `Status: ${statusText}`,
    `Total: ${formatIDR(order.total_amount)}`,
    ``,
    `Lihat Nota & QR Code Pengambilan di:`,
    ticketUrl
  ];

  const waUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  window.open(waUrl, '_blank');
  await apiFetch(`/api/admin/orders/${order.id}/wa-sent`, { method: 'PATCH' });
  await loadAll();
}

async function completeOrder(orderCode) {
  if (!orderCode) return;
  await apiFetch(`/api/admin/orders/${encodeURIComponent(orderCode.trim())}/complete`, {
    method: 'PATCH'
  });
  manualOrderCode.value = '';
  await loadAll();
}

async function startScanner() {
  scannerActive.value = true;
  setTimeout(async () => {
    try {
      html5Qr = new Html5Qrcode('qr-reader');
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          manualOrderCode.value = decodedText;
          await stopScanner();
        }
      );
    } catch {
      scannerActive.value = false;
    }
  }, 100);
}

async function stopScanner() {
  if (html5Qr) {
    try {
      await html5Qr.stop();
    } catch {
      // ignore
    }
    html5Qr = null;
  }
  scannerActive.value = false;
}

async function uploadImageFile(file) {
  const formData = new FormData();
  formData.append('image', file);
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken.value}` },
    body: formData
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal mengunggah gambar');
  return data.publicUrl;
}

// Product Modal & CRUD
function openNewProductModal() {
  uploadError.value = '';
  prodForm.value = {
    id: null,
    name: '',
    description: '',
    weight_info: '100gr',
    price: 25000,
    image_url: '',
    story_image_url: '',
    story_text: '',
    is_featured_story: true,
    is_active: true
  };
  showProductModal.value = true;
}

function openEditProductModal(p) {
  uploadError.value = '';
  prodForm.value = {
    is_featured_story: true,
    story_image_url: '',
    story_text: '',
    ...p
  };
  showProductModal.value = true;
}

async function handleImageUpload(event, field = 'image_url') {
  const file = event.target.files?.[0];
  if (!file) return;
  uploadError.value = '';
  uploadingImage.value = true;
  try {
    prodForm.value[field] = await uploadImageFile(file);
  } catch (err) {
    uploadError.value = err.message;
  } finally {
    uploadingImage.value = false;
  }
}

async function saveProduct() {
  if (prodForm.value.id) {
    await apiFetch(`/api/admin/products/${prodForm.value.id}`, {
      method: 'PUT',
      body: JSON.stringify(prodForm.value)
    });
  } else {
    await apiFetch('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(prodForm.value)
    });
  }
  showProductModal.value = false;
  await loadAll();
}

async function toggleProductStatus(id) {
  await apiFetch(`/api/admin/products/${id}/toggle`, { method: 'PATCH' });
  await loadAll();
}

async function deleteProduct(id) {
  await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
  await loadAll();
}

// Bundle Modal & CRUD
function toggleBundleAllowedProduct(productId) {
  const targetId = String(productId);
  const list = Array.isArray(bundleForm.value.allowed_product_ids)
    ? bundleForm.value.allowed_product_ids.map(String)
    : [];
  const idx = list.indexOf(targetId);
  if (idx === -1) list.push(targetId);
  else list.splice(idx, 1);
  bundleForm.value.allowed_product_ids = list;
}

function openNewBundleModal() {
  bundleForm.value = {
    id: null,
    name: '',
    description: '',
    required_qty: 20,
    bundle_price: 450000,
    allowed_product_ids: [],
    is_active: true
  };
  showBundleModal.value = true;
}

function openEditBundleModal(b) {
  bundleForm.value = {
    ...b,
    allowed_product_ids: Array.isArray(b.allowed_product_ids)
      ? b.allowed_product_ids.map(String)
      : []
  };
  showBundleModal.value = true;
}

async function saveBundle() {
  if (bundleForm.value.id) {
    await apiFetch(`/api/admin/bundles/${bundleForm.value.id}`, {
      method: 'PUT',
      body: JSON.stringify(bundleForm.value)
    });
  } else {
    await apiFetch('/api/admin/bundles', {
      method: 'POST',
      body: JSON.stringify(bundleForm.value)
    });
  }
  showBundleModal.value = false;
  await loadAll();
}

async function deleteBundle(id) {
  await apiFetch(`/api/admin/bundles/${id}`, { method: 'DELETE' });
  await loadAll();
}

// Store Settings
function addTimeSlot() {
  const val = newTimeSlot.value.trim();
  if (!val) return;
  if (!Array.isArray(settingsForm.value.time_slots)) settingsForm.value.time_slots = [];
  settingsForm.value.time_slots.push(val);
  newTimeSlot.value = '';
}
function removeTimeSlot(idx) {
  settingsForm.value.time_slots.splice(idx, 1);
}

async function saveSettings() {
  settingsSaved.value = false;
  await apiFetch('/api/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(settingsForm.value)
  });
  settingsSaved.value = true;
  setTimeout(() => (settingsSaved.value = false), 2500);
}

// Pickup Locations
function openNewPickupModal() {
  pickupForm.value = {
    id: null,
    name: '',
    address_detail: '',
    operational_hours: 'Jumat, 13.00–17.00 WIB',
    maps_link: '',
    latitude: -7.5666,
    longitude: 110.8167,
    is_active: true
  };
  showPickupModal.value = true;
}

function openEditPickupModal(loc) {
  pickupForm.value = {
    latitude: loc.latitude ?? -7.5666,
    longitude: loc.longitude ?? 110.8167,
    ...loc
  };
  showPickupModal.value = true;
}

async function savePickup() {
  if (pickupForm.value.id) {
    await apiFetch(`/api/admin/pickup-locations/${pickupForm.value.id}`, {
      method: 'PUT',
      body: JSON.stringify(pickupForm.value)
    });
  } else {
    await apiFetch('/api/admin/pickup-locations', {
      method: 'POST',
      body: JSON.stringify(pickupForm.value)
    });
  }
  showPickupModal.value = false;
  await loadAll();
}

async function deletePickup(id) {
  await apiFetch(`/api/admin/pickup-locations/${id}`, { method: 'DELETE' });
  await loadAll();
}
</script>

<template>
  <div class="min-h-screen bg-[#FDF8F2] bg-doodle-sticky text-[#59321A]">
    <!-- Login Screen -->
    <div v-if="!isLoggedIn" class="min-h-screen flex items-center justify-center px-4">
      <form
        @submit.prevent="handleLogin"
        class="w-full max-w-sm bg-white border border-[#E5DEC9] rounded-2xl p-8 space-y-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
      >
        <div class="text-center">
          <p class="font-display text-3xl font-bold tracking-wide">{{ BRAND_NAME }}</p>
          <p class="text-xs font-bold uppercase tracking-wider text-[#7D5236] mt-1">Admin Panel</p>
        </div>
        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-[#7D5236] mb-1.5">
            Username
          </label>
          <input
            v-model="usernameInput"
            type="text"
            required
            class="w-full bg-[#FDF8F2] rounded-xl border border-[#E5DEC9] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#59321A] focus:bg-white"
          />
        </div>
        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-[#7D5236] mb-1.5">
            Password
          </label>
          <input
            v-model="passwordInput"
            type="password"
            required
            placeholder="Masukkan password"
            class="w-full bg-[#FDF8F2] rounded-xl border border-[#E5DEC9] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#59321A] focus:bg-white"
          />
        </div>
        <p v-if="loginError" class="text-xs font-bold text-red-700">{{ loginError }}</p>
        <button
          type="submit"
          class="w-full bg-[#59321A] text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider shadow-sm"
        >
          Masuk
        </button>
      </form>
    </div>

    <!-- Dashboard -->
    <div v-else class="max-w-6xl mx-auto px-4 sm:px-8 py-8">
      <!-- Top Bar -->
      <div class="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E5DEC9]">
        <div>
          <p class="font-display text-2xl sm:text-3xl font-bold tracking-wide">{{ BRAND_NAME }} ADMIN</p>
          <p class="text-xs font-bold uppercase tracking-wider text-[#7D5236]">
            Operational Dashboard
          </p>
        </div>
        <div class="flex items-center gap-3">
          <RouterLink
            to="/"
            class="border border-[#E5DEC9] rounded-xl px-4 py-2 text-xs font-bold bg-white hover:bg-[#FDF8F2]"
          >
            Lihat Toko
          </RouterLink>
          <button
            type="button"
            @click="logout"
            class="bg-[#59321A] text-white rounded-xl px-4 py-2 text-xs font-bold"
          >
            Keluar
          </button>
        </div>
      </div>

      <!-- Tabs -->
      <div class="flex gap-2 py-5 border-b border-[#E5DEC9] overflow-x-auto">
        <button
          v-for="t in [
            { k: 'summary', l: 'Rekap Pabrik & Kas' },
            { k: 'bi', l: 'BI Analytics' },
            { k: 'orders', l: 'Pesanan & WA Sender' },
            { k: 'catalog', l: 'Produk & Paket' },
            { k: 'settings', l: 'Pengaturan Toko & Pickup' }
          ]"
          :key="t.k"
          type="button"
          @click="activeTab = t.k; if (t.k === 'bi' && !biData) loadBiAnalytics();"
          :class="[
            'px-4 py-2.5 text-xs font-bold uppercase tracking-wider border rounded-xl transition-colors whitespace-nowrap',
            activeTab === t.k
              ? 'bg-[#59321A] text-white border-[#59321A]'
              : 'bg-white border-[#E5DEC9] text-[#59321A]'
          ]"
        >
          {{ t.l }}
        </button>
      </div>

      <!-- TAB 1: Rekap Pabrik & Kas -->
      <div v-if="activeTab === 'summary'" class="py-8 space-y-6">
        <!-- Sub-Tab Switcher -->
        <div class="flex gap-2">
          <button
            type="button"
            @click="summarySubTab = 'daily'"
            :class="[
              'px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl border transition-colors',
              summarySubTab === 'daily' ? 'bg-[#59321A] text-white border-[#59321A]' : 'bg-white border-[#E5DEC9] text-[#59321A]'
            ]"
          >
            Rekap Pabrik Harian
          </button>
          <button
            type="button"
            @click="summarySubTab = 'monthly'; loadMonthlyRecap()"
            :class="[
              'px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl border transition-colors',
              summarySubTab === 'monthly' ? 'bg-[#59321A] text-white border-[#59321A]' : 'bg-white border-[#E5DEC9] text-[#59321A]'
            ]"
          >
            Rekap Bulanan
          </button>
        </div>

        <template v-if="summarySubTab === 'daily'">
        <!-- Omzet Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
            <p class="text-xs font-bold uppercase tracking-wider text-[#7D5236]">
              Pemasukan Online (Midtrans Paid)
            </p>
            <p class="font-display text-3xl font-bold mt-2 tabular-nums">
              {{ formatIDR(summary.online_revenue) }}
            </p>
          </div>
          <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
            <p class="text-xs font-bold uppercase tracking-wider text-[#7D5236]">
              Uang Tunai Diterima (Cash Paid)
            </p>
            <p class="font-display text-3xl font-bold mt-2 tabular-nums">
              {{ formatIDR(summary.cash_revenue) }}
            </p>
          </div>
        </div>

        <!-- Filter Tanggal Rekap + Tombol Salin WA -->
        <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-4">
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="setSummaryDate(getTomorrowDateStr())"
              :class="[
                'px-3.5 py-2 rounded-xl border text-xs font-bold',
                summaryDate === getTomorrowDateStr() ? 'bg-[#59321A] text-white border-[#59321A]' : 'bg-[#FDF8F2] border-[#E5DEC9]'
              ]"
            >
              Besok (H+1)
            </button>
            <button
              type="button"
              @click="setSummaryDate(getTodayDateStr())"
              :class="[
                'px-3.5 py-2 rounded-xl border text-xs font-bold',
                summaryDate === getTodayDateStr() ? 'bg-[#59321A] text-white border-[#59321A]' : 'bg-[#FDF8F2] border-[#E5DEC9]'
              ]"
            >
              Hari Ini
            </button>
            <input
              type="date"
              :value="summaryDate === 'all' ? '' : summaryDate"
              @change="(e) => e.target.value && setSummaryDate(e.target.value)"
              class="border border-[#E5DEC9] rounded-xl px-3 py-1.5 text-xs font-bold bg-[#FDF8F2]"
            />
            <button
              type="button"
              @click="setSummaryDate('all')"
              :class="[
                'px-3.5 py-2 rounded-xl border text-xs font-bold',
                summaryDate === 'all' ? 'bg-[#59321A] text-white border-[#59321A]' : 'bg-[#FDF8F2] border-[#E5DEC9]'
              ]"
            >
              Semua Aktif
            </button>
          </div>

          <button
            type="button"
            @click="copyRecapToWa"
            class="inline-flex items-center gap-2 bg-[#59321A] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider"
          >
            <Check v-if="copiedRecap" :size="15" :stroke-width="2" />
            <Copy v-else :size="15" :stroke-width="2" />
            <span>{{ copiedRecap ? 'Rekap Tersalin!' : 'Salin Rekap ke WhatsApp' }}</span>
          </button>
        </div>

        <!-- 3 Kartu Rekap Kulakan Pabrik -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- Kartu A: Pesanan Satuan -->
          <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col">
            <p class="text-[11px] font-bold uppercase tracking-wider text-[#B86B35]">Kartu A</p>
            <h2 class="font-display text-xl font-bold mt-0.5 mb-4">Pesanan Satuan (Eceran)</h2>
            <div v-if="summary.retail_items.length === 0" class="text-xs text-[#7D5236] py-4">
              Tidak ada pesanan satuan.
            </div>
            <div v-else class="divide-y divide-[#E5DEC9] flex-1">
              <div v-for="r in summary.retail_items" :key="r.variant_name" class="py-2.5 flex justify-between text-xs sm:text-sm">
                <span>{{ r.variant_name }}</span>
                <span class="font-bold tabular-nums">{{ r.total_qty }} pouch</span>
              </div>
            </div>
            <div class="pt-3 mt-4 border-t border-[#E5DEC9] flex justify-between text-xs font-bold">
              <span>Subtotal Satuan</span>
              <span class="tabular-nums">
                {{ summary.retail_items.reduce((a, b) => a + b.total_qty, 0) }} pouch
              </span>
            </div>
          </div>

          <!-- Kartu B: Paket PO Kardus -->
          <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col">
            <p class="text-[11px] font-bold uppercase tracking-wider text-[#B86B35]">Kartu B</p>
            <h2 class="font-display text-xl font-bold mt-0.5 mb-4">Paket PO Kardus (Partai)</h2>
            <div v-if="summary.bundle_boxes.length === 0" class="text-xs text-[#7D5236] py-4">
              Tidak ada pesanan paket kardus.
            </div>
            <div v-else class="space-y-3 flex-1">
              <div
                v-for="(box, idx) in summary.bundle_boxes"
                :key="idx"
                class="bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl p-3 text-xs space-y-1"
              >
                <p class="font-bold text-[#59321A]">
                  {{ idx + 1 }}. {{ box.bundle_name }}
                  <span class="text-[#7D5236] font-normal">({{ box.order_code }} - {{ box.customer_name }})</span>
                </p>
                <div v-for="it in box.items" :key="it.variant_name" class="pl-3 text-[#7D5236] tabular-nums">
                  • {{ it.variant_name }}: {{ it.qty }} pouch
                </div>
              </div>
            </div>
            <div class="pt-3 mt-4 border-t border-[#E5DEC9] flex justify-between text-xs font-bold">
              <span>Subtotal Kardus</span>
              <span class="tabular-nums">{{ summary.total_boxes }} kardus</span>
            </div>
          </div>

          <!-- Kartu C: Total Keseluruhan Ambil Pabrik -->
          <div class="bg-white border-2 border-[#59321A] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col">
            <p class="text-[11px] font-bold uppercase tracking-wider text-[#B86B35]">Kartu C</p>
            <h2 class="font-display text-xl font-bold mt-0.5 mb-4">Total Keseluruhan Pabrik</h2>
            <div v-if="summary.grand_total_by_variant.length === 0" class="text-xs text-[#7D5236] py-4">
              Belum ada rekap untuk tanggal ini.
            </div>
            <div v-else class="divide-y divide-[#E5DEC9] flex-1">
              <div v-for="g in summary.grand_total_by_variant" :key="g.variant_name" class="py-2.5 flex justify-between text-xs sm:text-sm">
                <span class="font-medium">{{ g.variant_name }}</span>
                <span class="font-bold tabular-nums">{{ g.total_qty }} pouch</span>
              </div>
            </div>
            <div class="pt-3 mt-4 border-t-2 border-[#59321A] flex justify-between text-sm font-bold">
              <span>GRAND TOTAL</span>
              <span class="tabular-nums">{{ summary.total_pouches }} pouch (+ {{ summary.total_boxes }} kardus)</span>
            </div>
          </div>
        </div>
        </template>

        <!-- SUB-TAB: Rekap Bulanan -->
        <template v-else>
          <!-- Filter Bar -->
          <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label class="block font-bold uppercase text-[#7D5236] mb-1">Bulan</label>
              <input
                v-model="monthlyFilter.month"
                type="month"
                @change="loadMonthlyRecap"
                class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2] font-bold"
              />
            </div>
            <div>
              <label class="block font-bold uppercase text-[#7D5236] mb-1">Status Pesanan</label>
              <select
                v-model="monthlyFilter.status"
                @change="loadMonthlyRecap"
                class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2] font-bold"
              >
                <option value="ALL">Semua Status</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="READY">READY</option>
                <option value="PENDING_CONFIRMATION">PENDING_CONFIRMATION</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
            <div>
              <label class="block font-bold uppercase text-[#7D5236] mb-1">Metode Pembayaran</label>
              <select
                v-model="monthlyFilter.payment_method"
                @change="loadMonthlyRecap"
                class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2] font-bold"
              >
                <option value="ALL">Semua Metode</option>
                <option value="MIDTRANS">MIDTRANS (QRIS)</option>
                <option value="CASH">CASH (Tunai)</option>
              </select>
            </div>
            <div>
              <label class="block font-bold uppercase text-[#7D5236] mb-1">Metode Pengiriman</label>
              <select
                v-model="monthlyFilter.delivery_method"
                @change="loadMonthlyRecap"
                class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2] font-bold"
              >
                <option value="ALL">Semua Pengiriman</option>
                <option value="PICKUP">PICKUP</option>
                <option value="DELIVERY">DELIVERY</option>
              </select>
            </div>
          </div>

          <!-- 4 Kartu Metrik Ringkas -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Total Omzet Lunas</p>
              <p class="font-display text-2xl font-bold mt-1.5 tabular-nums">{{ formatIDR(monthlyRecap.total_revenue) }}</p>
            </div>
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Total Pesanan</p>
              <p class="font-display text-2xl font-bold mt-1.5 tabular-nums">{{ monthlyRecap.total_orders }}</p>
            </div>
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Total Pouch Terjual</p>
              <p class="font-display text-2xl font-bold mt-1.5 tabular-nums">{{ monthlyRecap.total_pouches }}</p>
            </div>
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Total Kardus Terjual</p>
              <p class="font-display text-2xl font-bold mt-1.5 tabular-nums">{{ monthlyRecap.total_boxes }}</p>
            </div>
          </div>

          <!-- Tabel Transaksi -->
          <div class="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
            <div v-if="loadingMonthly" class="p-8 text-center text-xs font-bold text-[#7D5236]">
              Memuat rekap bulanan...
            </div>
            <div v-else-if="monthlyRecap.transactions.length === 0" class="p-8 text-center text-sm text-[#7D5236]">
              Tidak ada transaksi yang cocok dengan filter ini.
            </div>
            <div v-else class="overflow-x-auto">
              <table class="w-full text-left text-xs whitespace-nowrap">
                <thead class="bg-[#FDF8F2] border-b border-[#E5DEC9] text-[#7D5236] uppercase">
                  <tr>
                    <th class="px-4 py-3 font-bold">Tanggal</th>
                    <th class="px-4 py-3 font-bold">Kode Order</th>
                    <th class="px-4 py-3 font-bold">Pelanggan</th>
                    <th class="px-4 py-3 font-bold">Bayar</th>
                    <th class="px-4 py-3 font-bold">Kirim</th>
                    <th class="px-4 py-3 font-bold">Total</th>
                    <th class="px-4 py-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#E5DEC9]">
                  <tr v-for="tx in monthlyRecap.transactions" :key="tx.id" class="hover:bg-[#FDF8F2]/60">
                    <td class="px-4 py-3 tabular-nums">{{ String(tx.created_at).slice(0, 10) }}</td>
                    <td class="px-4 py-3 font-bold tabular-nums">{{ tx.order_code }}</td>
                    <td class="px-4 py-3">{{ tx.customer_name }}</td>
                    <td class="px-4 py-3">{{ tx.payment_method }} ({{ tx.payment_status }})</td>
                    <td class="px-4 py-3">{{ tx.delivery_method }}</td>
                    <td class="px-4 py-3 font-bold tabular-nums">{{ formatIDR(tx.total_amount) }}</td>
                    <td class="px-4 py-3 font-bold">{{ tx.order_status }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>

      <!-- TAB BI ANALYTICS & DATA MINING -->
      <div v-if="activeTab === 'bi'" class="py-8 space-y-6">
        <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-wrap items-end justify-between gap-4">
          <div class="flex flex-wrap gap-4 text-xs">
            <div>
              <label class="block font-bold uppercase text-[#7D5236] mb-1">Bulan Analisis</label>
              <input
                v-model="biMonth"
                type="month"
                @change="loadBiAnalytics"
                class="border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2] font-bold"
              />
            </div>
            <div>
              <label class="block font-bold uppercase text-[#7D5236] mb-1">Target Omzet Bulanan (Rp)</label>
              <input
                v-model.number="biTargetRevenue"
                type="number"
                step="100000"
                @change="loadBiAnalytics"
                class="border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2] font-bold tabular-nums"
              />
            </div>
          </div>
          <button
            type="button"
            @click="loadBiAnalytics"
            class="bg-[#59321A] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider"
          >
            {{ loadingBi ? 'Memuat...' : 'Refresh Analisis' }}
          </button>
        </div>

        <div v-if="loadingBi && !biData" class="p-10 text-center text-sm text-[#7D5236]">
          Menghitung metrik Business Intelligence...
        </div>

        <template v-else-if="biData">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Total Transaksi</p>
              <p class="font-display text-3xl font-bold mt-1.5 tabular-nums">{{ biData.total_transactions }}</p>
              <p class="text-[11px] text-[#7D5236] mt-1">Completion Rate: {{ biData.kpi.completion_rate }}%</p>
            </div>
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Total Pendapatan</p>
              <p class="font-display text-2xl font-bold mt-1.5 tabular-nums">{{ formatIDR(biData.total_revenue) }}</p>
              <p class="text-[11px] text-[#7D5236] mt-1">
                Satuan: {{ formatIDR(biData.category_comparison.retail_pouch.revenue) }}
              </p>
            </div>
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Average Order Value (AOV)</p>
              <p class="font-display text-2xl font-bold mt-1.5 tabular-nums">{{ formatIDR(biData.kpi.average_order_value) }}</p>
              <p class="text-[11px] text-[#7D5236] mt-1">Rata-rata belanja per transaksi</p>
            </div>
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <div class="flex justify-between items-center">
                <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236]">Target KPI</p>
                <span class="text-xs font-bold text-[#B86B35] tabular-nums">{{ biData.kpi.achievement_percentage }}%</span>
              </div>
              <div class="w-full h-3 bg-[#F5EBE0] rounded-full overflow-hidden mt-3">
                <div
                  class="h-full bg-[#59321A] rounded-full transition-all duration-500"
                  :style="{ width: `${Math.min(100, biData.kpi.achievement_percentage)}%` }"
                />
              </div>
              <p class="text-[11px] text-[#7D5236] mt-2 tabular-nums">
                Target: {{ formatIDR(biData.kpi.target_revenue) }}
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div class="lg:col-span-2 bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <h3 class="font-display text-lg font-bold mb-4">Tren Omzet Harian</h3>
              <div class="h-64">
                <canvas ref="trendChartCanvas" />
              </div>
            </div>
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <h3 class="font-display text-lg font-bold mb-4">Kategori & Metode Bayar</h3>
              <div class="h-64">
                <canvas ref="categoryChartCanvas" />
              </div>
            </div>
          </div>

          <!-- Baris 2b: Forecasting Bulanan & Jumlah Pembelian (KingRoyal Brown-Gold) -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <h3 class="font-display text-lg font-bold text-[#6B3E26] mb-4">
                Tren & Peramalan Penjualan Bulanan
              </h3>
              <div class="h-64">
                <canvas ref="monthlyForecastCanvas" />
              </div>
            </div>

            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 class="font-display text-lg font-bold text-[#6B3E26]">Jumlah Pembelian</h3>
                <div class="flex gap-1.5 text-xs">
                  <button
                    type="button"
                    @click="purchaseChartMode = 'daily'; renderPurchaseBarChart()"
                    :class="[
                      'px-3 py-1 rounded-lg font-bold border',
                      purchaseChartMode === 'daily' ? 'bg-[#6B3E26] text-white border-[#6B3E26]' : 'bg-white text-[#6B3E26] border-[#E5DEC9]'
                    ]"
                  >
                    Harian
                  </button>
                  <button
                    type="button"
                    @click="purchaseChartMode = 'monthly'; renderPurchaseBarChart()"
                    :class="[
                      'px-3 py-1 rounded-lg font-bold border',
                      purchaseChartMode === 'monthly' ? 'bg-[#6B3E26] text-white border-[#6B3E26]' : 'bg-white text-[#6B3E26] border-[#E5DEC9]'
                    ]"
                  >
                    Bulanan
                  </button>
                </div>
              </div>
              <div class="h-64">
                <canvas ref="purchaseBarCanvas" />
              </div>
            </div>
          </div>

          <!-- Panel Ringkasan K-Means Clustering -->
          <div v-if="biData.clustering" class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)] space-y-4">
            <h3 class="font-display text-xl font-bold text-[#6B3E26]">Ringkasan K-Means Clustering (Pola Harian)</h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div class="bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl p-4">
                <span class="inline-block px-2.5 py-0.5 rounded-lg bg-stone-200 text-stone-800 font-bold uppercase mb-2">Sepi</span>
                <p class="font-display text-2xl font-bold text-[#6B3E26] tabular-nums">{{ biData.clustering.Sepi.days }} Hari</p>
                <p class="text-[#7D5236] mt-1 tabular-nums">Rata-rata: {{ biData.clustering.Sepi.avg_orders }} pesanan/hari</p>
              </div>
              <div class="bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl p-4">
                <span class="inline-block px-2.5 py-0.5 rounded-lg bg-[#F5EBE0] text-[#6B3E26] font-bold uppercase mb-2">Normal</span>
                <p class="font-display text-2xl font-bold text-[#6B3E26] tabular-nums">{{ biData.clustering.Normal.days }} Hari</p>
                <p class="text-[#7D5236] mt-1 tabular-nums">Rata-rata: {{ biData.clustering.Normal.avg_orders }} pesanan/hari</p>
              </div>
              <div class="bg-[#FDF8F2] border-2 border-[#D4AF37] rounded-xl p-4">
                <span class="inline-block px-2.5 py-0.5 rounded-lg bg-[#D4AF37] text-white font-bold uppercase mb-2">Ramai</span>
                <p class="font-display text-2xl font-bold text-[#6B3E26] tabular-nums">{{ biData.clustering.Ramai.days }} Hari</p>
                <p class="text-[#7D5236] mt-1 tabular-nums">Rata-rata: {{ biData.clustering.Ramai.avg_orders }} pesanan/hari</p>
              </div>
            </div>
            <p class="text-xs font-medium text-[#6B3E26] bg-[#F5EBE0] border border-[#E5DEC9] rounded-xl px-4 py-3">
              <strong>Rekomendasi Stok:</strong> {{ biData.clustering.recommendation }}
            </p>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
              <h3 class="font-display text-xl font-bold mb-4">Top 5 Produk & Paket Terlaris</h3>
              <div v-if="biData.top_products.length === 0" class="text-xs text-[#7D5236]">
                Belum ada data penjualan pada bulan ini.
              </div>
              <div v-else class="divide-y divide-[#E5DEC9] text-xs sm:text-sm">
                <div
                  v-for="(tp, idx) in biData.top_products"
                  :key="tp.name"
                  class="py-3 flex items-center justify-between gap-3"
                >
                  <span class="font-medium">{{ idx + 1 }}. {{ tp.name }}</span>
                  <div class="text-right shrink-0 tabular-nums">
                    <span class="font-bold block">{{ tp.qty_sold }} pcs</span>
                    <span class="text-[11px] text-[#7D5236]">{{ formatIDR(tp.revenue) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="bg-white border border-[#E5DEC9] rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)] space-y-5">
              <h3 class="font-display text-xl font-bold">Analisis Data Mining</h3>

              <div>
                <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236] mb-2">
                  Segmentasi Pelanggan (RFM)
                </p>
                <div class="grid grid-cols-3 gap-2 text-center text-xs">
                  <div class="bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl p-2.5">
                    <p class="font-bold text-lg tabular-nums">{{ biData.data_mining.customer_segmentation.loyal }}</p>
                    <p class="text-[#7D5236]">Loyal</p>
                  </div>
                  <div class="bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl p-2.5">
                    <p class="font-bold text-lg tabular-nums">{{ biData.data_mining.customer_segmentation.potential }}</p>
                    <p class="text-[#7D5236]">Potensial</p>
                  </div>
                  <div class="bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl p-2.5">
                    <p class="font-bold text-lg tabular-nums">{{ biData.data_mining.customer_segmentation.new_customer }}</p>
                    <p class="text-[#7D5236]">Baru</p>
                  </div>
                </div>
              </div>

              <div class="bg-[#F5EBE0] border border-[#E5DEC9] rounded-xl p-3.5 text-xs">
                <p class="font-bold uppercase tracking-wider text-[#7D5236]">Proyeksi Omzet Akhir Bulan</p>
                <p class="font-display text-2xl font-bold mt-1 tabular-nums text-[#59321A]">
                  {{ formatIDR(biData.data_mining.projection.projected_month_end_revenue) }}
                </p>
                <p class="text-[#7D5236] mt-0.5 tabular-nums">
                  Rata-rata harian: {{ formatIDR(biData.data_mining.projection.daily_moving_avg) }}/hari
                </p>
              </div>

              <div>
                <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236] mb-2">
                  Pola Kombinasi (Sering Dibeli Bersamaan)
                </p>
                <div v-if="biData.data_mining.market_basket.length === 0" class="text-xs text-[#7D5236]">
                  Belum ada pasangan produk yang cukup.
                </div>
                <div v-else class="space-y-1.5 text-xs">
                  <div
                    v-for="mb in biData.data_mining.market_basket"
                    :key="mb.pair"
                    class="flex justify-between bg-[#FDF8F2] border border-[#E5DEC9] rounded-lg px-3 py-1.5"
                  >
                    <span>{{ mb.pair }}</span>
                    <span class="font-bold tabular-nums">{{ mb.count }}×</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- TAB 2: Pesanan & WA Sender -->
      <div v-if="activeTab === 'orders'" class="py-8 space-y-6">
        <div class="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-4 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          <p class="text-xs font-bold uppercase tracking-wider text-[#7D5236]">
            Verifikasi Pickup QR & Auto-Purge
          </p>
          <div class="flex flex-wrap gap-3">
            <input
              v-model="manualOrderCode"
              type="text"
              placeholder="Kode Order (misal: NB-261210-A1B2C3)"
              class="flex-1 min-w-[200px] border border-[#E5DEC9] rounded-xl px-3.5 py-2.5 text-sm bg-[#FDF8F2] focus:outline-none focus:border-[#59321A] focus:bg-white"
            />
            <button
              type="button"
              @click="scannerActive ? stopScanner() : startScanner()"
              class="border border-[#E5DEC9] rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider bg-white"
            >
              {{ scannerActive ? 'Tutup Scanner' : 'Scan QR Kamera' }}
            </button>
            <button
              type="button"
              @click="completeOrder(manualOrderCode)"
              class="bg-[#59321A] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider"
            >
              Terima Tunai / Selesaikan
            </button>
          </div>
          <div v-if="scannerActive" id="qr-reader" class="max-w-xs border border-[#E5DEC9] rounded-xl overflow-hidden" />
        </div>

        <div class="flex flex-wrap gap-2">
          <button
            v-for="f in [
              { k: 'PENDING_CONFIRMATION', l: 'Perlu Konfirmasi Cash' },
              { k: 'READY', l: 'Siap Diambil/Dikirim' },
              { k: 'COMPLETED', l: 'Selesai' },
              { k: 'ALL', l: 'Semua' }
            ]"
            :key="f.k"
            type="button"
            @click="orderFilter = f.k"
            :class="[
              'px-4 py-2 text-xs font-bold rounded-xl border',
              orderFilter === f.k ? 'bg-[#59321A] text-white border-[#59321A]' : 'bg-white border-[#E5DEC9]'
            ]"
          >
            {{ f.l }}
          </button>
        </div>

        <div class="space-y-4">
          <div
            v-for="o in filteredOrders"
            :key="o.id"
            class="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] pb-3">
              <div>
                <span class="font-bold text-sm tracking-wider tabular-nums">{{ o.order_code }}</span>
                <span class="text-xs text-[#7D5236] ml-3">{{ o.customer_name }} ({{ o.customer_wa }})</span>
              </div>
              <div class="flex gap-2 text-[11px] font-bold uppercase">
                <span class="border border-[#E5DEC9] rounded-xl px-2.5 py-0.5">{{ o.payment_method }} · {{ o.payment_status }}</span>
                <span class="bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl px-2.5 py-0.5">{{ o.order_status }}</span>
              </div>
            </div>

            <div class="text-xs text-[#7D5236] space-y-1">
              <div v-for="(it, idx) in o.items" :key="idx">
                {{ it.quantity }}× {{ it.product_name }}
                <span v-if="it.bundle_label">({{ it.bundle_label }})</span>
              </div>
              <p class="font-bold text-[#59321A] pt-1 tabular-nums">
                Total: {{ formatIDR(o.total_amount) }} · {{ o.delivery_method }}
                <span v-if="o.pickup_location_name"> ({{ o.pickup_location_name }})</span>
                <span v-if="o.address && o.address !== 'DELETED'"> — {{ o.address }}</span>
              </p>
              <p v-if="o.scheduled_date" class="inline-flex items-center gap-1.5 bg-[#FDF8F2] border border-[#E5DEC9] rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#59321A]">
                <Calendar :size="12" :stroke-width="2" class="text-[#B86B35]" />
                <span>{{ formatDateID(o.scheduled_date) }}</span>
                <span v-if="o.scheduled_note" class="text-[#7D5236]">· {{ o.scheduled_note }}</span>
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-2">
              <!-- Toggle Kesiapan Barang -->
              <button
                v-if="o.order_status === 'READY' || o.payment_status === 'UNPAID_CASH'"
                type="button"
                @click="toggleOrderReady(o.order_code)"
                :class="[
                  'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors',
                  isOrderReady(o.order_code)
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-amber-50 text-amber-900 border-amber-300'
                ]"
              >
                <span
                  :class="[
                    'w-2.5 h-2.5 rounded-full',
                    isOrderReady(o.order_code) ? 'bg-white' : 'bg-amber-500'
                  ]"
                />
                <span>{{ isOrderReady(o.order_code) ? 'Barang Siap Diambil/Diantar' : 'Belum Siap' }}</span>
              </button>

              <button
                v-if="o.order_status === 'PENDING_CONFIRMATION'"
                type="button"
                @click="approveCash(o.id)"
                class="bg-[#59321A] text-white rounded-xl px-4 py-2 text-xs font-bold"
              >
                Setujui Pesanan Cash
              </button>
              <button
                v-if="o.delivery_method === 'DELIVERY' && o.delivery_lat != null && o.delivery_lng != null"
                type="button"
                @click="mapOrder = o"
                class="inline-flex items-center gap-1.5 border border-[#E5DEC9] rounded-xl px-4 py-2 text-xs font-bold bg-[#FDF8F2] hover:bg-white"
              >
                <MapPin :size="13" :stroke-width="2" />
                <span>Lihat Lokasi Pengiriman</span>
              </button>
              <button
                v-if="o.customer_wa !== 'DELETED'"
                type="button"
                @click="sendWaReceipt(o)"
                class="border border-[#E5DEC9] rounded-xl px-4 py-2 text-xs font-bold bg-white hover:bg-[#FDF8F2]"
              >
                {{ o.wa_sent ? 'Kirim Ulang Nota WA' : 'Kirim Nota & QR ke WA' }}
              </button>
              <button
                v-if="o.order_status === 'READY'"
                type="button"
                :disabled="!isOrderReady(o.order_code)"
                @click="completeOrder(o.order_code)"
                :title="!isOrderReady(o.order_code) ? 'Aktifkan status Barang Siap terlebih dahulu' : ''"
                class="border border-[#E5DEC9] rounded-xl px-4 py-2 text-xs font-bold bg-white hover:bg-[#FDF8F2] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Selesaikan & Hapus Data Kontak
              </button>
            </div>
            <p
              v-if="o.order_status === 'READY' && !isOrderReady(o.order_code)"
              class="text-[11px] text-amber-800"
            >
              * Aktifkan status <strong>Barang Siap</strong> terlebih dahulu sebelum menyelesaikan pesanan.
            </p>
          </div>
        </div>
      </div>

      <!-- TAB 3: Kelola Produk & Paket -->
      <div v-if="activeTab === 'catalog'" class="py-8 space-y-10">
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 class="font-display text-2xl font-bold">Daftar Produk (Varian Rasa)</h2>
              <p class="text-xs text-[#7D5236]">Kelola varian rasa dan status Open/Tutup PO.</p>
            </div>
            <button
              type="button"
              @click="openNewProductModal"
              class="inline-flex items-center gap-2 bg-[#59321A] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider shadow-sm"
            >
              <Plus :size="16" :stroke-width="2" />
              <span>Tambah Produk Baru</span>
            </button>
          </div>

          <div class="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
            <div v-if="products.length === 0" class="p-8 text-center text-sm text-[#7D5236]">
              Belum ada produk.
            </div>
            <div v-else class="divide-y divide-[#E5DEC9]">
              <div
                v-for="p in products"
                :key="p.id"
                class="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div class="flex items-center gap-4 min-w-0">
                  <div class="w-14 h-14 bg-[#F7F5F0] border border-[#E5DEC9] rounded-xl overflow-hidden shrink-0">
                    <img v-if="p.image_url" :src="p.image_url" :alt="p.name" class="w-full h-full object-cover" />
                  </div>
                  <div class="min-w-0">
                    <p class="font-display text-lg font-bold truncate">{{ p.name }}</p>
                    <p class="text-xs text-[#7D5236] tabular-nums">
                      {{ formatIDR(p.price) }} · {{ p.weight_info }}
                    </p>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    @click="toggleProductStatus(p.id)"
                    :class="[
                      'px-3 py-1.5 rounded-xl border text-xs font-bold',
                      p.is_active
                        ? 'bg-[#59321A] text-white border-[#59321A]'
                        : 'bg-[#FDF8F2] text-[#7D5236] border-[#E5DEC9]'
                    ]"
                  >
                    {{ p.is_active ? 'OPEN PO' : 'TUTUP PO' }}
                  </button>
                  <button
                    type="button"
                    @click="openEditProductModal(p)"
                    class="inline-flex items-center gap-1 border border-[#E5DEC9] rounded-xl px-3 py-1.5 text-xs font-bold bg-white hover:bg-[#FDF8F2]"
                  >
                    <Pencil :size="13" :stroke-width="2" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    @click="deleteProduct(p.id)"
                    class="inline-flex items-center gap-1 border border-red-200 text-red-700 rounded-xl px-3 py-1.5 text-xs font-bold bg-white hover:bg-red-50"
                  >
                    <Trash2 :size="13" :stroke-width="2" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 class="font-display text-2xl font-bold">Opsi Paket PO Kardus</h2>
              <p class="text-xs text-[#7D5236]">Atur kapasitas pouch dan harga paket kardus.</p>
            </div>
            <button
              type="button"
              @click="openNewBundleModal"
              class="inline-flex items-center gap-2 bg-[#59321A] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider shadow-sm"
            >
              <Plus :size="16" :stroke-width="2" />
              <span>Tambah Paket Kardus</span>
            </button>
          </div>

          <div class="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
            <div v-if="bundles.length === 0" class="p-8 text-center text-sm text-[#7D5236]">
              Belum ada paket kardus.
            </div>
            <div v-else class="divide-y divide-[#E5DEC9]">
              <div
                v-for="b in bundles"
                :key="b.id"
                class="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <p class="font-display text-lg font-bold">{{ b.name }}</p>
                  <p class="text-xs text-[#7D5236] tabular-nums">
                    Kapasitas {{ b.required_qty }} pouch · {{ formatIDR(b.bundle_price) }}
                  </p>
                  <p class="text-[11px] text-[#7D5236] mt-0.5">
                    Varian berlaku:
                    <span class="font-bold text-[#59321A]">
                      {{
                        !b.allowed_product_ids || b.allowed_product_ids.length === 0
                          ? 'Semua Varian'
                          : products
                              .filter((p) => b.allowed_product_ids.map(String).includes(String(p.id)))
                              .map((p) => `${p.name} (${p.weight_info})`)
                              .join(', ') || 'Semua Varian'
                      }}
                    </span>
                  </p>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    @click="openEditBundleModal(b)"
                    class="inline-flex items-center gap-1 border border-[#E5DEC9] rounded-xl px-3 py-1.5 text-xs font-bold bg-white hover:bg-[#FDF8F2]"
                  >
                    <Pencil :size="13" :stroke-width="2" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    @click="deleteBundle(b.id)"
                    class="inline-flex items-center gap-1 border border-red-200 text-red-700 rounded-xl px-3 py-1.5 text-xs font-bold bg-white hover:bg-red-50"
                  >
                    <Trash2 :size="13" :stroke-width="2" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 4: Pengaturan Toko & Pickup (Sub-Tab Horizontal) -->
      <div v-if="activeTab === 'settings'" class="py-8 space-y-6">
        <div class="flex flex-wrap gap-2">
          <button
            v-for="st in [
              { k: 'operational', l: 'Operasional & PO' },
              { k: 'shipping', l: 'Ongkir & Peta' },
              { k: 'pickup', l: 'Lokasi Pickup' },
              { k: 'users', l: 'Manajemen Akun Admin' }
            ]"
            :key="st.k"
            type="button"
            @click="settingsSubTab = st.k"
            :class="[
              'px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl border transition-colors',
              settingsSubTab === st.k ? 'bg-[#59321A] text-white border-[#59321A]' : 'bg-white border-[#E5DEC9] text-[#59321A]'
            ]"
          >
            {{ st.l }}
          </button>
        </div>

        <!-- Sub-Tab 1: Operasional & PO -->
        <form
          v-if="settingsSubTab === 'operational'"
          @submit.prevent="saveSettings"
          class="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
        >
          <div class="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DEC9] pb-4">
            <div>
              <h2 class="font-display text-2xl font-bold">Operasional & PO Harian</h2>
              <p class="text-xs text-[#7D5236]">Perubahan langsung tampil di halaman katalog pelanggan.</p>
            </div>
            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input v-model="settingsForm.is_po_open" type="checkbox" class="w-4 h-4 accent-[#59321A]" />
              <span class="text-xs font-bold uppercase">
                {{ settingsForm.is_po_open ? 'PO DIBUKA' : 'PO DITUTUP' }}
              </span>
            </label>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Nomor WA Admin</label>
              <input v-model="settingsForm.admin_wa" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Jam Cut-Off Harian (0–23)</label>
              <input v-model.number="settingsForm.cutoff_hour" type="number" min="0" max="23" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Teks Pengumuman PO</label>
              <input v-model="settingsForm.po_schedule_text" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Jam Layanan Pickup/Antar</label>
              <input v-model="settingsForm.pickup_schedule_text" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
          </div>

          <div class="border-t border-[#E5DEC9] pt-5 space-y-4 text-sm">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 class="font-display text-lg font-bold">Jadwal Buka/Tutup Otomatis Harian</h3>
                <p class="text-xs text-[#7D5236]">PO otomatis tutup di luar jam operasional WIB.</p>
              </div>
              <label class="inline-flex items-center gap-2 cursor-pointer text-xs font-bold">
                <input v-model="settingsForm.auto_schedule_enabled" type="checkbox" class="w-4 h-4 accent-[#59321A]" />
                <span>Aktifkan Jadwal Otomatis</span>
              </label>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-lg">
              <div>
                <label class="block text-xs font-bold uppercase mb-1">Jam Buka PO (WIB)</label>
                <input v-model="settingsForm.po_open_time" type="time" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
              </div>
              <div>
                <label class="block text-xs font-bold uppercase mb-1">Jam Tutup Otomatis (WIB)</label>
                <input v-model="settingsForm.po_close_time" type="time" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
              </div>
            </div>

            <div class="space-y-2 pt-2">
              <label class="block text-xs font-bold uppercase">Pilihan Sesi Jam (Pickup & Delivery)</label>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="(slot, idx) in settingsForm.time_slots"
                  :key="idx"
                  class="inline-flex items-center gap-2 bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl px-3 py-1.5 text-xs font-bold"
                >
                  <span>{{ slot }}</span>
                  <button type="button" @click="removeTimeSlot(idx)" class="text-red-700 hover:text-red-900">×</button>
                </span>
              </div>
              <div class="flex gap-2 max-w-md pt-1">
                <input
                  v-model="newTimeSlot"
                  type="text"
                  placeholder="Misal: Sore (15.00–18.00)"
                  @keydown.enter.prevent="addTimeSlot"
                  class="flex-1 border border-[#E5DEC9] rounded-xl px-3 py-2 text-xs bg-[#FDF8F2]"
                />
                <button
                  type="button"
                  @click="addTimeSlot"
                  class="bg-[#59321A] text-white rounded-xl px-4 py-2 text-xs font-bold"
                >
                  + Tambah Sesi
                </button>
              </div>
            </div>
          </div>

          <div class="text-sm">
            <label class="block text-xs font-bold uppercase mb-1">Teks Berjalan (Marquee) Sebelum Footer</label>
            <input
              v-model="settingsForm.marquee_text"
              placeholder="Contoh: BRONIS KERING RENYAH • OPEN PO SETIAP SENIN–RABU"
              class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]"
            />
          </div>

          <div class="flex items-center gap-4">
            <button
              type="submit"
              class="bg-[#59321A] text-white rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-wider"
            >
              Simpan Pengaturan
            </button>
            <span v-if="settingsSaved" class="text-xs font-bold text-green-700">Tersimpan!</span>
          </div>
        </form>

        <!-- Sub-Tab 2: Ongkir & Peta -->
        <form
          v-if="settingsSubTab === 'shipping'"
          @submit.prevent="saveSettings"
          class="bg-white border border-[#E5DEC9] rounded-2xl p-6 space-y-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
        >
          <div>
            <h2 class="font-display text-2xl font-bold">Pengaturan Titik Awal & Tarif Ongkir</h2>
            <p class="text-xs text-[#7D5236]">Titik pusat kurir dan rumus perhitungan jarak otomatis.</p>
          </div>

          <MapPicker
            :lat="Number(settingsForm.origin_lat ?? -7.5666)"
            :lng="Number(settingsForm.origin_lng ?? 110.8167)"
            @update:coords="({ lat, lng }) => { settingsForm.origin_lat = lat; settingsForm.origin_lng = lng; }"
          />

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Tarif Dasar (Rp)</label>
              <input v-model.number="settingsForm.base_delivery_fee" type="number" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Jarak Dasar (km)</label>
              <input v-model.number="settingsForm.free_radius_km" type="number" step="0.5" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Tarif / km (Rp)</label>
              <input v-model.number="settingsForm.price_per_km" type="number" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Maks Jarak (km)</label>
              <input v-model.number="settingsForm.max_delivery_km" type="number" step="0.5" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
          </div>

          <label class="inline-flex items-center gap-2 cursor-pointer text-xs font-bold">
            <input v-model="settingsForm.free_shipping_bundle" type="checkbox" class="w-4 h-4 accent-[#59321A]" />
            <span>Gratis Ongkir Khusus Pembelian Paket PO Kardus</span>
          </label>

          <div class="flex items-center gap-4">
            <button
              type="submit"
              class="bg-[#59321A] text-white rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-wider"
            >
              Simpan Tarif Ongkir
            </button>
            <span v-if="settingsSaved" class="text-xs font-bold text-green-700">Tersimpan!</span>
          </div>
        </form>

        <!-- Sub-Tab 3: Pickup Locations -->
        <div v-if="settingsSubTab === 'pickup'" class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 class="font-display text-2xl font-bold">Lokasi Pickup / Store Offline</h2>
              <p class="text-xs text-[#7D5236]">Titik pengambilan yang dipilih pembeli saat checkout Pickup.</p>
            </div>
            <button
              type="button"
              @click="openNewPickupModal"
              class="inline-flex items-center gap-2 bg-[#59321A] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider"
            >
              <Plus :size="16" :stroke-width="2" />
              <span>Tambah Lokasi</span>
            </button>
          </div>

          <div class="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
            <div v-if="pickupLocations.length === 0" class="p-8 text-center text-sm text-[#7D5236]">
              Belum ada lokasi pickup.
            </div>
            <div v-else class="divide-y divide-[#E5DEC9]">
              <div
                v-for="loc in pickupLocations"
                :key="loc.id"
                class="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <p class="font-display text-lg font-bold">{{ loc.name }}</p>
                  <p class="text-xs text-[#7D5236]">{{ loc.address_detail }} · {{ loc.operational_hours }}</p>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    @click="openEditPickupModal(loc)"
                    class="inline-flex items-center gap-1 border border-[#E5DEC9] rounded-xl px-3 py-1.5 text-xs font-bold bg-white"
                  >
                    <Pencil :size="13" :stroke-width="2" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    @click="deletePickup(loc.id)"
                    class="inline-flex items-center gap-1 border border-red-200 text-red-700 rounded-xl px-3 py-1.5 text-xs font-bold bg-white"
                  >
                    <Trash2 :size="13" :stroke-width="2" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Sub-Tab 4: Manajemen Akun Admin -->
        <div v-if="settingsSubTab === 'users'" class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 class="font-display text-2xl font-bold">Manajemen Akun Admin</h2>
              <p class="text-xs text-[#7D5236]">Kelola akun pengelola dashboard dan reset password.</p>
            </div>
            <button
              type="button"
              @click="openNewUserModal"
              class="inline-flex items-center gap-2 bg-[#59321A] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider"
            >
              <Plus :size="16" :stroke-width="2" />
              <span>Tambah Akun Admin</span>
            </button>
          </div>

          <p
            v-if="userActionMsg.text"
            :class="[
              'text-xs font-bold px-4 py-2.5 rounded-xl border',
              userActionMsg.type === 'err'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            ]"
          >
            {{ userActionMsg.text }}
          </p>

          <div class="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
            <div v-if="adminUsers.length === 0" class="p-8 text-center text-sm text-[#7D5236]">
              Belum ada data akun admin.
            </div>
            <div v-else class="divide-y divide-[#E5DEC9]">
              <div
                v-for="u in adminUsers"
                :key="u.id"
                class="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <p class="font-display text-lg font-bold">
                    {{ u.full_name }}
                    <span class="text-xs font-sans font-bold bg-[#F5EBE0] text-[#59321A] px-2 py-0.5 rounded-lg ml-1.5">
                      {{ u.role }}
                    </span>
                  </p>
                  <p class="text-xs text-[#7D5236]">@{{ u.username }}</p>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    @click="openResetPasswordModal(u)"
                    class="border border-[#E5DEC9] rounded-xl px-3 py-1.5 text-xs font-bold bg-white hover:bg-[#FDF8F2]"
                  >
                    Reset Password
                  </button>
                  <button
                    v-if="u.username !== currentAdminUsername"
                    type="button"
                    @click="deleteAdminUser(u)"
                    class="inline-flex items-center gap-1 border border-red-200 text-red-700 rounded-xl px-3 py-1.5 text-xs font-bold bg-white hover:bg-red-50"
                  >
                    <Trash2 :size="13" :stroke-width="2" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <MapViewerModal :order="mapOrder" @close="mapOrder = null" />

    <!-- Modal Tambah/Edit Produk -->
    <Teleport to="body">
      <div v-if="showProductModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/45 backdrop-blur-[2px]" @click="showProductModal = false" />
        <div class="relative z-10 w-full max-w-lg bg-white border border-[#E5DEC9] rounded-2xl shadow-sm overflow-hidden max-h-[90vh] flex flex-col">
          <div class="px-5 py-4 border-b border-[#E5DEC9] bg-[#FDF8F2] flex items-center justify-between">
            <h3 class="font-display text-xl font-bold">
              {{ prodForm.id ? 'Edit Produk' : 'Tambah Produk Baru' }}
            </h3>
            <button type="button" @click="showProductModal = false" class="border border-[#E5DEC9] rounded-xl p-1.5 bg-white">
              <X :size="16" :stroke-width="2" />
            </button>
          </div>

          <form @submit.prevent="saveProduct" class="p-5 space-y-4 overflow-y-auto text-sm">
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Nama Varian</label>
              <input v-model="prodForm.name" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Deskripsi</label>
              <textarea v-model="prodForm.description" required rows="2" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold uppercase mb-1">Berat</label>
                <input v-model="prodForm.weight_info" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
              </div>
              <div>
                <label class="block text-xs font-bold uppercase mb-1">Harga (Rp)</label>
                <input v-model.number="prodForm.price" type="number" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">1. Gambar Katalog (Kotak/Utama)</label>
              <div class="flex items-center gap-3">
                <label class="inline-flex items-center gap-2 border border-[#E5DEC9] rounded-xl px-4 py-2 text-xs font-bold bg-[#FDF8F2] cursor-pointer">
                  <Upload :size="14" :stroke-width="2" />
                  <span>{{ uploadingImage ? 'Mengunggah...' : 'Pilih Gambar' }}</span>
                  <input type="file" accept="image/*" class="hidden" @change="(e) => handleImageUpload(e, 'image_url')" />
                </label>
                <img v-if="prodForm.image_url" :src="prodForm.image_url" class="w-12 h-12 object-cover border border-[#E5DEC9] rounded-xl" />
              </div>
              <input v-model="prodForm.image_url" placeholder="Atau tempel URL gambar..." class="mt-2 w-full border border-[#E5DEC9] rounded-xl px-3 py-2 text-xs bg-[#FDF8F2]" />
            </div>

            <div class="border-t border-[#E5DEC9] pt-4 space-y-3">
              <div class="flex items-center justify-between">
                <label class="text-xs font-bold uppercase">2. Gambar Banner Cerita (Landscape)</label>
                <label class="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input v-model="prodForm.is_featured_story" type="checkbox" class="w-4 h-4 accent-[#59321A]" />
                  <span>Tampilkan di Slider Cerita Atas</span>
                </label>
              </div>
              <div class="flex items-center gap-3">
                <label class="inline-flex items-center gap-2 border border-[#E5DEC9] rounded-xl px-4 py-2 text-xs font-bold bg-[#FDF8F2] cursor-pointer">
                  <Upload :size="14" :stroke-width="2" />
                  <span>{{ uploadingImage ? 'Mengunggah...' : 'Pilih Banner' }}</span>
                  <input type="file" accept="image/*" class="hidden" @change="(e) => handleImageUpload(e, 'story_image_url')" />
                </label>
                <img v-if="prodForm.story_image_url" :src="prodForm.story_image_url" class="w-20 h-12 object-cover border border-[#E5DEC9] rounded-xl" />
              </div>
              <input v-model="prodForm.story_image_url" placeholder="Atau tempel URL banner landscape..." class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 text-xs bg-[#FDF8F2]" />
              <div>
                <div class="flex items-center justify-between mb-1">
                  <label class="block text-xs font-bold uppercase">Cerita Varian (Narasi Slider)</label>
                  <span class="text-[11px] text-[#7D5236] tabular-nums">
                    {{ (prodForm.story_text || '').length }} / 170 karakter
                  </span>
                </div>
                <textarea
                  v-model="prodForm.story_text"
                  maxlength="170"
                  rows="2"
                  placeholder="Cerita singkat di balik varian rasa ini (maks 170 karakter)..."
                  class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]"
                />
              </div>
              <p v-if="uploadError" class="text-xs text-red-700">{{ uploadError }}</p>
            </div>
            <button type="submit" :disabled="uploadingImage" class="w-full bg-[#59321A] text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider">
              Simpan Produk
            </button>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal Tambah/Edit Paket Kardus -->
    <Teleport to="body">
      <div v-if="showBundleModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/45 backdrop-blur-[2px]" @click="showBundleModal = false" />
        <div class="relative z-10 w-full max-w-lg bg-white border border-[#E5DEC9] rounded-2xl shadow-sm overflow-hidden max-h-[90vh] flex flex-col">
          <div class="px-5 py-4 border-b border-[#E5DEC9] bg-[#FDF8F2] flex items-center justify-between">
            <h3 class="font-display text-xl font-bold">
              {{ bundleForm.id ? 'Edit Paket Kardus' : 'Tambah Paket Kardus' }}
            </h3>
            <button type="button" @click="showBundleModal = false" class="border border-[#E5DEC9] rounded-xl p-1.5 bg-white">
              <X :size="16" :stroke-width="2" />
            </button>
          </div>
          <form @submit.prevent="saveBundle" class="p-5 space-y-4 text-sm overflow-y-auto">
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Nama Paket</label>
              <input v-model="bundleForm.name" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Deskripsi</label>
              <textarea v-model="bundleForm.description" rows="2" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold uppercase mb-1">Kapasitas (Pouch)</label>
                <input v-model.number="bundleForm.required_qty" type="number" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
              </div>
              <div>
                <label class="block text-xs font-bold uppercase mb-1">Harga Paket (Rp)</label>
                <input v-model.number="bundleForm.bundle_price" type="number" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
              </div>
            </div>

            <!-- Pilihan Varian Produk yang Berlaku untuk Paket Ini -->
            <div class="border-t border-[#E5DEC9] pt-4 space-y-2">
              <div class="flex items-center justify-between">
                <label class="block text-xs font-bold uppercase">Produk yang Berlaku di Paket Ini</label>
                <button
                  v-if="bundleForm.allowed_product_ids.length > 0"
                  type="button"
                  @click="bundleForm.allowed_product_ids = []"
                  class="text-[11px] font-bold text-[#B86B35] underline"
                >
                  Reset (Semua Produk)
                </button>
              </div>
              <p class="text-[11px] text-[#7D5236]">
                Centang varian dengan ukuran/gramasi yang sesuai kardus ini. Kosongkan jika berlaku untuk semua produk.
              </p>

              <div v-if="products.length === 0" class="text-xs text-[#7D5236] py-2">
                Belum ada daftar produk.
              </div>
              <div v-else class="max-h-44 overflow-y-auto divide-y divide-[#E5DEC9] border border-[#E5DEC9] rounded-xl bg-[#FDF8F2]">
                <label
                  v-for="p in products"
                  :key="p.id"
                  class="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer hover:bg-white text-xs"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      :checked="bundleForm.allowed_product_ids.map(String).includes(String(p.id))"
                      @change="toggleBundleAllowedProduct(p.id)"
                      class="w-4 h-4 accent-[#59321A] shrink-0"
                    />
                    <span class="font-bold truncate">{{ p.name }}</span>
                  </div>
                  <span class="text-[#7D5236] shrink-0 tabular-nums">
                    {{ p.weight_info }} · {{ formatIDR(p.price) }}
                  </span>
                </label>
              </div>
            </div>

            <button type="submit" class="w-full bg-[#59321A] text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider">
              Simpan Paket
            </button>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal Tambah/Edit Lokasi Pickup -->
    <Teleport to="body">
      <div v-if="showPickupModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/45 backdrop-blur-[2px]" @click="showPickupModal = false" />
        <div class="relative z-10 w-full max-w-lg bg-white border border-[#E5DEC9] rounded-2xl shadow-sm overflow-hidden max-h-[90vh] flex flex-col">
          <div class="px-5 py-4 border-b border-[#E5DEC9] bg-[#FDF8F2] flex items-center justify-between">
            <h3 class="font-display text-xl font-bold">
              {{ pickupForm.id ? 'Edit Lokasi Pickup' : 'Tambah Lokasi Pickup' }}
            </h3>
            <button type="button" @click="showPickupModal = false" class="border border-[#E5DEC9] rounded-xl p-1.5 bg-white">
              <X :size="16" :stroke-width="2" />
            </button>
          </div>
          <form @submit.prevent="savePickup" class="p-5 space-y-4 text-sm overflow-y-auto">
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Nama Lokasi</label>
              <input v-model="pickupForm.name" required placeholder="Contoh: Kampus UMKA" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Detail Alamat</label>
              <textarea v-model="pickupForm.address_detail" required rows="2" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Jam Operasional</label>
              <input v-model="pickupForm.operational_hours" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Pilih Titik Lokasi di Peta</label>
              <MapPicker
                :lat="pickupForm.latitude"
                :lng="pickupForm.longitude"
                @update:coords="({ lat, lng }) => { pickupForm.latitude = lat; pickupForm.longitude = lng; }"
              />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Link Google Maps (Opsional)</label>
              <input v-model="pickupForm.maps_link" placeholder="https://maps.google.com/..." class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <button type="submit" class="w-full bg-[#59321A] text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider">
              Simpan Lokasi
            </button>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal Tambah Akun Admin -->
    <Teleport to="body">
      <div v-if="showUserModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/45 backdrop-blur-[2px]" @click="showUserModal = false" />
        <div class="relative z-10 w-full max-w-md bg-white border border-[#E5DEC9] rounded-2xl shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-[#E5DEC9] bg-[#FDF8F2] flex items-center justify-between">
            <h3 class="font-display text-xl font-bold">Tambah Akun Admin</h3>
            <button type="button" @click="showUserModal = false" class="border border-[#E5DEC9] rounded-xl p-1.5 bg-white">
              <X :size="16" :stroke-width="2" />
            </button>
          </div>
          <form @submit.prevent="saveNewUser" class="p-5 space-y-4 text-sm">
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Username</label>
              <input v-model="userForm.username" required placeholder="Contoh: kasir1" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Nama Lengkap</label>
              <input v-model="userForm.full_name" required placeholder="Contoh: Budi Santoso" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Role</label>
              <input v-model="userForm.role" required placeholder="ADMIN" class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Password (min. 6 karakter)</label>
              <input v-model="userForm.password" type="password" minlength="6" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <p v-if="userActionMsg.type === 'err'" class="text-xs font-bold text-red-700">{{ userActionMsg.text }}</p>
            <button type="submit" class="w-full bg-[#59321A] text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider">
              Buat Akun Admin
            </button>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal Reset Password Admin -->
    <Teleport to="body">
      <div v-if="showResetModal && resetTarget" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/45 backdrop-blur-[2px]" @click="showResetModal = false" />
        <div class="relative z-10 w-full max-w-md bg-white border border-[#E5DEC9] rounded-2xl shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-[#E5DEC9] bg-[#FDF8F2] flex items-center justify-between">
            <h3 class="font-display text-xl font-bold">Reset Password ({{ resetTarget.username }})</h3>
            <button type="button" @click="showResetModal = false" class="border border-[#E5DEC9] rounded-xl p-1.5 bg-white">
              <X :size="16" :stroke-width="2" />
            </button>
          </div>
          <form @submit.prevent="submitResetPassword" class="p-5 space-y-4 text-sm">
            <div>
              <label class="block text-xs font-bold uppercase mb-1">Password Baru (min. 6 karakter)</label>
              <input v-model="resetPasswordInput" type="password" minlength="6" required class="w-full border border-[#E5DEC9] rounded-xl px-3 py-2 bg-[#FDF8F2]" />
            </div>
            <p v-if="userActionMsg.type === 'err'" class="text-xs font-bold text-red-700">{{ userActionMsg.text }}</p>
            <button type="submit" class="w-full bg-[#59321A] text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider">
              Simpan Password Baru
            </button>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>