import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabaseUrl = process.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || ''

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function testTrainersSchema() {
  console.log('--- Inspecting public.trainers columns ---')
  const { data, error } = await supabase.from('trainers').select('*').limit(1)
  if (data && data.length > 0) {
    console.log('trainers columns:', Object.keys(data[0]))
  } else {
    console.log('trainers query error/data:', { data, error })
  }
}

testTrainersSchema()
