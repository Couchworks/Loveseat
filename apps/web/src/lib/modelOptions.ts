import { levels, type ConfigResponse, type Vendor } from '@sofa-lite/shared'

/** The models a vendor's Levels map to, each once, labelled with its Levels. */
export function modelOptions(models: ConfigResponse['models'] | undefined, vendor: Vendor) {
  const byModel = new Map<string, string[]>()
  for (const level of levels) {
    const model = models?.[vendor]?.[level]
    if (model) byModel.set(model, [...(byModel.get(model) ?? []), level])
  }
  return [...byModel].map(([value, of]) => ({ value, label: `${value} (${of.join(', ')})` }))
}
