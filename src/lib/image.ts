// Browser-only: turns a chosen photo into a small square, cut from its centre.
const ALLOWED = ["image/webp", "image/png", "image/jpeg"];

export async function squareImage(file: File, size = 320): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a picture file.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (side === 0) throw new Error("That picture could not be read.");
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("That picture could not be read.");
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    const make = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86));
    let blob = await make("image/webp");
    if (!blob || !ALLOWED.includes(blob.type)) blob = await make("image/jpeg");
    if (!blob) throw new Error("That picture could not be read.");
    return blob;
  } catch (e) {
    throw e instanceof Error && e.message.startsWith("That picture")
      ? e
      : new Error("That picture could not be read.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
