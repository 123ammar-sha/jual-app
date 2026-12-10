<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import QrcodeVue from 'qrcode.vue';
import { MessageCircle } from 'lucide-vue-next';
import { formatIDR } from '../stores/cart.js';
import { BRAND_NAME } from '../stores/settings.js';

const route = useRoute();
const ticket = ref(null);
const loading = ref(true);
const errorMsg = ref('');

onMounted(async () => {
  try {
    const res = await fetch(`/api/tickets/${route.params.orderCode}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Tiket tidak ditemukan');
    ticket.value = data;
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
});

const adminWaLink = computed(() => {
  if (!ticket.value) return '#';
  const clean = (ticket.value.admin_wa || '').replace(/\D/g, '');
  const text = `Halo Admin, saya ingin menanyakan status pesanan saya dengan kode *${ticket.value.order_code}* atas nama ${ticket.value.customer_name}.`;
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
});
</script>

<template>
  <div class="py-12 sm:py-16 px-4">
    <div v-if="loading" class="text-center text-xs font-bold uppercase tracking-wider text-[#5A554E]">
      Memuat Tiket...
    </div>
    <div v-else-if="errorMsg" class="max-w-md mx-auto bg-white border border-[#E5DEC9] rounded-2xl p-8 text-center shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
      <p class="font-display text-xl font-bold">{{ errorMsg }}</p>
    </div>

    <div
      v-else-if="ticket"
      class="max-w-md mx-auto bg-white border border-[#E5DEC9] rounded-2xl p-6 sm:p-8 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
    >
      <div class="text-center border-b border-dashed border-[#E5DEC9] pb-6">
        <p class="font-display text-3xl font-bold tracking-wide">{{ BRAND_NAME }}</p>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#5A554E] mt-1">
          E-Receipt & Pickup Ticket
        </p>

        <div class="mt-4 inline-block border border-[#E5DEC9] rounded-xl px-4 py-1.5 text-xs font-bold uppercase tracking-wider bg-[#FAF8F5]">
          <span v-if="ticket.payment_status === 'PAID'">TERVERIFIKASI LUNAS</span>
          <span v-else-if="ticket.payment_method === 'CASH'">
            BAYAR TUNAI SAAT AMBIL: {{ formatIDR(ticket.total_amount) }}
          </span>
          <span v-else>MENUNGGU PEMBAYARAN</span>
        </div>
      </div>

      <div class="py-7 flex flex-col items-center border-b border-dashed border-[#E5DEC9]">
        <QrcodeVue :value="ticket.order_code" :size="168" level="M" foreground="#1E1B18" background="#FFFFFF" />
        <p class="mt-3 text-xs font-bold tracking-widest uppercase tabular-nums">
          {{ ticket.order_code }}
        </p>
      </div>

      <div class="py-5 space-y-2 text-xs border-b border-dashed border-[#E5DEC9]">
        <div class="flex justify-between">
          <span class="text-[#5A554E] font-bold uppercase">Pemesan</span>
          <span class="font-bold">{{ ticket.customer_name }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-[#5A554E] font-bold uppercase">Metode</span>
          <span class="font-bold">{{ ticket.delivery_method }}</span>
        </div>
        <div v-if="ticket.pickup_location_name" class="flex justify-between gap-4">
          <span class="text-[#5A554E] font-bold uppercase">Lokasi Pickup</span>
          <span class="font-bold text-right">{{ ticket.pickup_location_name }}</span>
        </div>
      </div>

      <div class="py-5 space-y-2 text-xs border-b border-dashed border-[#E5DEC9]">
        <div v-for="(item, idx) in ticket.items" :key="idx" class="flex justify-between gap-4">
          <span>
            {{ item.quantity }}× {{ item.product_name }}
            <span v-if="item.bundle_label" class="text-[#5A554E]">({{ item.bundle_label }})</span>
          </span>
          <span class="tabular-nums font-bold shrink-0">{{ formatIDR(item.price_each * item.quantity) }}</span>
        </div>
      </div>

      <div class="pt-5 flex justify-between items-baseline">
        <span class="text-xs font-bold uppercase tracking-wider text-[#5A554E]">Total</span>
        <span class="text-lg font-bold tabular-nums">{{ formatIDR(ticket.total_amount) }}</span>
      </div>

      <a
        v-if="ticket.admin_wa"
        :href="adminWaLink"
        target="_blank"
        rel="noopener"
        class="mt-6 w-full inline-flex items-center justify-center gap-2 border border-[#E5DEC9] bg-[#FAF8F5] hover:bg-[#1E1B18] hover:text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider transition-colors"
      >
        <MessageCircle :size="15" :stroke-width="2" />
        <span>Hubungi Admin</span>
      </a>

      <p class="mt-4 text-xs text-center text-[#5A554E]">
        Simpan atau screenshot halaman ini sebagai bukti pengambilan pesanan.
      </p>
    </div>
  </div>
</template>
