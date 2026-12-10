<script setup>
import { onMounted } from 'vue';
import { BRAND_NAME, fetchStoreConfig } from '../stores/settings.js';

onMounted(fetchStoreConfig);
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-14">
    <!-- Breadcrumb & Header -->
    <div>
      <p class="text-xs font-bold uppercase tracking-wider text-[#5A554E]">
        <RouterLink to="/" class="hover:underline">HOME</RouterLink> / ABOUT
      </p>
      <div class="text-center mt-6">
        <h1 class="font-display text-4xl sm:text-5xl font-bold text-[#141414]">
          Tentang {{ BRAND_NAME }}
        </h1>
        <p class="text-sm sm:text-base text-[#5A554E] max-w-xl mx-auto mt-3">
          Bronis kering panggang renyah dengan cokelat pilihan, dikemas segar per batch Pre-Order.
        </p>
      </div>
    </div>

    <!-- Central Line-Art SVG Illustration + 4 Speech Bubbles -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
      <!-- Left 2 Bubbles -->
      <div class="space-y-5">
        <div class="bg-white border-2 border-[#141414] rounded-2xl p-5 shadow-sm">
          <p class="text-xs font-bold uppercase tracking-wider text-[#B8860B]">01 · Kualitas & Rasa</p>
          <h3 class="font-display text-lg font-bold mt-1">Cokelat Pilihan & Renyah</h3>
          <p class="text-xs sm:text-sm text-[#5A554E] mt-1.5 leading-relaxed">
            Bronis kering panggang tipis dengan rasa cokelat pekat yang renyah di setiap gigitan.
          </p>
        </div>

        <div class="bg-white border-2 border-[#141414] rounded-2xl p-5 shadow-sm">
          <p class="text-xs font-bold uppercase tracking-wider text-[#B8860B]">02 · Fresh Pre-Order</p>
          <h3 class="font-display text-lg font-bold mt-1">Dikemas Segar Per Batch</h3>
          <p class="text-xs sm:text-sm text-[#5A554E] mt-1.5 leading-relaxed">
            Diproduksi dan dikemas ulang sesuai batch pesanan aktif agar kerenyahannya selalu terjaga.
          </p>
        </div>
      </div>

      <!-- Center SVG Line-Art Illustration -->
      <div class="flex justify-center py-4">
        <div class="bg-white border-2 border-[#141414] rounded-2xl p-8 shadow-sm flex flex-col items-center">
          <svg class="w-44 h-44 text-[#141414]" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <!-- Pouch outline -->
            <rect x="45" y="30" width="110" height="140" rx="16" fill="#FAF8F5" />
            <line x1="45" y1="56" x2="155" y2="56" />
            <!-- Brownie slices inside -->
            <path d="M72 95 L108 82 L124 114 L88 128 Z" fill="#F3ECE1" />
            <path d="M88 128 L88 140 L124 126 L124 114" />
            <!-- Sparkles -->
            <path d="M138 72 L141 79 L148 82 L141 85 L138 92 L135 85 L128 82 L135 79 Z" fill="#B8860B" stroke="none" />
            <circle cx="68" cy="76" r="3" fill="#141414" />
            <circle cx="132" cy="142" r="3" fill="#141414" />
          </svg>
          <span class="mt-3 font-display text-lg font-bold tracking-wider uppercase">{{ BRAND_NAME }}</span>
        </div>
      </div>

      <!-- Right 2 Bubbles -->
      <div class="space-y-5">
        <div class="bg-white border-2 border-[#141414] rounded-2xl p-5 shadow-sm">
          <p class="text-xs font-bold uppercase tracking-wider text-[#B8860B]">03 · Belanja Fleksibel</p>
          <h3 class="font-display text-lg font-bold mt-1">Satuan & Paket Kardus</h3>
          <p class="text-xs sm:text-sm text-[#5A554E] mt-1.5 leading-relaxed">
            Bisa beli eceran pouch harian atau pilih Paket PO Kardus dengan isi varian mix & match.
          </p>
        </div>

        <div class="bg-white border-2 border-[#141414] rounded-2xl p-5 shadow-sm">
          <p class="text-xs font-bold uppercase tracking-wider text-[#B8860B]">04 · Privasi Terjaga</p>
          <h3 class="font-display text-lg font-bold mt-1">Auto-Purge Data Kontak</h3>
          <p class="text-xs sm:text-sm text-[#5A554E] mt-1.5 leading-relaxed">
            Nomor WhatsApp dan alamat pengantaran otomatis terhapus dari sistem setelah pesanan selesai.
          </p>
        </div>
      </div>
    </div>

    <!-- 2-Column Process & Product Gallery -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div class="rounded-2xl border-2 border-[#141414] overflow-hidden bg-white shadow-sm">
        <div class="aspect-[16/9] bg-[#F3ECE1] flex items-center justify-center">
          <svg class="w-20 h-20 text-[#141414]" viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="2.5">
            <rect x="14" y="20" width="52" height="40" rx="8" />
            <path d="M14 34 H66" />
            <circle cx="40" cy="47" r="6" />
          </svg>
        </div>
        <div class="p-5 border-t-2 border-[#141414]">
          <h3 class="font-display text-xl font-bold">Freshly Packed Per Batch</h3>
          <p class="text-xs sm:text-sm text-[#5A554E] mt-1">
            Setiap pesanan dikemas rapi menggunakan pouch food-grade bersegel rapat.
          </p>
        </div>
      </div>

      <div class="rounded-2xl border-2 border-[#141414] overflow-hidden bg-white shadow-sm">
        <div class="aspect-[16/9] bg-[#F3ECE1] flex items-center justify-center">
          <svg class="w-20 h-20 text-[#141414]" viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M20 44 L44 24 L60 40 L36 60 Z" />
            <path d="M36 60 L36 68 L60 48 L60 40" />
          </svg>
        </div>
        <div class="p-5 border-t-2 border-[#141414]">
          <h3 class="font-display text-xl font-bold">Crunchy Texture Every Bite</h3>
          <p class="text-xs sm:text-sm text-[#5A554E] mt-1">
            Tekstur garing tahan lama, cocok untuk camilan harian maupun oleh-oleh.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
