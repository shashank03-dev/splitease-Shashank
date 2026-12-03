import { useId, useState } from 'react'
import {
  MAX_ACCOUNT_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
} from '../utils/authUtils'
import Notice from './Notice'
import {
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  LogoMark,
} from './ui/Icons'

function FieldError({ id, message }) {
  if (!message) {
    return null
  }

  return (
    <p className="field-error" id={id} role="alert">
      <AlertCircleIcon size={15} />
      <span>{message}</span>
    </p>
  )
}

function AuthField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  placeholder,
  maxLength,
  hint,
  error,
  disabled,
  inputRef,
  revealable = false,
}) {
  const [isRevealed, setIsRevealed] = useState(false)
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ')
  const revealLabel = `${isRevealed ? 'Hide' : 'Show'} ${label.toLowerCase()}`

  const input = (
    <input
      ref={inputRef}
      id={id}
      className={`text-input${error ? ' text-input--error' : ''}`}
      type={revealable ? (isRevealed ? 'text' : 'password') : type}
      value={value}
      onChange={onChange}
      autoComplete={autoComplete}
      placeholder={placeholder}
      maxLength={maxLength}
      required
      disabled={disabled}
      aria-invalid={Boolean(error) || undefined}
      aria-describedby={describedBy || undefined}
    />
  )

  return (
    <div className="auth-field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {revealable ? (
        <div className="password-field">
          {input}
          <button
            className="password-toggle"
            type="button"
            onClick={() => setIsRevealed((current) => !current)}
            aria-label={revealLabel}
            aria-controls={id}
            title={revealLabel}
            disabled={disabled}
          >
            {isRevealed ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
          </button>
        </div>
      ) : (
        input
      )}
      {hint ? (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      <FieldError id={errorId} message={error} />
    </div>
  )
}

export default function AuthScreen({
  onLogin,
  onRegister,
  isSubmitting,
  error,
  notice,
  onClearFeedback,
}) {
  const [mode, setMode] = useState('login')
  const [loginValues, setLoginValues] = useState({ email: '', password: '' })
  const [registerValues, setRegisterValues] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [fieldError, setFieldError] = useState(null)
  const baseId = useId()

  const isLogin = mode === 'login'

  function switchMode(nextMode) {
    setMode(nextMode)
    setFieldError(null)
    onClearFeedback()
  }

  async function handleLogin(event) {
    event.preventDefault()

    const result = await onLogin(loginValues)

    if (!result.ok) {
      setFieldError(
        result.field
          ? { field: result.field, message: result.message }
          : null,
      )
    } else {
      setFieldError(null)
    }
  }

  async function handleRegister(event) {
    event.preventDefault()

    const result = await onRegister(registerValues)

    if (!result.ok) {
      setFieldError(
        result.field
          ? { field: result.field, message: result.message }
          : null,
      )
    } else {
      setFieldError(null)
    }
  }

  const updateLogin = (field) => (event) => {
    setLoginValues((current) => ({ ...current, [field]: event.target.value }))
    setFieldError(null)
    onClearFeedback()
  }

  const updateRegister = (field) => (event) => {
    setRegisterValues((current) => ({
      ...current,
      [field]: event.target.value,
    }))
    setFieldError(null)
    onClearFeedback()
  }

  const fieldMessage = (field) =>
    fieldError?.field === field ? fieldError.message : ''

  return (
    <div className="auth-shell" id="top">
      <header className="auth-header container">
        <span className="brand">
          <span className="brand__mark" aria-hidden="true">
            <LogoMark size={21} />
          </span>
          <span className="brand__name">SplitEasy</span>
        </span>
        <span className="auth-header__note">Equal splits, clearly.</span>
      </header>

      <main className="auth-main container">
        <section className="auth-intro" aria-labelledby="auth-title">
          <p className="eyebrow">Shared expenses, sorted</p>
          <h1 className="auth-title" id="auth-title">
            Split the bill.
            <br />
            <em>Keep the peace.</em>
          </h1>
          <p className="auth-copy">
            One quiet place for trips, flats and dinners. Log who paid, see the
            honest maths, and settle up without the group-chat archaeology.
          </p>

          <ul className="auth-points">
            <li>
              <span className="auth-point__number">01</span>
              <span>Private groups, visible only to your account.</span>
            </li>
            <li>
              <span className="auth-point__number">02</span>
              <span>Equal shares calculated to the paisa.</span>
            </li>
            <li>
              <span className="auth-point__number">03</span>
              <span>A clear list of who pays whom.</span>
            </li>
          </ul>
        </section>

        <section className="auth-card" aria-label="Account access">
          <div className="auth-tabs" role="tablist" aria-label="Account action">
            <button
              className={`auth-tab${isLogin ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={isLogin}
              onClick={() => switchMode('login')}
            >
              Log in
            </button>
            <button
              className={`auth-tab${!isLogin ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={!isLogin}
              onClick={() => switchMode('register')}
            >
              Create account
            </button>
          </div>

          <div className="auth-card__body">
            <div className="auth-card__heading">
              <h2>{isLogin ? 'Welcome back.' : 'Start a ledger.'}</h2>
              <p>
                {isLogin
                  ? 'Use the email and password you registered with.'
                  : 'Your groups and expenses stay tied to this account.'}
              </p>
            </div>

            {notice ? (
              <Notice
                message={notice}
                tone="info"
                onDismiss={onClearFeedback}
              />
            ) : null}

            {error && !fieldError ? (
              <Notice
                message={error}
                tone="danger"
                onDismiss={onClearFeedback}
              />
            ) : null}

            {isLogin ? (
              <form className="auth-form" onSubmit={handleLogin} noValidate>
                <AuthField
                  id={`${baseId}-login-email`}
                  label="Email"
                  type="email"
                  value={loginValues.email}
                  onChange={updateLogin('email')}
                  autoComplete="email"
                  placeholder="you@example.com"
                  error={fieldMessage('email')}
                  disabled={isSubmitting}
                />

                <AuthField
                  id={`${baseId}-login-password`}
                  label="Password"
                  type="password"
                  value={loginValues.password}
                  onChange={updateLogin('password')}
                  autoComplete="current-password"
                  placeholder="Your password"
                  error={fieldMessage('password')}
                  disabled={isSubmitting}
                  revealable
                />

                <button
                  className="button button--primary auth-submit"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Logging in…' : 'Log in'}
                </button>
              </form>
            ) : (
              <form className="auth-form" onSubmit={handleRegister} noValidate>
                <AuthField
                  id={`${baseId}-register-name`}
                  label="Name"
                  value={registerValues.name}
                  onChange={updateRegister('name')}
                  autoComplete="name"
                  placeholder="e.g. Shashank"
                  maxLength={MAX_ACCOUNT_NAME_LENGTH}
                  error={fieldMessage('name')}
                  disabled={isSubmitting}
                />

                <AuthField
                  id={`${baseId}-register-email`}
                  label="Email"
                  type="email"
                  value={registerValues.email}
                  onChange={updateRegister('email')}
                  autoComplete="email"
                  placeholder="you@example.com"
                  error={fieldMessage('email')}
                  disabled={isSubmitting}
                />

                <AuthField
                  id={`${baseId}-register-password`}
                  label="Password"
                  type="password"
                  value={registerValues.password}
                  onChange={updateRegister('password')}
                  autoComplete="new-password"
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  hint={`Use ${MIN_PASSWORD_LENGTH}–72 characters.`}
                  error={fieldMessage('password')}
                  disabled={isSubmitting}
                  revealable
                />

                <AuthField
                  id={`${baseId}-register-confirm`}
                  label="Confirm password"
                  type="password"
                  value={registerValues.confirmPassword}
                  onChange={updateRegister('confirmPassword')}
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  error={fieldMessage('confirmPassword')}
                  disabled={isSubmitting}
                  revealable
                />

                <button
                  className="button button--primary auth-submit"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Creating account…' : 'Create account'}
                </button>
              </form>
            )}

            <p className="auth-switch">
              {isLogin ? 'New to SplitEasy?' : 'Already have an account?'}{' '}
              <button
                className="auth-switch__link"
                type="button"
                onClick={() => switchMode(isLogin ? 'register' : 'login')}
              >
                {isLogin ? 'Create an account' : 'Log in instead'}
              </button>
            </p>
          </div>

          <p className="auth-card__footnote">
            Passwords are hashed with bcrypt. Your token is stored only in this
            browser.
          </p>
        </section>
      </main>
    </div>
  )
}
