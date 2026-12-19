import { useSyncExternalStore } from 'react'
import { themeKey, themes } from './theme'

type Theme = (typeof themes)[number]['value']

const system = matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function storedTheme(): Theme {
  const stored = localStorage.getItem(themeKey)
  return themes.some((theme) => theme.value === stored) ? (stored as Theme) : 'system'
}

// index.html applies the stored theme before the first paint; this keeps it applied afterwards.
function apply(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && system.matches)
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

system.addEventListener('change', () => apply(storedTheme()))

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, storedTheme)
  const setTheme = (chosen: string) => {
    const next = themes.find((one) => one.value === chosen)?.value ?? 'system'
    localStorage.setItem(themeKey, next)
    apply(next)
    for (const listener of listeners) listener()
  }
  return { theme, setTheme }
}
