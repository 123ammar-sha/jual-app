import { reactive, computed, ref } from 'vue';
import { isPoOpenNow } from '../utils/schedule.js';

// Ubah nama brand di satu tempat ini (atau melalui VITE_BRAND_NAME di .env)
export const BRAND_NAME =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_BRAND_NAME) ||
  (typeof process !== 'undefined' && process.env?.VITE_BRAND_NAME) ||
  'KING ROYAL';

const poClockTick = ref(Date.now());
setInterval(() => {
  poClockTick.value = Date.now();
}, 30000);

export const storeConfig = reactive({
  loaded: false,
  settings: {
    admin_wa: import.meta.env.VITE_ADMIN_WA || '6281234567890',
    is_po_open: true,
    auto_schedule_enabled: true,
    po_open_time: '08:00',
    po_close_time: '20:00',
    time_slots: ['Pagi (09.00–12.00)', 'Siang (13.00–17.00)', 'Malam (18.00–20.00)'],
    cutoff_hour: 20,
    po_schedule_text: 'OPEN PO SETIAP HARI • Pesan Hari Ini, Siap Diambil / Diantar Besok (H+1)',
    pickup_schedule_text: 'Setiap Hari, 09.00–20.00 WIB',
    marquee_text: 'OPEN PO SETIAP HARI • PESAN HARI INI, READY BESOK (H+1)',
    origin_lat: -7.5666,
    origin_lng: 110.8167,
    base_delivery_fee: 3000,
    free_radius_km: 2.0,
    price_per_km: 2000,
    max_delivery_km: 15.0,
    free_shipping_bundle: false
  },
  pickupLocations: []
});

export function setStoreConfig(settings, pickupLocations) {
  if (settings) {
    storeConfig.settings = { ...storeConfig.settings, ...settings };
  }
  if (Array.isArray(pickupLocations)) {
    storeConfig.pickupLocations = pickupLocations;
  }
  storeConfig.loaded = true;
}

export async function fetchStoreConfig() {
  if (storeConfig.loaded) return;
  try {
    const res = await fetch('/api/catalog');
    if (res.ok) {
      const data = await res.json();
      setStoreConfig(data.settings, data.pickup_locations);
    }
  } catch {
    // ignore
  }
}

export function getAdminWaUrl(message = 'Halo Admin, saya ingin bertanya seputar pesanan.') {
  const clean = (storeConfig.settings.admin_wa || '').replace(/\D/g, '');
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export const poStatus = computed(() => {
  void poClockTick.value;
  return isPoOpenNow(storeConfig.settings);
});
