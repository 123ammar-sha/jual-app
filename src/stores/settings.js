import { reactive } from 'vue';

// Ubah nama brand di satu tempat ini (atau melalui VITE_BRAND_NAME di .env)
export const BRAND_NAME = import.meta.env.VITE_BRAND_NAME || 'NAMABRAY';

export const storeConfig = reactive({
  loaded: false,
  settings: {
    admin_wa: import.meta.env.VITE_ADMIN_WA || '6281234567890',
    is_po_open: true,
    po_schedule_text: 'Senin–Rabu, 08.00–20.00 WIB',
    pickup_schedule_text: 'Jumat, 13.00–17.00 WIB',
    marquee_text: 'BRONIS KERING RENYAH • OPEN PO SETIAP SENIN–RABU',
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
