<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import QrcodeVue from 'qrcode.vue';
import { toPng } from 'html-to-image';
import { MessageCircle, RefreshCw, XCircle, Download, Copy, Check, Clock, Calendar, ImageDown } from 'lucide-vue-next';
import { formatIDR } from '../stores/cart.js';
import { BRAND_NAME } from '../stores/settings.js';
import { formatDateID } from '../utils/schedule.js';

const route = useRoute();
const ticket = ref(null);
const loading = ref(true);
const checking = ref(false);
const errorMsg = ref('');
const cancelling = ref(false);
const copiedVa = ref(false);
const countdownText = ref('');
const receiptCardRef = ref(null);
const downloadingPng = ref(false);

let pollTimer = null;
let countdownTimer = null;

function updateCountdown() {
  if (!ticket.value?.payment_expires_at) {
    countdownText.value = '';
    return;
  }
  const diff = new Date(ticket.value.payment_expires_at).getTime() - Date.now();
  if (diff <= 0) {
    countdownText.value = 'Kedaluwarsa';
    return;
  }
  const mins = Math.floor(diff / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  countdownText.value = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

async function loadTicket(silent = false) {
  if (!silent) loading.value = true;
  else checking.value = true;
  errorMsg.value = '';

  try {
    const res = await fetch(`/api/tickets/${route.params.orderCode}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Tiket tidak ditemukan');
    ticket.value = data;
    updateCountdown();

    const lastOrder = localStorage.getItem('last_active_order');
    if (
      lastOrder === data.order_code &&
      (data.payment_status === 'PAID' || data.order_status === 'CANCELLED')
    ) {
      localStorage.removeItem('last_active_order');
    }

    // Stop auto-polling if no longer PENDING
    if (data.payment_status !== 'PENDING' && pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
    checking.value = false;
  }
}

async function copyVa() {
  if (!ticket.value?.payment_va_number) return;
  try {
    await navigator.clipboard.writeText(ticket.value.payment_va_number);
    copiedVa.value = true;
    setTimeout(() => (copiedVa.value = false), 2000);
  } catch {
    // ignore
  }
}

async function downloadQris() {
  if (!ticket.value?.payment_qr_url) return;
  try {
    const res = await fetch(ticket.value.payment_qr_url);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `QRIS-${ticket.value.order_code}.png`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    window.open(ticket.value.payment_qr_url, '_blank');
  }
}

async function downloadReceiptPng() {
  if (!receiptCardRef.value || !ticket.value) return;
  downloadingPng.value = true;
  try {
    const dataUrl = await toPng(receiptCardRef.value, {
      backgroundColor: '#FFFFFF',
      pixelRatio: 2,
      cacheBust: true
    });
    const link = document.createElement('a');
    link.download = `nota-${ticket.value.order_code}.png`;
    link.href = dataUrl;
    link.click();
  } catch (err) {
    alert('Gagal mengunduh gambar nota: ' + (err?.message || 'Error'));
  } finally {
    downloadingPng.value = false;
  }
}

async function cancelOrder() {
  if (!ticket.value) return;
  if (!window.confirm('Yakin ingin membatalkan pesanan ini?')) return;
  cancelling.value = true;
  try {
    const res = await fetch(`/api/tickets/${ticket.value.order_code}/cancel`, {
      method: 'PATCH'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal membatalkan pesanan');
    if (localStorage.getItem('last_active_order') === ticket.value.order_code) {
      localStorage.removeItem('last_active_order');
    }
    await loadTicket(true);
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    cancelling.value = false;
  }
}

onMounted(async () => {
  await loadTicket();
  countdownTimer = setInterval(updateCountdown, 1000);
  if (ticket.value?.payment_status === 'PENDING') {
    pollTimer = setInterval(() => loadTicket(true), 5000);
  }
});

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
  if (countdownTimer) clearInterval(countdownTimer);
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
    <div v-if="loading" class="text-center text-xs font-bold uppercase tracking-wider text-[#7D5236]">
      Memuat Tiket...
    </div>
    <div v-else-if="errorMsg && !ticket" class="max-w-md mx-auto bg-white border-2 border-[#59321A] rounded-2xl p-8 text-center shadow-sm">
      <p class="font-display text-xl font-bold">{{ errorMsg }}</p>
    </div>

    <div v-else-if="ticket" class="max-w-md mx-auto space-y-4">
      <div
        ref="receiptCardRef"
        class="bg-white border-2 border-[#59321A] rounded-2xl p-6 sm:p-8 shadow-sm"
      >
      <div class="text-center border-b border-dashed border-[#E5DEC9] pb-6">
        <p class="font-display text-3xl font-bold tracking-wide">{{ BRAND_NAME }}</p>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#7D5236] mt-1">
          {{ ticket.payment_status === 'PENDING' ? 'Menunggu Pembayaran' : 'E-Receipt & Pickup Ticket' }}
        </p>

        <div
          :class="[
            'mt-4 inline-block border-2 rounded-xl px-4 py-1.5 text-xs font-bold uppercase tracking-wider',
            ticket.order_status === 'CANCELLED'
              ? 'border-red-700 text-red-700 bg-red-50'
              : ticket.payment_status === 'PAID'
              ? 'border-[#59321A] bg-[#59321A] text-white'
              : 'border-[#59321A] bg-[#FDF8F2] text-[#59321A]'
          ]"
        >
          <span v-if="ticket.order_status === 'CANCELLED'">PESANAN DIBATALKAN</span>
          <span v-else-if="ticket.payment_status === 'PAID'">TERVERIFIKASI LUNAS</span>
          <span v-else-if="ticket.payment_method === 'CASH'">
            BAYAR TUNAI SAAT AMBIL: {{ formatIDR(ticket.total_amount) }}
          </span>
          <span v-else>MENUNGGU PEMBAYARAN</span>
        </div>
      </div>

      <!-- FULL CUSTOM PAYMENT UI (Saat Midtrans PENDING) -->
      <div
        v-if="ticket.payment_status === 'PENDING' && ticket.order_status !== 'CANCELLED'"
        class="py-6 border-b border-dashed border-[#E5DEC9] space-y-5"
      >
        <!-- Total & Countdown -->
        <div class="flex items-center justify-between bg-[#FDF8F2] border border-[#E5DEC9] rounded-xl px-4 py-3">
          <div>
            <p class="text-[10px] font-bold uppercase tracking-wider text-[#7D5236]">Total Tagihan</p>
            <p class="text-lg font-bold tabular-nums">{{ formatIDR(ticket.total_amount) }}</p>
          </div>
          <div v-if="countdownText" class="text-right">
            <p class="text-[10px] font-bold uppercase tracking-wider text-[#7D5236]">Batas Waktu</p>
            <p class="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-[#B86B35]">
              <Clock :size="14" :stroke-width="2" />
              <span>{{ countdownText }}</span>
            </p>
          </div>
        </div>

        <!-- Channel: QRIS -->
        <div v-if="ticket.payment_channel === 'QRIS' && ticket.payment_qr_url" class="flex flex-col items-center space-y-3">
          <div class="border-2 border-[#59321A] rounded-2xl p-4 bg-white">
            <img :src="ticket.payment_qr_url" alt="QRIS Pembayaran" class="w-56 h-56 object-contain" />
          </div>
          <button
            type="button"
            @click="downloadQris"
            class="inline-flex items-center gap-2 border-2 border-[#59321A] bg-[#FDF8F2] hover:bg-[#59321A] hover:text-white rounded-xl px-4 py-2 text-xs font-bold transition-colors"
          >
            <Download :size="14" :stroke-width="2" />
            <span>Download / Simpan Gambar QRIS</span>
          </button>
          <p class="text-[11px] text-center text-[#7D5236]">
            Scan atau unggah gambar QRIS di aplikasi GoPay, OVO, DANA, ShopeePay, atau M-Banking Anda.
          </p>
        </div>

        <!-- Channel: Virtual Account -->
        <div v-else-if="ticket.payment_channel === 'VA' && ticket.payment_va_number" class="space-y-3">
          <div class="border-2 border-[#59321A] rounded-2xl p-4 bg-[#FDF8F2] text-center space-y-2">
            <span class="inline-block bg-[#59321A] text-white px-3 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider">
              {{ ticket.payment_bank }} VIRTUAL ACCOUNT
            </span>
            <p class="font-mono text-xl font-bold tracking-wider text-[#59321A] break-all">
              {{ ticket.payment_va_number }}
            </p>
            <button
              type="button"
              @click="copyVa"
              class="inline-flex items-center gap-1.5 border border-[#59321A] bg-white rounded-xl px-3.5 py-1.5 text-xs font-bold hover:bg-[#59321A] hover:text-white transition-colors"
            >
              <Check v-if="copiedVa" :size="13" :stroke-width="2" />
              <Copy v-else :size="13" :stroke-width="2" />
              <span>{{ copiedVa ? 'Nomor VA Tersalin!' : 'Salin Nomor VA' }}</span>
            </button>
          </div>
        </div>

        <!-- Tombol Aksi Bawah -->
        <div class="space-y-2.5 pt-1">
          <button
            type="button"
            :disabled="checking"
            @click="loadTicket(true)"
            class="w-full inline-flex items-center justify-center gap-2 bg-[#59321A] text-white rounded-xl py-3.5 text-xs font-bold uppercase tracking-wider hover:bg-[#2E2E2E] transition-colors disabled:opacity-60"
          >
            <RefreshCw :size="15" :stroke-width="2" :class="{ 'animate-spin': checking }" />
            <span>{{ checking ? 'MENGECEK...' : 'CEK STATUS PEMBAYARAN' }}</span>
          </button>
          <button
            type="button"
            :disabled="cancelling"
            @click="cancelOrder"
            class="w-full inline-flex items-center justify-center gap-2 border-2 border-red-700 text-red-700 bg-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            <XCircle :size="15" :stroke-width="2" />
            <span>{{ cancelling ? 'MEMBATALKAN...' : 'BATALKAN PESANAN' }}</span>
          </button>
        </div>
      </div>

      <!-- QR Code Pengambilan (Tampil saat sudah PAID atau CASH) -->
      <div
        v-if="ticket.order_status !== 'CANCELLED' && ticket.payment_status !== 'PENDING'"
        class="py-7 flex flex-col items-center border-b border-dashed border-[#E5DEC9]"
      >
        <QrcodeVue :value="ticket.order_code" :size="168" level="M" foreground="#59321A" background="#FFFFFF" />
        <p class="mt-3 text-xs font-bold tracking-widest uppercase tabular-nums">
          {{ ticket.order_code }}
        </p>
      </div>

      <div class="py-5 space-y-2 text-xs border-b border-dashed border-[#E5DEC9]">
        <div class="flex justify-between">
          <span class="text-[#7D5236] font-bold uppercase">Kode Order</span>
          <span class="font-bold tabular-nums">{{ ticket.order_code }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-[#7D5236] font-bold uppercase">Pemesan</span>
          <span class="font-bold">{{ ticket.customer_name }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-[#7D5236] font-bold uppercase">Metode</span>
          <span class="font-bold">{{ ticket.delivery_method }}</span>
        </div>
        <div v-if="ticket.pickup_location_name" class="flex justify-between gap-4">
          <span class="text-[#7D5236] font-bold uppercase">Lokasi Pickup</span>
          <span class="font-bold text-right">{{ ticket.pickup_location_name }}</span>
        </div>
      </div>

      <!-- Sorotan Jadwal Ambil / Antar -->
      <div
        v-if="ticket.scheduled_date"
        class="my-4 bg-[#FDF8F2] border-2 border-[#59321A] rounded-xl p-3.5 flex items-start gap-2.5"
      >
        <Calendar :size="16" :stroke-width="2" class="text-[#B86B35] shrink-0 mt-0.5" />
        <div class="text-xs">
          <p class="font-bold uppercase tracking-wider text-[#7D5236]">
            Jadwal {{ ticket.delivery_method === 'PICKUP' ? 'Pengambilan' : 'Pengantaran' }}
          </p>
          <p class="font-bold text-sm text-[#59321A] mt-0.5">{{ formatDateID(ticket.scheduled_date) }}</p>
          <p v-if="ticket.scheduled_note" class="text-[#7D5236] mt-0.5">Sesi: {{ ticket.scheduled_note }}</p>
        </div>
      </div>

      <div class="py-5 space-y-2 text-xs border-b border-dashed border-[#E5DEC9]">
        <div v-for="(item, idx) in ticket.items" :key="idx" class="flex justify-between gap-4">
          <span>
            {{ item.quantity }}× {{ item.product_name }}
            <span v-if="item.bundle_label" class="text-[#7D5236]">({{ item.bundle_label }})</span>
          </span>
          <span class="tabular-nums font-bold shrink-0">{{ formatIDR(item.price_each * item.quantity) }}</span>
        </div>
        <div v-if="ticket.shipping_cost > 0" class="flex justify-between gap-4 text-[#7D5236]">
          <span>Ongkos Kirim</span>
          <span class="tabular-nums font-bold">{{ formatIDR(ticket.shipping_cost) }}</span>
        </div>
      </div>

      <div class="pt-5 flex justify-between items-baseline">
        <span class="text-xs font-bold uppercase tracking-wider text-[#7D5236]">Total</span>
        <span class="text-lg font-bold tabular-nums">{{ formatIDR(ticket.total_amount) }}</span>
      </div>

      <a
        v-if="ticket.admin_wa"
        :href="adminWaLink"
        target="_blank"
        rel="noopener"
        class="mt-6 w-full inline-flex items-center justify-center gap-2 border border-[#E5DEC9] bg-[#FDF8F2] hover:bg-[#59321A] hover:text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider transition-colors"
      >
        <MessageCircle :size="15" :stroke-width="2" />
        <span>Hubungi Admin</span>
      </a>

      <p class="mt-4 text-xs text-center text-[#7D5236]">
        Simpan atau screenshot halaman ini sebagai bukti pengambilan pesanan.
      </p>
      </div>

      <!-- Tombol Download Nota PNG (di luar area kartu nota) -->
      <button
        type="button"
        :disabled="downloadingPng"
        @click="downloadReceiptPng"
        class="w-full inline-flex items-center justify-center gap-2 bg-[#59321A] hover:bg-[#704022] text-white rounded-xl py-3.5 text-xs font-bold uppercase tracking-wider shadow-sm transition-colors disabled:opacity-60"
      >
        <ImageDown :size="16" :stroke-width="2" />
        <span>{{ downloadingPng ? 'Menyiapkan Gambar...' : 'Download Nota (PNG)' }}</span>
      </button>
    </div>
  </div>
</template>
