<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Search, Loader2, MapPin } from 'lucide-vue-next';

const props = defineProps({
  lat: { type: Number, default: -7.5666 },
  lng: { type: Number, default: 110.8167 }
});

const emit = defineEmits(['update:coords', 'update:address']);

const mapEl = ref(null);
const searchQuery = ref('');
const searchResults = ref([]);
const searching = ref(false);
const locating = ref(false);
const geoError = ref('');
const detectedArea = ref('');

let map = null;
let marker = null;
let debounceTimer = null;

// Pin Merah
const markerIcon = L.divIcon({
  className: 'custom-red-pin',
  html: '<div style="width:22px;height:22px;background:#DC2626;border:3px solid #FFFFFF;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11]
});

async function reverseGeocode(lat, lon) {
  try {
    const res = await fetch(`/api/reverse-geocode?lat=${lat}&lon=${lon}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.display_name) {
      detectedArea.value = data.display_name;
    }
  } catch {
    // ignore
  }
}

function movePin(lat, lng, zoom = 16) {
  map?.setView([lat, lng], zoom);
  marker?.setLatLng([lat, lng]);
  emit('update:coords', { lat, lng });
  reverseGeocode(lat, lng);
}

onMounted(() => {
  map = L.map(mapEl.value).setView([props.lat, props.lng], 14);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  marker = L.marker([props.lat, props.lng], { draggable: true, icon: markerIcon }).addTo(map);
  marker.on('dragend', () => {
    const pos = marker.getLatLng();
    emit('update:coords', { lat: pos.lat, lng: pos.lng });
    reverseGeocode(pos.lat, pos.lng);
  });

  map.on('click', (e) => {
    marker.setLatLng(e.latlng);
    emit('update:coords', { lat: e.latlng.lat, lng: e.latlng.lng });
    reverseGeocode(e.latlng.lat, e.latlng.lng);
  });

  setTimeout(() => {
    map?.invalidateSize();
  }, 150);
});

onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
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
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locating.value = false;
      movePin(pos.coords.latitude, pos.coords.longitude, 16);
    },
    (err) => {
      locating.value = false;
      if (err.code === 1) {
        geoError.value = 'Izin lokasi ditolak oleh browser. Aktifkan izin lokasi atau geser pin merah di peta.';
      } else {
        geoError.value = 'Gagal mengambil lokasi GPS. Coba lagi atau geser pin merah di peta.';
      }
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function tryExtractGoogleMapsCoords(input) {
  // Format: @-7.59,110.95 atau ?q=-7.59,110.95 atau -7.59, 110.95
  const patterns = [
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/,
    /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/
  ];
  for (const regex of patterns) {
    const match = input.match(regex);
    if (match) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng };
      }
    }
  }
  return null;
}

async function searchLocation() {
  const q = searchQuery.value.trim();
  if (!q) return;

  // Cek apakah user menempelkan link Google Maps atau koordinat langsung
  const extracted = tryExtractGoogleMapsCoords(q);
  if (extracted) {
    searchResults.value = [];
    geoError.value = '';
    movePin(extracted.lat, extracted.lng, 16);
    return;
  }

  if (q.length < 3) {
    searchResults.value = [];
    return;
  }
  searching.value = true;
  geoError.value = '';
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
    if (!res.ok) throw new Error('Gagal mencari lokasi');
    searchResults.value = await res.json();
  } catch {
    geoError.value = 'Gagal mencari lokasi. Coba kata kunci lain atau geser pin merah di peta.';
  } finally {
    searching.value = false;
  }
}

function onSearchInput() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(searchLocation, 400);
}

function selectResult(r) {
  const lat = parseFloat(r.lat);
  const lng = parseFloat(r.lon);
  movePin(lat, lng, 16);
  detectedArea.value = r.display_name;
  emit('update:address', r.display_name);
  searchResults.value = [];
  searchQuery.value = r.display_name;
}
</script>

<template>
  <div class="space-y-3 relative">
    <p class="text-xs font-medium text-[#5A554E] bg-[#FAF8F5] border border-[#E5DEC9] rounded-xl px-3.5 py-2.5">
      Ketik nama desa/patokan terdekat atau tempel link Google Maps, atau geser langsung pin merah di peta tepat ke lokasi rumahmu.
    </p>

    <div class="flex flex-wrap gap-2">
      <div class="flex-1 min-w-[200px] flex gap-1.5 relative">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Cari desa / jalan / tempel link Google Maps..."
          @input="onSearchInput"
          @keydown.enter.prevent="searchLocation"
          class="flex-1 bg-[#FAF8F5] rounded-xl border border-[#E5DEC9] px-3 py-2 text-xs focus:outline-none focus:border-[#141414]"
        />
        <button
          type="button"
          @click="searchLocation"
          :disabled="searching"
          class="inline-flex items-center gap-1 border border-[#E5DEC9] bg-white rounded-xl px-3 py-2 text-xs font-bold hover:bg-[#FAF8F5]"
        >
          <Loader2 v-if="searching" :size="14" :stroke-width="2" class="animate-spin" />
          <Search v-else :size="14" :stroke-width="2" />
          <span>Cari</span>
        </button>
      </div>
      <button
        type="button"
        @click="useMyLocation"
        :disabled="locating"
        class="inline-flex items-center gap-1.5 bg-[#141414] text-white rounded-xl px-3.5 py-2 text-xs font-bold disabled:opacity-60"
      >
        <Loader2 v-if="locating" :size="14" :stroke-width="2" class="animate-spin" />
        <Crosshair v-else :size="14" :stroke-width="2" />
        <span>{{ locating ? 'Mencari GPS...' : 'Gunakan Lokasi Saya Saat Ini' }}</span>
      </button>
    </div>

    <!-- Dropdown Suggestions -->
    <div
      v-if="searchResults.length > 0"
      class="bg-white border-2 border-[#141414] rounded-xl divide-y divide-[#E5DEC9] max-h-44 overflow-y-auto text-xs shadow-sm z-20 relative"
    >
      <button
        v-for="r in searchResults"
        :key="r.place_id"
        type="button"
        @click="selectResult(r)"
        class="w-full text-left px-3.5 py-2.5 hover:bg-[#FAF8F5] transition-colors"
      >
        {{ r.display_name }}
      </button>
    </div>

    <p v-if="geoError" class="text-xs font-bold text-red-700">{{ geoError }}</p>

    <div
      ref="mapEl"
      class="w-full h-56 rounded-2xl border border-[#E5DEC9] overflow-hidden z-0"
    />

    <div
      v-if="detectedArea"
      class="flex items-start gap-2 text-xs text-[#1E1B18] bg-[#FAF8F5] border border-[#E5DEC9] rounded-xl px-3 py-2"
    >
      <MapPin :size="14" :stroke-width="2" class="text-red-600 shrink-0 mt-0.5" />
      <span><strong>Titik Terdeteksi:</strong> {{ detectedArea }}</span>
    </div>
  </div>
</template>
