import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { IkmSummary, SchoolSignatories, SurveyQuestion, SurveyResponse } from '../types/survey';

interface PdfReportInput {
  summary: IkmSummary;
  responses: SurveyResponse[];
  questions: SurveyQuestion[];
  schoolLogo: string;
  kopSuratData?: string;
  kopSuratRatio?: number;
  signatories?: SchoolSignatories;
  chartCanvas?: HTMLCanvasElement | null;
}

export interface GeneratedPdfResult {
  filename: string;
  blobUrl: string;
  download: () => void;
}

function getImageFormat(dataUrl: string): 'PNG' | 'JPEG' | null {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) return 'JPEG';
  return null;
}

export function generateSkmPdfReport({
  summary,
  responses,
  questions,
  schoolLogo,
  kopSuratData,
  kopSuratRatio,
  signatories,
  chartCanvas,
}: PdfReportInput): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginTop = 10; // 1 cm
  const marginBottom = 10; // 1 cm
  const marginLeft = 10; // 1 cm
  const marginRight = 10; // 1 cm
  const tableMargin = {
    top: marginTop,
    bottom: marginBottom,
    left: marginLeft,
    right: marginRight,
  };
  const contentWidth = pageWidth - marginLeft - marginRight;
  let cursorY = marginTop;

  const kopFormat = kopSuratData ? getImageFormat(kopSuratData) : null;

  if (kopSuratData && kopFormat) {
    // Render uploaded Kop Surat full width preserving aspect ratio
    const ratio = kopSuratRatio && kopSuratRatio > 0 ? kopSuratRatio : 4;
    const rawHeight = contentWidth / ratio;
    const renderHeight = Math.min(48, Math.max(18, rawHeight));
    const renderWidth = Math.min(contentWidth, renderHeight * ratio);
    const offsetX = marginLeft + (contentWidth - renderWidth) / 2;

    try {
      doc.addImage(kopSuratData, kopFormat, offsetX, cursorY, renderWidth, renderHeight);
      cursorY += renderHeight + 4;
    } catch {
      // Fallback spacing if image embed fails
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(23, 37, 84);
    doc.text('LAPORAN SURVEI KEPUASAN MASYARAKAT (SKM)', pageWidth / 2, cursorY + 2, {
      align: 'center',
    });
    cursorY += 8;
  } else {
    // Default Kop Resmi Laporan
    const logoFormat = getImageFormat(schoolLogo);
    if (logoFormat) {
      try {
        doc.addImage(schoolLogo, logoFormat, marginLeft, cursorY, 16, 16);
      } catch {
        // Ignore if custom logo image cannot be embedded
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('LAPORAN RESMI EVALUASI PENDIDIKAN', pageWidth / 2, cursorY + 4, { align: 'center' });

    doc.setFontSize(13);
    doc.setTextColor(23, 37, 84);
    doc.text('LAPORAN SURVEI KEPUASAN MASYARAKAT (SKM)', pageWidth / 2, cursorY + 10, {
      align: 'center',
    });

    doc.setFontSize(11);
    doc.setTextColor(217, 119, 6);
    doc.text('SDN BENDUNGANJATI', pageWidth / 2, cursorY + 15.5, { align: 'center' });

    cursorY += 19;
    doc.setDrawColor(30, 58, 138);
    doc.setLineWidth(0.7);
    doc.line(marginLeft, cursorY, pageWidth - marginRight, cursorY);
    cursorY += 6;
  }

  // A. Identitas Sekolah & Ringkasan Hasil
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 37, 84);
  doc.text('A. IDENTITAS SEKOLAH & RINGKASAN CAPAIAN IKM', marginLeft, cursorY);
  cursorY += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(
    'Nama Sekolah: SDN Bendunganjati  |  Metode: IKM = (Total Skor / Skor Maksimal) x 100',
    marginLeft,
    cursorY
  );
  cursorY += 4.5;
  doc.text(
    'Kategori: 88,31-100 = Sangat Baik | 76,61-88,30 = Baik | 65,00-76,60 = Kurang Baik | <65,00 = Tidak Baik',
    marginLeft,
    cursorY
  );
  cursorY += 5;

  autoTable(doc, {
    startY: cursorY,
    margin: tableMargin,
    head: [['Total Responden', 'Nilai IKM Sekolah', 'Kategori Mutu', 'Rata-rata Skor (1-4)']],
    body: [
      [
        String(summary.totalResponses),
        summary.overallIkm.toFixed(2),
        summary.overallGrade !== '-'
          ? `${summary.overallGrade} (${summary.overallCategory})`
          : summary.overallCategory,
        summary.overallAverage.toFixed(2),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8.5, halign: 'center' },
    bodyStyles: { fontSize: 9, fontStyle: 'bold', halign: 'center', textColor: [23, 37, 84] },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // B. Tabel Rincian 10 Indikator Pelayanan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 37, 84);
  doc.text('B. RINCIAN ANALISIS 10 INDIKATOR PELAYANAN', marginLeft, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: tableMargin,
    head: [['Kode', 'Indikator Pelayanan', 'Valid', 'Rata-rata', 'Nilai IKM', 'Kategori']],
    body: summary.indicators.map((ind) => [
      ind.code,
      ind.label,
      String(ind.validCount),
      ind.validCount > 0 ? ind.averageScore.toFixed(2) : '-',
      ind.validCount > 0 ? ind.ikmValue.toFixed(2) : '-',
      ind.category,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 14 },
      2: { halign: 'center', cellWidth: 14 },
      3: { halign: 'center', cellWidth: 18 },
      4: { halign: 'center', cellWidth: 20, fontStyle: 'bold' },
      5: { halign: 'center', cellWidth: 28 },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // Grafik Chart.js jika tersedia
  if (chartCanvas) {
    try {
      const chartImg = chartCanvas.toDataURL('image/png', 1.0);
      if (cursorY > pageHeight - marginBottom - 56) {
        doc.addPage();
        cursorY = marginTop;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(23, 37, 84);
      doc.text('C. GRAFIK NILAI IKM PER INDIKATOR (U1-U10)', marginLeft, cursorY);
      cursorY += 3;
      doc.addImage(chartImg, 'PNG', marginLeft, cursorY, contentWidth, 48);
      cursorY += 54;
    } catch {
      // Skip chart image if unavailable
    }
  }

  // D. Data Nama Responden
  if (cursorY > pageHeight - marginBottom - 35) {
    doc.addPage();
    cursorY = marginTop;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 37, 84);
  doc.text('D. DATA RESPONDEN SURVEI', marginLeft, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: tableMargin,
    head: [['No', 'Nama Responden', 'Status', 'Kelas', 'Penilaian Umum', 'Waktu']],
    body:
      responses.length > 0
        ? responses.map((r, idx) => [
            String(idx + 1),
            r.nama || 'Tanpa Nama',
            r.status || '-',
            r.kelas || '-',
            r.penilaian_umum || '-',
            r.waktu || '-',
          ])
        : [['-', 'Belum ada data responden', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // E. Rekap Pertanyaan Kuisioner Tambahan (jika ada)
  if (questions.length > 0) {
    if (cursorY > pageHeight - marginBottom - 35) {
      doc.addPage();
      cursorY = marginTop;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(23, 37, 84);
    doc.text('E. REKAP PERTANYAAN KUISIONER TAMBAHAN', marginLeft, cursorY);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      margin: tableMargin,
      head: [['No', 'Pertanyaan', 'Distribusi Jawaban Responden']],
      body: questions.map((q, idx) => {
        const counts = q.options.map((opt) => {
          const total = responses.filter((r) => r.customAnswers?.[q.id] === opt).length;
          return `${opt}: ${total}`;
        });
        return [String(idx + 1), q.question, counts.join(' | ')];
      }),
      theme: 'grid',
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
      },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  }

  // F. Ringkasan Kritik & Saran
  const saranList = responses.filter(
    (r) => r.saran_puas?.trim() || r.saran_perbaikan?.trim() || r.saran_harapan?.trim()
  );
  if (cursorY > pageHeight - marginBottom - 35) {
    doc.addPage();
    cursorY = marginTop;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(23, 37, 84);
  doc.text('F. RINGKASAN KRITIK, SARAN & HARAPAN MASYARAKAT', marginLeft, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: tableMargin,
    head: [['No', 'Responden', 'Masukan / Saran / Harapan']],
    body:
      saranList.length > 0
        ? saranList.slice(0, 25).map((r, i) => {
            const parts: string[] = [];
            if (r.saran_puas?.trim()) parts.push(`Puas: ${r.saran_puas.trim()}`);
            if (r.saran_perbaikan?.trim()) parts.push(`Perbaikan: ${r.saran_perbaikan.trim()}`);
            if (r.saran_harapan?.trim()) parts.push(`Harapan: ${r.saran_harapan.trim()}`);
            return [String(i + 1), `${r.nama} (${r.status})`, parts.join(' | ')];
          })
        : [['-', '-', 'Belum ada kritik dan saran tertulis.']],
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 45 },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;

  // Blok Tanda Tangan Resmi
  if (cursorY > pageHeight - marginBottom - 30) {
    doc.addPage();
    cursorY = marginTop + 4;
  }
  const leftColX = marginLeft + 36;
  const rightColX = pageWidth - marginRight - 36;
  const signDate =
    'Bendunganjati, ' +
    new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Mengetahui,', leftColX, cursorY, { align: 'center' });
  doc.text(signDate, rightColX, cursorY, { align: 'center' });

  cursorY += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.text('Ketua Komite Sekolah', leftColX, cursorY, { align: 'center' });
  doc.text('Kepala SDN Bendunganjati', rightColX, cursorY, { align: 'center' });

  cursorY += 18;
  const committeeText = signatories?.committeeName?.trim()
    ? signatories.committeeName.trim()
    : '( ........................................ )';
  const principalText = signatories?.principalName?.trim()
    ? signatories.principalName.trim()
    : '( ........................................ )';
  const principalNipText = signatories?.principalNip?.trim()
    ? `NIP. ${signatories.principalNip.trim()}`
    : '';

  doc.text(committeeText, leftColX, cursorY, { align: 'center' });
  doc.text(principalText, rightColX, cursorY, { align: 'center' });
  if (principalNipText) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(principalNipText, rightColX, cursorY + 4.2, { align: 'center' });
  }

  const filename = `Laporan_SKM_SDN_Bendunganjati_${new Date().toISOString().slice(0, 10)}.pdf`;
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  return {
    filename,
    blobUrl,
    download: () => doc.save(filename),
  };
}
