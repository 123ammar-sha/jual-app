<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Search } from 'lucide-vue-next';

const props = defineProps({
  lat: { type: Number, default: -7.5666 },
  lng: { type: Number, default: 110.8167 }
});

const emit = defineEmits(['update:coords']);

const mapEl = ref(null);
const searchQuery = ref('');
const searchResults = ref([]);
const searching = ref(false);
const geoError = ref('');

let map = null;
let marker = null;

// Fix default marker icon in Vite
const markerIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="width:20px;height:20px;background:#1E1B18;border:3px solid #FAF8F5;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

onMounted(() => {
  map = L.map(mapEl.value).setView([props.lat, props.lng], 14);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  marker = L.marker([props.lat, props.lng], { draggable: true, icon: markerIcon }).addTo(map);
  marker.on('dragend', () => {
    const pos = marker.getLatLng();
    emit('update:coords', { lat: pos.lat, lng: pos.lng });
  });

  map.on('click', (e) => {
    marker.setLatLng(e.latlng);
    emit('update:coords', { lat: e.latlng.lat, lng: e.latlng.lng });
  });

  setTimeout(() => {
    map?.invalidateSize();
  }, 150);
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
      map.setView([latitude, longitude], 16);
      marker.setLatLng([latitude, longitude]);
      emit('update:coords', { lat: latitude, lng: longitude });
    },
    () => {
      geoError.value = 'Gagal mengambil lokasi GPS. Pastikan izin lokasi aktif.';
    }
  );
}

async function searchLocation() {
  if (!searchQuery.value.trim()) return;
  searching.value = true;
  searchResults.value = [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
      searchQuery.value.trim()
    )}`;
    const res = await fetch(url);
    searchResults.value = await res.json();
  } catch {
    geoError.value = 'Gagal mencari lokasi.';
  } finally {
    searching.value = false;
  }
}

function selectResult(r) {
  const lat = parseFloat(r.lat);
  const lng = parseFloat(r.lon);
  map.setView([lat, lng], 16);
  marker.setLatLng([lat, lng]);
  emit('update:coords', { lat, lng });
  searchResults.value = [];
  searchQuery.value = r.display_name;
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-2">
      <div class="flex-1 min-w-[180px] flex gap-1.5">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Cari nama jalan / kampus / desa..."
          @keydown.enter.prevent="searchLocation"
          class="flex-1 bg-[#FAF8F5] rounded-xl border border-[#E5DEC9] px-3 py-2 text-xs focus:outline-none focus:border-[#1E1B18]"
        />
        <button
          type="button"
          @click="searchLocation"
          class="border border-[#E5DEC9] bg-white rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#FAF8F5]"
        >
          <Search :size="14" :stroke-width="2" />
        </button>
      </div>
      <button
        type="button"
        @click="useMyLocation"
        class="inline-flex items-center gap-1.5 bg-[#1E1B18] text-white rounded-xl px-3.5 py-2 text-xs font-medium"
      >
        <Crosshair :size="14" :stroke-width="2" />
        <span>Gunakan Lokasi Saya</span>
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

    <div
      ref="mapEl"
      class="w-full h-56 rounded-2xl border border-[#E5DEC9] overflow-hidden z-0"
    />
    <p class="text-[11px] text-[#5A554E]">
      Geser pin atau klik pada peta untuk menentukan titik antar yang presisi.
    </p>
  </div>
</template>
