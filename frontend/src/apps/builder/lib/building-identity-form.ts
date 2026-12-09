export type BlockNaming = 'letters' | 'numbers'

export type BuildingIdentityForm = {
  name: string
  category: 'residential' | 'commercial' | 'mixed'
  priceMode: 'incc' | 'fixed'
  zip: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
}

export const emptyIdentityForm: BuildingIdentityForm = {
  name: '',
  category: 'residential',
  priceMode: 'incc',
  zip: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
}

export function zipDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 8)
}

export function formatZip(digits: string): string {
  if (digits.length <= 5) {
    return digits
  }

  return `${digits.slice(0, 5)}-${digits.slice(5)}`
}
