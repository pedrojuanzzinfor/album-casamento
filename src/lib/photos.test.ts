import { describe, expect, it } from 'vitest'
import { thumbPathFor } from './photos'

describe('thumbPathFor', () => {
  it('troca a extensão e coloca na pasta thumbs', () => {
    expect(thumbPathFor('abc-123.png')).toBe('thumbs/abc-123.jpg')
    expect(thumbPathFor('abc-123.jpg')).toBe('thumbs/abc-123.jpg')
  })
})
