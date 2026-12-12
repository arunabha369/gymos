import { Router } from 'express';
import { Setting } from '../models/index.js';
import { asyncH } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';
import { upload, saveUpload } from '../middleware/upload.js';
import { getSettings } from '../utils/helpers.js';

const r = Router();
r.get('/', asyncH(async (req, res) => res.json(await getSettings())));
r.put('/', allow('admin'), asyncH(async (req, res) => {
  const s = await getSettings();
  const body = { ...req.body }; delete body._id;
  Object.assign(s, body);
  await s.save();
  res.json(s);
}));
r.post('/logo', allow('admin'), upload.single('logo'), asyncH(async (req, res) => {
  const s = await getSettings();
  if (req.file) { s.logo = await saveUpload(req.file); await s.save(); }
  res.json(s);
}));
export default r;
export { Setting };
