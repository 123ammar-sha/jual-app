<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, Receipt } from 'lucide-vue-next';
import {
  cartState,
  cartSubtotal,
  totalPouchCount,
  updateSingleItemQty,
  removeBundleItem,
  formatIDR
} from '../stores/cart.js';

const router = useRouter();
const lastActiveOrder = ref(localStorage.getItem('last_active_order') || '');
</script>

<template>
  <div class="py-10 sm:py-14 px-4 sm:px-8 max-w-3xl mx-auto">
    <!-- Smart Banner Pesanan Terakhir -->
    <div
      v-if="lastActiveOrder"
      class="mb-6 bg-white border-2 border-[#59321A] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm"
    >
      <div class="flex items-center gap-2.5 text-xs font-bold">
        <Receipt :size="16" :stroke-width="2" class="text-[#B86B35]" />
        <span>Ada pesanan aktif: <span class="tabular-nums">{{ lastActiveOrder }}</span></span>
      </div>
      <RouterLink
        :to="`/ticket/${lastActiveOrder}`"
        class="bg-[#59321A] text-white rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider"
      >
        Cek Status Pesanan Terakhir
      </RouterLink>
    </div>

    <div class="flex items-center justify-between mb-8">
      <div>
        <p class="text-xs font-bold uppercase tracking-wider text-[#7D5236]">Keranjang Belanja</p>
        <h1 class="font-display text-3xl font-bold mt-1">
          Pesanan Anda ({{ totalPouchCount }} Pouch)
        </h1>
      </div>
      <RouterLink
        to="/"
        class="border-2 border-[#59321A] bg-white rounded-xl px-4 py-2 text-xs font-bold hover:bg-[#59321A] hover:text-white transition-colors"
      >
        + Tambah Lagi
      </RouterLink>
    </div>

    <!-- Empty State -->
    <div
      v-if="cartState.items.length === 0 && cartState.bundles.length === 0"
      class="bg-white border-2 border-[#59321A] rounded-2xl p-12 text-center shadow-sm"
    >
      <ShoppingBag :size="40" :stroke-width="2" class="mx-auto text-[#7D5236] mb-4" />
      <p class="font-display text-2xl font-bold">Keranjang masih kosong</p>
      <p class="text-sm text-[#7D5236] mt-2">
        Pilih varian bronis kering satuan atau paket PO kardus di katalog.
      </p>
      <RouterLink
        to="/"
        class="inline-block mt-6 bg-[#59321A] text-white rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-wider"
      >
        Lihat Katalog
      </RouterLink>
    </div>

    <!-- Cart Items -->
    <div v-else class="space-y-6">
      <div class="bg-white border-2 border-[#59321A] rounded-2xl divide-y divide-[#E5DEC9] shadow-sm overflow-hidden">
        <!-- Single Items -->
        <div
          v-for="item in cartState.items"
          :key="item.product_id"
          class="p-4 sm:p-5 flex items-center justify-between gap-4"
        >
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-14 h-14 rounded-xl border border-[#59321A] bg-[#F7F5F0] overflow-hidden shrink-0">
              <img
                v-if="item.image_url"
                :src="item.image_url"
                :alt="item.name"
                class="w-full h-full object-cover"
              />
            </div>
            <div class="min-w-0">
              <p class="font-display text-base sm:text-lg font-bold text-[#59321A] truncate">{{ item.name }}</p>
              <p class="text-xs text-[#7D5236] mt-0.5 tabular-nums">
                {{ formatIDR(item.price) }} · {{ item.weight_info }}
              </p>
              <div class="mt-2.5 inline-flex items-center border border-[#59321A] rounded-xl overflow-hidden bg-[#FDF8F2]">
                <button
                  type="button"
                  @click="updateSingleItemQty(item.product_id, -1)"
                  class="px-2.5 py-1 hover:bg-white transition-colors"
                >
                  <Minus :size="13" :stroke-width="2" />
                </button>
                <span class="px-3 text-xs font-bold tabular-nums">{{ item.quantity }}</span>
                <button
                  type="button"
                  @click="updateSingleItemQty(item.product_id, 1)"
                  class="px-2.5 py-1 hover:bg-white transition-colors"
                >
                  <Plus :size="13" :stroke-width="2" />
                </button>
              </div>
            </div>
          </div>
          <p class="text-sm font-bold tabular-nums shrink-0">
            {{ formatIDR(item.price * item.quantity) }}
          </p>
        </div>

        <!-- Bundle Items -->
        <div
          v-for="b in cartState.bundles"
          :key="b.uid"
          class="p-4 sm:p-5 flex items-start justify-between gap-4"
        >
          <div class="flex items-start gap-3.5 min-w-0">
            <div class="w-14 h-14 rounded-xl border border-[#59321A] bg-[#F7F5F0] overflow-hidden relative shrink-0">
              <img
                v-if="b.choices?.[0]?.image_url"
                :src="b.choices[0].image_url"
                :alt="b.name"
                class="w-full h-full object-cover"
              />
              <span class="absolute bottom-0 inset-x-0 bg-[#59321A] text-white text-[8px] font-bold text-center py-0.5 uppercase tracking-wider">
                PAKET
              </span>
            </div>
            <div class="min-w-0">
              <span class="inline-block bg-[#59321A] text-white px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider mb-1">
                Paket PO Kardus
              </span>
              <p class="font-display text-base sm:text-lg font-bold text-[#59321A]">{{ b.name }}</p>
              <ul class="mt-1 space-y-0.5 text-xs text-[#7D5236]">
                <li v-for="c in b.choices" :key="c.product_id" class="tabular-nums">
                  {{ c.quantity }}× {{ c.name }}
                </li>
              </ul>
              <button
                type="button"
                @click="removeBundleItem(b.uid)"
                class="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-red-700 hover:underline"
              >
                <Trash2 :size="13" :stroke-width="2" />
                <span>Hapus Paket</span>
              </button>
            </div>
          </div>
          <p class="text-sm font-bold tabular-nums shrink-0">
            {{ formatIDR(b.bundle_price) }}
          </p>
        </div>
      </div>

      <!-- Summary & Checkout CTA -->
      <div class="bg-white border-2 border-[#59321A] rounded-2xl p-6 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-[#7D5236]">Subtotal Pesanan</span>
          <span class="text-xl font-bold tabular-nums">{{ formatIDR(cartSubtotal) }}</span>
        </div>
        <button
          type="button"
          @click="router.push('/checkout')"
          class="w-full inline-flex items-center justify-center gap-2 bg-[#59321A] text-white rounded-xl py-4 text-xs font-bold uppercase tracking-wider hover:bg-[#2E2E2E] transition-colors"
        >
          <span>Lanjut ke Checkout</span>
          <ArrowRight :size="16" :stroke-width="2" />
        </button>
      </div>
    </div>
  </div>
</template>
