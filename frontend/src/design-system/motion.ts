/** Motion tokens — slow, confident, architectural. */
export const ease = {
  out: [0.25, 1, 0.5, 1] as const,
  inOut: [0.75, 0, 0.25, 1] as const,
  expo: [0.16, 1, 0.3, 1] as const,
}

export const duration = {
  fast: 0.4,
  base: 0.8,
  slow: 1.2,
  reveal: 1.4,
}

export const viewportOnce = { once: true, margin: '0px 0px -12% 0px' } as const
