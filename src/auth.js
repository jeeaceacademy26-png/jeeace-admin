// Owner sign-in: the owner's phone OTP, through Firebase (as in the app).
//
// The server checks the Firebase sign-in on every request and lets the
// owner reach only the institute whose admin phone is theirs.
//
// Set in Vercel (Project → Settings → Environment Variables), from Firebase
// console → Project settings → Your apps → the Web app:
//   VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID
//   (VITE_FIREBASE_PROJECT_ID defaults to "jeeace")
//
// For a test server on this machine only: VITE_DEV_PHONE_LOGIN=true skips
// the SMS (any 6-digit OTP works) and sends the phone as x-user-phone, which
// a server accepts only when it runs with ALLOW_PHONE_HEADER=true.
import { initializeApp } from 'firebase/app'
import {
  getAuth, RecaptchaVerifier, signInWithPhoneNumber, signOut as fbSignOut,
} from 'firebase/auth'

export const devPhoneLogin = import.meta.env.VITE_DEV_PHONE_LOGIN === 'true'

let auth = null
function firebaseAuth() {
  if (auth) return auth
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || 'jeeace'
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY
  if (!apiKey) throw new Error('Sign-in is not set up yet (VITE_FIREBASE_API_KEY is missing).')
  const app = initializeApp({
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    projectId,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  })
  auth = getAuth(app)
  auth.languageCode = 'en'
  return auth
}

const toE164 = (phone) => `+91${String(phone).replace(/\D/g, '').slice(-10)}`

let verifier = null

/**
 * Sends the OTP to [phone]. [buttonId] is the button that asked for it (the
 * invisible "I'm not a robot" check runs on it). Returns the step that takes
 * the OTP.
 */
export async function sendOtp(phone, buttonId) {
  if (devPhoneLogin) {
    return { confirm: async () => { localStorage.setItem('devPhone', toE164(phone).slice(-10)) } }
  }
  const a = firebaseAuth()
  if (!verifier) verifier = new RecaptchaVerifier(a, buttonId, { size: 'invisible' })
  try {
    const result = await signInWithPhoneNumber(a, toE164(phone), verifier)
    return { confirm: (otp) => result.confirm(otp) }
  } catch (e) {
    verifier.clear()
    verifier = null
    throw e
  }
}

/** Headers that say who is signed in, or {} when no one is. */
export async function signInHeaders() {
  if (devPhoneLogin) {
    const p = localStorage.getItem('devPhone')
    return p ? { 'x-user-phone': p } : {}
  }
  const a = firebaseAuth()
  await a.authStateReady()
  if (!a.currentUser) return {}
  return { Authorization: `Bearer ${await a.currentUser.getIdToken()}` }
}

export async function signOut() {
  localStorage.clear()
  if (!devPhoneLogin && import.meta.env.VITE_FIREBASE_API_KEY) await fbSignOut(firebaseAuth())
}

/** A friendly line for a Firebase sign-in error. */
export function otpError(e) {
  const code = (e && e.code) || ''
  if (code.includes('invalid-verification-code')) return 'That OTP is not right. Please check the SMS and try again.'
  if (code.includes('code-expired')) return 'That OTP has expired. Please ask for a new one.'
  if (code.includes('too-many-requests')) return 'Too many tries. Please wait a few minutes and try again.'
  if (code.includes('invalid-phone-number')) return 'Please enter a valid 10-digit mobile number.'
  if (code.includes('network')) return 'No internet connection. Please check and try again.'
  return (e && e.message && !code) ? e.message : 'Could not send or check the OTP. Please try again.'
}
