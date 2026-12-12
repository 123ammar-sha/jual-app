<script setup>
import { ref, onMounted } from 'vue';
import { Package, ShoppingBag, MapPin, Clock, ExternalLink, Receipt } from 'lucide-vue-next';
import ProductDetailSheet from '../components/ProductDetailSheet.vue';
import BundlePickerSheet from '../components/BundlePickerSheet.vue';
import HeroStoryCarousel from '../components/HeroStoryCarousel.vue';
import LocationMiniMap from '../components/LocationMiniMap.vue';
import { addSingleItem, formatIDR } from '../stores/cart.js';
import { storeConfig, setStoreConfig, BRAND_NAME, poStatus } from '../stores/settings.js';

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
    <!-- Smart Banner Pesanan Terakhir -->
    <div v-if="lastActiveOrder" class="max-w-6xl mx-auto px-4 sm:px-8 pt-6">
      <div class="bg-white border-2 border-[#59321A] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div class="flex items-center gap-2.5 text-xs font-bold text-[#59321A]">
          <Receipt :size="16" :stroke-width="2" class="text-[#B86B35]" />
          <span>Anda memiliki pesanan aktif: <span class="tabular-nums">{{ lastActiveOrder }}</span></span>
        </div>
        <RouterLink
          :to="`/ticket/${lastActiveOrder}`"
          class="bg-[#59321A] hover:bg-[#704022] text-white rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors"
        >
          Cek Status Pesanan Terakhir
        </RouterLink>
      </div>
    </div>

    <!-- Hero Story Carousel (Pembuka Utama di Paling Atas) -->
    <HeroStoryCarousel :products="products" @select="(p) => (selectedProduct = p)" />

    <!-- Katalog & Segmented Mode Toggle -->
    <section id="catalog" class="py-10 px-4 sm:px-6">
      <div class="max-w-6xl mx-auto">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-[#7D5236]">Pilih Mode Pembelian</p>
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
                  ? 'bg-[#59321A] text-white'
                  : 'text-[#7D5236] hover:text-[#59321A]'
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
                  ? 'bg-[#59321A] text-white'
                  : 'text-[#7D5236] hover:text-[#59321A]'
              ]"
            >
              <Package :size="15" :stroke-width="2" />
              <span>Paket PO Kardus</span>
            </button>
          </div>
        </div>

        <div v-if="loading" class="py-16 text-center text-sm font-bold text-[#7D5236]">
          Memuat katalog PO...
        </div>
        <div v-else-if="errorMsg" class="py-16 text-center text-sm text-red-700">
          {{ errorMsg }}
        </div>

        <!-- MODE 1: BELI SATUAN -->
        <template v-else-if="purchaseMode === 'SINGLE'">
          <div v-if="products.length === 0" class="py-16 text-center text-sm text-[#7D5236]">
            Belum ada varian yang dibuka untuk PO saat ini.
          </div>

          <div v-else class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            <article
              v-for="p in products"
              :key="p.id"
              class="bg-white border-2 border-[#59321A] rounded-2xl overflow-hidden flex flex-col transition-all hover:-translate-y-1 hover:shadow-[4px_4px_0px_#59321A]"
            >
              <div
                @click="selectedProduct = p"
                class="aspect-square w-full bg-[#F5EBE0] overflow-hidden relative group cursor-pointer border-b-2 border-[#59321A]"
              >
                <img
                  v-if="p.image_url"
                  :src="p.image_url"
                  :alt="p.name"
                  class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div
                  v-else
                  class="w-full h-full flex items-center justify-center font-display text-xl text-[#7D5236]"
                >
                  {{ BRAND_NAME }}
                </div>
                <span class="absolute top-2.5 left-2.5 bg-[#59321A] text-[#FDF8F2] px-2.5 py-1 rounded-xl text-[10px] font-bold tracking-wider uppercase">
                  {{ poStatus.isOpen ? 'OPEN PO' : 'TUTUP PO' }}
                </span>
              </div>

              <div class="p-3.5 sm:p-4 flex flex-col flex-1">
                <div @click="selectedProduct = p" class="cursor-pointer space-y-1">
                  <h3 class="font-display font-bold text-base sm:text-lg leading-snug line-clamp-1 text-[#59321A]">
                    {{ p.name }}
                  </h3>
                  <p class="font-extrabold text-sm sm:text-base text-[#B86B35] tabular-nums">
                    {{ formatIDR(p.price) }}
                  </p>
                  <span class="inline-block bg-[#F5EBE0] text-[#59321A] px-2 py-0.5 rounded-lg text-[10px] font-bold">
                    Pouch Renyah • Fresh PO
                  </span>
                  <p class="text-xs text-[#7D5236] line-clamp-2 min-h-[2rem] pt-0.5 leading-relaxed">
                    {{ p.description }}
                  </p>
                </div>
                <div class="pt-3 mt-auto">
                  <button
                    type="button"
                    :disabled="!poStatus.isOpen"
                    @click="addSingleItem(p, 1)"
                    class="w-full bg-[#59321A] hover:bg-[#704022] text-white rounded-xl py-2 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-40"
                  >
                    {{ poStatus.isOpen ? 'TAMBAH +' : 'PO Sedang Tutup' }}
                  </button>
                </div>
              </div>
            </article>

            <!-- Kartu Promo Khusus Paket PO Kardus Custom -->
            <div
              v-if="bundles.length > 0"
              class="bg-[#F5EBE0] border-2 border-dashed border-[#59321A] rounded-2xl p-4 sm:p-5 flex flex-col justify-between text-center"
            >
              <div class="flex-1 flex flex-col items-center justify-center py-4 space-y-2.5">
                <div class="w-12 h-12 rounded-2xl bg-white border-2 border-[#59321A] flex items-center justify-center text-[#59321A]">
                  <Package :size="24" :stroke-width="2" />
                </div>
                <h3 class="font-display text-base sm:text-lg font-bold text-[#59321A] leading-snug">
                  Beli Banyak Lebih Hemat (Paket Kardus)
                </h3>
                <p class="text-xs text-[#7D5236] leading-relaxed">
                  Pilih sendiri kombinasi rasa favoritmu
                </p>
              </div>
              <button
                type="button"
                @click="bundles.length === 1 ? (selectedBundle = bundles[0]) : (purchaseMode = 'BUNDLE')"
                class="w-full bg-[#59321A] hover:bg-[#704022] text-white rounded-xl py-2.5 px-3 text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Susun Paket Kardus →
              </button>
            </div>
          </div>
        </template>

        <!-- MODE 2: PAKET PO KARDUS -->
        <template v-else>
          <div v-if="bundles.length === 0" class="py-16 text-center text-sm text-[#7D5236]">
            Belum ada paket PO kardus aktif saat ini.
          </div>

          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div
              v-for="b in bundles"
              :key="b.id"
              class="bg-white border-2 border-[#59321A] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
            >
              <div>
                <span class="inline-block bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl px-3 py-1 text-[11px] font-bold uppercase tracking-wider mb-3 tabular-nums">
                  Mix & Match {{ b.required_qty }} Pouch
                </span>
                <h3 class="font-display text-2xl font-bold text-[#59321A]">{{ b.name }}</h3>
                <p v-if="b.description" class="text-sm text-[#7D5236] mt-2 leading-relaxed">
                  {{ b.description }}
                </p>
              </div>
              <div class="flex items-center justify-between gap-4 pt-4 border-t border-[#E5DEC9]">
                <span class="text-lg font-bold tabular-nums">{{ formatIDR(b.bundle_price) }}</span>
                <button
                  type="button"
                  :disabled="!poStatus.isOpen"
                  @click="selectedBundle = b"
                  class="bg-[#59321A] text-white rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-40"
                >
                  {{ poStatus.isOpen ? 'Pilih Isi Kardus' : 'PO Tutup' }}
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
      class="py-10 px-4 sm:px-6"
    >
      <div class="max-w-6xl mx-auto">
        <div class="mb-6">
          <p class="text-xs font-bold uppercase tracking-wider text-[#B86B35]">Titik Pengambilan</p>
          <h2 class="font-display text-2xl sm:text-3xl font-bold text-[#59321A] mt-1">Lokasi Pickup & Store</h2>
        </div>

        <!-- Jika hanya 1 lokasi: Kartu 2 Kolom Seimbang + Mini Map -->
        <div
          v-if="storeConfig.pickupLocations.length === 1"
          class="bg-white border-2 border-[#59321A] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center"
        >
          <div class="space-y-3">
            <div class="flex items-start gap-2.5">
              <MapPin :size="20" :stroke-width="2" class="text-[#59321A] shrink-0 mt-0.5" />
              <h3 class="font-display text-xl font-bold text-[#59321A]">
                {{ storeConfig.pickupLocations[0].name }}
              </h3>
            </div>
            <p class="text-sm text-[#7D5236] leading-relaxed">
              {{ storeConfig.pickupLocations[0].address_detail }}
            </p>
            <p class="inline-flex items-center gap-1.5 text-xs font-bold text-[#59321A]">
              <Clock :size="14" :stroke-width="2" />
              <span>{{ storeConfig.pickupLocations[0].operational_hours }}</span>
            </p>
            <div class="pt-2">
              <a
                v-if="storeConfig.pickupLocations[0].latitude != null && storeConfig.pickupLocations[0].longitude != null"
                :href="`https://www.google.com/maps?q=${storeConfig.pickupLocations[0].latitude},${storeConfig.pickupLocations[0].longitude}`"
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-2 bg-[#59321A] hover:bg-[#704022] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <span>Buka di Google Maps</span>
                <ExternalLink :size="13" :stroke-width="2" />
              </a>
              <a
                v-else-if="storeConfig.pickupLocations[0].maps_link"
                :href="storeConfig.pickupLocations[0].maps_link"
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-2 bg-[#59321A] hover:bg-[#704022] text-white rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <span>Buka di Google Maps</span>
                <ExternalLink :size="13" :stroke-width="2" />
              </a>
            </div>
          </div>

          <LocationMiniMap
            :lat="Number(storeConfig.pickupLocations[0].latitude ?? -7.5666)"
            :lng="Number(storeConfig.pickupLocations[0].longitude ?? 110.8167)"
          />
        </div>

        <!-- Jika 2 atau lebih lokasi: Grid 2-3 Kolom -->
        <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div
            v-for="loc in storeConfig.pickupLocations"
            :key="loc.id"
            class="bg-white border-2 border-[#59321A] rounded-2xl p-6 flex flex-col justify-between gap-4"
          >
            <div class="space-y-2">
              <div class="flex items-start gap-2.5">
                <MapPin :size="18" :stroke-width="2" class="text-[#59321A] shrink-0 mt-0.5" />
                <h3 class="font-display text-lg font-bold text-[#59321A]">{{ loc.name }}</h3>
              </div>
              <p class="text-xs text-[#7D5236] leading-relaxed">{{ loc.address_detail }}</p>
              <p class="inline-flex items-center gap-1.5 text-xs font-medium text-[#59321A]">
                <Clock :size="13" :stroke-width="2" />
                <span>{{ loc.operational_hours }}</span>
              </p>
            </div>
            <a
              v-if="loc.latitude != null && loc.longitude != null"
              :href="`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4 text-[#59321A]"
            >
              <span>Lihat di Peta</span>
              <ExternalLink :size="12" :stroke-width="2" />
            </a>
            <a
              v-else-if="loc.maps_link"
              :href="loc.maps_link"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4 text-[#59321A]"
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
          <span class="font-display text-2xl sm:text-3xl font-bold text-[#59321A] tracking-wide px-4">
            {{ BRAND_NAME }} — {{ storeConfig.settings.marquee_text }}
          </span>
          <span class="text-xl text-[#B86B35] px-2">✦</span>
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
