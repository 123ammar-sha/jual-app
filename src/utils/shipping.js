/**
 * Hitung jarak jalan estimasi (Haversine * 1.3 faktor kelok jalan) dalam kilometer.
 */
export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return straightKm * 1.3;
}

/**
 * Hitung ongkos kirim berdasarkan aturan di store_settings.
 */
export function calculateDeliveryFee({ destLat, destLng, settings, hasBundle = false }) {
  const originLat = Number(settings?.origin_lat ?? -7.5666);
  const originLng = Number(settings?.origin_lng ?? 110.8167);
  const baseFee = Number(settings?.base_delivery_fee ?? 3000);
  const freeRadius = Number(settings?.free_radius_km ?? 2.0);
  const pricePerKm = Number(settings?.price_per_km ?? 2000);
  const maxKm = Number(settings?.max_delivery_km ?? 15.0);
  const freeBundle = Boolean(settings?.free_shipping_bundle);

  const distanceKm = calculateDistanceKm(originLat, originLng, destLat, destLng);
  const isOutOfRange = distanceKm > maxKm;

  let fee = 0;
  if (!isOutOfRange) {
    if (hasBundle && freeBundle) {
      fee = 0;
    } else {
      const extraKm = Math.max(0, Math.ceil(distanceKm - freeRadius));
      fee = baseFee + extraKm * pricePerKm;
    }
  }

  return {
    distanceKm,
    isOutOfRange,
    maxKm,
    fee
  };
}
