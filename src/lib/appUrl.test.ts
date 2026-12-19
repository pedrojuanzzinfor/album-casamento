import { describe, expect, it } from 'vitest'
import { buildSiteUrl } from './appUrl'

describe('buildSiteUrl', () => {
  it('usa a raiz quando o site está na raiz do domínio', () => {
    expect(buildSiteUrl('https://ana.github.io', '/')).toBe('https://ana.github.io/')
  })

  it('inclui o nome do repositório (project page)', () => {
    expect(buildSiteUrl('https://ana.github.io', '/casamento/')).toBe(
      'https://ana.github.io/casamento/',
    )
  })

  it('monta rotas com hash', () => {
    expect(buildSiteUrl('https://ana.github.io', '/casamento/', 'telao')).toBe(
      'https://ana.github.io/casamento/#/telao',
    )
    expect(buildSiteUrl('https://ana.github.io', '/casamento/', '/telao')).toBe(
      'https://ana.github.io/casamento/#/telao',
    )
  })
})
