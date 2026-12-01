"use client";
import qr from "../lib/vendor/qrcodegen";
import { copy } from "../lib/es-MX";
export default function TicketQr({ payload }: { payload: string }) {
  const code = qr.QrCode.encodeText(payload, qr.QrCode.Ecc.MEDIUM);
  const size = code.size + 8;
  let modules = "";
  for (let row = 0; row < code.size; row++)
    for (let column = 0; column < code.size; column++)
      if (code.getModule(column, row))
        modules += "M" + (column + 4) + "," + (row + 4) + "h1v1h-1z";
  return (
    <svg
      className="qr"
      role="img"
      aria-label={copy.order.qr}
      viewBox={"0 0 " + size + " " + size}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={modules} fill="#151218" />
    </svg>
  );
}
