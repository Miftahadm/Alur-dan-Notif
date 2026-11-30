import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  ExecutionLog,
  VersionChangelogEntry,
  WhiteLabelConfig,
  WorkflowDefinition,
} from './types';

export interface ExportBundle {
  workflows: WorkflowDefinition[];
  logs: ExecutionLog[];
  changelog: VersionChangelogEntry[];
  brand: WhiteLabelConfig;
}

export function generateOfficialPdfBlob(bundle: ExportBundle): { blob: Blob; filename: string } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const nowStr = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  // Clean header bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');

  if (bundle.brand.logoDataUrl && bundle.brand.logoDataUrl.startsWith('data:image/')) {
    try {
      doc.addImage(bundle.brand.logoDataUrl, 'PNG', 14, 6, 18, 18);
    } catch {
      // Ignore malformed custom logo
    }
  }

  const textOffsetX = bundle.brand.logoDataUrl ? 36 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`${bundle.brand.appName} — Laporan Operasional Resmi`, textOffsetX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${bundle.brand.companyName} · Dicetak: ${nowStr}`, textOffsetX, 22);

  // Summary metrics row
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Ringkasan Alur Kerja Otomatis', 14, 40);

  const wfRows = bundle.workflows.map((wf) => [
    wf.name,
    wf.triggerType.toUpperCase(),
    wf.actionType,
    wf.enabled ? 'Aktif' : 'Nonaktif',
    String(wf.runCount),
    wf.lastStatus.toUpperCase(),
  ]);

  autoTable(doc, {
    startY: 44,
    head: [['Nama Alur', 'Pemicu', 'Aksi', 'Status', 'Total Jalan', 'Kondisi']],
    body: wfRows.length > 0 ? wfRows : [['Belum ada alur kerja', '-', '-', '-', '0', '-']],
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const afterFirstTableY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 95;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Log Eksekusi Terbaru', 14, afterFirstTableY + 12);

  const logRows = bundle.logs.slice(0, 40).map((log) => [
    new Date(log.executedAt).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' }),
    log.workflowName,
    log.triggerSource,
    log.status,
    `${log.durationMs} ms`,
    log.payloadSummary.slice(0, 48),
  ]);

  autoTable(doc, {
    startY: afterFirstTableY + 16,
    head: [['Waktu', 'Alur Kerja', 'Sumber', 'Status', 'Durasi', 'Ringkasan Payload']],
    body: logRows.length > 0 ? logRows : [['-', 'Belum ada log eksekusi', '-', '-', '-', '-']],
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Dokumen Resmi ${bundle.brand.companyName} · ${bundle.brand.supportContact || 'Arsip Operasional'} · Halaman ${i} / ${pageCount}`,
      14,
      289
    );
  }

  const filename = `laporan-alur-notif-${new Date().toISOString().slice(0, 10)}.pdf`;
  const blob = doc.output('blob');
  return { blob, filename };
}

export function generateOfficialExcelBlob(bundle: ExportBundle): { blob: Blob; filename: string } {
  const wb = XLSX.utils.book_new();

  const wfSheetData = bundle.workflows.map((wf) => ({
    ID: wf.id,
    Nama_Alur: wf.name,
    Deskripsi: wf.description,
    Aktif: wf.enabled ? 'Ya' : 'Tidak',
    Tipe_Pemicu: wf.triggerType,
    Tipe_Aksi: wf.actionType,
    Jumlah_Eksekusi: wf.runCount,
    Status_Terakhir: wf.lastStatus,
    Terakhir_Diubah: wf.updatedAt,
    Revisi: wf.revision,
  }));

  const logSheetData = bundle.logs.map((log) => ({
    ID_Log: log.id,
    Alur_Kerja: log.workflowName,
    Sumber_Pemicu: log.triggerSource,
    Status: log.status,
    Durasi_ms: log.durationMs,
    Ringkasan: log.payloadSummary,
    Error: log.errorMessage || '',
    Waktu_Eksekusi: log.executedAt,
    Tersinkron_Drive: log.syncedToDrive ? 'Ya' : 'Lokal',
  }));

  const changelogData = bundle.changelog.map((c) => ({
    Versi: c.version,
    Penulis: c.author,
    Ringkasan_Perubahan: c.summary,
    Tanggal: c.createdAt,
  }));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wfSheetData), 'Alur_Kerja');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(logSheetData), 'Log_Eksekusi');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(changelogData), 'Log_Versi');

  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = `rekap-alur-notif-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return { blob, filename };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
