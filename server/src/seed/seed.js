import 'dotenv/config';
process.env.TZ = process.env.TZ || 'Asia/Kolkata';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import * as M from '../models/index.js';
import { addDuration, addDays, dayKey, round2 } from '../utils/helpers.js';

let s = 42;
const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;

const FIRST_M = ['Arjun', 'Rohan', 'Sourav', 'Aniket', 'Rahul', 'Debashis', 'Sayan', 'Vikram', 'Kunal', 'Abhishek', 'Ritam', 'Subhajit', 'Aditya', 'Imran', 'Sandeep', 'Pritam', 'Nikhil', 'Arnab', 'Tanmoy', 'Rajdeep', 'Karan', 'Siddharth', 'Manish', 'Ayan', 'Suman', 'Farhan', 'Gaurav', 'Ishaan'];
const FIRST_F = ['Priya', 'Ananya', 'Sneha', 'Riya', 'Moumita', 'Pooja', 'Ishita', 'Tania', 'Sreya', 'Nandini', 'Aditi', 'Payel', 'Kavya', 'Sana', 'Debjani', 'Neha', 'Shreya', 'Megha'];
const LAST = ['Banerjee', 'Chatterjee', 'Mukherjee', 'Das', 'Ghosh', 'Sen', 'Roy', 'Bose', 'Dutta', 'Sharma', 'Gupta', 'Singh', 'Saha', 'Paul', 'Mondal', 'Khan', 'Agarwal', 'Majumdar', 'Sarkar', 'Nandi'];
const phone = () => `9${int(100000000, 999999999)}`;

async function run() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gymos');
  console.log('Clearing database…');
  for (const k of Object.keys(M)) await M[k].deleteMany({});
  const hash = (p) => bcrypt.hash(p, 10);

  await M.Setting.create({
    gymName: 'Pulse Fitness', tagline: 'Train hard. Live strong.', phone: '+91 98300 12345', email: 'hello@pulsefitness.in',
    address: '2nd Floor, City Centre Arcade, Sector 1, Salt Lake, Kolkata 700064', website: 'www.pulsefitness.in',
    gstin: '19ABCDE1234F1Z5', invoicePrefix: 'PF', memberPrefix: 'PF', upiId: 'pulsefitness@upi',
  });

  // Staff
  const staffData = [
    { name: 'Rakesh Sharma', role: 'trainer', email: 'trainer@gym.com', phone: '9830011111', specializations: ['Strength', 'Powerlifting', 'Body transformation'], salary: 28000, commissionPct: 10, shift: 'Morning', bio: 'NSCA certified coach with 8 years on the floor.' },
    { name: 'Sanjana Iyer', role: 'trainer', email: 'sanjana@gym.com', phone: '9830022222', specializations: ['Yoga', 'Pilates', 'Mobility'], salary: 25000, commissionPct: 10, shift: 'Morning', bio: 'RYT-500 yoga teacher focused on mobility and breathwork.' },
    { name: 'Vikash Yadav', role: 'trainer', email: 'vikash@gym.com', phone: '9830033333', specializations: ['HIIT', 'CrossFit', 'Fat loss'], salary: 24000, commissionPct: 8, shift: 'Evening', bio: 'Former state-level athlete. Loves conditioning work.' },
    { name: 'Meera Kapoor', role: 'trainer', email: 'meera@gym.com', phone: '9830044444', specializations: ['Zumba', 'Dance fitness', 'Women\'s training'], salary: 22000, commissionPct: 8, shift: 'Evening', bio: 'Licensed Zumba instructor. High energy, always.' },
    { name: 'Amit Roy', role: 'manager', email: 'staff@gym.com', phone: '9830055555', salary: 30000, shift: 'Full day' },
    { name: 'Puja Halder', role: 'receptionist', email: 'puja@gym.com', phone: '9830066666', salary: 15000, shift: 'Morning' },
    { name: 'Bablu Mondal', role: 'cleaner', phone: '9830077777', salary: 10000, shift: 'Full day' },
  ];
  const staff = await M.Staff.insertMany(staffData.map((x) => ({ ...x, joinDate: addDays(new Date(), -int(200, 900)) })));
  const trainers = staff.filter((x) => x.role === 'trainer');

  const admin = await M.User.create({ name: 'Gym Owner', email: 'admin@gym.com', phone: '9830000000', role: 'admin', password: await hash('admin123') });
  const staffUser = await M.User.create({ name: 'Amit Roy', email: 'staff@gym.com', phone: '9830055555', role: 'staff', staff: staff[4]._id, password: await hash('staff123') });
  const trainerUser = await M.User.create({ name: 'Rakesh Sharma', email: 'trainer@gym.com', phone: '9830011111', role: 'trainer', staff: staff[0]._id, password: await hash('trainer123') });
  staff[4].user = staffUser._id; await staff[4].save();
  staff[0].user = trainerUser._id; await staff[0].save();

  // Plans
  const plans = await M.Plan.insertMany([
    { name: 'Monthly', durationValue: 1, durationUnit: 'months', price: 1800, admissionFee: 500, taxPct: 18, features: ['Full gym floor access', 'Locker room & showers', 'Free fitness assessment'], color: '#38bdf8', description: 'Flexible month-to-month access.' },
    { name: 'Quarterly', durationValue: 3, durationUnit: 'months', price: 4800, admissionFee: 500, taxPct: 18, freezeDaysAllowed: 10, features: ['Everything in Monthly', 'All group classes', '1 diet consultation', '10 freeze days'], color: '#a78bfa', description: 'Most chosen by new members.' },
    { name: 'Half-Yearly', durationValue: 6, durationUnit: 'months', price: 8400, admissionFee: 0, taxPct: 18, freezeDaysAllowed: 20, features: ['Everything in Quarterly', 'Monthly body composition scan', '20 freeze days', 'No admission fee'], color: '#a3e635', popular: true, description: 'Best value for steady progress.' },
    { name: 'Annual', durationValue: 12, durationUnit: 'months', price: 14400, admissionFee: 0, taxPct: 18, freezeDaysAllowed: 45, features: ['Everything in Half-Yearly', '2 personal training sessions', 'Free gym T-shirt & shaker', '45 freeze days'], color: '#fbbf24', description: 'Commit for the year and save 33%.' },
    { name: 'Personal Training – 12 sessions', type: 'pt', durationValue: 1, durationUnit: 'months', price: 9000, taxPct: 18, sessions: 12, features: ['1-on-1 coaching', 'Custom workout & diet plan', 'Weekly progress check-ins'], color: '#fb7185', description: 'A coach in your corner, 3x a week.' },
    { name: 'Day Pass', durationValue: 1, durationUnit: 'days', price: 250, taxPct: 18, features: ['Single-day gym access'], color: '#94a3b8', description: 'Drop in for a day.' },
  ]);
  const memberPlans = plans.slice(0, 4);

  // Members with membership history
  const goals = ['weight_loss', 'muscle_gain', 'fitness', 'strength', 'endurance', 'flexibility'];
  const sources = ['walk_in', 'instagram', 'referral', 'google', 'website', 'facebook'];
  const now = new Date();
  let invoiceSeq = 0, memberSeq = 0;
  const allMembers = [];
  const payments = [];
  for (let i = 0; i < 200; i++) {
    const gender = rnd() < 0.62 ? 'male' : 'female';
    const name = `${pick(gender === 'male' ? FIRST_M : FIRST_F)} ${pick(LAST)}`;
    const joinDate = addDays(now, -Math.floor(380 * Math.sqrt(rnd())) - 2);
    const dob = new Date(int(1975, 2006), int(0, 11), int(1, 28));
    if (i === 3 || i === 11) dob.setMonth(now.getMonth(), now.getDate()); // birthdays today
    const email = `${name.toLowerCase().replace(/[^a-z]/g, '.')}${i}@mail.com`;
    const m = await M.Member.create({
      memberCode: `PF${String(++memberSeq).padStart(4, '0')}`, name, email, phone: phone(), gender, dob, joinDate,
      address: `${int(1, 200)}, ${pick(['Lake Town', 'Salt Lake', 'New Town', 'Bangur', 'Dum Dum', 'Baguiati', 'Kestopur', 'Ultadanga'])}, Kolkata`,
      bloodGroup: pick(['A+', 'B+', 'O+', 'AB+', 'B-', 'O-']), goal: pick(goals), source: pick(sources), trainer: rnd() < 0.6 ? pick(trainers)._id : undefined,
      emergencyContact: { name: `${pick(FIRST_M)} ${pick(LAST)}`, phone: phone(), relation: pick(['Father', 'Mother', 'Spouse', 'Brother', 'Sister']) },
      medicalNotes: rnd() < 0.15 ? pick(['Mild asthma', 'Lower back pain', 'Knee surgery in 2021', 'High BP – on medication']) : '',
      photo: rnd() < 0.85 ? `https://randomuser.me/api/portraits/${gender === 'male' ? 'men' : 'women'}/${i % 99}.jpg` : undefined,
    });
    allMembers.push(m);
    // memberships from joinDate onward
    let start = new Date(joinDate); start.setHours(0, 0, 0, 0);
    let first = true;
    const churn = rnd() < 0.3; // stops renewing at some point
    while (start <= now) {
      const plan = pick(memberPlans);
      const end = addDuration(start, plan.durationValue, plan.durationUnit);
      const admission = first ? plan.admissionFee : 0;
      const discount = rnd() < 0.25 ? pick([200, 300, 500]) : 0;
      const base = plan.price + admission - discount;
      const taxAmount = round2(base * plan.taxPct / 100);
      const total = round2(base + taxAmount);
      const isCurrent = end >= now;
      const paid = isCurrent && rnd() < 0.18 ? round2(total - pick([1000, 1500, 2000, 500])) : total;
      const ms = await M.Membership.create({
        member: m._id, plan: plan._id, planName: plan.name, startDate: start, endDate: end, price: plan.price, admissionFee: admission, discount,
        taxPct: plan.taxPct, taxAmount, total, paid, due: round2(total - paid), status: end < now ? 'expired' : 'active', trainer: m.trainer, createdBy: admin._id,
      });
      const items = [{ description: `${plan.name} membership`, qty: 1, rate: plan.price, amount: plan.price }];
      if (admission) items.push({ description: 'Admission fee', qty: 1, rate: admission, amount: admission });
      const payDate = new Date(start); payDate.setHours(int(7, 20), int(0, 59));
      payments.push({
        invoiceNo: `PF-${payDate.getFullYear()}-${String(++invoiceSeq).padStart(5, '0')}`, member: m._id, membership: ms._id, items, subtotal: plan.price + admission,
        discount, taxPct: plan.taxPct, taxAmount, invoiceTotal: total, amount: paid, mode: pick(['upi', 'upi', 'upi', 'cash', 'card', 'bank']), category: 'membership', date: payDate, receivedBy: admin._id,
      });
      first = false;
      start = addDays(end, 1); start.setHours(0, 0, 0, 0);
      if (churn && rnd() < 0.6) break;
    }
  }
  // a couple of frozen + one never-paid
  await M.Payment.insertMany(payments);

  // Recompute member statuses
  for (const m of allMembers) {
    const ms = await M.Membership.find({ member: m._id }).sort('-endDate');
    const cur = ms[0];
    const status = cur && cur.endDate >= now ? 'active' : cur ? 'expired' : 'inactive';
    await M.Member.updateOne({ _id: m._id }, { status, currentMembership: cur?._id, expiryDate: cur?.endDate });
  }
  // freeze two active members
  const actives = await M.Member.find({ status: 'active' }).limit(60);
  for (const m of actives.slice(5, 7)) {
    await M.Membership.updateOne({ _id: m.currentMembership }, { status: 'frozen', $push: { freezes: { from: addDays(now, -4), reason: 'Travelling for work' } } });
    await M.Member.updateOne({ _id: m._id }, { status: 'frozen' });
  }
  // make a few expire soon for reminders
  for (const m of actives.slice(10, 15)) {
    const end = addDays(now, int(1, 6)); end.setHours(23, 59, 59);
    await M.Membership.updateOne({ _id: m.currentMembership }, { endDate: end });
    await M.Member.updateOne({ _id: m._id }, { expiryDate: end });
  }

  // Demo member login
  const demo = actives[0];
  const demoUser = await M.User.create({ name: demo.name, email: 'member@gym.com', phone: demo.phone, role: 'member', member: demo._id, password: await hash('member123') });
  await M.Member.updateOne({ _id: demo._id }, { user: demoUser._id, email: 'member@gym.com', trainer: trainers[0]._id });

  // Attendance – last 60 days
  const att = [];
  const activeIds = (await M.Member.find({ status: 'active' })).map((m) => m._id);
  for (let d = 60; d >= 0; d--) {
    const day = addDays(now, -d);
    if (day.getDay() === 0 && rnd() < 0.5) continue;
    for (const id of activeIds) {
      const regular = String(id) === String(demo._id) ? 0.8 : 0.33;
      if (rnd() > regular) continue;
      const hour = rnd() < 0.55 ? int(6, 9) : int(17, 21);
      const ci = new Date(day); ci.setHours(hour, int(0, 59), 0, 0);
      if (ci > now) continue;
      const co = d === 0 && rnd() < 0.5 ? null : new Date(ci.getTime() + int(45, 110) * 60000);
      att.push({ member: id, checkIn: ci, checkOut: co, method: pick(['qr', 'qr', 'manual', 'kiosk']), day: dayKey(ci) });
    }
  }
  await M.Attendance.insertMany(att);
  const lastByMember = {};
  for (const a of att) if (!lastByMember[a.member] || a.checkIn > lastByMember[a.member]) lastByMember[a.member] = a.checkIn;
  for (const [id, t] of Object.entries(lastByMember)) await M.Member.updateOne({ _id: id }, { lastCheckIn: t });

  // Classes
  const classDefs = [
    ['Sunrise Yoga', 'Yoga', 1, '06:30', 60, 18, 'Studio A', 'all', '#34d399', 1],
    ['Sunrise Yoga', 'Yoga', 3, '06:30', 60, 18, 'Studio A', 'all', '#34d399', 1],
    ['Sunrise Yoga', 'Yoga', 5, '06:30', 60, 18, 'Studio A', 'all', '#34d399', 1],
    ['HIIT Blast', 'HIIT', 1, '18:00', 45, 20, 'Functional Zone', 'intermediate', '#f97316', 2],
    ['HIIT Blast', 'HIIT', 4, '18:00', 45, 20, 'Functional Zone', 'intermediate', '#f97316', 2],
    ['Zumba Party', 'Dance', 2, '19:00', 60, 25, 'Studio A', 'all', '#ec4899', 3],
    ['Zumba Party', 'Dance', 6, '10:00', 60, 25, 'Studio A', 'all', '#ec4899', 3],
    ['Strength 101', 'Strength', 2, '07:00', 60, 12, 'Main Floor', 'beginner', '#a3e635', 0],
    ['Strength 101', 'Strength', 4, '07:00', 60, 12, 'Main Floor', 'beginner', '#a3e635', 0],
    ['Powerlifting Club', 'Strength', 6, '08:00', 90, 10, 'Main Floor', 'advanced', '#eab308', 0],
    ['Core & Mobility', 'Mobility', 3, '19:30', 40, 16, 'Studio B', 'all', '#38bdf8', 1],
    ['Spin Express', 'Cardio', 5, '18:30', 45, 14, 'Cycle Room', 'intermediate', '#8b5cf6', 2],
    ['Weekend Bootcamp', 'HIIT', 0, '08:00', 60, 24, 'Terrace', 'all', '#ef4444', 2],
  ];
  const classes = await M.GymClass.insertMany(classDefs.map(([name, category, dayOfWeek, startTime, durationMin, capacity, room, level, color, t]) => ({
    name, category, dayOfWeek, startTime, durationMin, capacity, room, level, color, trainer: trainers[t]._id,
    description: { Yoga: 'Breath-led flow to build flexibility and calm.', HIIT: 'Short, intense intervals that torch calories.', Dance: 'Latin-inspired cardio party. No experience needed.', Strength: 'Barbell technique and progressive overload.', Mobility: 'Core stability and joint health.', Cardio: 'Indoor cycling set to great music.' }[category],
  })));
  const bookings = [];
  for (let d = -7; d <= 6; d++) {
    const date = addDays(now, d); const key = dayKey(date);
    for (const c of classes.filter((c) => c.dayOfWeek === date.getDay())) {
      const n = int(Math.floor(c.capacity * 0.4), c.capacity);
      const chosen = [...activeIds].sort(() => rnd() - 0.5).slice(0, n);
      for (const id of chosen) bookings.push({ gymClass: c._id, member: id, date: key, status: d < 0 ? (rnd() < 0.85 ? 'attended' : 'no_show') : 'booked' });
    }
  }
  await M.Booking.insertMany(bookings);

  // Workout plans
  const ex = (name, sets, reps, rest = '60s') => ({ name, sets, reps, rest });
  const wps = await M.WorkoutPlan.insertMany([
    { name: 'Beginner Full Body (3 days)', goal: 'fitness', level: 'beginner', durationWeeks: 6, description: 'Learn the big lifts with full-body sessions three times a week.', createdBy: admin._id, days: [
      { title: 'Day A', exercises: [ex('Goblet Squat', 3, '12'), ex('Dumbbell Bench Press', 3, '10'), ex('Lat Pulldown', 3, '12'), ex('Plank', 3, '30s', '45s')] },
      { title: 'Day B', exercises: [ex('Romanian Deadlift', 3, '10'), ex('Seated Shoulder Press', 3, '10'), ex('Seated Cable Row', 3, '12'), ex('Walking Lunges', 3, '10/leg')] },
      { title: 'Day C', exercises: [ex('Leg Press', 3, '12'), ex('Push-ups', 3, 'AMRAP'), ex('Dumbbell Row', 3, '10/arm'), ex('Bicycle Crunch', 3, '20')] }] },
    { name: 'Push Pull Legs – Hypertrophy', goal: 'muscle_gain', level: 'intermediate', durationWeeks: 8, description: 'Six-day split for size, with progressive overload each week.', createdBy: admin._id, days: [
      { title: 'Push', exercises: [ex('Barbell Bench Press', 4, '6-8', '2m'), ex('Incline DB Press', 3, '8-10', '90s'), ex('Overhead Press', 3, '8', '90s'), ex('Lateral Raise', 4, '15'), ex('Triceps Pushdown', 3, '12')] },
      { title: 'Pull', exercises: [ex('Deadlift', 3, '5', '3m'), ex('Pull-ups', 4, '6-10', '90s'), ex('Barbell Row', 3, '8'), ex('Face Pull', 3, '15'), ex('Barbell Curl', 3, '10')] },
      { title: 'Legs', exercises: [ex('Back Squat', 4, '6-8', '2m'), ex('Leg Press', 3, '10'), ex('Leg Curl', 3, '12'), ex('Calf Raise', 4, '15'), ex('Hanging Leg Raise', 3, '12')] }] },
    { name: 'Fat Loss Circuit', goal: 'weight_loss', level: 'beginner', durationWeeks: 4, description: 'Circuits with short rests plus daily step targets.', createdBy: admin._id, days: [
      { title: 'Circuit 1', exercises: [ex('Kettlebell Swing', 4, '15', '30s'), ex('Box Step-ups', 4, '12/leg', '30s'), ex('Battle Ropes', 4, '30s', '30s'), ex('Mountain Climbers', 4, '30s', '60s')] },
      { title: 'Circuit 2', exercises: [ex('Thrusters', 4, '12', '30s'), ex('Rowing Machine', 4, '250m', '30s'), ex('Burpees', 4, '10', '30s'), ex('Russian Twist', 4, '20', '60s')] },
      { title: 'Steady Cardio', exercises: [ex('Incline Treadmill Walk', 1, '35 min', '-'), ex('Stretching', 1, '10 min', '-')] }] },
  ]);
  const food = (f, q, c, p, cb, fat) => ({ food: f, quantity: q, calories: c, protein: p, carbs: cb, fat });
  const dps = await M.DietPlan.insertMany([
    { name: 'Veg Muscle Gain – 2600 kcal', goal: 'muscle_gain', calories: 2600, preference: 'veg', createdBy: admin._id, description: 'High-protein Indian vegetarian plan.', meals: [
      { time: '07:30', title: 'Breakfast', items: [food('Paneer bhurji', '150 g', 390, 27, 8, 28), food('Multigrain roti', '2', 240, 8, 44, 4), food('Banana', '1', 105, 1, 27, 0)] },
      { time: '11:00', title: 'Mid-morning', items: [food('Greek yogurt with oats', '1 bowl', 280, 18, 38, 6)] },
      { time: '14:00', title: 'Lunch', items: [food('Rice', '1 cup', 205, 4, 45, 0), food('Rajma', '1 bowl', 230, 13, 40, 1), food('Mixed veg sabzi', '1 bowl', 150, 4, 18, 7), food('Salad', '1 plate', 40, 2, 8, 0)] },
      { time: '17:30', title: 'Pre-workout', items: [food('Peanut butter toast', '2 slices', 350, 14, 30, 18)] },
      { time: '19:30', title: 'Post-workout', items: [food('Whey protein in milk', '1 scoop + 250 ml', 280, 32, 20, 8)] },
      { time: '21:30', title: 'Dinner', items: [food('Soya chunks curry', '1 bowl', 260, 26, 18, 9), food('Roti', '2', 240, 8, 44, 4)] }] },
    { name: 'Non-Veg Fat Loss – 1700 kcal', goal: 'weight_loss', calories: 1700, preference: 'non_veg', createdBy: admin._id, description: 'Calorie deficit with high protein to keep muscle.', meals: [
      { time: '08:00', title: 'Breakfast', items: [food('Egg white omelette', '4 whites + 1 egg', 150, 20, 2, 6), food('Brown bread', '2 slices', 140, 6, 24, 2)] },
      { time: '13:30', title: 'Lunch', items: [food('Grilled fish (rohu/bhetki)', '150 g', 210, 32, 0, 8), food('Brown rice', '½ cup', 110, 3, 23, 1), food('Dal', '1 bowl', 150, 9, 22, 3), food('Salad', '1 plate', 40, 2, 8, 0)] },
      { time: '17:00', title: 'Snack', items: [food('Roasted chana', '40 g', 150, 8, 22, 3), food('Green tea', '1 cup', 0, 0, 0, 0)] },
      { time: '20:30', title: 'Dinner', items: [food('Chicken breast tikka', '150 g', 250, 40, 4, 8), food('Sautéed vegetables', '1 bowl', 120, 4, 14, 5)] }] },
    { name: 'Eggetarian Balanced – 2000 kcal', goal: 'fitness', calories: 2000, preference: 'eggetarian', createdBy: admin._id, description: 'Balanced macros for general fitness.', meals: [
      { time: '08:00', title: 'Breakfast', items: [food('Boiled eggs', '3', 210, 18, 2, 15), food('Poha', '1 plate', 250, 5, 45, 6)] },
      { time: '13:30', title: 'Lunch', items: [food('Roti', '2', 240, 8, 44, 4), food('Dal tadka', '1 bowl', 180, 10, 24, 5), food('Aloo-gobi', '1 bowl', 170, 4, 22, 8)] },
      { time: '17:00', title: 'Snack', items: [food('Sprouts chaat', '1 bowl', 160, 10, 26, 2)] },
      { time: '20:30', title: 'Dinner', items: [food('Egg curry', '2 eggs', 280, 14, 10, 20), food('Rice', '1 cup', 205, 4, 45, 0)] }] },
  ]);
  const assigns = [];
  for (const m of actives.slice(0, 25)) {
    assigns.push({ member: m._id, kind: 'workout', workoutPlan: pick(wps)._id, assignedBy: trainerUser._id });
    if (rnd() < 0.7) assigns.push({ member: m._id, kind: 'diet', dietPlan: pick(dps)._id, assignedBy: trainerUser._id });
  }
  await M.Assignment.insertMany(assigns);
  // Measurements
  const meas = [];
  for (const m of actives.slice(0, 20)) {
    const height = int(155, 185); let weight = int(58, 95); let fat = int(14, 30);
    const loss = m.goal === 'muscle_gain' ? -0.6 : 0.9;
    for (let k = 5; k >= 0; k--) {
      meas.push({ member: m._id, date: addDays(now, -k * 15), height, weight: round2(weight), bmi: round2(weight / ((height / 100) ** 2)), bodyFat: round2(fat), chest: int(84, 104), waist: round2(70 + (weight - 50) * 0.5), arms: int(28, 38), thighs: int(48, 60) });
      weight -= loss * (0.5 + rnd()); fat -= 0.4 * rnd();
    }
  }
  await M.Measurement.insertMany(meas);

  // Leads
  const statuses = ['new', 'new', 'contacted', 'contacted', 'trial', 'negotiation', 'converted', 'lost'];
  await M.Lead.insertMany(Array.from({ length: 18 }, (_, i) => {
    const g = rnd() < 0.6; const st = pick(statuses);
    return {
      name: `${pick(g ? FIRST_M : FIRST_F)} ${pick(LAST)}`, phone: phone(), source: pick(['walk_in', 'instagram', 'website', 'google', 'referral', 'facebook', 'phone']),
      interest: pick(['Weight loss', 'Muscle gain', 'Yoga classes', 'Personal training', 'Zumba', 'General fitness']), status: st,
      followUpDate: ['converted', 'lost'].includes(st) ? undefined : addDays(now, int(-2, 5)), assignedTo: pick(staff.slice(0, 5))._id,
      notes: st === 'new' ? [] : [{ text: pick(['Called, interested in evening batch', 'Wants to see the gym first', 'Asked about student discount', 'Booked free trial for Saturday', 'Comparing with another gym nearby']), by: 'Amit Roy', at: addDays(now, -int(1, 10)) }],
      createdAt: addDays(now, -int(0, 40)),
    };
  }));

  // Equipment
  await M.Equipment.insertMany([
    ['Commercial Treadmill', 'Cardio', 'Life Fitness', 6, 185000, 'good'], ['Spin Bike', 'Cardio', 'Keiser', 12, 65000, 'excellent'], ['Rowing Machine', 'Cardio', 'Concept2', 3, 95000, 'good'],
    ['Elliptical Cross Trainer', 'Cardio', 'Precor', 4, 140000, 'needs_service'], ['Olympic Barbell 20kg', 'Free weights', 'Eleiko', 8, 22000, 'excellent'], ['Dumbbell Set 2.5–50kg', 'Free weights', 'Cosco', 1, 240000, 'good'],
    ['Power Rack', 'Strength', 'Rogue', 4, 120000, 'excellent'], ['Smith Machine', 'Strength', 'Hammer Strength', 2, 210000, 'good'], ['Cable Crossover', 'Strength', 'Matrix', 2, 260000, 'good'],
    ['Leg Press 45°', 'Strength', 'Hammer Strength', 2, 175000, 'out_of_order'], ['Lat Pulldown Machine', 'Strength', 'Matrix', 2, 98000, 'good'], ['Kettlebell Set', 'Functional', 'Rogue', 1, 45000, 'excellent'],
    ['Battle Ropes', 'Functional', 'Decathlon', 4, 6000, 'good'], ['Yoga Mats', 'Studio', 'Decathlon', 30, 900, 'good'], ['Air Conditioner 2T', 'Facility', 'Daikin', 6, 62000, 'good'],
  ].map(([name, category, brand, quantity, cost, condition], i) => ({ name, category, brand, quantity, cost, condition, location: pick(['Main Floor', 'Cardio Zone', 'Studio A', 'Functional Zone']), purchaseDate: addDays(now, -int(100, 1000)), lastService: addDays(now, -int(20, 120)), nextService: addDays(now, i % 5 === 0 ? int(-3, 3) : int(10, 90)) })));

  // Expenses – 12 months
  const exps = [];
  for (let k = 11; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 5);
    if (d > now) continue;
    exps.push({ title: 'Monthly rent', category: 'rent', amount: 45000, date: d, mode: 'bank', vendor: 'City Centre Estates', createdBy: admin._id });
    exps.push({ title: 'Staff salaries', category: 'salary', amount: 105000, date: addDays(d, -4), mode: 'bank', createdBy: admin._id });
    exps.push({ title: 'Electricity bill', category: 'electricity', amount: int(22000, 34000), date: addDays(d, 10) > now ? d : addDays(d, 10), mode: 'upi', vendor: 'CESC', createdBy: admin._id });
    exps.push({ title: 'Internet & music licence', category: 'internet', amount: 3500, date: d, mode: 'upi', createdBy: admin._id });
    if (rnd() < 0.6) exps.push({ title: pick(['Instagram ads', 'Flyers & banners', 'Google ads']), category: 'marketing', amount: int(5000, 15000), date: addDays(d, 3), mode: 'card', createdBy: admin._id });
    if (rnd() < 0.5) exps.push({ title: pick(['Treadmill belt replacement', 'AC servicing', 'Cable replacement']), category: 'maintenance', amount: int(3000, 12000), date: addDays(d, 12) > now ? d : addDays(d, 12), mode: 'cash', createdBy: admin._id });
    exps.push({ title: 'Cleaning supplies', category: 'supplies', amount: int(2500, 5000), date: addDays(d, 2), mode: 'cash', createdBy: admin._id });
  }
  await M.Expense.insertMany(exps);

  // Products
  await M.Product.insertMany([
    ['Whey Protein 1kg – Chocolate', 'supplement', 2899, 2100, 14], ['Creatine Monohydrate 250g', 'supplement', 999, 650, 22], ['Mass Gainer 3kg', 'supplement', 3499, 2600, 3],
    ['BCAA 300g', 'supplement', 1499, 1000, 9], ['Protein Bar (box of 6)', 'snacks', 540, 380, 30], ['Pulse Shaker Bottle', 'merchandise', 349, 120, 40],
    ['Pulse Dri-Fit T-Shirt', 'merchandise', 599, 250, 4], ['Gym Gloves', 'accessories', 449, 200, 18], ['Lifting Belt', 'accessories', 1299, 700, 6], ['Electrolyte Drink', 'beverage', 60, 35, 48],
  ].map(([name, category, price, cost, stock], i) => ({ name, category, price, cost, stock, sku: `SKU-${100 + i}`, lowStockAt: 5 })));
  const prods = await M.Product.find();
  const sales = [];
  for (let k = 0; k < 40; k++) {
    const p = pick(prods); const qty = int(1, 2); const date = addDays(now, -int(0, 90));
    const sub = p.price * qty; const tax = round2(sub * 0.18);
    sales.push({ invoiceNo: `PF-${date.getFullYear()}-${String(++invoiceSeq).padStart(5, '0')}`, member: pick(allMembers)._id, items: [{ description: p.name, qty, rate: p.price, amount: sub }], subtotal: sub, taxPct: 18, taxAmount: tax, invoiceTotal: round2(sub + tax), amount: round2(sub + tax), mode: pick(['upi', 'cash', 'card']), category: 'product', date, receivedBy: staffUser._id });
  }
  await M.Payment.insertMany(sales);
  await M.Counter.create({ _id: 'invoice', seq: invoiceSeq });
  await M.Counter.create({ _id: 'member', seq: memberSeq });

  // Lockers
  const lockers = Array.from({ length: 24 }, (_, i) => ({ number: `L-${String(i + 1).padStart(2, '0')}`, size: i < 8 ? 'small' : i < 18 ? 'medium' : 'large', monthlyFee: i < 8 ? 200 : i < 18 ? 300 : 450, status: i === 23 ? 'maintenance' : 'available' }));
  for (let i = 0; i < 11; i++) Object.assign(lockers[i * 2], { member: actives[i + 15]._id, status: 'occupied', assignedAt: addDays(now, -int(5, 60)), expiresAt: addDays(now, int(-2, 40)) });
  await M.Locker.insertMany(lockers);

  await M.Announcement.insertMany([
    { title: 'New Year Transformation Challenge 🏆', body: 'A 6-week body transformation challenge starts 5 January. Winners get 3 months free and a supplement hamper. Sign up at the front desk.', audience: 'all', pinned: true, createdBy: admin._id },
    { title: 'Gym timings on 25 December', body: 'We will be open 7 AM – 1 PM on Christmas Day. Merry Christmas from Team Pulse!', audience: 'all', createdBy: admin._id },
    { title: 'Leg press under repair', body: 'The 45° leg press is out of order until Monday. Please use the hack squat meanwhile.', audience: 'members', createdBy: staffUser._id },
  ]);

  console.log(`✓ Seeded: ${allMembers.length} members, ${payments.length + sales.length} invoices, ${att.length} check-ins, ${classes.length} classes, ${bookings.length} bookings`);
  console.log('Logins → admin@gym.com / admin123 · staff@gym.com / staff123 · trainer@gym.com / trainer123 · member@gym.com / member123');
  await mongoose.disconnect();
}
run().catch((e) => { console.error(e); process.exit(1); });
