<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { CheckCircle2, MessageCircle } from 'lucide-vue-next';
import Navbar from './components/Navbar.vue';
import { cartState } from './stores/cart.js';
import { storeConfig, getAdminWaUrl, BRAND_NAME } from './stores/settings.js';

const route = useRoute();
const isAdminRoute = computed(() => route.path.startsWith('/admin'));
</script>

<template>
  <div class="min-h-screen flex flex-col bg-[#FAF8F5] bg-doodle-sticky text-[#1E1B18]">
    <Navbar v-if="!isAdminRoute" />

    <!-- Toast Notification -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-4 opacity-0"
    >
      <div
        v-if="cartState.toastMessage"
        class="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#1E1B18] text-white rounded-xl px-4 py-3 text-xs font-medium shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
      >
        <CheckCircle2 :size="16" :stroke-width="2" class="text-[#FACC15] shrink-0" />
        <span>{{ cartState.toastMessage }}</span>
      </div>
    </Transition>

    <main class="flex-1">
      <RouterView />
    </main>

    <footer
      v-if="!isAdminRoute"
      class="relative overflow-hidden bg-[#1E1B18] text-white py-12 px-5 sm:px-8"
    >
      <!-- Organic SVG Wave Decoration -->
      <svg
        class="absolute -top-10 -right-10 w-64 h-64 text-white/[0.04] pointer-events-none"
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,79.6,-45.8C87.4,-32.6,90,-16.3,88.5,-0.9C87,14.6,81.4,29.2,72.8,41.8C64.2,54.4,52.6,65,39.1,72.4C25.6,79.8,10.2,84,-4.8,82.3C-19.8,80.6,-34.4,73,-47.5,63.3C-60.6,53.6,-72.2,41.8,-79.1,27.5C-86,13.2,-88.2,-3.6,-84.1,-18.9C-80,-34.2,-69.6,-48,-56.6,-55.8C-43.6,-63.6,-28,-65.4,-13.4,-70.3C1.2,-75.2,15.8,-83.2,30.6,-83.6C45.4,-84,30.6,-83.6,44.7,-76.4Z" transform="translate(100 100)" />
      </svg>

      <div class="relative max-w-6xl mx-auto">
        <!-- Bagian Atas Footer -->
        <div>
          <p class="font-display text-2xl font-bold tracking-wide">{{ BRAND_NAME }}</p>
          <p class="text-sm text-stone-300 mt-1">
            Jadwal PO: {{ storeConfig.settings.po_schedule_text }} · Pickup: {{ storeConfig.settings.pickup_schedule_text }}
          </p>
          <a
            :href="getAdminWaUrl()"
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-2 bg-white text-[#141414] px-5 py-2.5 rounded-full font-bold text-sm mt-4 hover:bg-[#FAF8F5] transition-colors"
          >
            <MessageCircle :size="16" :stroke-width="2" />
            <span>Hubungi Admin</span>
          </a>
        </div>

        <div class="border-t border-stone-800 my-6" />

        <!-- Baris Navigasi & Copyright -->
        <nav class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-300">
          <RouterLink to="/" class="hover:text-white transition-colors">Shop</RouterLink>
          <RouterLink to="/about" class="hover:text-white transition-colors">About</RouterLink>
          <RouterLink to="/delivery" class="hover:text-white transition-colors">Delivery</RouterLink>
          <RouterLink to="/cart" class="hover:text-white transition-colors">Keranjang</RouterLink>
          <RouterLink to="/admin" class="hover:text-white transition-colors">Admin Panel</RouterLink>
        </nav>

        <p class="text-xs text-stone-500 mt-4">
          &copy; 2026 {{ BRAND_NAME }}. All rights reserved.
        </p>
      </div>
    </footer>
  </div>
</template>
