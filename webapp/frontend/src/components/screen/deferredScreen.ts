import { lazy, type ComponentType } from 'react'
import { ScreenUnavailable } from './Screen'

/** A tab kept open through a deployment may still point at the previous build's files. */
export function deferredScreen<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  return lazy(async () => {
    try {
      return { default: await load() }
    } catch {
      return { default: ScreenUnavailable }
    }
  })
}
