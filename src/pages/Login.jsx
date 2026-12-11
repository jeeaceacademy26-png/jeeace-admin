import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../api'
import { sendOtp, otpError, signOut, devPhoneLogin } from '../auth'

// Step 1: mobile number → OTP by SMS. Step 2: the OTP. The server then finds
// the institute whose admin phone this is (and asks for the coaching code
// only if the number runs more than one).
export default function Login() {
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState(null) // the OTP step, once the SMS is sent
  const [needCode, setNeedCode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const digits = phone.replace(/\D/g, '')

  async function handleSendOtp(e) {
    e.preventDefault()
    setError('')
    if (digits.length !== 10) { setError('Please enter your 10-digit mobile number.'); return }
    setLoading(true)
    try {
      setStep(await sendOtp(digits, 'otp-button'))
    } catch (err) {
      setError(otpError(err))
    } finally {
      setLoading(false)
    }
  }

  async function finishLogin(coachingCode) {
    try {
      const data = await login(coachingCode)
      localStorage.setItem('adminPhone',   data.adminPhone)
      localStorage.setItem('coachingId',   data.coachingId)
      localStorage.setItem('coachingName', data.coachingName)
      navigate('/dashboard')
    } catch (err) {
      if (err.data?.code === 'code_needed') {
        setNeedCode(true)
        setError('This number runs more than one institute. Enter the coaching code.')
      } else if (err.data?.code === 'not_owner') {
        await signOut()
        setStep(null)
        setOtp('')
        setError(coachingCode
          ? 'That coaching code does not belong to this number.'
          : 'This number is not the admin of any institute. Please contact PadhaloBhai.')
      } else {
        setError('Could not reach the server. Please try again.')
      }
    }
  }

  async function handleVerify(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (!needCode) {
        if (!/^\d{6}$/.test(otp)) { setError('Please enter the 6-digit OTP.'); return }
        await step.confirm(otp)
      }
      await finishLogin(needCode ? code.trim().toUpperCase() : '')
    } catch (err) {
      setError(otpError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-indigo-50 to-white">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center text-white font-black text-xl mx-auto mb-4 shadow-lg shadow-indigo-200">PB</div>
          <h1 className="text-2xl font-bold text-gray-900">PadhaloBhai Admin</h1>
          <p className="text-sm text-gray-500 mt-1">Coaching Management Portal</p>
        </div>

        <div className="card p-6">
          {!step ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="label">Admin Mobile Number</label>
                <input
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="10-digit mobile number"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  required
                />
                <p className="text-xs text-gray-400 mt-1.5">The number registered as your institute's admin. We'll send an OTP by SMS.</p>
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
              )}

              <button id="otp-button" type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5">
                {loading ? 'Sending OTP...' : 'Send OTP →'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-4">
              <p className="text-sm text-gray-600">
                OTP sent to <span className="font-semibold">+91 {digits}</span>.{' '}
                <button type="button" className="text-primary font-medium" onClick={() => { setStep(null); setOtp(''); setNeedCode(false); setError('') }}>
                  Change
                </button>
              </p>
              {!needCode ? (
                <div>
                  <label className="label">OTP</label>
                  <input
                    className="input tracking-widest"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="6-digit OTP"
                    value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                    autoFocus
                    required
                  />
                  {devPhoneLogin && <p className="text-xs text-amber-600 mt-1.5">Test server: any 6 digits work.</p>}
                </div>
              ) : (
                <div>
                  <label className="label">Coaching Code</label>
                  <input
                    className="input uppercase"
                    type="text"
                    placeholder="e.g. ALLEN-2025"
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    autoFocus
                    required
                  />
                </div>
              )}

              {error && (
                <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5">
                {loading ? 'Verifying...' : 'Login →'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          PadhaloBhai · Admin Portal · Only for authorized staff
        </p>
      </div>
    </div>
  )
}
