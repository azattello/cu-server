// SMS service disabled — функция заглушка.
// Раньше использовался Twilio; сейчас SMS-подтверждение отключено и будет реализовано позже.

async function sendSms() {
  console.warn('[smsService] SMS sending is disabled in this build.');
  return { success: false, disabled: true };
}

module.exports = { sendSms };
