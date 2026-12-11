function toLocalYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateStr() {
  return toLocalYMD(new Date());
}

export function getTomorrowDateStr() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toLocalYMD(d);
}

/**
 * Hitung tanggal minimal ambil/antar berdasarkan cutoff_hour:
 * - Jam saat ini < cutoffHour -> Besok (H+1)
 * - Jam saat ini >= cutoffHour -> Lusa (H+2)
 */
export function getMinScheduledDate(cutoffHour = 20) {
  const now = new Date();
  const offset = now.getHours() >= Number(cutoffHour) ? 2 : 1;
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return toLocalYMD(target);
}

export function formatDateID(dateStr) {
  if (!dateStr) return '-';
  const clean = String(dateStr).slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return clean;
  const dateObj = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(dateObj);
}

export function isPoOpenNow(settings) {
  if (!settings) return { isOpen: true, badgeText: 'OPEN PO' };
  if (!settings.is_po_open) {
    return {
      isOpen: false,
      badgeText: 'PO SEDANG TUTUP SEMENTARA'
    };
  }
  if (settings.auto_schedule_enabled) {
    const nowHHmm = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date());
    const openTime = settings.po_open_time || '08:00';
    const closeTime = settings.po_close_time || '20:00';
    if (nowHHmm < openTime || nowHHmm >= closeTime) {
      return {
        isOpen: false,
        badgeText: `PO TUTUP (Buka Kembali Pukul ${openTime} WIB)`
      };
    }
  }
  return {
    isOpen: true,
    badgeText: 'OPEN PRE-ORDER SETIAP HARI'
  };
}
