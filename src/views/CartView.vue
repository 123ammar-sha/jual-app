<script setup>
import { useRouter } from 'vue-router';
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from 'lucide-vue-next';
import {
  cartState,
  cartSubtotal,
  totalPouchCount,
  updateSingleItemQty,
  removeBundleItem,
  formatIDR
} from '../stores/cart.js';

const router = useRouter();
</script>

<template>
  <div class="py-10 sm:py-14 px-4 sm:px-8 max-w-3xl mx-auto">
    <div class="flex items-center justify-between mb-8">
      <div>
        <p class="text-xs font-bold uppercase tracking-wider text-[#5A554E]">Keranjang Belanja</p>
        <h1 class="font-display text-3xl font-bold mt-1">
          Pesanan Anda ({{ totalPouchCount }} Pouch)
        </h1>
      </div>
      <RouterLink
        to="/"
        class="border-2 border-[#1E1B18] bg-white rounded-xl px-4 py-2 text-xs font-bold hover:bg-[#1E1B18] hover:text-white transition-colors"
      >
        + Tambah Lagi
      </RouterLink>
    </div>

    <!-- Empty State -->
    <div
      v-if="cartState.items.length === 0 && cartState.bundles.length === 0"
      class="bg-white border-2 border-[#1E1B18] rounded-2xl p-12 text-center shadow-[3px_3px_0px_#1E1B18]"
    >
      <ShoppingBag :size="40" :stroke-width="2" class="mx-auto text-[#5A554E] mb-4" />
      <p class="font-display text-2xl font-bold">Keranjang masih kosong</p>
      <p class="text-sm text-[#5A554E] mt-2">
        Pilih varian bronis kering satuan atau paket PO kardus di katalog.
      </p>
      <RouterLink
        to="/"
        class="inline-block mt-6 bg-[#1E1B18] text-white border-2 border-[#1E1B18] rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-wider shadow-[3px_3px_0px_#B8860B]"
      >
        Lihat Katalog
      </RouterLink>
    </div>

    <!-- Cart Items -->
    <div v-else class="space-y-6">
      <div class="bg-white border-2 border-[#1E1B18] rounded-2xl divide-y-2 divide-[#E5E0D8] shadow-[3px_3px_0px_#1E1B18] overflow-hidden">
        <!-- Single Items -->
        <div
          v-for="item in cartState.items"
          :key="item.product_id"
          class="p-5 flex items-center justify-between gap-4"
        >
          <div class="min-w-0">
            <p class="font-display text-lg font-bold text-[#1E1B18]">{{ item.name }}</p>
            <p class="text-xs text-[#5A554E] mt-0.5 tabular-nums">
              {{ formatIDR(item.price) }} · {{ item.weight_info }}
            </p>
            <div class="mt-3 inline-flex items-center border-2 border-[#1E1B18] rounded-xl overflow-hidden bg-[#FAF8F5]">
              <button
                type="button"
                @click="updateSingleItemQty(item.product_id, -1)"
                class="px-3 py-1.5 hover:bg-white transition-colors"
              >
                <Minus :size="13" :stroke-width="2" />
              </button>
              <span class="px-3.5 text-xs font-bold tabular-nums">{{ item.quantity }}</span>
              <button
                type="button"
                @click="updateSingleItemQty(item.product_id, 1)"
                class="px-3 py-1.5 hover:bg-white transition-colors"
              >
                <Plus :size="13" :stroke-width="2" />
              </button>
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
          class="p-5 flex items-start justify-between gap-4"
        >
          <div class="min-w-0">
            <span class="inline-block bg-[#1E1B18] text-white px-2.5 py-0.5 rounded-xl text-[10px] font-bold uppercase tracking-wider mb-1.5">
              Paket PO Kardus
            </span>
            <p class="font-display text-lg font-bold text-[#1E1B18]">{{ b.name }}</p>
            <ul class="mt-1.5 space-y-0.5 text-xs text-[#5A554E]">
              <li v-for="c in b.choices" :key="c.product_id" class="tabular-nums">
                {{ c.quantity }}× {{ c.name }}
              </li>
            </ul>
            <button
              type="button"
              @click="removeBundleItem(b.uid)"
              class="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-red-700 hover:underline"
            >
              <Trash2 :size="13" :stroke-width="2" />
              <span>Hapus Paket</span>
            </button>
          </div>
          <p class="text-sm font-bold tabular-nums shrink-0">
            {{ formatIDR(b.bundle_price) }}
          </p>
        </div>
      </div>

      <!-- Summary & Checkout CTA -->
      <div class="bg-white border-2 border-[#1E1B18] rounded-2xl p-6 shadow-[3px_3px_0px_#1E1B18] space-y-4">
        <div class="flex items-center justify-between">
          <span class="text-sm font-bold text-[#5A554E]">Subtotal Pesanan</span>
          <span class="text-xl font-bold tabular-nums">{{ formatIDR(cartSubtotal) }}</span>
        </div>
        <button
          type="button"
          @click="router.push('/checkout')"
          class="w-full inline-flex items-center justify-center gap-2 bg-[#1E1B18] text-white border-2 border-[#1E1B18] rounded-xl py-4 text-xs font-bold uppercase tracking-wider shadow-[3px_3px_0px_#B8860B] hover:translate-y-[-1px] transition-transform"
        >
          <span>Lanjut ke Checkout</span>
          <ArrowRight :size="16" :stroke-width="2" />
        </button>
      </div>
    </div>
  </div>
</template>
