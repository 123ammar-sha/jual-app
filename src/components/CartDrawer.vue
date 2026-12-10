<script setup>
import { useRouter } from 'vue-router';
import { Minus, Plus, Trash2 } from 'lucide-vue-next';
import {
  cartState,
  cartSubtotal,
  totalPouchCount,
  updateSingleItemQty,
  removeBundleItem,
  formatIDR
} from '../stores/cart.js';

const router = useRouter();

function goToCheckout() {
  cartState.isDrawerOpen = false;
  router.push('/checkout');
}
</script>

<template>
  <Teleport to="body">
    <div v-if="cartState.isDrawerOpen" class="fixed inset-0 z-50 flex justify-end">
      <!-- Backdrop -->
      <div
        class="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        @click="cartState.isDrawerOpen = false"
      />

      <!-- Slide-Over Drawer -->
      <aside class="relative w-full max-w-md bg-white border-l border-[#111111] rounded-none flex flex-col h-full z-10">
        <!-- Header -->
        <div class="border-b border-[#E5E0D8] px-5 py-4 flex items-center justify-between">
          <span class="text-[11px] font-medium uppercase tracking-[0.2em]">
            KERANJANG ({{ totalPouchCount }} POUCH)
          </span>
          <button
            type="button"
            @click="cartState.isDrawerOpen = false"
            class="text-[11px] uppercase tracking-[0.18em] text-[#5A554E] hover:text-[#111111]"
          >
            TUTUP [X]
          </button>
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-y-auto px-5">
          <div
            v-if="cartState.items.length === 0 && cartState.bundles.length === 0"
            class="py-20 text-center"
          >
            <p class="font-serif text-xl text-[#111111]">Keranjang masih kosong</p>
            <p class="text-xs text-[#6B655E] mt-2">
              Pilih varian bronis kering atau paket kardus dari katalog.
            </p>
          </div>

          <div v-else class="divide-y divide-[#E5E0D8]">
            <!-- Single Items -->
            <div
              v-for="item in cartState.items"
              :key="item.product_id"
              class="py-4 flex items-start justify-between gap-4"
            >
              <div class="min-w-0">
                <p class="font-serif text-lg text-[#111111] leading-snug">{{ item.name }}</p>
                <p class="text-xs text-[#6B655E] mt-0.5 tabular-nums">
                  {{ formatIDR(item.price) }} · {{ item.weight_info }}
                </p>
                <div class="mt-3 inline-flex items-center border border-[#111111] rounded-none">
                  <button
                    type="button"
                    @click="updateSingleItemQty(item.product_id, -1)"
                    class="px-2.5 py-1.5 hover:bg-[#F7F5F0] transition-colors"
                  >
                    <Minus :size="12" :stroke-width="1.25" />
                  </button>
                  <span class="px-3 text-xs font-medium tabular-nums">{{ item.quantity }}</span>
                  <button
                    type="button"
                    @click="updateSingleItemQty(item.product_id, 1)"
                    class="px-2.5 py-1.5 hover:bg-[#F7F5F0] transition-colors"
                  >
                    <Plus :size="12" :stroke-width="1.25" />
                  </button>
                </div>
              </div>
              <p class="text-sm font-medium tabular-nums shrink-0">
                {{ formatIDR(item.price * item.quantity) }}
              </p>
            </div>

            <!-- Bundle Items -->
            <div
              v-for="b in cartState.bundles"
              :key="b.uid"
              class="py-4 flex items-start justify-between gap-4"
            >
              <div class="min-w-0">
                <span class="inline-block bg-[#F7F5F0] border border-[#E5E0D8] px-2 py-0.5 text-[10px] uppercase tracking-[0.15em] mb-1">
                  PAKET KARDUS
                </span>
                <p class="font-serif text-lg text-[#111111] leading-snug">{{ b.name }}</p>
                <ul class="mt-1.5 space-y-0.5 text-xs text-[#6B655E]">
                  <li v-for="c in b.choices" :key="c.product_id" class="tabular-nums">
                    {{ c.quantity }}× {{ c.name }}
                  </li>
                </ul>
                <button
                  type="button"
                  @click="removeBundleItem(b.uid)"
                  class="mt-3 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.15em] text-[#5A554E] hover:text-[#111111]"
                >
                  <Trash2 :size="12" :stroke-width="1.25" />
                  <span>HAPUS PAKET</span>
                </button>
              </div>
              <p class="text-sm font-medium tabular-nums shrink-0">
                {{ formatIDR(b.bundle_price) }}
              </p>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div
          v-if="cartState.items.length > 0 || cartState.bundles.length > 0"
          class="border-t border-[#E5E0D8] bg-[#FAF8F5] p-5 space-y-4"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] uppercase tracking-[0.18em] text-[#5A554E]">SUBTOTAL</span>
            <span class="text-base font-medium tabular-nums">{{ formatIDR(cartSubtotal) }}</span>
          </div>
          <button
            type="button"
            @click="goToCheckout"
            class="w-full bg-[#111111] text-white rounded-none py-3.5 text-[11px] uppercase tracking-[0.2em] hover:bg-black/85 transition-colors"
          >
            LANJUT KE CHECKOUT
          </button>
        </div>
      </aside>
    </div>
  </Teleport>
</template>
