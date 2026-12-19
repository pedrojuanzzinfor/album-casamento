import type { ImgHTMLAttributes } from 'react'
import type { Photo } from '../lib/photos'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  photo: Photo
}

/** Mostra a miniatura; se ela não existir, cai para a foto original. */
export function PhotoImg({ photo, alt = '', ...rest }: Props) {
  return (
    <img
      src={photo.thumbUrl}
      alt={alt}
      onError={(event) => {
        const img = event.currentTarget
        if (img.src !== photo.publicUrl) img.src = photo.publicUrl
      }}
      {...rest}
    />
  )
}
