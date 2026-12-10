<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';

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
    class="max-w-6xl mx-auto px-4 sm:px-8 pt-8 pb-6"
    @mouseenter="stopAutoSlide"
    @mouseleave="startAutoSlide"
  >
    <div class="mb-4 flex items-center justify-between">
      <div>
        <p class="text-xs font-bold uppercase tracking-wider text-[#B8860B]">Spotlight Varian</p>
        <h2 class="font-display text-2xl sm:text-3xl font-bold">Cerita di Balik Rasa</h2>
      </div>
      <span v-if="slides.length > 1" class="text-xs font-bold tabular-nums text-[#5A554E]">
        {{ currentIndex + 1 }} / {{ slides.length }}
      </span>
    </div>

    <!-- Outer Wrapper (NO overflow-hidden so negative arrow buttons stay visible) -->
    <div class="relative">
      <!-- Slider Controls (< and >) — di tengah area foto pada mobile, di tepi luar pada desktop -->
      <template v-if="slides.length > 1">
        <button
          type="button"
          @click="prevSlide"
          aria-label="Sebelumnya"
          class="absolute left-2 sm:-left-5 top-[105px] sm:top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#141414] hover:text-white transition-colors shadow-sm z-20"
        >
          <ChevronLeft :size="18" :stroke-width="2" />
        </button>
        <button
          type="button"
          @click="nextSlide"
          aria-label="Berikutnya"
          class="absolute right-2 sm:-right-5 top-[105px] sm:top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#141414] hover:text-white transition-colors shadow-sm z-20"
        >
          <ChevronRight :size="18" :stroke-width="2" />
        </button>
      </template>

      <!-- Inner Landscape Banner Frame with Horizontal Sliding Track -->
      <div class="rounded-2xl border-2 border-[#141414] overflow-hidden bg-[#F7F5F0] shadow-sm">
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

            <!-- Floating Overlay Card (no line-clamp, full text up to 170 chars) -->
            <div class="bg-white border-t-2 md:border-2 border-[#141414] md:rounded-xl p-6 shadow-sm md:absolute md:top-6 md:right-6 md:mr-6 md:max-w-sm z-10">
              <h3 class="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-[#141414]">
                {{ slide.name }}
              </h3>
              <p class="text-xs sm:text-sm text-[#5A554E] mt-2 leading-relaxed">
                {{ slide.story_text || slide.description }}
              </p>
              <button
                type="button"
                @click="emit('select', slide)"
                class="mt-4 bg-[#141414] text-white rounded-lg px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-[#2E2E2E] transition-colors"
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
