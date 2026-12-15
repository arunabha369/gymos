export function whatsappLink(phone) {
  const digits = String(phone || '').replace(/\D/g, '').replace(/^0+/, '')
  const number = digits.length === 10 ? '91' + digits : digits
  return /^91[6-9]\d{9}$/.test(number) ? 'https://wa.me/' + number : null
}

// Use only published figures. Keep the price and the duration from the same plan.
export function highlights({ plans, trainers }, programCount) {
  const lowest = plans.reduce((best, plan) => {
    if (plan.price == null || !Number.isFinite(Number(plan.price)) || Number(plan.price) < 0) return best
    return !best || Number(plan.price) < Number(best.price) ? plan : best
  }, null)
  return [
    { value: programCount, label: 'Training Programs' },
    { value: trainers.length, label: trainers.length === 1 ? 'Studio Trainer' : 'Studio Trainers' },
    { value: Number(lowest?.duration_days), label: 'Days of Access' },
    { value: Number(lowest?.price), prefix: '₹', label: 'Plans From' }
  ].filter(stat => Number.isFinite(stat.value) && (stat.value > 0 || stat.prefix))
}
