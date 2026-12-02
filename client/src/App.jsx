import { useCallback, useEffect, useState } from 'react'
import AuthScreen from './components/AuthScreen'
import DataState from './components/DataState'
import GroupPage from './components/GroupPage'
import GroupsPage from './components/GroupsPage'
import Header from './components/Header'
import { useAuth } from './hooks/useAuth'
import { useGroups } from './hooks/useGroups'
import { UNAUTHORIZED_EVENT } from './services/apiClient'

const SELECTED_GROUP_KEY = 'splitease.selectedGroup'

function readSelectedGroupId() {
  try {
    return globalThis.sessionStorage?.getItem(SELECTED_GROUP_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeSelectedGroupId(groupId) {
  try {
    if (groupId) {
      globalThis.sessionStorage?.setItem(SELECTED_GROUP_KEY, groupId)
    } else {
      globalThis.sessionStorage?.removeItem(SELECTED_GROUP_KEY)
    }
  } catch {
    // Selection persistence is a convenience; losing it only returns the user
    // to the group list after a refresh.
  }
}

function SplashScreen() {
  return (
    <div className="splash" role="status" aria-live="polite">
      <span className="splash__mark" aria-hidden="true">
        S
      </span>
      <p className="splash__title">SplitEasy</p>
      <span className="data-state__spinner" aria-hidden="true" />
      <p className="splash__copy">Restoring your session…</p>
    </div>
  )
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p className="site-footer__note">
          Your groups and expenses are stored in MongoDB and scoped to your
          account.
        </p>
        <p className="site-footer__meta">SplitEasy · equal splits, clearly.</p>
      </div>
    </footer>
  )
}

/**
 * Mounted only while authenticated, so every login starts with a fresh group
 * list and no state from the previous account can flash on screen.
 */
function AuthenticatedApp({ user, onLogout }) {
  const {
    groups,
    isLoading: isGroupsLoading,
    hasLoaded: hasLoadedGroups,
    loadError: groupsLoadError,
    isCreating,
    deletingId,
    addGroup,
    removeGroup,
    retry: retryGroups,
  } = useGroups()

  const [selectedGroupId, setSelectedGroupId] = useState(readSelectedGroupId)
  const selectedGroup =
    groups.find((group) => group.id === selectedGroupId) ?? null
  const isOpeningSelectedGroup =
    Boolean(selectedGroupId) && !hasLoadedGroups && !groupsLoadError

  const closeGroup = useCallback(() => {
    setSelectedGroupId('')
    writeSelectedGroupId('')
    globalThis.scrollTo?.({ top: 0, behavior: 'smooth' })
  }, [])

  const openGroup = useCallback((group) => {
    setSelectedGroupId(group.id)
    writeSelectedGroupId(group.id)
    globalThis.scrollTo?.({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    function clearSelectionOnExpiry() {
      setSelectedGroupId('')
      writeSelectedGroupId('')
    }

    globalThis.addEventListener?.(UNAUTHORIZED_EVENT, clearSelectionOnExpiry)

    return () => {
      globalThis.removeEventListener?.(
        UNAUTHORIZED_EVENT,
        clearSelectionOnExpiry,
      )
    }
  }, [])

  const handleLogout = useCallback(() => {
    setSelectedGroupId('')
    writeSelectedGroupId('')
    onLogout()
  }, [onLogout])

  const handleDeleteGroup = useCallback(
    async (group) => {
      const result = await removeGroup(group.id)

      if (result.ok && selectedGroupId === group.id) {
        setSelectedGroupId('')
        writeSelectedGroupId('')
      }

      return result
    },
    [removeGroup, selectedGroupId],
  )

  return (
    <div className="app-shell" id="top">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <Header
        user={user}
        onLogout={handleLogout}
        onHome={closeGroup}
        showHome={Boolean(selectedGroup)}
      />

      {isOpeningSelectedGroup ? (
        <main className="container opening-state" id="main-content">
          <DataState
            status="loading"
            title="Opening your group…"
            message="Restoring the ledger you had open."
          />
        </main>
      ) : selectedGroup ? (
        <GroupPage
          key={selectedGroup.id}
          group={selectedGroup}
          onBack={closeGroup}
          onDeleteGroup={handleDeleteGroup}
        />
      ) : (
        <GroupsPage
          groups={groups}
          isLoading={isGroupsLoading}
          hasLoaded={hasLoadedGroups}
          loadError={groupsLoadError}
          isCreating={isCreating}
          deletingId={deletingId}
          onCreateGroup={addGroup}
          onDeleteGroup={handleDeleteGroup}
          onRetry={retryGroups}
          onOpenGroup={openGroup}
        />
      )}

      <SiteFooter />
    </div>
  )
}

export default function App() {
  const auth = useAuth()

  if (auth.status === 'restoring') {
    return <SplashScreen />
  }

  if (!auth.isAuthenticated) {
    return (
      <AuthScreen
        onLogin={auth.login}
        onRegister={auth.register}
        isSubmitting={auth.isSubmitting}
        error={auth.error}
        notice={auth.notice}
        onClearFeedback={auth.clearFeedback}
      />
    )
  }

  return <AuthenticatedApp user={auth.user} onLogout={auth.logout} />
}
