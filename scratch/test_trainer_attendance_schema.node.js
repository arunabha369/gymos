import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || 'placeholder'

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function testSchema() {
  console.log('--- Testing trainer_attendance table ---')
  const res1 = await supabase.from('trainer_attendance').select('*').limit(1)
  console.log('trainer_attendance result:', { data: res1.data, error: res1.error?.message, code: res1.error?.code })

  console.log('--- Testing attendance_logs table schema ---')
  const res2 = await supabase.from('attendance_logs').select('*').limit(1)
  console.log('attendance_logs columns sample:', res2.data ? Object.keys(res2.data[0] || {}) : res2.error?.message)
}

testSchema()
