import { expect, test } from 'vitest'
import { loginEmail, showLogin } from '../../src/lib/login'

test('a mobile number in any common form becomes the same login', () => {
  for (const typed of ['9876543210', '98765 43210', '+91 98765-43210', '919876543210', '09876543210'])
    expect(loginEmail(typed)).toBe('9876543210@mobile.example.com')
})

test('emails stay emails, and other text is left alone', () => {
  expect(loginEmail(' Owner@Shop.in ')).toBe('Owner@Shop.in')
  expect(loginEmail('12345')).toBe('12345')
})

test('a mobile login is shown as the number only', () => {
  expect(showLogin('9876543210@mobile.example.com')).toBe('9876543210')
  expect(showLogin('owner@shop.in')).toBe('owner@shop.in')
  expect(showLogin('Ravi')).toBe('Ravi')
})
