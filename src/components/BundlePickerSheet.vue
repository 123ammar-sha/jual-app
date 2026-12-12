<script setup>
import { ref, computed, watch } from 'vue';
import { Minus, Plus, X } from 'lucide-vue-next';
import { addBundleItem, formatIDR } from '../stores/cart.js';

const props = defineProps({
  bundle: { type: Object, default: null },
  products: { type: Array, default: () => [] }
});

const emit = defineEmits(['close']);
const counts = ref({});

watch(
  () => props.bundle,
  () => {
    counts.value = {};
  }
);

const eligibleProducts = computed(() => {
  if (!props.bundle) return [];
  const allowed = Array.isArray(props.bundle.allowed_product_ids)
    ? props.bundle.allowed_product_ids.map(String)
    : [];
  if (allowed.length === 0) return props.products;
  return props.products.filter((p) => allowed.includes(String(p.id)));
});

const totalSelected = computed(() =>
  Object.values(counts.value).reduce((sum, n) => sum + (n || 0), 0)
);

const remaining = computed(() =>
  props.bundle ? props.bundle.required_qty - totalSelected.value : 0
);

function adjust(product, delta) {
  const current = counts.value[product.id] || 0;
  const next = current + delta;
  if (next < 0) return;
  if (delta > 0 && remaining.value <= 0) return;
  counts.value = { ...counts.value, [product.id]: next };
}

function confirmBundle() {
  if (!props.bundle || remaining.value !== 0) return;
  const choices = eligibleProducts.value
    .filter((p) => (counts.value[p.id] || 0) > 0)
    .map((p) => ({
      product_id: p.id,
      name: p.name,
      image_url: p.image_url,
      quantity: counts.value[p.id]
    }));
  addBundleItem(props.bundle, choices);
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="bundle"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div class="fixed inset-0 bg-black/50 backdrop-blur-[2px]" @click="emit('close')" />

      <div class="relative z-10 w-full sm:max-w-lg bg-white border-2 border-[#59321A] rounded-t-2xl sm:rounded-2xl shadow-[4px_4px_0px_#59321A] max-h-[90vh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="border-b-2 border-[#59321A] px-5 py-4 flex items-center justify-between bg-[#FDF8F2]">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236] block">
              Mix & Match Paket Kardus
            </span>
            <h3 class="font-display text-xl font-bold text-[#59321A]">{{ bundle.name }}</h3>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="inline-flex items-center gap-1 border-2 border-[#59321A] rounded-xl px-2.5 py-1 text-xs font-bold bg-white hover:bg-[#59321A] hover:text-white transition-colors"
          >
            <X :size="14" :stroke-width="2" />
            <span>Tutup</span>
          </button>
        </div>

        <!-- Product List -->
        <div class="overflow-y-auto px-5 divide-y divide-[#E5E0D8]">
          <div v-if="eligibleProducts.length === 0" class="py-8 text-center text-xs text-[#7D5236]">
            Belum ada varian produk yang tersedia untuk paket ini.
          </div>
          <div
            v-for="p in eligibleProducts"
            :key="p.id"
            class="py-3.5 flex items-center justify-between gap-4"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 rounded-xl border border-[#59321A] bg-[#F7F5F0] overflow-hidden shrink-0">
                <img
                  v-if="p.image_url"
                  :src="p.image_url"
                  :alt="p.name"
                  class="w-full h-full object-cover"
                />
              </div>
              <div class="min-w-0">
                <p class="font-display text-base font-bold text-[#59321A] truncate">{{ p.name }}</p>
                <p class="text-xs text-[#7D5236]">{{ p.weight_info }} • OPEN PO</p>
              </div>
            </div>
            <div class="inline-flex items-center border-2 border-[#59321A] rounded-xl overflow-hidden bg-white">
              <button
                type="button"
                @click="adjust(p, -1)"
                class="px-2.5 py-1.5 hover:bg-[#F7F5F0]"
              >
                <Minus :size="13" :stroke-width="2" />
              </button>
              <span class="px-3 text-xs font-bold tabular-nums">{{ counts[p.id] || 0 }}</span>
              <button
                type="button"
                @click="adjust(p, 1)"
                class="px-2.5 py-1.5 hover:bg-[#F7F5F0]"
              >
                <Plus :size="13" :stroke-width="2" />
              </button>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="border-t-2 border-[#59321A] bg-[#FDF8F2] p-4 space-y-3">
          <div class="flex items-center justify-between text-xs font-bold">
            <span class="uppercase tracking-wider text-[#7D5236] tabular-nums">
              Terpilih {{ totalSelected }} / {{ bundle.required_qty }} Pouch
            </span>
            <span class="text-sm tabular-nums">{{ formatIDR(bundle.bundle_price) }}</span>
          </div>
          <button
            type="button"
            :disabled="remaining !== 0"
            @click="confirmBundle"
            class="w-full bg-[#59321A] text-white border-2 border-[#59321A] rounded-xl py-3.5 text-xs font-bold uppercase tracking-wider disabled:opacity-40 shadow-[3px_3px_0px_#B86B35]"
          >
            {{ remaining === 0 ? 'Simpan Paket ke Keranjang' : `Pilih ${remaining} Pouch Lagi` }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>