/** Builds a wa.me deep link. The number comes from server config (WHATSAPP_NUMBER env). */
export function whatsappLink(number: string | null | undefined, message?: string): string | null {
  if (!number) return null
  const digits = number.replace(/[^\d]/g, '')
  if (digits.length < 8) return null
  const text = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${digits}${text}`
}
