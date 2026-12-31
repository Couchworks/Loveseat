export const sameLabel = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export const hasLabel = (labels: string[], label: string) => labels.some((one) => sameLabel(one, label))

export const withLabel = (labels: string[], label: string) => (hasLabel(labels, label) ? labels : [...labels, label])

export const withoutLabel = (labels: string[], label: string) => labels.filter((one) => !sameLabel(one, label))
