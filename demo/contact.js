// The demo has no access to live settings. Only the studio's public number
// belongs on sample receipts. Keep the people in the fixtures fictional.
const studioPhone = '9749384828'

export function withStudioContact(file, text) {
  if (file.endsWith('/data.json.gz')) {
    const data = JSON.parse(text)
    data.tables.gym_settings[0].phone = studioPhone
    return JSON.stringify(data)
  }
  if (file.endsWith('/receipts.json.gz')) {
    const receipts = JSON.parse(text)
    for (const receipt of Object.values(receipts)) receipt.gym_info.phone = studioPhone
    return JSON.stringify(receipts)
  }
  return text
}
