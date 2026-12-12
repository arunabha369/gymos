import multer from 'multer';
import { File } from '../models/index.js';

// Images are kept in MongoDB (served from /api/files/:id), so uploads work on
// any host, including serverless ones like Vercel that have no writable disk.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /image\/(png|jpe?g|webp|gif)/.test(file.mimetype)),
});

export async function saveUpload(file) {
  const f = await File.create({ data: file.buffer, contentType: file.mimetype, size: file.size });
  return `/api/files/${f._id}`;
}
