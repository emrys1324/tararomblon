/* The payout example, the same arithmetic the app shows businesses:
   ₱5,000 booking, 50% downpayment → ₱2,500 paid online → −₱500 commission (10% of the booking) → ₱2,000 sent the next day; ₱2,500 paid at check-in. */
export interface Payout { total: number; online: number; commission: number; payout: number; onTheDay: number; owes: number }
const r2 = (n: number) => Math.round(n * 100) / 100;
export function payout(total: number, downPct = 50, commissionPct = 10): Payout {
  total = Math.max(0, +total || 0); downPct = Math.min(100, Math.max(0, +downPct || 0)); commissionPct = Math.min(100, Math.max(0, +commissionPct || 0));
  const online = r2(total * downPct / 100), commission = r2(total * commissionPct / 100), net = r2(online - commission);
  /* if the commission is more than what was paid online, the business pays the difference from the balance it collects */
  return { total, online, commission, payout: Math.max(0, net), onTheDay: r2(total - online), owes: net < 0 ? -net : 0 };
}
