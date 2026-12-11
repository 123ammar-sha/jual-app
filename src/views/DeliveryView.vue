<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Search, Truck, AlertTriangle, ArrowRight } from 'lucide-vue-next';
import { storeConfig, fetchStoreConfig } from '../stores/settings.js';
import { calculateDeliveryFee } from '../utils/shipping.js';
import { formatIDR } from '../stores/cart.js';

const mapEl = ref(null);
const searchQuery = ref('');
const searchResults = ref([]);
const geoError = ref('');

const destCoords = ref({ lat: -7.5666, lng: 110.8167 });
let map = null;
let marker = null;
let radiusCircle = null;

const markerIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="width:20px;height:20px;background:#141414;border:3px solid #FAF8F5;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

const simulation = computed(() =>
  calculateDeliveryFee({
    destLat: destCoords.value.lat,
    destLng: destCoords.value.lng,
    settings: storeConfig.settings,
    hasBundle: false
  })
);

onMounted(async () => {
  await fetchStoreConfig();
  const originLat = Number(storeConfig.settings.origin_lat ?? -7.5666);
  const originLng = Number(storeConfig.settings.origin_lng ?? 110.8167);
  const maxKm = Number(storeConfig.settings.max_delivery_km ?? 15.0);
  destCoords.value = { lat: originLat, lng: originLng };

  map = L.map(mapEl.value).setView([originLat, originLng], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  radiusCircle = L.circle([originLat, originLng], {
    radius: maxKm * 1000,
    color: '#141414',
    fillColor: '#B8860B',
    fillOpacity: 0.08,
    weight: 1.5
  }).addTo(map);

  marker = L.marker([originLat, originLng], { draggable: true, icon: markerIcon }).addTo(map);
  marker.on('dragend', () => {
    const pos = marker.getLatLng();
    destCoords.value = { lat: pos.lat, lng: pos.lng };
  });

  map.on('click', (e) => {
    marker.setLatLng(e.latlng);
    destCoords.value = { lat: e.latlng.lat, lng: e.latlng.lng };
  });
});

onUnmounted(() => {
  if (map) {
    map.remove();
    map = null;
  }
});

function useMyLocation() {
  geoError.value = '';
  if (!navigator.geolocation) {
    geoError.value = 'Browser tidak mendukung geolokasi.';
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      map.setView([latitude, longitude], 15);
      marker.setLatLng([latitude, longitude]);
      destCoords.value = { lat: latitude, lng: longitude };
    },
    () => {
      geoError.value = 'Gagal mengambil lokasi GPS.';
    }
  );
}

async function searchLocation() {
  const q = searchQuery.value.trim();
  if (q.length < 3) {
    searchResults.value = [];
    return;
  }
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
    if (!res.ok) throw new Error('Gagal');
    searchResults.value = await res.json();
  } catch {
    geoError.value = 'Gagal mencari alamat.';
  }
}

function selectResult(r) {
  const lat = parseFloat(r.lat);
  const lng = parseFloat(r.lon);
  map.setView([lat, lng], 15);
  marker.setLatLng([lat, lng]);
  destCoords.value = { lat, lng };
  searchResults.value = [];
  searchQuery.value = r.display_name;
}
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-10">
    <div>
      <p class="text-xs font-bold uppercase tracking-wider text-[#5A554E]">
        <RouterLink to="/" class="hover:underline">HOME</RouterLink> / DELIVERY
      </p>
      <h1 class="font-display text-3xl sm:text-4xl font-bold mt-2">
        Layanan Antar & Simulasi Ongkir
      </h1>
      <p class="text-sm text-[#5A554E] mt-2">
        Cek estimasi jarak dan ongkos kirim dari titik pusat pengiriman kami sebelum memesan.
      </p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <!-- Kartu Aturan Pengiriman & Tarif -->
      <div class="bg-white border-2 border-[#141414] rounded-2xl p-6 shadow-sm space-y-4">
        <div class="flex items-center gap-2">
          <Truck :size="20" :stroke-width="2" />
          <h2 class="font-display text-xl font-bold">Aturan Tarif Kurir</h2>
        </div>

        <div class="space-y-3 text-xs sm:text-sm divide-y divide-[#E5DEC9]">
          <div class="pt-2 flex justify-between gap-2">
            <span class="text-[#5A554E]">Jadwal Antar</span>
            <span class="font-bold text-right">{{ storeConfig.settings.pickup_schedule_text }}</span>
          </div>
          <div class="pt-3 flex justify-between gap-2">
            <span class="text-[#5A554E]">Tarif Dasar ({{ storeConfig.settings.free_radius_km }} km pertama)</span>
            <span class="font-bold tabular-nums">{{ formatIDR(storeConfig.settings.base_delivery_fee) }}</span>
          </div>
          <div class="pt-3 flex justify-between gap-2">
            <span class="text-[#5A554E]">Tarif Tambahan</span>
            <span class="font-bold tabular-nums">{{ formatIDR(storeConfig.settings.price_per_km) }} / km</span>
          </div>
          <div class="pt-3 flex justify-between gap-2">
            <span class="text-[#5A554E]">Batas Maksimal</span>
            <span class="font-bold tabular-nums">{{ storeConfig.settings.max_delivery_km }} km</span>
          </div>
          <div v-if="storeConfig.settings.free_shipping_bundle" class="pt-3">
            <span class="inline-block bg-[#141414] text-white rounded-lg px-3 py-1 text-xs font-bold">
              Gratis Ongkir untuk Paket PO Kardus!
            </span>
          </div>
        </div>
      </div>

      <!-- Peta Jangkauan & Kalkulator -->
      <div class="lg:col-span-2 bg-white border-2 border-[#141414] rounded-2xl p-6 shadow-sm space-y-4">
        <div class="flex flex-wrap gap-2">
          <div class="flex-1 min-w-[200px] flex gap-1.5">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Cari alamat atau patokan..."
              @keydown.enter.prevent="searchLocation"
              class="flex-1 bg-[#FAF8F5] rounded-xl border border-[#E5DEC9] px-3.5 py-2 text-xs focus:outline-none focus:border-[#141414]"
            />
            <button
              type="button"
              @click="searchLocation"
              class="border border-[#E5DEC9] bg-white rounded-xl px-3 py-2 text-xs font-bold"
            >
              <Search :size="15" :stroke-width="2" />
            </button>
          </div>
          <button
            type="button"
            @click="useMyLocation"
            class="inline-flex items-center gap-1.5 bg-[#141414] text-white rounded-xl px-4 py-2 text-xs font-bold"
          >
            <Crosshair :size="14" :stroke-width="2" />
            <span>Cek Lokasi Saya Saat Ini</span>
          </button>
        </div>

        <div
          v-if="searchResults.length > 0"
          class="bg-white border border-[#E5DEC9] rounded-xl divide-y divide-[#E5DEC9] max-h-40 overflow-y-auto text-xs"
        >
          <button
            v-for="r in searchResults"
            :key="r.place_id"
            type="button"
            @click="selectResult(r)"
            class="w-full text-left px-3 py-2 hover:bg-[#FAF8F5]"
          >
            {{ r.display_name }}
          </button>
        </div>

        <p v-if="geoError" class="text-xs text-red-700">{{ geoError }}</p>

        <div ref="mapEl" class="w-full h-72 rounded-2xl border border-[#E5DEC9] overflow-hidden z-0" />

        <!-- Hasil Simulasi -->
        <div class="bg-[#FAF8F5] border border-[#E5DEC9] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div class="space-y-1">
            <p class="text-xs text-[#5A554E] font-bold uppercase">
              Estimasi Jarak:
              <span class="text-[#141414] tabular-nums">{{ simulation.distanceKm.toFixed(1) }} km</span>
            </p>
            <p v-if="!simulation.isOutOfRange" class="font-display text-2xl font-bold tabular-nums">
              Estimasi Ongkir: {{ formatIDR(simulation.fee) }}
            </p>
            <div v-else class="text-xs font-bold text-red-700 flex items-center gap-1.5">
              <AlertTriangle :size="15" :stroke-width="2" />
              <span>
                Di luar jangkauan ({{ simulation.maxKm }} km).
                <RouterLink to="/#locations" class="underline">Lihat Lokasi Self-Pickup</RouterLink>
              </span>
            </div>
          </div>

          <RouterLink
            to="/"
            class="inline-flex items-center gap-2 bg-[#141414] text-white rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-wider"
          >
            <span>Mulai Belanja Sekarang</span>
            <ArrowRight :size="15" :stroke-width="2" />
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>
