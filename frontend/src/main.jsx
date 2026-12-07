import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowRight, ChevronRight, CircleHelp, Fingerprint, Menu, ShieldCheck, X } from 'lucide-react'
import '@fontsource-variable/inter'
import './styles.css'
import { api, store } from './api'
import { pages } from './navigation'
import { Dashboard } from './pages/Dashboard'
import { Identity, Accounts } from './pages/Identity'
import { Scam, Profile, ImageAnalysis } from './pages/Checks'
import { Report } from './pages/Report'
import { Safety, How, Future } from './pages/Learn'

const components = [Dashboard, Identity, Accounts, Profile, ImageAnalysis, Scam, Report, Safety, How, Future]
const safety = pages.slice(1, 7)
const learn = pages.slice(7)

function Brand({ onClick }) {
  return <Link className="brand" to="/" onClick={onClick}>
    <span className="brand-symbol"><ShieldCheck size={23} strokeWidth={2.2} aria-hidden="true" /></span>
    <span>Digital Kavach <b>AI</b><small>SHELD NETWORK</small></span>
  </Link>
}

function NavItems({ close }) {
  const navItem = ({ path, title, icon: Icon }) => <NavLink to={path} end={path === '/'} key={path} onClick={close}>
    <Icon size={18} strokeWidth={1.8} aria-hidden="true" /><span>{title}</span>
  </NavLink>
  return <nav className="navigation" aria-label="Main navigation">
    {navItem(pages[0])}
    <div className="nav-label">Safety tools</div>{safety.map(navItem)}
    <div className="nav-label">Learn</div>{learn.map(navItem)}
  </nav>
}

function SideContent({ close }) {
  return <>
    <Brand onClick={close} />
    <NavItems close={close} />
    <Link to="/safety" onClick={close} className="sidebar-help">
      <CircleHelp size={19} aria-hidden="true" />
      <span><strong>Need help?</strong><small>National Cyber Crime Helpline</small><b>1930 <ArrowRight size={13} aria-hidden="true" /></b></span>
    </Link>
  </>
}

function Shell() {
  const { pathname } = useLocation()
  const page = pages.find(item => item.path === pathname.replace(/\/$/, '') || item.path === pathname)
  const [identity, setIdentityState] = useState(() => store.identity)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const dialog = useRef(null)
  const main = useRef(null)
  const lastPath = useRef(pathname)
  const setIdentity = value => {
    store.identity = value
    setIdentityState(value)
  }
  useEffect(() => {
    if (!identity) return
    let active = true
    api.get(`/api/identity/${encodeURIComponent(identity)}`).catch(error => {
      if (active && error.status === 404 && store.identity === identity) setIdentity(null)
    })
    return () => { active = false }
  }, [identity])
  useEffect(() => {
    document.title = `${page?.title || 'Page unavailable'} | Digital Kavach AI`
    if (lastPath.current !== pathname) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      main.current?.focus({ preventScroll: true })
      lastPath.current = pathname
    }
  }, [pathname, page])
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeAtDesktop = event => { if (event.matches) dialog.current?.close() }
    desktop.addEventListener('change', closeAtDesktop)
    return () => desktop.removeEventListener('change', closeAtDesktop)
  }, [])

  const closeDrawer = () => dialog.current?.close()
  return <div className="shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar"><SideContent /></aside>
    <dialog id="mobile-menu" ref={dialog} className="drawer sidebar" aria-label="Navigation"
      onClose={() => setDrawerOpen(false)} onClick={e => { if (e.target === dialog.current) closeDrawer() }}>
      <div className="drawer-content">
        <button type="button" className="icon-button close-menu" onClick={closeDrawer} aria-label="Close navigation"><X size={22} /></button>
        <SideContent close={closeDrawer} />
      </div>
    </dialog>
    <div className="workspace">
      <div className="topbar">
        <div className="breadcrumb">
          <button type="button" className="icon-button menu-trigger" onClick={() => {
            dialog.current.showModal()
            setDrawerOpen(true)
          }} aria-label="Open navigation" aria-controls="mobile-menu" aria-expanded={drawerOpen}><Menu size={22} /></button>
          <span className="crumb-root">Workspace</span><ChevronRight className="crumb-root" size={14} aria-hidden="true" />
          <span className="crumb-current">{page?.title || 'Page unavailable'}</span>
        </div>
        <Link to="/identity" className={`identity-chip${identity ? ' is-active' : ''}`}>
          <Fingerprint size={16} aria-hidden="true" /><span>{identity ? 'Demo identity active' : 'Create demo identity'}</span>
        </Link>
      </div>
      <main id="main-content" tabIndex={-1} ref={main} className="content">
        <div className="demo-banner"><ShieldCheck size={17} aria-hidden="true" /><span><strong>Demonstration prototype</strong><span className="banner-detail">Identity verification and report review are simulated. Use fictional data.</span></span><Link to="/how">About this demo <ArrowRight size={13} aria-hidden="true" /></Link></div>
        <div className="page-body" key={pathname}>
          <Routes>
            {pages.map(({ path }, index) => {
              const Component = components[index]
              return <Route key={path} path={path} element={<Component identity={identity} setIdentity={setIdentity} />} />
            })}
            <Route path="*" element={<div className="panel"><h1>Page unavailable</h1><Link to="/" className="btn btn-primary">Go to dashboard</Link></div>} />
          </Routes>
        </div>
        <footer className="footer"><span>Digital Kavach AI · SHELD NETWORK</span><Link to="/safety">Safety recommendations <ArrowRight size={14} aria-hidden="true" /></Link></footer>
      </main>
    </div>
  </div>
}

// Preserve bookmarks from the original hash-based demo.
if (location.hash.startsWith('#/')) {
  const legacy = location.hash.slice(1)
  if (pages.some(({ path }) => path === legacy.split('?')[0])) history.replaceState(null, '', legacy)
}

createRoot(document.getElementById('root')).render(<BrowserRouter><Shell /></BrowserRouter>)
