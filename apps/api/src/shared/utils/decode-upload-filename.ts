/**
 * Multer reads upload file names as Latin-1, but browsers send UTF-8, so "às"
 * arrives as "Ã s". macOS also sends accents as separate characters, which are
 * joined here. Names that are not mis-read UTF-8 are returned unchanged.
 */
export function decodeUploadFilename(name: string): string {
  // Characters above U+00FF cannot come from a Latin-1 read
  if ([...name].some((char) => char.charCodeAt(0) > 0xff)) {
    return name.normalize('NFC');
  }

  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return (decoded.includes('�') ? name : decoded).normalize('NFC');
}
