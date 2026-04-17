import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

// ── Colors ────────────────────────────────────────────────────
const C = {
  brandDark:  "#1A1F36",
  brandMid:   "#3D5AF1",
  brandLight: "#E8ECFF",
  accent:     "#22C55E",
  textDark:   "#1A1F36",
  textMid:    "#4B5563",
  textLight:  "#9CA3AF",
  divider:    "#E5E7EB",
  rowAlt:     "#F9FAFB",
  white:      "#FFFFFF",
};

// ── Helpers ───────────────────────────────────────────────────
const currency = (n) => {
  const val = parseFloat(n || 0);
  return `₹${val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const truncate = (str, max = 42) =>
  str.length > max ? str.slice(0, max - 1) + "…" : str;

const formatDate = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

const shortId = (id) => `INV-${String(id).slice(-8).toUpperCase()}`;

// ── Drawing helpers ───────────────────────────────────────────
function filledRect(doc, x, y, w, h, color) {
  doc.save().rect(x, y, w, h).fill(color).restore();
}

function labelValue(doc, x, y, label, value, labelColor = C.textLight, valueColor = C.textDark) {
  doc.font("Helvetica").fontSize(7).fillColor(labelColor).text(label.toUpperCase(), x, y);
  doc.font("Helvetica-Bold").fontSize(9).fillColor(valueColor).text(value, x, y + 12);
}

// ── Main generator ────────────────────────────────────────────
const generateInvoice = (order) =>
  new Promise((resolve, reject) => {
    const invoiceDir = "invoices";
    if (!fs.existsSync(invoiceDir)) fs.mkdirSync(invoiceDir);

    const filePath = path.join(invoiceDir, `invoice-${order._id}.pdf`);
    const doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const W = 595.28;
    const H = 841.89;
    const M = 45;

    // ── HEADER BAND ──────────────────────────────────────────
    filledRect(doc, 0, 0, W, 110, C.brandDark);

    // Logo
    doc.font("Helvetica-Bold").fontSize(26).fillColor(C.white).text("ShopMe", M, 30, { lineBreak: false });
    doc.font("Helvetica").fontSize(9).fillColor(C.textLight)
       .text("www.shopme.in  ·  support@shopme.in  ·  +91 98765 43210", M, 60, { lineBreak: false });

    // INVOICE badge
    filledRect(doc, W - M - 115, 28, 115, 38, C.brandMid);
    doc.font("Helvetica-Bold").fontSize(18).fillColor(C.white)
       .text("INVOICE", W - M - 115, 37, { width: 115, align: "center", lineBreak: false });

    // Paid badge
    if (order.isPaid) {
      filledRect(doc, W - M - 115, 74, 75, 20, C.accent);
      doc.font("Helvetica-Bold").fontSize(8).fillColor(C.white)
         .text("✓  PAID", W - M - 115, 79, { width: 75, align: "center", lineBreak: false });
    }

    // ── META STRIP ───────────────────────────────────────────
    const yMeta = 120;
    filledRect(doc, M, yMeta, W - 2 * M, 38, C.brandLight);

    const colW = (W - 2 * M) / 4;
    const metas = [
      ["Invoice #",   shortId(order._id)],
      ["Order Date",  formatDate(order.createdAt)],
      ["Payment",     order.paymentMethod || (order.isPaid ? "Prepaid" : "COD")],
      ["Status",      order.deliveredAt ? "Delivered" : "Processing"],
    ];
    metas.forEach(([label, value], i) => {
      labelValue(doc, M + i * colW + 10, yMeta + 6, label, value, C.textMid, C.textDark);
    });

    // ── BILLED TO / SHIP TO ──────────────────────────────────
    const yAddr = yMeta + 58;
    const addr  = order.shippingAddress || {};

    // Left — Billed To
    doc.font("Helvetica-Bold").fontSize(8).fillColor(C.brandMid).text("BILLED TO", M, yAddr);
    doc.moveTo(M, yAddr + 12).lineTo(M + 58, yAddr + 12).stroke(C.brandMid);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(C.textDark).text(order.user?.name || order.userName || "Customer", M, yAddr + 16);
    doc.font("Helvetica").fontSize(9).fillColor(C.textMid)
       .text(order.user?.email || order.userEmail || "", M, yAddr + 30)
       .text(addr.phone || "", M, yAddr + 42);

    // Right — Ship To
    const rx = W / 2 + 10;
    doc.font("Helvetica-Bold").fontSize(8).fillColor(C.brandMid).text("SHIP TO", rx, yAddr);
    doc.moveTo(rx, yAddr + 12).lineTo(rx + 48, yAddr + 12).stroke(C.brandMid);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(C.textDark).text(addr.fullName || "", rx, yAddr + 16);
    doc.font("Helvetica").fontSize(9).fillColor(C.textMid)
       .text(`${addr.address || ""}, ${addr.city || ""}`, rx, yAddr + 30)
       .text(`${addr.postalCode || ""}, ${addr.country || ""}`, rx, yAddr + 42);

    // ── TABLE HEADER ─────────────────────────────────────────
    const yTH = yAddr + 80;
    filledRect(doc, M, yTH, W - 2 * M, 28, C.brandDark);

    const cols = {
      num:   M + 8,
      name:  M + 30,
      qty:   W - 185,
      price: W - 130,
      total: W - 55,
    };

    doc.font("Helvetica-Bold").fontSize(8).fillColor(C.white);
    doc.text("#",          cols.num,   yTH + 10, { lineBreak: false });
    doc.text("Product",    cols.name,  yTH + 10, { lineBreak: false });
    doc.text("Qty",        cols.qty,   yTH + 10, { lineBreak: false, align: "center", width: 35 });
    doc.text("Unit Price", cols.price - 35, yTH + 10, { lineBreak: false, align: "right", width: 70 });
    doc.text("Total",      cols.total - 40, yTH + 10, { lineBreak: false, align: "right", width: 70 });

    // ── TABLE ROWS ───────────────────────────────────────────
    let yRow = yTH + 28;
    (order.orderItems || []).forEach((item, i) => {
      const rowBg = i % 2 === 0 ? C.white : C.rowAlt;
      filledRect(doc, M, yRow, W - 2 * M, 26, rowBg);

      // divider
      doc.moveTo(M, yRow).lineTo(W - M, yRow).lineWidth(0.4).stroke(C.divider);

      const qty   = item.quantity || 1;
      const price = parseFloat(item.price || 0);
      const total = qty * price;

      doc.font("Helvetica").fontSize(8.5).fillColor(C.textMid)
         .text(String(i + 1), cols.num, yRow + 9, { lineBreak: false });

      doc.fillColor(C.textDark)
         .text(truncate(item.name || ""), cols.name, yRow + 9, { lineBreak: false });

      doc.fillColor(C.textMid)
         .text(String(qty), cols.qty, yRow + 9, { lineBreak: false, align: "center", width: 35 })
         .text(currency(price), cols.price - 35, yRow + 9, { lineBreak: false, align: "right", width: 70 });

      doc.font("Helvetica-Bold").fillColor(C.textDark)
         .text(currency(total), cols.total - 40, yRow + 9, { lineBreak: false, align: "right", width: 70 });

      yRow += 26;
    });

    // bottom border
    doc.moveTo(M, yRow).lineTo(W - M, yRow).lineWidth(0.4).stroke(C.divider);

    // ── TOTALS BOX ───────────────────────────────────────────
    const boxX = W - M - 200;
    const boxW = 200;
    let yT = yRow + 15;

    filledRect(doc, boxX, yT, boxW, 80, C.rowAlt);

    const drawTotalRow = (label, value, yOff, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9)
         .fillColor(bold ? C.textDark : C.textMid)
         .text(label, boxX + 10, yT + yOff, { lineBreak: false });
      doc.font("Helvetica").fontSize(9).fillColor(C.textDark)
         .text(value, boxX, yT + yOff, { lineBreak: false, align: "right", width: boxW - 10 });
    };

    drawTotalRow("Subtotal",   currency(order.itemsPrice),    8);
    doc.moveTo(boxX + 10, yT + 22).lineTo(boxX + boxW - 10, yT + 22).lineWidth(0.4).stroke(C.divider);
    drawTotalRow("Tax (GST)",  currency(order.taxPrice),       28);
    doc.moveTo(boxX + 10, yT + 42).lineTo(boxX + boxW - 10, yT + 42).lineWidth(0.4).stroke(C.divider);
    drawTotalRow("Shipping",   currency(order.shippingPrice),  48);
    doc.moveTo(boxX + 10, yT + 62).lineTo(boxX + boxW - 10, yT + 62).lineWidth(0.4).stroke(C.divider);

    // Grand total highlight
    filledRect(doc, boxX, yT + 65, boxW, 26, C.brandDark);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(C.white)
       .text("Grand Total", boxX + 10, yT + 72, { lineBreak: false })
       .text(currency(order.totalPrice), boxX, yT + 72, { lineBreak: false, align: "right", width: boxW - 10 });

    // ── NOTES ────────────────────────────────────────────────
    const yNotes = yT + 20;
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(C.textDark).text("Notes & Terms", M, yNotes);
    doc.font("Helvetica").fontSize(8).fillColor(C.textMid)
       .text("• All prices are inclusive of applicable GST.", M, yNotes + 14)
       .text("• Items are non-refundable unless found defective upon delivery.", M, yNotes + 25)
       .text("• For queries, reach out to support@shopme.in within 7 days of delivery.", M, yNotes + 36);

    // ── FOOTER ───────────────────────────────────────────────
    filledRect(doc, 0, H - 44, W, 44, C.brandDark);
    doc.font("Helvetica").fontSize(8).fillColor(C.textLight)
       .text("Thank you for shopping with ShopMe! We appreciate your trust.", 0, H - 31, { align: "center", width: W });
    doc.font("Helvetica").fontSize(7).fillColor("#64748B")
       .text("This is a computer-generated invoice and does not require a signature.", 0, H - 18, { align: "center", width: W });

    doc.end();
    stream.on("finish", () => resolve(filePath));
    stream.on("error", reject);
  });

export default generateInvoice;