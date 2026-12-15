# GymOS layout regression checks

Use a sample gym with multiple plans, an unpaid instalment and a long member name. Keep real payment and messaging services out of the test. Use the browser's responsive mode at 100% zoom.

| Viewport | What to check |
| --- | --- |
| 320 × 800, 360 × 800, 390 × 800 | Phone navigation, forms, stacked data rows and message previews |
| 600 × 1024, 640 × 1024, 768 × 1024, 820 × 1024 | Search controls, date pickers and tables as form columns change |
| 1024 × 820, 1152 × 820, 1280 × 820, 1366 × 820, 1440 × 820 | Available space after the sidebar appears, especially receipt filters and member details |
| 568 × 360, 740 × 360, 844 × 360 | Short windows, scrolling to final actions and closing dialogs |

## Critical interactions

1. Open `/login` in a signed-out session. In a test environment, delay a failed sign-in. The arrow should change to a spinner in place, with no movement of the button or its label. Check the error below the button and the password visibility control.
2. Open **Follow-ups → Remind** at 360px. Pick Bengali and press **Refresh**. The full language name and Refresh should fit on one row. Repeat with Hindi and English. Switch quickly between drafts and confirm the last language wins. Keep WhatsApp closed.
3. Select a promise to pay, then snooze. Check the date and duration controls. Close and reopen a different member. The previous outcome, notes and consent inputs should be cleared.
4. Open **Payments → Record Payment**. Select a member with a long name and multiple contracts. Read the member code, dates and instalment without reopening the picker. Cancel without saving. Open an existing receipt and check its controls and totals.
5. Check **Attendance** at 640px. Search and date tabs need enough room to read every label. Select the custom range. Verify both dates can be edited.
6. Open a trainer's profile. Each phone history entry should have a date, start and end time, duration, method and status. In appointment details, verify the email, plan and expiry date are readable.
7. Check the public membership page with six plans. Compare prices and durations on a phone and expand the available features. On a laptop, check the comparison headings against their columns.
8. Repeat with light and dark themes. Check status colors against card backgrounds, scroll to the last action in each dialog, then dismiss with Escape and confirm keyboard focus returns to the opener.

Check the content itself as well as the page width. A clipped field inside a card can fail even if the page has no horizontal scrollbar.
