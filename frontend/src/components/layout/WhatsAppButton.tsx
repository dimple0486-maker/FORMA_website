import { motion } from 'framer-motion'
import { MessageCircle } from 'lucide-react'
import { track } from '../../lib/analytics'
import { usePublicConfig } from '../../lib/queries'
import { whatsappLink } from '../../lib/whatsapp'

/** Floating WhatsApp contact. Renders only when WHATSAPP_NUMBER is configured on the server. */
export function WhatsAppButton() {
  const { data } = usePublicConfig()
  const href = whatsappLink(data?.whatsappNumber, 'Hello FORMA, I would like to discuss a project.')
  if (!href) return null
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with FORMA on WhatsApp"
      onClick={() => track('whatsapp_click', { label: 'floating' })}
      className="group fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full bg-olive py-3 pl-3 pr-3 text-ivory shadow-[0_12px_40px_-12px_rgba(36,36,33,0.5)] transition-[padding] duration-500 hover:pr-5 md:bottom-8 md:right-8"
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 1.6, duration: 0.6 }}
    >
      <MessageCircle strokeWidth={1.25} className="size-6" />
      <span className="max-w-0 overflow-hidden whitespace-nowrap type-label transition-[max-width] duration-500 group-hover:max-w-[160px]">
        WhatsApp us
      </span>
    </motion.a>
  )
}
