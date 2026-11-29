import dicomParser from "dicom-parser";
/** Decode only uncompressed, single-frame monochrome DICOM; never persist patient metadata. */
export async function prepareDicom(file: File): Promise<File> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const data = dicomParser.parseDicom(bytes);
  const syntax = data.string("x00020010")?.trim();
  const rows = data.uint16("x00280010") ?? 0;
  const columns = data.uint16("x00280011") ?? 0;
  const bits = data.uint16("x00280100");
  const pixel = data.elements.x7fe00010;
  const photo = data.string("x00280004")?.trim();
  if (!["1.2.840.10008.1.2", "1.2.840.10008.1.2.1"].includes(syntax ?? "") || !pixel || !rows || !columns || rows * columns > 16000000 || ![8, 16].includes(bits ?? 0) || (data.uint16("x00280002") ?? 1) !== 1 || Number(data.string("x00280008") ?? "1") !== 1 || !["MONOCHROME1", "MONOCHROME2"].includes(photo ?? "")) {
    throw new Error("Use a single-frame, uncompressed monochrome DICOM, or export this slice as PNG.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signed = data.uint16("x00280103") === 1;
  const slope = Number(data.string("x00281053") ?? 1);
  const intercept = Number(data.string("x00281052") ?? 0);
  const values = new Float32Array(rows * columns);
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const offset = pixel.dataOffset + i * (bits === 16 ? 2 : 1);
    const value = bits === 16 ? (signed ? view.getInt16(offset, true) : view.getUint16(offset, true)) : (signed ? view.getInt8(offset) : view.getUint8(offset));
    const scaled = value * slope + intercept;
    values[i] = scaled; min = Math.min(min, scaled); max = Math.max(max, scaled);
  }
  const center = Number(data.string("x00281050")?.split("\\")[0]);
  const width = Number(data.string("x00281051")?.split("\\")[0]);
  if (Number.isFinite(center) && width > 1) { min = center - width / 2; max = center + width / 2; }
  const canvas = document.createElement("canvas"); canvas.width = columns; canvas.height = rows;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image preview is unavailable.");
  const image = context.createImageData(columns, rows);
  for (let i = 0; i < values.length; i++) {
    let shade = Math.round(Math.max(0, Math.min(255, ((values[i] ?? 0) - min) / Math.max(1, max - min) * 255)));
    if (photo === "MONOCHROME1") shade = 255 - shade;
    image.data.set([shade, shade, shade, 255], i * 4);
  }
  context.putImageData(image, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("DICOM conversion failed.")), "image/png"));
  return new File([blob], "ct-slice.png", { type: "image/png" });
}