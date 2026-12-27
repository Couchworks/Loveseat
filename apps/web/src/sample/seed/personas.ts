import { builtInPersonas, type PersonasResponse } from '@loveseat/shared'

type SamplePersona = PersonasResponse['personas'][number]

const checkoutSpecialist: SamplePersona = {
  slug: 'checkout-specialist',
  name: 'Checkout Specialist',
  phases: ['plan', 'review'],
  level: 'hard',
  instructions: 'You care that shoppers can always pay, and pay the right amount, whatever their currency or card.',
  sections: { review: 'Raise a Finding for each amount that is not rounded the way the payment provider rounds it.' },
  builtIn: false,
}

const builtIns = builtInPersonas.map((persona): SamplePersona => ({ ...persona, builtIn: true }))

/** The storefront has a Persona of its own and a file that is invalid; every other repository has none. */
export const samplePersonas = (repo: string): PersonasResponse =>
  repo === 'acme/storefront'
    ? {
        personas: [...builtIns, checkoutSpecialist].sort((a, b) => (a.slug < b.slug ? -1 : 1)),
        invalid: [{ file: 'brand-voice.md', problem: 'Its section "Showcase" isn\'t one of the Phases it lists' }],
        repositoryRead: true,
      }
    : { personas: builtIns, invalid: [], repositoryRead: true }
