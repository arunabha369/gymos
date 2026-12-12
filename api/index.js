// Vercel serverless entry: runs the whole Express API as one function.
import '../server/src/tz.js';
import app from '../server/src/app.js';
import { connectDB } from '../server/src/config/db.js';

let ready; // reused across warm invocations

const fail = (res, message) => {
  res.statusCode = 500;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ message }));
};

export default async function handler(req, res) {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    return fail(res, 'Server is not configured yet. Add MONGO_URI and JWT_SECRET in Vercel > Settings > Environment Variables, then redeploy.');
  }
  try {
    ready ||= connectDB(process.env.MONGO_URI);
    await ready;
  } catch (e) {
    ready = null;
    console.error('DB connection failed:', e.message);
    return fail(res, 'Could not connect to the database. Check MONGO_URI and that MongoDB Atlas allows access from anywhere (0.0.0.0/0).');
  }
  return app(req, res);
}
