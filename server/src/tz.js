// Gym's local time zone for day keys, reminders and reports.
// GYM_TZ is used because hosts like Vercel reserve the TZ variable.
process.env.TZ = process.env.GYM_TZ || 'Asia/Kolkata';
