<script setup>
import { ref, watch } from 'vue';
import { Minus, Plus, X } from 'lucide-vue-next';
import { addSingleItem, formatIDR } from '../stores/cart.js';
import { BRAND_NAME } from '../stores/settings.js';

const props = defineProps({
  product: { type: Object, default: null }
});

const emit = defineEmits(['close']);
const qty = ref(1);

watch(
  () => props.product,
  () => {
    qty.value = 1;
  }
);

function handleAdd() {
  if (!props.product) return;
  addSingleItem(props.product, qty.value);
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="product"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div class="fixed inset-0 bg-black/50 backdrop-blur-[2px]" @click="emit('close')" />

      <div class="relative z-10 w-full sm:max-w-lg bg-white border-2 border-[#59321A] rounded-t-2xl sm:rounded-2xl shadow-[4px_4px_0px_#59321A] max-h-[90vh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="border-b-2 border-[#59321A] px-5 py-4 flex items-center justify-between bg-[#FDF8F2]">
          <span class="text-xs font-bold uppercase tracking-wider text-[#59321A]">
            Detail Varian
          </span>
          <button
            type="button"
            @click="emit('close')"
            class="inline-flex items-center gap-1 border-2 border-[#59321A] rounded-xl px-2.5 py-1 text-xs font-bold bg-white hover:bg-[#59321A] hover:text-white transition-colors"
          >
            <X :size="14" :stroke-width="2" />
            <span>Tutup</span>
          </button>
        </div>

        <!-- Content -->
        <div class="overflow-y-auto p-5 space-y-5">
          <div class="aspect-[4/3] bg-[#F7F5F0] border-2 border-[#59321A] rounded-2xl overflow-hidden relative">
            <img
              v-if="product.image_url"
              :src="product.image_url"
              :alt="product.name"
              class="w-full h-full object-cover"
            />
            <div v-else class="w-full h-full flex items-center justify-center font-display text-xl text-[#9E978E]">
              {{ BRAND_NAME }}
            </div>
            <span class="absolute top-3 left-3 bg-[#59321A] text-white px-3 py-1 rounded-xl text-[11px] font-bold tracking-wide uppercase">
              OPEN PO
            </span>
          </div>

          <div>
            <div class="flex items-baseline justify-between gap-4">
              <h3 class="font-display text-2xl font-bold text-[#59321A]">{{ product.name }}</h3>
              <span class="text-base font-bold tabular-nums shrink-0">{{ formatIDR(product.price) }}</span>
            </div>
            <p class="text-xs font-medium text-[#7D5236] mt-1">
              Berat bersih {{ product.weight_info }}
            </p>
            <p class="text-sm text-[#7D5236] leading-relaxed mt-3">
              {{ product.description }}
            </p>
          </div>
        </div>

        <!-- Footer -->
        <div class="border-t-2 border-[#59321A] bg-[#FDF8F2] p-4 flex items-center gap-3">
          <div class="inline-flex items-center border-2 border-[#59321A] bg-white rounded-xl overflow-hidden">
            <button
              type="button"
              @click="qty = Math.max(1, qty - 1)"
              class="px-3 py-3 hover:bg-[#F7F5F0]"
            >
              <Minus :size="14" :stroke-width="2" />
            </button>
            <span class="px-4 text-sm font-bold tabular-nums">{{ qty }}</span>
            <button
              type="button"
              @click="qty = qty + 1"
              class="px-3 py-3 hover:bg-[#F7F5F0]"
            >
              <Plus :size="14" :stroke-width="2" />
            </button>
          </div>
          <button
            type="button"
            @click="handleAdd"
            class="flex-1 bg-[#59321A] text-white border-2 border-[#59321A] rounded-xl py-3 text-xs font-bold uppercase tracking-wider shadow-[3px_3px_0px_#B86B35] hover:translate-y-[-1px] transition-transform"
          >
            Tambah ke Keranjang
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
