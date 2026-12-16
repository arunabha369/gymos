// The public demo is static. Keep its studio details together and leave the
// original synthetic seed independent of real contact details.
export const studio = {
  name: 'Fitness Studio',
  email: 'growwithhustler@gmail.com',
  phone: '9749384828'
}

export function withStudioContact(file, text) {
  if (file.endsWith('/data.json.gz')) {
    const data = JSON.parse(text)
    const { tables } = data
    const settings = tables.gym_settings[0]
    for (const trainer of tables.trainers) {
      trainer.bio = trainer.bio?.replaceAll(settings.name, studio.name)
      trainer.email = trainer.email?.replace('@pulsefitness.example', '@fitnessstudio.example')
    }
    Object.assign(settings, studio)
    tables.profiles.find(profile => profile.role === 'owner').email = studio.email
    return JSON.stringify(data)
  }
  if (file.endsWith('/receipts.json.gz')) {
    const receipts = JSON.parse(text)
    for (const receipt of Object.values(receipts)) Object.assign(receipt.gym_info, studio)
    return JSON.stringify(receipts)
  }
  if (file.endsWith('/drafts.json.gz')) {
    const drafts = JSON.parse(text)
    for (const languages of Object.values(drafts)) {
      for (const draft of Object.values(languages)) {
        if (!draft?.gym_name) continue
        draft.text = draft.text.replaceAll(draft.gym_name, studio.name)
        draft.gym_name = studio.name
      }
    }
    return JSON.stringify(drafts)
  }
  return text
}
