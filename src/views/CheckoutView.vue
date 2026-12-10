<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { MapPin, Truck, CreditCard, Banknote } from 'lucide-vue-next';
import MapPicker from '../components/MapPicker.vue';
import {
  cartState,
  cartSubtotal,
  canPayCash,
  hasBundle,
  clearCart,
  formatIDR
} from '../stores/cart.js';
import { storeConfig, fetchStoreConfig } from '../stores/settings.js';
import { calculateDeliveryFee } from '../utils/shipping.js';

const router = useRouter();

const customerName = ref('');
const customerWa = ref('');
const deliveryMethod = ref('PICKUP');
const selectedPickupLocation = ref('');
const address = ref('');
const deliveryCoords = ref({ lat: -7.5666, lng: 110.8167 });
const paymentMethod = ref('MIDTRANS');

const submitting = ref(false);
const errorMsg = ref('');

onMounted(async () => {
  await fetchStoreConfig();
  deliveryCoords.value = {
    lat: Number(storeConfig.settings.origin_lat ?? -7.5666),
    lng: Number(storeConfig.settings.origin_lng ?? 110.8167)
  };
  if (storeConfig.pickupLocations.length > 0 && !selectedPickupLocation.value) {
    selectedPickupLocation.value = storeConfig.pickupLocations[0].name;
  }
});

watch(canPayCash, (allowed) => {
  if (!allowed && paymentMethod.value === 'CASH') {
    paymentMethod.value = 'MIDTRANS';
  }
});

const deliveryCalc = computed(() =>
  calculateDeliveryFee({
    destLat: deliveryCoords.value.lat,
    destLng: deliveryCoords.value.lng,
    settings: storeConfig.settings,
    hasBundle: hasBundle.value
  })
);

const shippingCost = computed(() =>
  deliveryMethod.value === 'DELIVERY' ? deliveryCalc.value.fee : 0
);
const totalAmount = computed(() => cartSubtotal.value + shippingCost.value);

async function submitOrder() {
  errorMsg.value = '';
  const cleanedWa = customerWa.value.replace(/\D/g, '').replace(/^(62|0)+/, '');
  if (!customerName.value.trim() || cleanedWa.length < 8) {
    errorMsg.value = 'Nama dan nomor WhatsApp yang valid wajib diisi.';
    return;
  }
  if (deliveryMethod.value === 'DELIVERY' && !address.value.trim()) {
    errorMsg.value = 'Detail patokan alamat pengiriman wajib diisi.';
    return;
  }
  if (deliveryMethod.value === 'DELIVERY' && deliveryCalc.value.isOutOfRange) {
    errorMsg.value = `Lokasi pengiriman (${deliveryCalc.value.distanceKm.toFixed(1)} km) di luar jangkauan maksimal ${deliveryCalc.value.maxKm} km. Silakan pilih Pickup.`;
    return;
  }

  submitting.value = true;
  try {
    const payload = {
      customer_name: customerName.value.trim(),
      customer_wa: `62${cleanedWa}`,
      delivery_method: deliveryMethod.value,
      pickup_location_name: deliveryMethod.value === 'PICKUP' ? selectedPickupLocation.value || null : null,
      address: deliveryMethod.value === 'DELIVERY' ? address.value.trim() : null,
      delivery_lat: deliveryMethod.value === 'DELIVERY' ? deliveryCoords.value.lat : null,
      delivery_lng: deliveryMethod.value === 'DELIVERY' ? deliveryCoords.value.lng : null,
      payment_method: paymentMethod.value,
      items: cartState.items.map((i) => ({
        product_id: i.product_id,
        quantity: i.quantity
      })),
      bundles: cartState.bundles.map((b) => ({
        bundle_id: b.bundle_id,
        choices: b.choices.map((c) => ({
          product_id: c.product_id,
          quantity: c.quantity
        }))
      }))
    };

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memproses pesanan');

    if (paymentMethod.value === 'CASH') {
      clearCart();
      router.push(`/ticket/${data.order_code}`);
      return;
    }

    if (window.snap && data.snap_token) {
      window.snap.pay(data.snap_token, {
        onSuccess() {
          clearCart();
          router.push(`/ticket/${data.order_code}`);
        },
        onPending() {
          clearCart();
          router.push(`/ticket/${data.order_code}`);
        },
        onError() {
          errorMsg.value = 'Pembayaran gagal atau dibatalkan.';
        },
        onClose() {
          clearCart();
          router.push(`/ticket/${data.order_code}`);
        }
      });
    } else {
      clearCart();
      router.push(`/ticket/${data.order_code}`);
    }
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="py-10 sm:py-14 px-4 sm:px-8 max-w-2xl mx-auto">
    <p class="text-xs font-bold uppercase tracking-wider text-[#5A554E] mb-1">Guest Checkout</p>
    <h1 class="font-display text-3xl font-bold mb-8">Detail Pemesanan</h1>

    <div
      v-if="cartState.items.length === 0 && cartState.bundles.length === 0"
      class="bg-white border border-[#E5DEC9] rounded-2xl p-10 text-center shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
    >
      <p class="font-display text-2xl font-bold">Keranjang belanja kosong</p>
      <RouterLink
        to="/"
        class="inline-block mt-4 border border-[#E5DEC9] rounded-xl px-6 py-2.5 text-xs font-bold uppercase tracking-wider"
      >
        Kembali ke Katalog
      </RouterLink>
    </div>

    <form
      v-else
      @submit.prevent="submitOrder"
      class="space-y-6 bg-white border border-[#E5DEC9] rounded-2xl p-6 sm:p-8 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
    >
      <!-- Data Pembeli -->
      <div class="space-y-4">
        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-[#5A554E] mb-2">
            Nama Lengkap
          </label>
          <input
            v-model="customerName"
            type="text"
            placeholder="Contoh: Rina Wijaya"
            class="w-full bg-[#FAF8F5] rounded-xl border border-[#E5DEC9] px-3.5 py-3 text-sm text-[#1E1B18] focus:outline-none focus:border-[#1E1B18] focus:bg-white"
          />
        </div>

        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-[#5A554E] mb-2">
            Nomor WhatsApp
          </label>
          <div class="flex items-stretch rounded-xl border border-[#E5DEC9] bg-[#FAF8F5] overflow-hidden focus-within:border-[#1E1B18] focus-within:bg-white">
            <span class="px-3.5 flex items-center bg-[#F3ECE1] border-r border-[#E5DEC9] text-sm font-bold text-[#1E1B18] select-none tabular-nums">
              +62
            </span>
            <input
              v-model="customerWa"
              type="tel"
              placeholder="81234567890"
              class="flex-1 bg-transparent px-3.5 py-3 text-sm text-[#1E1B18] focus:outline-none tabular-nums"
            />
          </div>
          <p class="text-[11px] text-[#5A554E] mt-1">Langsung ketik angka setelah +62 (contoh: 81234567890)</p>
        </div>
      </div>

      <!-- Metode Terima Barang -->
      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-[#5A554E] mb-2">
          Metode Terima Barang
        </label>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            @click="deliveryMethod = 'PICKUP'"
            :class="[
              'p-4 text-left rounded-xl border-[1.5px] transition-all',
              deliveryMethod === 'PICKUP'
                ? 'border-[#1E1B18] bg-[#FAF8F5]'
                : 'border-[#E5DEC9] bg-white text-[#5A554E]'
            ]"
          >
            <MapPin :size="18" :stroke-width="2" class="mb-2" />
            <p class="text-xs font-bold uppercase tracking-wider">Pickup QR</p>
            <p class="text-xs mt-1 text-[#5A554E]">Ambil di titik pickup</p>
          </button>

          <button
            type="button"
            @click="deliveryMethod = 'DELIVERY'"
            :class="[
              'p-4 text-left rounded-xl border-[1.5px] transition-all',
              deliveryMethod === 'DELIVERY'
                ? 'border-[#1E1B18] bg-[#FAF8F5]'
                : 'border-[#E5DEC9] bg-white text-[#5A554E]'
            ]"
          >
            <Truck :size="18" :stroke-width="2" class="mb-2" />
            <p class="text-xs font-bold uppercase tracking-wider">Delivery</p>
            <p class="text-xs mt-1 text-[#5A554E] tabular-nums">
              Mulai {{ formatIDR(storeConfig.settings.base_delivery_fee) }}
            </p>
          </button>
        </div>

        <!-- Pilihan Lokasi Pickup -->
        <div v-if="deliveryMethod === 'PICKUP' && storeConfig.pickupLocations.length > 0" class="mt-4">
          <label class="block text-xs font-bold uppercase tracking-wider text-[#5A554E] mb-2">
            Pilih Lokasi Pickup
          </label>
          <select
            v-model="selectedPickupLocation"
            class="w-full bg-[#FAF8F5] rounded-xl border border-[#E5DEC9] px-3.5 py-3 text-sm text-[#1E1B18] focus:outline-none focus:border-[#1E1B18]"
          >
            <option v-for="loc in storeConfig.pickupLocations" :key="loc.id" :value="loc.name">
              {{ loc.name }} ({{ loc.operational_hours }})
            </option>
          </select>
        </div>

        <!-- Peta Interaktif & Alamat Delivery -->
        <div v-if="deliveryMethod === 'DELIVERY'" class="mt-4 space-y-4">
          <MapPicker
            :lat="deliveryCoords.lat"
            :lng="deliveryCoords.lng"
            @update:coords="(c) => (deliveryCoords = c)"
          />
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-[#5A554E] mb-2">
              Detail Patokan Alamat (No. Rumah / Warna Pagar)
            </label>
            <textarea
              v-model="address"
              rows="2"
              placeholder="Contoh: Rumah cat putih sebelah warung, pagar hitam..."
              class="w-full bg-[#FAF8F5] rounded-xl border border-[#E5DEC9] px-3.5 py-3 text-sm text-[#1E1B18] focus:outline-none focus:border-[#1E1B18] focus:bg-white"
            />
          </div>
        </div>
      </div>

      <!-- Metode Pembayaran -->
      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-[#5A554E] mb-2">
          Metode Pembayaran
        </label>
        <div class="grid grid-cols-2 gap-3">
          <button
            type="button"
            @click="paymentMethod = 'MIDTRANS'"
            :class="[
              'p-4 text-left rounded-xl border-[1.5px] transition-all',
              paymentMethod === 'MIDTRANS'
                ? 'border-[#1E1B18] bg-[#FAF8F5]'
                : 'border-[#E5DEC9] bg-white text-[#5A554E]'
            ]"
          >
            <CreditCard :size="18" :stroke-width="2" class="mb-2" />
            <p class="text-xs font-bold uppercase tracking-wider">Online (QRIS / VA)</p>
            <p class="text-xs mt-1 text-[#5A554E]">Verifikasi otomatis</p>
          </button>

          <button
            type="button"
            :disabled="!canPayCash"
            @click="paymentMethod = 'CASH'"
            :class="[
              'p-4 text-left rounded-xl border-[1.5px] transition-all disabled:opacity-40',
              paymentMethod === 'CASH'
                ? 'border-[#1E1B18] bg-[#FAF8F5]'
                : 'border-[#E5DEC9] bg-white text-[#5A554E]'
            ]"
          >
            <Banknote :size="18" :stroke-width="2" class="mb-2" />
            <p class="text-xs font-bold uppercase tracking-wider">Tunai (Cash)</p>
            <p class="text-xs mt-1 text-[#5A554E]">
              {{ canPayCash ? 'Maks 5 pouch eceran' : 'Paket PO besar wajib online' }}
            </p>
          </button>
        </div>
      </div>

      <!-- Ringkasan -->
      <div class="border-t border-b border-[#E5DEC9] py-4 space-y-2 text-sm">
        <div class="flex justify-between text-[#5A554E]">
          <span>Subtotal</span>
          <span class="tabular-nums font-medium">{{ formatIDR(cartSubtotal) }}</span>
        </div>
        <div v-if="deliveryMethod === 'DELIVERY'" class="flex justify-between text-[#5A554E]">
          <span>
            Ongkos Kirim
            <span class="text-xs">({{ deliveryCalc.distanceKm.toFixed(1) }} km)</span>
          </span>
          <span v-if="deliveryCalc.isOutOfRange" class="text-xs font-bold text-red-700">
            Di luar jangkauan ({{ deliveryCalc.maxKm }} km)
          </span>
          <span v-else class="tabular-nums font-medium">{{ formatIDR(shippingCost) }}</span>
        </div>
        <div class="flex justify-between font-bold text-base pt-2 border-t border-[#E5DEC9]">
          <span>Total Pembayaran</span>
          <span class="tabular-nums">{{ formatIDR(totalAmount) }}</span>
        </div>
      </div>

      <p v-if="errorMsg" class="text-xs font-bold text-red-700 border border-red-700 rounded-xl px-3 py-2">
        {{ errorMsg }}
      </p>

      <button
        type="submit"
        :disabled="submitting || (deliveryMethod === 'DELIVERY' && deliveryCalc.isOutOfRange)"
        class="w-full bg-[#1E1B18] text-white rounded-xl py-4 text-xs font-bold uppercase tracking-wider shadow-sm disabled:opacity-50"
      >
        {{ submitting ? 'Memproses...' : paymentMethod === 'CASH' ? 'Buat Tiket Tunai' : 'Bayar Sekarang' }}
      </button>
    </form>
  </div>
</template>
