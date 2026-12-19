/** Monta a URL pública do site. `hashPath` é a rota (ex.: `telao`). O site usa rotas com `#`. */
export function buildSiteUrl(origin: string, base: string, hashPath = ''): string {
  const root = new URL(base || '/', origin).href
  const cleaned = hashPath.replace(/^\/+/, '')
  return cleaned ? `${root}#/${cleaned}` : root
}

export function siteUrl(hashPath = ''): string {
  return buildSiteUrl(window.location.origin, import.meta.env.BASE_URL || '/', hashPath)
}
