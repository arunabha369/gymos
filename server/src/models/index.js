import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ObjectId = Schema.Types.ObjectId;
const opts = { timestamps: true };

// ---------- Users & people ----------
const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: String,
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'staff', 'trainer', 'member'], default: 'member' },
  avatar: String,
  active: { type: Boolean, default: true },
  member: { type: ObjectId, ref: 'Member' },
  staff: { type: ObjectId, ref: 'Staff' },
  lastLogin: Date,
}, opts);

const memberSchema = new Schema({
  memberCode: { type: String, unique: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true },
  phone: { type: String, required: true },
  gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
  dob: Date,
  address: String,
  photo: String,
  bloodGroup: String,
  emergencyContact: { name: String, phone: String, relation: String },
  medicalNotes: String,
  goal: { type: String, enum: ['weight_loss', 'muscle_gain', 'fitness', 'strength', 'endurance', 'flexibility', 'other'], default: 'fitness' },
  source: String,
  trainer: { type: ObjectId, ref: 'Staff' },
  joinDate: { type: Date, default: Date.now },
  status: { type: String, enum: ['active', 'expired', 'frozen', 'inactive'], default: 'inactive' },
  currentMembership: { type: ObjectId, ref: 'Membership' },
  expiryDate: Date,
  tags: [String],
  notes: String,
  user: { type: ObjectId, ref: 'User' },
  lastCheckIn: Date,
}, opts);

const staffSchema = new Schema({
  name: { type: String, required: true },
  email: String,
  phone: String,
  role: { type: String, enum: ['trainer', 'manager', 'receptionist', 'cleaner', 'other'], default: 'trainer' },
  photo: String,
  specializations: [String],
  bio: String,
  salary: { type: Number, default: 0 },
  commissionPct: { type: Number, default: 0 },
  joinDate: { type: Date, default: Date.now },
  shift: String,
  active: { type: Boolean, default: true },
  rating: { type: Number, default: 5 },
  user: { type: ObjectId, ref: 'User' },
}, opts);

// ---------- Plans & memberships ----------
const planSchema = new Schema({
  name: { type: String, required: true },
  type: { type: String, enum: ['membership', 'pt', 'class_pack'], default: 'membership' },
  durationValue: { type: Number, default: 1 },
  durationUnit: { type: String, enum: ['days', 'months'], default: 'months' },
  price: { type: Number, required: true },
  admissionFee: { type: Number, default: 0 },
  taxPct: { type: Number, default: 18 },
  sessions: { type: Number, default: 0 }, // 0 = unlimited
  freezeDaysAllowed: { type: Number, default: 0 },
  features: [String],
  color: { type: String, default: '#a3e635' },
  popular: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  description: String,
}, opts);

const membershipSchema = new Schema({
  member: { type: ObjectId, ref: 'Member', required: true },
  plan: { type: ObjectId, ref: 'Plan', required: true },
  planName: String,
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  price: Number,
  admissionFee: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  taxPct: { type: Number, default: 0 },
  taxAmount: { type: Number, default: 0 },
  total: Number,
  paid: { type: Number, default: 0 },
  due: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'upcoming', 'expired', 'frozen', 'cancelled'], default: 'active' },
  freezes: [{ from: Date, to: Date, reason: String }],
  sessionsUsed: { type: Number, default: 0 },
  trainer: { type: ObjectId, ref: 'Staff' },
  createdBy: { type: ObjectId, ref: 'User' },
  notes: String,
}, opts);

const paymentSchema = new Schema({
  invoiceNo: { type: String, unique: true },
  member: { type: ObjectId, ref: 'Member' },
  membership: { type: ObjectId, ref: 'Membership' },
  items: [{ description: String, qty: { type: Number, default: 1 }, rate: Number, amount: Number }],
  subtotal: Number,
  discount: { type: Number, default: 0 },
  taxPct: { type: Number, default: 0 },
  taxAmount: { type: Number, default: 0 },
  amount: { type: Number, required: true }, // amount received now
  invoiceTotal: Number,
  mode: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'cheque', 'other'], default: 'cash' },
  reference: String,
  category: { type: String, enum: ['membership', 'pt', 'product', 'admission', 'locker', 'other'], default: 'membership' },
  date: { type: Date, default: Date.now },
  receivedBy: { type: ObjectId, ref: 'User' },
  notes: String,
}, opts);

// ---------- Attendance & classes ----------
const attendanceSchema = new Schema({
  member: { type: ObjectId, ref: 'Member', required: true },
  checkIn: { type: Date, default: Date.now },
  checkOut: Date,
  method: { type: String, enum: ['qr', 'manual', 'kiosk', 'app'], default: 'manual' },
  day: String, // YYYY-MM-DD
}, opts);

const classSchema = new Schema({
  name: { type: String, required: true },
  category: String,
  description: String,
  trainer: { type: ObjectId, ref: 'Staff' },
  dayOfWeek: { type: Number, min: 0, max: 6 }, // 0 = Sunday
  startTime: String, // "07:00"
  durationMin: { type: Number, default: 60 },
  capacity: { type: Number, default: 20 },
  room: String,
  level: { type: String, enum: ['beginner', 'intermediate', 'advanced', 'all'], default: 'all' },
  color: { type: String, default: '#38bdf8' },
  active: { type: Boolean, default: true },
}, opts);

const bookingSchema = new Schema({
  gymClass: { type: ObjectId, ref: 'GymClass', required: true },
  member: { type: ObjectId, ref: 'Member', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD of the session
  status: { type: String, enum: ['booked', 'waitlist', 'attended', 'cancelled', 'no_show'], default: 'booked' },
}, opts);

// ---------- Training ----------
const workoutPlanSchema = new Schema({
  name: { type: String, required: true },
  goal: String,
  level: { type: String, default: 'beginner' },
  durationWeeks: { type: Number, default: 4 },
  description: String,
  days: [{
    title: String,
    exercises: [{ name: String, sets: Number, reps: String, rest: String, notes: String }],
  }],
  isTemplate: { type: Boolean, default: true },
  createdBy: { type: ObjectId, ref: 'User' },
}, opts);

const dietPlanSchema = new Schema({
  name: { type: String, required: true },
  goal: String,
  calories: Number,
  preference: { type: String, enum: ['veg', 'non_veg', 'eggetarian', 'vegan'], default: 'veg' },
  description: String,
  meals: [{
    time: String, title: String,
    items: [{ food: String, quantity: String, calories: Number, protein: Number, carbs: Number, fat: Number }],
  }],
  isTemplate: { type: Boolean, default: true },
  createdBy: { type: ObjectId, ref: 'User' },
}, opts);

const assignmentSchema = new Schema({
  member: { type: ObjectId, ref: 'Member', required: true },
  kind: { type: String, enum: ['workout', 'diet'], required: true },
  workoutPlan: { type: ObjectId, ref: 'WorkoutPlan' },
  dietPlan: { type: ObjectId, ref: 'DietPlan' },
  startDate: { type: Date, default: Date.now },
  notes: String,
  assignedBy: { type: ObjectId, ref: 'User' },
  active: { type: Boolean, default: true },
}, opts);

const measurementSchema = new Schema({
  member: { type: ObjectId, ref: 'Member', required: true },
  date: { type: Date, default: Date.now },
  weight: Number, height: Number, bmi: Number, bodyFat: Number, muscleMass: Number,
  chest: Number, waist: Number, hips: Number, arms: Number, thighs: Number,
  notes: String,
}, opts);

// ---------- Business ----------
const leadSchema = new Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: String,
  source: { type: String, enum: ['walk_in', 'website', 'instagram', 'facebook', 'google', 'referral', 'phone', 'other'], default: 'walk_in' },
  interest: String,
  status: { type: String, enum: ['new', 'contacted', 'trial', 'negotiation', 'converted', 'lost'], default: 'new' },
  followUpDate: Date,
  assignedTo: { type: ObjectId, ref: 'Staff' },
  notes: [{ text: String, at: { type: Date, default: Date.now }, by: String }],
  convertedMember: { type: ObjectId, ref: 'Member' },
}, opts);

const equipmentSchema = new Schema({
  name: { type: String, required: true },
  category: String,
  brand: String,
  quantity: { type: Number, default: 1 },
  purchaseDate: Date,
  cost: { type: Number, default: 0 },
  condition: { type: String, enum: ['excellent', 'good', 'needs_service', 'out_of_order'], default: 'good' },
  lastService: Date,
  nextService: Date,
  location: String,
  notes: String,
}, opts);

const expenseSchema = new Schema({
  title: { type: String, required: true },
  category: { type: String, enum: ['rent', 'salary', 'electricity', 'equipment', 'maintenance', 'marketing', 'supplies', 'water', 'internet', 'other'], default: 'other' },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  mode: { type: String, default: 'cash' },
  vendor: String,
  notes: String,
  createdBy: { type: ObjectId, ref: 'User' },
}, opts);

const productSchema = new Schema({
  name: { type: String, required: true },
  category: { type: String, default: 'supplement' },
  sku: String,
  price: { type: Number, required: true },
  cost: { type: Number, default: 0 },
  stock: { type: Number, default: 0 },
  lowStockAt: { type: Number, default: 5 },
  taxPct: { type: Number, default: 18 },
  active: { type: Boolean, default: true },
}, opts);

const lockerSchema = new Schema({
  number: { type: String, required: true, unique: true },
  size: { type: String, enum: ['small', 'medium', 'large'], default: 'medium' },
  member: { type: ObjectId, ref: 'Member' },
  assignedAt: Date,
  expiresAt: Date,
  monthlyFee: { type: Number, default: 300 },
  status: { type: String, enum: ['available', 'occupied', 'maintenance'], default: 'available' },
}, opts);

const announcementSchema = new Schema({
  title: { type: String, required: true },
  body: String,
  audience: { type: String, enum: ['all', 'members', 'staff'], default: 'all' },
  pinned: { type: Boolean, default: false },
  createdBy: { type: ObjectId, ref: 'User' },
}, opts);

const notificationSchema = new Schema({
  user: { type: ObjectId, ref: 'User' }, // null => for all admins/staff
  forRoles: [String],
  type: { type: String, default: 'info' }, // expiry, due, birthday, followup, lowstock, service, info
  title: String,
  message: String,
  link: String,
  readBy: [{ type: ObjectId, ref: 'User' }],
  key: { type: String, unique: true, sparse: true }, // dedupe for auto reminders
}, opts);

const settingSchema = new Schema({
  gymName: { type: String, default: 'Pulse Fitness' },
  tagline: { type: String, default: 'Train hard. Live strong.' },
  logo: String,
  phone: String, email: String, address: String, website: String,
  gstin: String,
  currency: { type: String, default: 'INR' },
  defaultTaxPct: { type: Number, default: 18 },
  invoicePrefix: { type: String, default: 'INV' },
  memberPrefix: { type: String, default: 'PF' },
  openingHours: { type: String, default: 'Mon–Sat 5:30 AM – 10:30 PM, Sun 7 AM – 12 PM' },
  reminderDays: { type: Number, default: 7 },
  blockExpiredCheckIn: { type: Boolean, default: true },
  whatsappTemplateRenewal: { type: String, default: 'Hi {name}, your {plan} membership at {gym} expires on {date}. Renew now to keep your streak going! 💪' },
  whatsappTemplateDue: { type: String, default: 'Hi {name}, a balance of ₹{amount} is pending on your membership at {gym}. Please clear it at the front desk or via UPI. Thank you!' },
  upiId: String,
  invoiceFooter: { type: String, default: 'Fees once paid are non-refundable and non-transferable. Thank you for training with us!' },
}, opts);

const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } });

export const User = model('User', userSchema);
export const Member = model('Member', memberSchema);
export const Staff = model('Staff', staffSchema);
export const Plan = model('Plan', planSchema);
export const Membership = model('Membership', membershipSchema);
export const Payment = model('Payment', paymentSchema);
export const Attendance = model('Attendance', attendanceSchema);
export const GymClass = model('GymClass', classSchema);
export const Booking = model('Booking', bookingSchema);
export const WorkoutPlan = model('WorkoutPlan', workoutPlanSchema);
export const DietPlan = model('DietPlan', dietPlanSchema);
export const Assignment = model('Assignment', assignmentSchema);
export const Measurement = model('Measurement', measurementSchema);
export const Lead = model('Lead', leadSchema);
export const Equipment = model('Equipment', equipmentSchema);
export const Expense = model('Expense', expenseSchema);
export const Product = model('Product', productSchema);
export const Locker = model('Locker', lockerSchema);
export const Announcement = model('Announcement', announcementSchema);
export const Notification = model('Notification', notificationSchema);
export const Setting = model('Setting', settingSchema);
export const Counter = model('Counter', counterSchema);

// Uploaded images live in the database so the app also runs on serverless hosts (no disk)
const fileSchema = new Schema({ data: Buffer, contentType: String, size: Number }, opts);
export const File = model('File', fileSchema);
