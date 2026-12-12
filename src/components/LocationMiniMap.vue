<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const props = defineProps({
  lat: { type: Number, default: -7.5666 },
  lng: { type: Number, default: 110.8167 }
});

const mapEl = ref(null);
let map = null;

const markerIcon = L.divIcon({
  className: 'custom-brownie-pin',
  html: '<div style="width:20px;height:20px;background:#59321A;border:3px solid #FDF8F2;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

onMounted(() => {
  if (!mapEl.value) return;
  map = L.map(mapEl.value, {
    zoomControl: false,
    attributionControl: false
  }).setView([props.lat, props.lng], 15);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
  L.marker([props.lat, props.lng], { icon: markerIcon }).addTo(map);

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
</script>

<template>
  <div ref="mapEl" class="w-full h-48 rounded-xl border border-[#59321A] overflow-hidden z-0" />
</template>
