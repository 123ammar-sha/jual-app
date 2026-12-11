<script setup>
import { ref, onMounted } from 'vue';
import { Package, ShoppingBag, MapPin, Clock, ExternalLink, Receipt } from 'lucide-vue-next';
import ProductDetailSheet from '../components/ProductDetailSheet.vue';
import BundlePickerSheet from '../components/BundlePickerSheet.vue';
import HeroStoryCarousel from '../components/HeroStoryCarousel.vue';
import { addSingleItem, formatIDR } from '../stores/cart.js';
import { storeConfig, setStoreConfig, BRAND_NAME } from '../stores/settings.js';

const products = ref([]);
const bundles = ref([]);
const loading = ref(true);
const errorMsg = ref('');
const lastActiveOrder = ref(localStorage.getItem('last_active_order') || '');

const purchaseMode = ref('SINGLE');
const selectedProduct = ref(null);
const selectedBundle = ref(null);

onMounted(async () => {
  try {
    const res = await fetch('/api/catalog');
    if (!res.ok) throw new Error('Gagal memuat katalog');
    const data = await res.json();
    products.value = data.products || [];
    bundles.value = data.bundles || [];
    setStoreConfig(data.settings, data.pickup_locations);
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div>
    <!-- Hero Section with Organic SVG Blob -->
    <section class="relative overflow-hidden bg-[#1E1B18] text-white py-16 sm:py-24 px-5 sm:px-8">
      <svg
        class="absolute -top-20 -left-20 w-96 h-96 text-[#F3ECE1]/[0.06] pointer-events-none"
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M41.3,-70.5C53.6,-63.2,63.8,-52.2,71.2,-39.4C78.6,-26.6,83.2,-12,82.1,2.2C81,16.4,74.2,30.2,64.8,41.7C55.4,53.2,43.4,62.4,29.9,68.8C16.4,75.2,1.4,78.8,-13.4,76.9C-28.2,75,-42.8,67.6,-54.6,57.1C-66.4,46.6,-75.4,33,-79.6,18.1C-83.8,3.2,-83.2,-13,-77.1,-26.9C-71,-40.8,-59.4,-52.4,-46.1,-59.4C-32.8,-66.4,-17.8,-68.8,-2.2,-65.3C13.4,-61.8,29,-77.8,41.3,-70.5Z" transform="translate(100 100)" />
      </svg>

      <div class="relative max-w-3xl mx-auto text-center">
        <span class="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-xl px-3.5 py-1 text-xs font-bold tracking-wide mb-5">
          <span
            :class="[
              'w-2 h-2 rounded-full inline-block',
              storeConfig.settings.is_po_open ? 'bg-[#FACC15]' : 'bg-red-400'
            ]"
          />
          {{ storeConfig.settings.is_po_open ? 'OPEN PRE-ORDER BATCH MINGGU INI' : 'PO SEDANG TUTUP SEMENTARA' }}
        </span>
        <h1 class="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
          Crispy Brownies, Renyah di Setiap Gigitan
        </h1>
        <p class="text-sm sm:text-base text-white/75 max-w-md mx-auto mt-4 leading-relaxed">
          Jadwal PO: {{ storeConfig.settings.po_schedule_text }}. Ready Pickup: {{ storeConfig.settings.pickup_schedule_text }}.
        </p>
        <div class="mt-8">
          <a
            href="#catalog"
            class="inline-block bg-white text-[#1E1B18] rounded-xl px-7 py-3 text-xs font-bold uppercase tracking-wider shadow-sm hover:bg-[#FAF8F5] transition-colors"
          >
            Jelajahi Katalog
          </a>
        </div>
      </div>
    </section>

    <!-- Smart Banner Pesanan Terakhir -->
    <div v-if="lastActiveOrder" class="max-w-6xl mx-auto px-4 sm:px-8 pt-6">
      <div class="bg-white border-2 border-[#141414] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div class="flex items-center gap-2.5 text-xs font-bold">
          <Receipt :size="16" :stroke-width="2" class="text-[#B8860B]" />
          <span>Anda memiliki pesanan aktif: <span class="tabular-nums">{{ lastActiveOrder }}</span></span>
        </div>
        <RouterLink
          :to="`/ticket/${lastActiveOrder}`"
          class="bg-[#141414] text-white rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider"
        >
          Cek Status Pesanan Terakhir
        </RouterLink>
      </div>
    </div>

    <!-- Hero Story Carousel (Tepat di Atas Katalog) -->
    <HeroStoryCarousel :products="products" @select="(p) => (selectedProduct = p)" />

    <!-- Katalog & Segmented Mode Toggle -->
    <section id="catalog" class="py-12 sm:py-16 px-4 sm:px-8">
      <div class="max-w-6xl mx-auto">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-[#5A554E]">Pilih Mode Pembelian</p>
            <h2 class="font-display text-2xl sm:text-3xl font-bold mt-1">
              {{ purchaseMode === 'SINGLE' ? 'Varian Rasa Satuan' : 'Paket PO Kardus (Custom Isi)' }}
            </h2>
          </div>

          <div class="inline-flex bg-white border border-[#E5DEC9] rounded-2xl p-1 shadow-[0_2px_10px_rgba(0,0,0,0.04)] self-start">
            <button
              type="button"
              @click="purchaseMode = 'SINGLE'"
              :class="[
                'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors',
                purchaseMode === 'SINGLE'
                  ? 'bg-[#1E1B18] text-white'
                  : 'text-[#5A554E] hover:text-[#1E1B18]'
              ]"
            >
              <ShoppingBag :size="15" :stroke-width="2" />
              <span>Beli Satuan</span>
            </button>
            <button
              type="button"
              @click="purchaseMode = 'BUNDLE'"
              :class="[
                'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors',
                purchaseMode === 'BUNDLE'
                  ? 'bg-[#1E1B18] text-white'
                  : 'text-[#5A554E] hover:text-[#1E1B18]'
              ]"
            >
              <Package :size="15" :stroke-width="2" />
              <span>Paket PO Kardus</span>
            </button>
          </div>
        </div>

        <div v-if="loading" class="py-16 text-center text-sm font-bold text-[#5A554E]">
          Memuat katalog PO...
        </div>
        <div v-else-if="errorMsg" class="py-16 text-center text-sm text-red-700">
          {{ errorMsg }}
        </div>

        <!-- MODE 1: BELI SATUAN -->
        <template v-else-if="purchaseMode === 'SINGLE'">
          <div v-if="products.length === 0" class="py-16 text-center text-sm text-[#5A554E]">
            Belum ada varian yang dibuka untuk PO saat ini.
          </div>

          <div v-else class="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-7">
            <article
              v-for="p in products"
              :key="p.id"
              class="bg-white border-2 border-[#141414] rounded-2xl overflow-hidden flex flex-col shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
            >
              <div
                @click="selectedProduct = p"
                class="aspect-square w-full bg-[#F7F5F0] overflow-hidden relative group cursor-pointer border-b-2 border-[#141414]"
              >
                <img
                  v-if="p.image_url"
                  :src="p.image_url"
                  :alt="p.name"
                  class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div
                  v-else
                  class="w-full h-full flex items-center justify-center font-display text-xl text-[#9E978E]"
                >
                  {{ BRAND_NAME }}
                </div>
                <span class="absolute top-2.5 left-2.5 bg-[#141414]/90 text-white px-2.5 py-1 rounded-xl text-[10px] font-bold tracking-wider uppercase">
                  {{ storeConfig.settings.is_po_open ? 'OPEN PO' : 'TUTUP PO' }}
                </span>
              </div>

              <div class="p-3.5 sm:p-4 flex flex-col flex-1">
                <div @click="selectedProduct = p" class="cursor-pointer">
                  <h3 class="font-display font-bold text-base sm:text-lg leading-snug line-clamp-1 text-[#141414]">
                    {{ p.name }}
                  </h3>
                  <p class="font-bold text-sm sm:text-base text-[#141414] tabular-nums mt-0.5">
                    {{ formatIDR(p.price) }}
                  </p>
                  <p class="text-xs text-stone-500 line-clamp-1 mt-1">
                    {{ p.description }}
                  </p>
                </div>
                <div class="pt-3 mt-auto">
                  <button
                    type="button"
                    :disabled="!storeConfig.settings.is_po_open"
                    @click="addSingleItem(p, 1)"
                    class="w-full bg-[#141414] text-white rounded-xl py-2 text-xs font-bold uppercase tracking-wider hover:bg-[#2E2E2E] transition-colors disabled:opacity-40"
                  >
                    {{ storeConfig.settings.is_po_open ? 'TAMBAH +' : 'PO Sedang Tutup' }}
                  </button>
                </div>
              </div>
            </article>
          </div>
        </template>

        <!-- MODE 2: PAKET PO KARDUS -->
        <template v-else>
          <div v-if="bundles.length === 0" class="py-16 text-center text-sm text-[#5A554E]">
            Belum ada paket PO kardus aktif saat ini.
          </div>

          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div
              v-for="b in bundles"
              :key="b.id"
              class="bg-white border-2 border-[#141414] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
            >
              <div>
                <span class="inline-block bg-[#FAF8F5] border border-[#E5DEC9] rounded-xl px-3 py-1 text-[11px] font-bold uppercase tracking-wider mb-3 tabular-nums">
                  Mix & Match {{ b.required_qty }} Pouch
                </span>
                <h3 class="font-display text-2xl font-bold text-[#1E1B18]">{{ b.name }}</h3>
                <p v-if="b.description" class="text-sm text-[#5A554E] mt-2 leading-relaxed">
                  {{ b.description }}
                </p>
              </div>
              <div class="flex items-center justify-between gap-4 pt-4 border-t border-[#E5DEC9]">
                <span class="text-lg font-bold tabular-nums">{{ formatIDR(b.bundle_price) }}</span>
                <button
                  type="button"
                  :disabled="!storeConfig.settings.is_po_open"
                  @click="selectedBundle = b"
                  class="bg-[#1E1B18] text-white rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-40"
                >
                  {{ storeConfig.settings.is_po_open ? 'Pilih Isi Kardus' : 'PO Tutup' }}
                </button>
              </div>
            </div>
          </div>
        </template>
      </div>
    </section>

    <!-- Section Lokasi Pickup & Store -->
    <section
      id="locations"
      v-if="storeConfig.pickupLocations.length > 0"
      class="py-14 sm:py-16 px-4 sm:px-8"
    >
      <div class="max-w-6xl mx-auto">
        <div class="mb-8">
          <p class="text-xs font-bold uppercase tracking-wider text-[#5A554E]">Titik Pengambilan</p>
          <h2 class="font-display text-2xl sm:text-3xl font-bold mt-1">Lokasi Pickup & Store</h2>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div
            v-for="loc in storeConfig.pickupLocations"
            :key="loc.id"
            class="bg-white border border-[#E5DEC9] rounded-2xl p-5 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-4"
          >
            <div class="space-y-2">
              <div class="flex items-start gap-2.5">
                <MapPin :size="18" :stroke-width="2" class="text-[#1E1B18] shrink-0 mt-0.5" />
                <h3 class="font-display text-lg font-bold">{{ loc.name }}</h3>
              </div>
              <p class="text-xs text-[#5A554E] leading-relaxed">{{ loc.address_detail }}</p>
              <p class="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E1B18]">
                <Clock :size="13" :stroke-width="2" />
                <span>{{ loc.operational_hours }}</span>
              </p>
            </div>
            <a
              v-if="loc.latitude != null && loc.longitude != null"
              :href="`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4"
            >
              <span>Lihat di Peta</span>
              <ExternalLink :size="12" :stroke-width="2" />
            </a>
            <a
              v-else-if="loc.maps_link"
              :href="loc.maps_link"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4"
            >
              <span>Lihat di Peta</span>
              <ExternalLink :size="12" :stroke-width="2" />
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- Running Text / Seamless Dual-Track Marquee Sebelum Footer -->
    <section
      v-if="storeConfig.settings.marquee_text"
      class="border-t border-[#E5DEC9] py-6 overflow-hidden whitespace-nowrap flex marquee-group"
    >
      <div
        v-for="track in 2"
        :key="track"
        class="flex shrink-0 items-center animate-marquee-track"
      >
        <template v-for="n in 4" :key="`${track}-${n}`">
          <span class="font-display text-2xl sm:text-3xl font-bold text-[#141414] tracking-wide px-4">
            {{ BRAND_NAME }} — {{ storeConfig.settings.marquee_text }}
          </span>
          <span class="text-xl text-[#B8860B] px-2">✦</span>
        </template>
      </div>
    </section>

    <ProductDetailSheet :product="selectedProduct" @close="selectedProduct = null" />
    <BundlePickerSheet
      :bundle="selectedBundle"
      :products="products"
      @close="selectedBundle = null"
    />
  </div>
</template>
