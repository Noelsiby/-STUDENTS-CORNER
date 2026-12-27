// A mobile number logs in as a made-up email address. example.com is reserved, so no one can receive mail for it.
const domain = '@mobile.example.com'

export function loginEmail(typed: string): string {
  const text = typed.trim()
  if (text.includes('@')) return text
  const digits = text.replace(/[\s()+-]/g, '')
  const number = /^(?:91|0)?(\d{10})$/.exec(digits)?.[1]
  return number ? number + domain : text
}

export const showLogin = (login: string): string => login.endsWith(domain) ? login.slice(0, -domain.length) : login
