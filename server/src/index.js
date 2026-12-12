import 'dotenv/config';
process.env.TZ = process.env.TZ || 'Asia/Kolkata'; // gym's local time for day keys, reminders and reports
import app from './app.js';
import { connectDB } from './config/db.js';
import { scheduleReminders } from './jobs/reminders.js';

const PORT = process.env.PORT || 5000;
if (!process.env.JWT_SECRET) { console.error('JWT_SECRET is missing. Copy .env.example to .env'); process.exit(1); }
connectDB(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gymos')
  .then(() => {
    app.listen(PORT, () => console.log(`✓ API running on http://localhost:${PORT}`));
    scheduleReminders();
  })
  .catch((e) => { console.error('DB connection failed:', e.message); process.exit(1); });
