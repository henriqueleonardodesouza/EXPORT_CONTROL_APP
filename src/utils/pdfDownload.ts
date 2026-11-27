import { ProformaFile } from '../types/exportProcess';
import { resolveProformaDataUrl } from '../data/storage/FileBlobStore';

export function downloadProformaPdf(fileName: string, dataUrl: string): void {
  if (!dataUrl) return;

  try {
    let href = dataUrl;
    let shouldRevoke = false;

    if (dataUrl.startsWith('data:')) {
      const parts = dataUrl.split(',');
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';
      const bstr = atob(parts[1] || '');
      const u8arr = new Uint8Array(bstr.length);
      for (let i = 0; i < bstr.length; i++) {
        u8arr[i] = bstr.charCodeAt(i);
      }
      const blob = new Blob([u8arr], { type: mime });
      href = URL.createObjectURL(blob);
      shouldRevoke = true;
    }

    const link = document.createElement('a');
    link.href = href;
    link.download = fileName || 'proforma.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (shouldRevoke) {
      setTimeout(() => URL.revokeObjectURL(href), 1500);
    }
  } catch (err) {
    console.error('Erro ao baixar PDF:', err);
  }
}

export async function downloadProformaRecord(
  proforma: ProformaFile,
  processId?: string
): Promise<boolean> {
  const dataUrl = await resolveProformaDataUrl(proforma, processId);
  if (!dataUrl) return false;
  downloadProformaPdf(proforma.name, dataUrl);
  return true;
}
