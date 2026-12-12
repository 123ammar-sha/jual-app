<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { storeConfig, poStatus } from '../stores/settings.js';

const props = defineProps({
  products: { type: Array, default: () => [] }
});

const emit = defineEmits(['select']);

const slides = computed(() =>
  props.products.filter((p) => p.is_featured_story !== false && p.story_image_url)
);

const currentIndex = ref(0);
let timer = null;

function nextSlide() {
  if (slides.value.length <= 1) return;
  currentIndex.value = (currentIndex.value + 1) % slides.value.length;
}

function prevSlide() {
  if (slides.value.length <= 1) return;
  currentIndex.value = (currentIndex.value - 1 + slides.value.length) % slides.value.length;
}

function startAutoSlide() {
  stopAutoSlide();
  if (slides.value.length > 1) {
    timer = setInterval(nextSlide, 5000);
  }
}

function stopAutoSlide() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

watch(
  () => slides.value.length,
  () => {
    currentIndex.value = 0;
    startAutoSlide();
  }
);

onMounted(startAutoSlide);
onUnmounted(stopAutoSlide);
</script>

<template>
  <section
    v-if="slides.length > 0"
    class="max-w-6xl mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-6"
    @mouseenter="stopAutoSlide"
    @mouseleave="startAutoSlide"
  >
    <!-- Compact Editorial Header -->
    <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#B86B35]">
          OPEN PRE-ORDER SETIAP HARI • PESAN HARI INI, SIAP BESOK
        </p>
        <h1 class="font-display text-2xl sm:text-3xl font-bold text-[#59321A] mt-0.5">
          Cerita di Balik Rasa
        </h1>
      </div>

      <div class="flex items-center gap-3">
        <span
          :class="[
            'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold',
            poStatus.isOpen
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : 'bg-red-50 text-red-800 border-red-300'
          ]"
        >
          <span
            :class="[
              'w-2 h-2 rounded-full',
              poStatus.isOpen ? 'bg-emerald-600' : 'bg-red-600'
            ]"
          />
          <span v-if="poStatus.isOpen">
            PO BUKA ({{ storeConfig.settings.po_open_time }} – {{ storeConfig.settings.po_close_time }} WIB)
          </span>
          <span v-else>PO TUTUP</span>
        </span>

        <span v-if="slides.length > 1" class="text-xs font-bold tabular-nums text-[#B86B35]">
          {{ currentIndex + 1 }} / {{ slides.length }}
        </span>
      </div>
    </div>

    <!-- Outer Wrapper -->
    <div class="relative">
      <template v-if="slides.length > 1">
        <button
          type="button"
          @click="prevSlide"
          aria-label="Sebelumnya"
          class="absolute left-2 sm:-left-5 top-[105px] sm:top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border-2 border-[#59321A] flex items-center justify-center text-[#59321A] hover:bg-[#59321A] hover:text-white transition-colors shadow-sm z-20"
        >
          <ChevronLeft :size="18" :stroke-width="2" />
        </button>
        <button
          type="button"
          @click="nextSlide"
          aria-label="Berikutnya"
          class="absolute right-2 sm:-right-5 top-[105px] sm:top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border-2 border-[#59321A] flex items-center justify-center text-[#59321A] hover:bg-[#59321A] hover:text-white transition-colors shadow-sm z-20"
        >
          <ChevronRight :size="18" :stroke-width="2" />
        </button>
      </template>

      <!-- Inner Landscape Banner Frame -->
      <div class="rounded-2xl border-2 border-[#59321A] overflow-hidden bg-[#F7F5F0] shadow-sm">
        <div
          class="flex transition-transform duration-700 ease-in-out"
          :style="{ transform: `translateX(-${currentIndex * 100}%)` }"
        >
          <div
            v-for="slide in slides"
            :key="slide.id"
            class="w-full shrink-0 relative"
          >
            <div class="h-[210px] sm:h-[360px] w-full overflow-hidden">
              <img
                :src="slide.story_image_url"
                :alt="slide.name"
                class="w-full h-full object-cover"
              />
            </div>

            <!-- Floating Overlay Card -->
            <div class="bg-white border-t-2 md:border-2 border-[#59321A] md:rounded-xl p-6 shadow-sm md:absolute md:top-6 md:right-6 md:mr-6 md:max-w-sm z-10">
              <h3 class="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-[#59321A]">
                {{ slide.name }}
              </h3>
              <p class="text-xs sm:text-sm text-[#7D5236] mt-2 leading-relaxed">
                {{ slide.story_text || slide.description }}
              </p>
              <button
                type="button"
                @click="emit('select', slide)"
                class="mt-4 bg-[#59321A] hover:bg-[#704022] text-white rounded-lg px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors"
              >
                PESAN SEKARANG
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
