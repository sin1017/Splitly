import { URL } from 'node:url'
import { cp, mkdir } from 'node:fs/promises'
const source = new URL('../wireframe/', import.meta.url)
const target = new URL('../public/wireframe/', import.meta.url)
await mkdir(target, { recursive: true })
await cp(source, target, { recursive: true })
