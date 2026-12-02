import * as XLSX from 'xlsx';

export interface ExcelReportPayload {
  sheetName: string;
  reportTitle: string;
  generatedAt: string;
  referenceDate: string;
  headers: string[];
  rows: (string | number)[][];
}

/**
 * Generates a genuine Office Open XML (.xlsx) binary buffer (Uint8Array)
 * that opens natively in Microsoft Excel, Google Sheets, and LibreOffice without format warnings.
 */
export function buildXlsxWorkbookBuffer(payload: ExcelReportPayload): Uint8Array {
  const aoa: (string | number)[][] = [
    [payload.reportTitle],
    [
      `Thời điểm kết xuất: ${payload.generatedAt}`,
      `Ngày tham chiếu: ${payload.referenceDate}`,
      'Loại báo cáo: Trạng thái hiện hành (Current-State Live Report)',
    ],
    [], // Blank separator row
    payload.headers,
    ...payload.rows,
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);

  // Auto-calculate comfortable column widths
  worksheet['!cols'] = payload.headers.map((header, colIdx) => {
    let maxLen = String(header).length;
    for (const row of payload.rows) {
      const cellVal = row[colIdx] !== undefined ? String(row[colIdx]) : '';
      if (cellVal.length > maxLen) {
        maxLen = cellVal.length;
      }
    }
    return { wch: Math.min(48, Math.max(12, maxLen + 4)) };
  });

  const workbook = XLSX.utils.book_new();
  const safeSheetName = payload.sheetName.slice(0, 31) || 'BaoCao';
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);

  const arrayBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array',
  }) as ArrayBuffer;

  return new Uint8Array(arrayBuffer);
}

export function downloadGenuineXlsx(
  filename: string,
  payload: ExcelReportPayload
): void {
  const bytes = buildXlsxWorkbookBuffer(payload);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
