import { describe, expect, it } from 'vitest'
import { guestPhotoFileInputAttrs, isLikelyImageFile } from './photoPicker'

describe('isLikelyImageFile', () => {
  it('aceita por MIME', () => {
    expect(isLikelyImageFile(new File(['x'], 'a', { type: 'image/jpeg' }))).toBe(true)
  })

  it('aceita HEIC sem MIME pela extensão', () => {
    expect(isLikelyImageFile(new File(['x'], 'IMG_0001.HEIC'))).toBe(true)
  })

  it('recusa outros arquivos', () => {
    expect(isLikelyImageFile(new File(['x'], 'nota.pdf', { type: 'application/pdf' }))).toBe(false)
  })
})

describe('guestPhotoFileInputAttrs', () => {
  it('não usa capture (para a galeria continuar disponível)', () => {
    const attrs = guestPhotoFileInputAttrs({ multiple: true })
    expect(attrs).not.toHaveProperty('capture')
    expect(attrs.multiple).toBe(true)
  })
})
