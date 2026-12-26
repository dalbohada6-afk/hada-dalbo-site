import { supabase, MEDIA_BUCKET } from '../lib/supabase';

/**
 * Reads an image file from the user's gallery/device and compresses it into a
 * lightweight JPEG Data URL so it stays crisp and fast.
 */
export function compressImageFile(
  file: File,
  maxDimension = 900,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Fadlan dooro fayl sawir ah (JPG, PNG, ama WEBP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Sawirka lama akhrin karin. Isku day mar kale.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Sawirka lama akhrin karin.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Qaabka sawirkan lama taageerayo.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Compresses a gallery image and uploads it to Supabase Storage when configured
 * and the bucket exists; otherwise falls back cleanly to the compressed data URL.
 */
export async function uploadGalleryImage(
  file: File,
  folder: 'products' | 'sellers',
  maxDimension = 900,
  quality = 0.8
): Promise<string> {
  const compressedDataUrl = await compressImageFile(file, maxDimension, quality);

  if (!supabase) return compressedDataUrl;

  try {
    const blob = dataUrlToBlob(compressedDataUrl);
    const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await supabase.storage
      .from(MEDIA_BUCKET)
      .upload(fileName, blob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: false,
      });

    if (error) return compressedDataUrl;

    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(fileName);
    return data?.publicUrl || compressedDataUrl;
  } catch {
    return compressedDataUrl;
  }
}
