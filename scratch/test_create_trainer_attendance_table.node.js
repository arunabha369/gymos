import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabaseUrl = process.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || ''

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function testTableCreation() {
  console.log('--- Checking if trainer_attendance can be queried or created ---')
  const { data, error } = await supabase.from('trainer_attendance').select('*').limit(1)
  console.log('Result:', { data, error })
}

testTableCreation()
