import { Router } from 'express';
import { asyncH, HttpError } from '../middleware/error.js';
import { allow } from '../middleware/auth.js';
import { escapeRegex } from './helpers.js';

/**
 * Generic CRUD router.
 * opts: { searchFields, populate, sort, filters: [fieldNames allowed as ?field=value],
 *         readRoles, writeRoles, beforeSave(body, req), afterSave(doc, req), afterDelete(doc) }
 */
export function crudRouter(Model, opts = {}) {
  const r = Router();
  const {
    searchFields = ['name'], populate = '', sort = '-createdAt', filters = [],
    readRoles = ['admin', 'staff', 'trainer'], writeRoles = ['admin', 'staff'],
    beforeSave, afterSave, afterDelete,
  } = opts;

  r.get('/', allow(...readRoles), asyncH(async (req, res) => {
    const q = {};
    if (req.query.q && searchFields.length) {
      const rx = new RegExp(escapeRegex(req.query.q), 'i');
      q.$or = searchFields.map((f) => ({ [f]: rx }));
    }
    for (const f of filters) if (req.query[f] !== undefined && req.query[f] !== '') q[f] = req.query[f];
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(500, parseInt(req.query.limit) || 100);
    const [items, total] = await Promise.all([
      Model.find(q).sort(req.query.sort || sort).skip((page - 1) * limit).limit(limit).populate(populate),
      Model.countDocuments(q),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  }));

  r.get('/:id', allow(...readRoles), asyncH(async (req, res) => {
    const doc = await Model.findById(req.params.id).populate(populate);
    if (!doc) throw new HttpError(404, 'Not found');
    res.json(doc);
  }));

  r.post('/', allow(...writeRoles), asyncH(async (req, res) => {
    const body = beforeSave ? await beforeSave({ ...req.body }, req) : req.body;
    const doc = await Model.create(body);
    if (afterSave) await afterSave(doc, req);
    res.status(201).json(await Model.findById(doc._id).populate(populate));
  }));

  r.put('/:id', allow(...writeRoles), asyncH(async (req, res) => {
    const body = beforeSave ? await beforeSave({ ...req.body }, req, req.params.id) : req.body;
    delete body._id;
    const doc = await Model.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
    if (!doc) throw new HttpError(404, 'Not found');
    if (afterSave) await afterSave(doc, req);
    res.json(await Model.findById(doc._id).populate(populate));
  }));

  r.delete('/:id', allow(...writeRoles), asyncH(async (req, res) => {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) throw new HttpError(404, 'Not found');
    if (afterDelete) await afterDelete(doc);
    res.json({ ok: true });
  }));

  return r;
}
