<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import { ShoppingBag, MessageCircle, Menu, X } from 'lucide-vue-next';
import { cartState, totalCartCount } from '../stores/cart.js';
import { storeConfig, getAdminWaUrl, BRAND_NAME } from '../stores/settings.js';

const route = useRoute();
const isScrolled = ref(false);
const mobileMenuOpen = ref(false);

function handleScroll() {
  isScrolled.value = window.scrollY > 40;
}

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true });
});

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll);
});

function isActive(path) {
  return route.path === path;
}
</script>

<template>
  <header class="sticky top-0 z-40">
    <!-- Top Announcement Bar (Seamless Slow Marquee + Auto-hide saat scroll > 40px) -->
    <div
      :class="[
        'bg-[#141414] text-white flex items-center text-[11px] font-medium tracking-wide transition-all duration-300 overflow-hidden whitespace-nowrap marquee-group',
        isScrolled ? 'max-h-0 opacity-0' : 'max-h-10 h-9 opacity-100'
      ]"
    >
      <div
        v-for="track in 2"
        :key="track"
        class="flex shrink-0 items-center animate-marquee-slow"
      >
        <template v-for="n in 4" :key="`${track}-${n}`">
          <span class="px-5">
            <template v-if="storeConfig.settings.is_po_open">
              OPEN PO: {{ storeConfig.settings.po_schedule_text }} · PICKUP: {{ storeConfig.settings.pickup_schedule_text }}
            </template>
            <template v-else>
              PO SEDANG TUTUP SEMENTARA — NANTIKAN BATCH BERIKUTNYA
            </template>
          </span>
          <span class="text-[#FACC15] text-xs">✦</span>
        </template>
      </div>
    </div>

    <!-- Sticky Header (grid-cols-[auto_1fr_auto] di mobile agar brand 1 baris utuh) -->
    <div class="bg-white/95 backdrop-blur-sm border-b border-[#E5DEC9] px-3 sm:px-6">
      <div class="max-w-6xl mx-auto min-h-[56px] py-2 grid grid-cols-[auto_1fr_auto] md:grid-cols-3 items-center gap-2">
        <!-- Kolom 1 (Kiri): Desktop Nav / Mobile Menu Button -->
        <div class="flex items-center">
          <nav class="hidden md:flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
            <RouterLink
              to="/"
              :class="[
                'px-3 py-1.5 rounded-lg transition-colors',
                isActive('/') ? 'bg-[#141414] text-white' : 'text-[#1E1B18] hover:bg-[#FAF8F5]'
              ]"
            >
              SHOP
            </RouterLink>
            <RouterLink
              to="/about"
              :class="[
                'px-3 py-1.5 rounded-lg transition-colors',
                isActive('/about') ? 'bg-[#141414] text-white' : 'text-[#1E1B18] hover:bg-[#FAF8F5]'
              ]"
            >
              ABOUT
            </RouterLink>
            <RouterLink
              to="/delivery"
              :class="[
                'px-3 py-1.5 rounded-lg transition-colors',
                isActive('/delivery') ? 'bg-[#141414] text-white' : 'text-[#1E1B18] hover:bg-[#FAF8F5]'
              ]"
            >
              DELIVERY
            </RouterLink>
          </nav>

          <button
            type="button"
            @click="mobileMenuOpen = !mobileMenuOpen"
            aria-label="Toggle Menu"
            class="md:hidden w-9 h-9 inline-flex items-center justify-center border border-[#E5DEC9] bg-[#FAF8F5] rounded-xl text-[#1E1B18]"
          >
            <X v-if="mobileMenuOpen" :size="16" :stroke-width="2" />
            <Menu v-else :size="16" :stroke-width="2" />
          </button>
        </div>

        <!-- Kolom 2 (Tengah): Logo 1 Baris Utuh -->
        <RouterLink
          to="/"
          class="text-center whitespace-nowrap truncate font-display text-lg sm:text-2xl font-bold tracking-wide text-[#1E1B18]"
        >
          {{ BRAND_NAME }}
        </RouterLink>

        <!-- Kolom 3 (Kanan): Hubungi Admin & Keranjang -->
        <div class="justify-self-end flex items-center gap-1.5">
          <a
            :href="getAdminWaUrl()"
            target="_blank"
            rel="noopener"
            class="w-9 h-9 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 border border-[#E5DEC9] bg-[#FAF8F5] hover:bg-[#141414] hover:text-white rounded-xl text-xs font-bold transition-colors"
            title="Hubungi Admin"
          >
            <MessageCircle :size="16" :stroke-width="2" />
            <span class="hidden sm:inline">Hubungi Admin</span>
          </a>
          <RouterLink
            to="/cart"
            class="h-9 px-2.5 inline-flex items-center gap-1.5 border border-[#E5DEC9] bg-[#FAF8F5] hover:bg-[#141414] hover:text-white rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            <ShoppingBag :size="16" :stroke-width="2" />
            <span
              :class="[
                'tabular-nums transition-transform duration-300',
                cartState.badgeBounce ? 'scale-125 text-[#B8860B]' : 'scale-100'
              ]"
            >
              {{ totalCartCount }}
            </span>
          </RouterLink>
        </div>
      </div>

      <!-- Mobile Dropdown Menu -->
      <nav
        v-if="mobileMenuOpen"
        class="md:hidden border-t border-[#E5DEC9] py-2.5 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider"
      >
        <RouterLink
          to="/"
          @click="mobileMenuOpen = false"
          :class="['px-3 py-1.5 rounded-lg', isActive('/') ? 'bg-[#141414] text-white' : 'text-[#1E1B18]']"
        >
          SHOP
        </RouterLink>
        <RouterLink
          to="/about"
          @click="mobileMenuOpen = false"
          :class="['px-3 py-1.5 rounded-lg', isActive('/about') ? 'bg-[#141414] text-white' : 'text-[#1E1B18]']"
        >
          ABOUT
        </RouterLink>
        <RouterLink
          to="/delivery"
          @click="mobileMenuOpen = false"
          :class="['px-3 py-1.5 rounded-lg', isActive('/delivery') ? 'bg-[#141414] text-white' : 'text-[#1E1B18]']"
        >
          DELIVERY
        </RouterLink>
      </nav>
    </div>
  </header>
</template>
