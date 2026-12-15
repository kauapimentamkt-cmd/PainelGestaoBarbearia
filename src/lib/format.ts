// Dinheiro é sempre guardado em centavos (inteiro). Nada de ponto flutuante no banco.
export const brl = (cents: number, decimals = true) =>
  (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  })

/** "45", "45,9", "R$ 1.234,50" → centavos. Retorna null se inválido. */
export function parseBRL(input: string): number | null {
  const clean = input.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  if (!clean) return null
  const value = Number(clean)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')

export const onlyDigits = (s: string) => s.replace(/\D/g, '')

export function formatPhone(raw: string) {
  const d = onlyDigits(raw).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()

export const firstName = (name: string) => name.trim().split(/\s+/)[0]
