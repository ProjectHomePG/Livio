import { supabase } from '../lib/supabase';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
const ALLOWED_FOLDERS = new Set(['listings', 'profiles']);

export const ALLOWED_IMAGE_ACCEPT = Object.keys(ALLOWED_MIME_TO_EXT).join(',');

function validateImageFile(file) {
  if (!file) throw new Error('No file provided.');

  const mime = String(file.type || '').toLowerCase();
  const ext = ALLOWED_MIME_TO_EXT[mime];
  if (!ext) {
    throw new Error('Only JPG, PNG, WEBP, and AVIF images are allowed.');
  }

  if (typeof file.size === 'number' && file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  return { mime, ext };
}

function sanitizeFolder(folder) {
  const clean = String(folder || 'listings').trim().toLowerCase();
  return ALLOWED_FOLDERS.has(clean) ? clean : 'listings';
}

export const storageService = {
  /**
   * Uploads a validated image file to the Supabase 'pg-images' bucket.
   * Scopes uploads under `<folder>/<auth.uid()>/...` so owners match Storage RLS.
   */
  uploadImage: async (file, folder = 'listings') => {
    const { mime, ext } = validateImageFile(file);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Please sign in to upload images.');

    const safeFolder = sanitizeFolder(folder);
    const randomPart =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : Math.random().toString(36).substring(2, 12);
    const fileName = `${safeFolder}/${user.id}/${Date.now()}-${randomPart}.${ext}`;

    const { data, error } = await supabase.storage
      .from('pg-images')
      .upload(fileName, file, {
        cacheControl: '31536000',
        contentType: mime,
        upsert: false,
      });

    if (error) {
      throw new Error(error.message || 'Image upload failed');
    }

    const { data: publicUrlData } = supabase.storage
      .from('pg-images')
      .getPublicUrl(data.path);

    return publicUrlData.publicUrl;
  },

  /**
   * Uploads multiple image files sequentially.
   */
  uploadMultipleImages: async (files, folder = 'listings') => {
    const urls = [];
    for (const file of files) {
      const url = await storageService.uploadImage(file, folder);
      urls.push(url);
    }
    return urls;
  },
};

export default storageService;
