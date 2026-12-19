import QRCode from 'qrcode'

export function qrDataUrl(url: string, width: number): Promise<string> {
  return QRCode.toDataURL(url, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#2b3a31', light: '#ffffff' },
  })
}
