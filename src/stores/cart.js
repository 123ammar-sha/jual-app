import { reactive, computed, watch } from 'vue';

const STORAGE_KEY = 'namabray_cart_v1';

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        bundles: Array.isArray(parsed.bundles) ? parsed.bundles : []
      };
    }
  } catch {
    // ignore storage errors
  }
  return { items: [], bundles: [] };
}

const initial = loadInitialState();

export const cartState = reactive({
  items: initial.items,
  bundles: initial.bundles,
  toastMessage: '',
  badgeBounce: false
});

let toastTimer = null;
function triggerFeedback(msg = 'Berhasil ditambahkan ke keranjang') {
  cartState.toastMessage = msg;
  cartState.badgeBounce = true;
  setTimeout(() => {
    cartState.badgeBounce = false;
  }, 450);

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    cartState.toastMessage = '';
  }, 2400);
}

watch(
  () => ({ items: cartState.items, bundles: cartState.bundles }),
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val));
    } catch {
      // ignore storage errors
    }
  },
  { deep: true }
);

export function addSingleItem(product, qty = 1) {
  const existing = cartState.items.find((i) => i.product_id === product.id);
  if (existing) {
    existing.quantity += qty;
  } else {
    cartState.items.push({
      product_id: product.id,
      name: product.name,
      price: product.price,
      weight_info: product.weight_info,
      image_url: product.image_url,
      quantity: qty
    });
  }
  triggerFeedback(`${product.name} ditambahkan ke keranjang`);
}

export function updateSingleItemQty(productId, delta) {
  const idx = cartState.items.findIndex((i) => i.product_id === productId);
  if (idx === -1) return;
  const item = cartState.items[idx];
  const next = item.quantity + delta;
  if (next <= 0) {
    cartState.items.splice(idx, 1);
  } else {
    item.quantity = next;
  }
}

export function addBundleItem(bundle, choices) {
  cartState.bundles.push({
    uid: `${bundle.id}-${Date.now()}`,
    bundle_id: bundle.id,
    name: bundle.name,
    required_qty: bundle.required_qty,
    bundle_price: bundle.bundle_price,
    choices
  });
  triggerFeedback(`Paket ${bundle.name} ditambahkan ke keranjang`);
}

export function removeBundleItem(uid) {
  const idx = cartState.bundles.findIndex((b) => b.uid === uid);
  if (idx !== -1) cartState.bundles.splice(idx, 1);
}

export function clearCart() {
  cartState.items = [];
  cartState.bundles = [];
}

export const totalCartCount = computed(() => {
  const singleCount = cartState.items.reduce((sum, i) => sum + i.quantity, 0);
  const bundleCount = cartState.bundles.length;
  return singleCount + bundleCount;
});

export const totalPouchCount = computed(() => {
  const singleCount = cartState.items.reduce((sum, i) => sum + i.quantity, 0);
  const bundlePouches = cartState.bundles.reduce((sum, b) => sum + b.required_qty, 0);
  return singleCount + bundlePouches;
});

export const hasBundle = computed(() => cartState.bundles.length > 0);

export const canPayCash = computed(
  () => !hasBundle.value && totalPouchCount.value > 0 && totalPouchCount.value <= 5
);

export const cartSubtotal = computed(() => {
  const singleTotal = cartState.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const bundleTotal = cartState.bundles.reduce((sum, b) => sum + b.bundle_price, 0);
  return singleTotal + bundleTotal;
});

export function formatIDR(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(amount || 0);
}
