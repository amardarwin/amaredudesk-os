import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type PaperSize = 'a4' | 'a3' | 'legal';
export type PageOrientation = 'landscape' | 'portrait';
export type PrintColorMode = 'color' | 'bw';

export interface GridCellMeta {
  text: string;
  kind: 'regular' | 'adjusted' | 'interchange' | 'dual' | 'mindfulness' | 'leave' | 'duty' | 'zero' | 'empty';
  strikethrough?: boolean;
}

export interface AdjustmentGridPdfPayload {
  schoolTitle: string;
  dayLabel: string;
  dateLabel: string;
  headers: string[];
  rows: {
    teacherLabel: string;
    cells: GridCellMeta[];
  }[];
  footerLines: string[];
  paperSize: PaperSize;
  orientation: PageOrientation;
  colorMode: PrintColorMode;
}

export interface AdjustmentSlipsPdfPayload {
  schoolTitle: string;
  dayLabel: string;
  dateLabel: string;
  headers: string[];
  rows: string[][];
  footerLines: string[];
  paperSize: PaperSize;
  orientation: PageOrientation;
  colorMode: PrintColorMode;
}

const PAPER_DIMS_MM: Record<PaperSize, { w: number; h: number }> = {
  a4: { w: 210, h: 297 },
  a3: { w: 297, h: 420 },
  legal: { w: 215.9, h: 355.6 },
};

function getPageDims(paperSize: PaperSize, orientation: PageOrientation) {
  const base = PAPER_DIMS_MM[paperSize] || PAPER_DIMS_MM.a4;
  return orientation === 'landscape'
    ? { width: base.h, height: base.w }
    : { width: base.w, height: base.h };
}

function getPaperScaleBoost(paperSize: PaperSize): number {
  if (paperSize === 'a3') return 1.32;
  if (paperSize === 'legal') return 1.08;
  return 1.0;
}

/**
 * Generates a 1-Page Auto-Fitted Vector PDF for the Daily Adjustment Grid.
 * Works natively on iPhone Safari/PWA, Android, Mac, and Windows without popup windows.
 * Automatically stretches row heights & scales typography to fill 100% of A4 / A3 / Legal with ZERO bottom gap.
 */
export function exportAdjustmentGridPdf(payload: AdjustmentGridPdfPayload) {
  const { paperSize, orientation, colorMode, headers, rows, footerLines } = payload;
  const dims = getPageDims(paperSize, orientation);
  const boost = getPaperScaleBoost(paperSize);
  const isBW = colorMode === 'bw';

  const doc = new jsPDF({
    orientation: orientation === 'landscape' ? 'l' : 'p',
    unit: 'mm',
    format: [dims.width, dims.height],
    compress: true,
  });

  const marginX = 7 * boost;
  const marginTop = 7 * boost;
  const marginBottom = 7 * boost;

  // ── Header Band ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13 * boost);
  doc.setTextColor(isBW ? 0 : 27, isBW ? 0 : 54, isBW ? 0 : 93);
  doc.text(payload.schoolTitle.toUpperCase(), marginX, marginTop + 4 * boost);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5 * boost);
  doc.setTextColor(isBW ? 30 : 71, isBW ? 30 : 85, isBW ? 30 : 105);
  doc.text(
    `DAILY ADJUSTMENT TIMETABLE  •  ${payload.dayLabel}  •  ${payload.dateLabel}`,
    marginX,
    marginTop + 9 * boost
  );

  // Legend on right side of header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7 * boost);
  doc.text(
    isBW
      ? 'B&W PRINT MODE:  [ADJ] Adjusted  |  [INT] Interchange  |  [DUAL] Dual-Class  |  Struck = Leave/Duty'
      : 'LEGEND:  Green = Adjusted  |  Yellow = Interchange  |  Orange = Dual-Class  |  Struck = Leave/Duty',
    dims.width - marginX,
    marginTop + 9 * boost,
    { align: 'right' }
  );

  doc.setDrawColor(isBW ? 0 : 27, isBW ? 0 : 54, isBW ? 0 : 93);
  doc.setLineWidth(0.5);
  doc.line(marginX, marginTop + 11.5 * boost, dims.width - marginX, marginTop + 11.5 * boost);

  const tableStartY = marginTop + 14 * boost;
  const footerHeight = Math.max(20, (footerLines.length * 4.8 + 14) * boost);
  const availableTableH = Math.max(60, dims.height - tableStartY - footerHeight - marginBottom);

  // Dynamic row height so the table fills 100% of the page height with zero wasted bottom space
  const totalRowSlots = Math.max(1, rows.length + 1);
  const dynamicRowH = Math.min(26 * boost, Math.max(7.2 * boost, availableTableH / totalRowSlots));
  const baseFontSize = Math.min(10.5 * boost, Math.max(6.8, dynamicRowH * 0.62));

  const bodyData = rows.map(r => [r.teacherLabel, ...r.cells.map(c => c.text)]);

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX, bottom: footerHeight + marginBottom },
    head: [headers],
    body: bodyData,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: baseFontSize,
      cellPadding: { top: 1.4 * boost, bottom: 1.4 * boost, left: 1.5 * boost, right: 1.5 * boost },
      minCellHeight: dynamicRowH,
      valign: 'middle',
      halign: 'center',
      lineColor: isBW ? [0, 0, 0] : [148, 163, 184],
      lineWidth: isBW ? 0.3 : 0.25,
      textColor: [15, 23, 42],
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: isBW ? [226, 232, 240] : [27, 54, 93],
      textColor: isBW ? [0, 0, 0] : [255, 255, 255],
      fontStyle: 'bold',
      fontSize: baseFontSize * 1.02,
      minCellHeight: Math.min(12 * boost, dynamicRowH),
      lineColor: isBW ? [0, 0, 0] : [27, 54, 93],
      lineWidth: 0.35,
    },
    columnStyles: {
      0: {
        halign: 'left',
        fontStyle: 'bold',
        cellWidth: Math.min(48 * boost, dims.width * 0.19),
        fillColor: isBW ? [255, 255, 255] : [248, 250, 252],
      },
    },
    didParseCell: (hookData) => {
      if (hookData.section !== 'body' || hookData.column.index === 0) return;
      const meta = rows[hookData.row.index]?.cells[hookData.column.index - 1];
      if (!meta) return;

      if (meta.kind === 'adjusted') {
        hookData.cell.styles.fillColor = isBW ? [255, 255, 255] : [220, 252, 231];
        hookData.cell.styles.textColor = isBW ? [0, 0, 0] : [20, 83, 45];
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.lineColor = isBW ? [0, 0, 0] : [22, 163, 74];
        hookData.cell.styles.lineWidth = 0.5;
      } else if (meta.kind === 'interchange') {
        hookData.cell.styles.fillColor = isBW ? [248, 250, 252] : [254, 249, 195];
        hookData.cell.styles.textColor = isBW ? [0, 0, 0] : [113, 63, 18];
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.lineColor = isBW ? [0, 0, 0] : [202, 138, 4];
        hookData.cell.styles.lineWidth = 0.5;
      } else if (meta.kind === 'dual') {
        hookData.cell.styles.fillColor = isBW ? [255, 255, 255] : [255, 237, 213];
        hookData.cell.styles.textColor = isBW ? [0, 0, 0] : [124, 45, 18];
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.lineColor = isBW ? [0, 0, 0] : [234, 88, 12];
        hookData.cell.styles.lineWidth = 0.55;
        // Clear autoTable default text so we draw top class + exact center divider + bottom class cleanly inside this cell
        hookData.cell.text = [];
      } else if (meta.kind === 'mindfulness') {
        hookData.cell.styles.fillColor = isBW ? [248, 250, 252] : [240, 253, 244];
        hookData.cell.styles.textColor = isBW ? [0, 0, 0] : [22, 101, 52];
        hookData.cell.styles.fontStyle = 'bold';
      } else if (meta.kind === 'zero') {
        hookData.cell.styles.fillColor = isBW ? [255, 255, 255] : [224, 242, 254];
        hookData.cell.styles.textColor = isBW ? [0, 0, 0] : [12, 74, 110];
        hookData.cell.styles.fontStyle = 'bold';
      } else if (meta.kind === 'leave') {
        hookData.cell.styles.fillColor = isBW ? [245, 245, 245] : [254, 242, 242];
        hookData.cell.styles.textColor = isBW ? [90, 90, 90] : [153, 27, 27];
      } else if (meta.kind === 'duty') {
        hookData.cell.styles.fillColor = isBW ? [238, 238, 238] : [237, 233, 254];
        hookData.cell.styles.textColor = isBW ? [80, 80, 80] : [91, 33, 182];
      }
    },
    didDrawCell: (hookData) => {
      if (hookData.section !== 'body' || hookData.column.index === 0) return;
      const meta = rows[hookData.row.index]?.cells[hookData.column.index - 1];
      if (!meta) return;
      const { x, y, width, height } = hookData.cell;

      // 1. Exact Dual-Class Split Rendering (Top Class | Exact Midpoint Divider | Bottom Class)
      if (meta.kind === 'dual') {
        const parts = meta.text.split('\n').filter(Boolean);
        const topText = parts[0] || '';
        const bottomText = parts.slice(1).join(' / ') || '';
        const dualFontSize = Math.max(5.8, baseFontSize * 0.84);
        const midY = y + height * 0.5;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(dualFontSize);
        doc.setTextColor(isBW ? 0 : 124, isBW ? 0 : 45, isBW ? 0 : 18);

        // Top class centered in upper half
        doc.text(topText, x + width / 2, y + height * 0.30, { align: 'center', baseline: 'middle', maxWidth: width - 2.5 });

        // Crisp divider strictly inside this cell at exact vertical center
        doc.setDrawColor(isBW ? 0 : 234, isBW ? 0 : 88, isBW ? 0 : 12);
        doc.setLineWidth(0.35);
        doc.line(x + 1.8, midY, x + width - 1.8, midY);

        // Bottom class centered in lower half
        if (bottomText) {
          doc.text(bottomText, x + width / 2, y + height * 0.74, { align: 'center', baseline: 'middle', maxWidth: width - 2.5 });
        }

        // Restore default line style so it never bleeds into other cells
        doc.setDrawColor(isBW ? 0 : 148, isBW ? 0 : 163, isBW ? 0 : 184);
        doc.setLineWidth(0.25);
        return;
      }

      // 2. Crisp strikethrough strictly across line 1 of absent/duty teacher's regular period
      if (meta.strikethrough && meta.text && meta.text !== '—') {
        const hasTwoLines = meta.text.includes('\n');
        const strikeY = hasTwoLines ? (y + height * 0.35) : (y + height * 0.50);
        doc.setDrawColor(isBW ? 0 : 153, isBW ? 0 : 27, isBW ? 0 : 27);
        doc.setLineWidth(0.3);
        doc.line(x + 2, strikeY, x + width - 2, strikeY);
        doc.setDrawColor(isBW ? 0 : 148, isBW ? 0 : 163, isBW ? 0 : 184);
        doc.setLineWidth(0.25);
      }
    },
  });

  // ── Footer (Leave / Duty / Break Duties + Signatures pinned neatly at bottom) ──
  const sigY = dims.height - marginBottom - 2;
  const footerBoxY = sigY - Math.max(12, footerLines.length * 4.4 * boost + 4);

  if (footerLines.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8 * boost);
    doc.setTextColor(15, 23, 42);
    footerLines.forEach((line, idx) => {
      doc.text(line, marginX, footerBoxY + idx * 4.4 * boost, { maxWidth: dims.width - marginX * 2 });
    });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5 * boost);
  doc.setTextColor(isBW ? 0 : 27, isBW ? 0 : 54, isBW ? 0 : 93);
  doc.text(`Date: ${payload.dateLabel} (${payload.dayLabel})`, marginX, sigY);
  doc.text('Timetable Incharge: _____________________', dims.width * 0.5, sigY, { align: 'center' });
  doc.text('Headmaster / Principal: _____________________', dims.width - marginX, sigY, { align: 'right' });

  const safeDate = payload.dateLabel.replace(/[^0-9A-Za-z-]/g, '-');
  doc.save(`Adjustment_Grid_${payload.dayLabel}_${safeDate}_${paperSize.toUpperCase()}_${orientation}.pdf`);
}

/**
 * Generates a 1-Page Auto-Fitted Vector PDF for Adjustment Duty Slips.
 */
export function exportAdjustmentSlipsPdf(payload: AdjustmentSlipsPdfPayload) {
  const { paperSize, orientation, colorMode, headers, rows, footerLines } = payload;
  const dims = getPageDims(paperSize, orientation);
  const boost = getPaperScaleBoost(paperSize);
  const isBW = colorMode === 'bw';

  const doc = new jsPDF({
    orientation: orientation === 'landscape' ? 'l' : 'p',
    unit: 'mm',
    format: [dims.width, dims.height],
    compress: true,
  });

  const marginX = 9 * boost;
  const marginTop = 9 * boost;
  const marginBottom = 9 * boost;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14 * boost);
  doc.setTextColor(isBW ? 0 : 27, isBW ? 0 : 54, isBW ? 0 : 93);
  doc.text(`${payload.schoolTitle.toUpperCase()} — ADJUSTMENT DUTY SLIPS`, dims.width / 2, marginTop + 4 * boost, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9 * boost);
  doc.setTextColor(51, 65, 85);
  doc.text(`Day: ${payload.dayLabel}   |   Date: ${payload.dateLabel}`, dims.width / 2, marginTop + 9.5 * boost, { align: 'center' });

  const startY = marginTop + 14 * boost;
  const footerH = 22 * boost;
  const availH = Math.max(60, dims.height - startY - footerH - marginBottom);
  const rowH = Math.min(18 * boost, Math.max(8 * boost, availH / Math.max(1, rows.length + 1)));

  autoTable(doc, {
    startY,
    margin: { left: marginX, right: marginX, bottom: footerH + marginBottom },
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9 * boost,
      minCellHeight: rowH,
      valign: 'middle',
      halign: 'center',
      lineColor: isBW ? [0, 0, 0] : [148, 163, 184],
      lineWidth: 0.3,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: isBW ? [226, 232, 240] : [27, 54, 93],
      textColor: isBW ? [0, 0, 0] : [255, 255, 255],
      fontStyle: 'bold',
    },
  });

  const sigY = dims.height - marginBottom - 2;
  if (footerLines.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8 * boost);
    footerLines.forEach((line, idx) => {
      doc.text(line, marginX, sigY - 12 * boost + idx * 4.5 * boost, { maxWidth: dims.width - marginX * 2 });
    });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9 * boost);
  doc.setTextColor(isBW ? 0 : 27, isBW ? 0 : 54, isBW ? 0 : 93);
  doc.text('Incharge Signature: ___________________', marginX, sigY);
  doc.text('HM / Principal Signature: ___________________', dims.width - marginX, sigY, { align: 'right' });

  const safeDate = payload.dateLabel.replace(/[^0-9A-Za-z-]/g, '-');
  doc.save(`Adjustment_Slips_${payload.dayLabel}_${safeDate}_${paperSize.toUpperCase()}_${orientation}.pdf`);
}

export interface SingleSheetTablePage {
  title: string;
  subtitle: string;
  badgeText?: string;
  headers: string[];
  rows: string[][];
  footerLeft: string;
  footerCenter?: string;
  footerRight: string;
}

export interface MultiPageFullFitPdfPayload {
  pages: SingleSheetTablePage[];
  paperSize: PaperSize;
  orientation: PageOrientation;
  colorMode: PrintColorMode;
  filename: string;
}

/**
 * Generates a Crisp Full-Page-Fit Vector PDF (1 Class per Page or 1 Teacher Slip per Page).
 * Automatically stretches the 6-day table (MON-SAT) to fill 100% of the chosen paper
 * (A4 / A3 / Legal, Landscape / Portrait) with large readable text and ZERO wasted bottom space.
 * Works natively on iPhone, Android, Mac & Windows.
 */
export function exportFullPageSheetsPdf(payload: MultiPageFullFitPdfPayload) {
  const { pages, paperSize, orientation, colorMode, filename } = payload;
  if (!pages.length) return;

  const dims = getPageDims(paperSize, orientation);
  const boost = getPaperScaleBoost(paperSize);
  const isBW = colorMode === 'bw';

  const doc = new jsPDF({
    orientation: orientation === 'landscape' ? 'l' : 'p',
    unit: 'mm',
    format: [dims.width, dims.height],
    compress: true,
  });

  const marginX = 9 * boost;
  const marginTop = 9 * boost;
  const marginBottom = 9 * boost;

  pages.forEach((page, pageIdx) => {
    if (pageIdx > 0) {
      doc.addPage([dims.width, dims.height], orientation === 'landscape' ? 'l' : 'p');
    }

    // Outer professional frame border
    doc.setDrawColor(isBW ? 0 : 27, isBW ? 0 : 54, isBW ? 0 : 93);
    doc.setLineWidth(0.6);
    doc.rect(marginX - 2, marginTop - 2, dims.width - (marginX - 2) * 2, dims.height - (marginTop - 2) * 2);

    // Header banner
    const headerH = 19 * boost;
    if (!isBW) {
      doc.setFillColor(27, 54, 93);
      doc.rect(marginX, marginTop, dims.width - marginX * 2, headerH, 'F');
    } else {
      doc.setFillColor(241, 245, 249);
      doc.rect(marginX, marginTop, dims.width - marginX * 2, headerH, 'FD');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15 * boost);
    doc.setTextColor(isBW ? 0 : 255, isBW ? 0 : 255, isBW ? 0 : 255);
    doc.text(page.title.toUpperCase(), marginX + 4 * boost, marginTop + 8 * boost);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5 * boost);
    doc.setTextColor(isBW ? 30 : 226, isBW ? 30 : 232, isBW ? 30 : 240);
    doc.text(page.subtitle, marginX + 4 * boost, marginTop + 14.5 * boost);

    if (page.badgeText) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10 * boost);
      doc.setTextColor(isBW ? 0 : 255, isBW ? 0 : 255, isBW ? 0 : 255);
      doc.text(page.badgeText, dims.width - marginX - 4 * boost, marginTop + 11 * boost, { align: 'right' });
    }

    const tableStartY = marginTop + headerH + 5 * boost;
    const footerReserve = 18 * boost;
    const availableTableH = Math.max(80, dims.height - tableStartY - footerReserve - marginBottom);

    // Full-page row height stretch for 6 days + 1 header row
    const headerRowH = 12 * boost;
    const bodyRowCount = Math.max(1, page.rows.length);
    const bodyRowH = Math.max(14 * boost, (availableTableH - headerRowH) / bodyRowCount);
    const cellFontSize = Math.min(12.5 * boost, Math.max(8.5 * boost, bodyRowH * 0.44));

    autoTable(doc, {
      startY: tableStartY,
      margin: { left: marginX, right: marginX, bottom: footerReserve + marginBottom },
      head: [page.headers],
      body: page.rows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: cellFontSize,
        cellPadding: { top: 2.2 * boost, bottom: 2.2 * boost, left: 2 * boost, right: 2 * boost },
        minCellHeight: bodyRowH,
        valign: 'middle',
        halign: 'center',
        lineColor: isBW ? [0, 0, 0] : [100, 116, 139],
        lineWidth: 0.35,
        textColor: [15, 23, 42],
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: isBW ? [226, 232, 240] : [30, 58, 138],
        textColor: isBW ? [0, 0, 0] : [255, 255, 255],
        fontStyle: 'bold',
        fontSize: Math.min(11.5 * boost, cellFontSize * 1.02),
        minCellHeight: headerRowH,
        lineColor: isBW ? [0, 0, 0] : [30, 58, 138],
        lineWidth: 0.4,
      },
      columnStyles: {
        0: {
          halign: 'center',
          fontStyle: 'bold',
          cellWidth: Math.min(28 * boost, dims.width * 0.12),
          fillColor: isBW ? [248, 250, 252] : [241, 245, 249],
        },
      },
      alternateRowStyles: {
        fillColor: isBW ? [255, 255, 255] : [248, 250, 252],
      },
    });

    // Signatures pinned cleanly at the bottom of the page
    const sigY = dims.height - marginBottom - 3 * boost;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5 * boost);
    doc.setTextColor(isBW ? 0 : 27, isBW ? 0 : 54, isBW ? 0 : 93);
    doc.text(page.footerLeft, marginX + 2, sigY);
    if (page.footerCenter) {
      doc.text(page.footerCenter, dims.width / 2, sigY, { align: 'center' });
    }
    doc.text(page.footerRight, dims.width - marginX - 2, sigY, { align: 'right' });
  });

  doc.save(filename);
}
