import { LogoMark, LogOutIcon } from './ui/Icons'

export default function Header({ user, onLogout, onHome, showHome = false }) {
  const firstName = user?.name?.split(/\s+/)[0] ?? ''

  return (
    <header className="site-header">
      <nav className="container site-nav" aria-label="Primary">
        {onHome ? (
          <button
            className="brand brand--button"
            type="button"
            onClick={onHome}
            aria-label="SplitEasy, back to your groups"
          >
            <span className="brand__mark" aria-hidden="true">
              <LogoMark size={21} />
            </span>
            <span className="brand__name">SplitEasy</span>
          </button>
        ) : (
          <span className="brand">
            <span className="brand__mark" aria-hidden="true">
              <LogoMark size={21} />
            </span>
            <span className="brand__name">SplitEasy</span>
          </span>
        )}

        {user ? (
          <div className="site-nav__account">
            {showHome ? (
              <button
                className="site-nav__link site-nav__link--quiet"
                type="button"
                onClick={onHome}
              >
                All groups
              </button>
            ) : null}

            <span className="site-nav__user" title={user.email}>
              <span className="site-nav__user-dot" aria-hidden="true" />
              <span className="site-nav__user-name">{firstName}</span>
            </span>

            <button
              className="site-nav__logout"
              type="button"
              onClick={onLogout}
            >
              <LogOutIcon size={15} />
              <span>Log out</span>
            </button>
          </div>
        ) : null}
      </nav>
    </header>
  )
}
