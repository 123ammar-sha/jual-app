<script setup>
import { ref, watch, onUnmounted } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { X, ExternalLink } from 'lucide-vue-next';

const props = defineProps({
  order: { type: Object, default: null }
});

const emit = defineEmits(['close']);
const mapEl = ref(null);
let map = null;

const markerIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="width:20px;height:20px;background:#1E1B18;border:3px solid #FAF8F5;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

watch(
  () => props.order,
  (ord) => {
    if (map) {
      map.remove();
      map = null;
    }
    if (ord && ord.delivery_lat != null && ord.delivery_lng != null) {
      setTimeout(() => {
        if (!mapEl.value) return;
        map = L.map(mapEl.value).setView([ord.delivery_lat, ord.delivery_lng], 16);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap'
        }).addTo(map);
        L.marker([ord.delivery_lat, ord.delivery_lng], { icon: markerIcon }).addTo(map);
      }, 50);
    }
  }
);

onUnmounted(() => {
  if (map) {
    map.remove();
    map = null;
  }
});
</script>

<template>
  <Teleport to="body">
    <div v-if="order" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="fixed inset-0 bg-black/45 backdrop-blur-[2px]" @click="emit('close')" />
      <div class="relative z-10 w-full max-w-lg bg-white border border-[#E5DEC9] rounded-2xl shadow-sm overflow-hidden">
        <div class="px-5 py-4 border-b border-[#E5DEC9] bg-[#FAF8F5] flex items-center justify-between">
          <div>
            <p class="text-[11px] font-bold uppercase text-[#5A554E]">Lokasi Pengiriman</p>
            <h3 class="font-display text-lg font-bold">{{ order.customer_name }} ({{ order.order_code }})</h3>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="border border-[#E5DEC9] rounded-xl p-1.5 bg-white"
          >
            <X :size="16" :stroke-width="2" />
          </button>
        </div>

        <div class="p-5 space-y-4">
          <p v-if="order.address" class="text-xs text-[#5A554E]">{{ order.address }}</p>
          <div ref="mapEl" class="w-full h-64 rounded-2xl border border-[#E5DEC9] overflow-hidden" />
          <a
            :href="`https://www.google.com/maps?q=${order.delivery_lat},${order.delivery_lng}`"
            target="_blank"
            rel="noopener"
            class="w-full inline-flex items-center justify-center gap-2 bg-[#1E1B18] text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider"
          >
            <ExternalLink :size="14" :stroke-width="2" />
            <span>Buka di Google Maps</span>
          </a>
        </div>
      </div>
    </div>
  </Teleport>
</template>
