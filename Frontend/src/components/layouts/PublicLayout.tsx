import { useState } from 'react'
import { AtSign, Camera, Link2, Mail, MapPin, Menu, Phone, Smartphone, X } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from '../../i18n'
import { APP_PROMO } from '../../features/home/homeConfig'
import { company, openCompanyEmail } from '../../config/company'

const publicLinks = [
  { to: '/', label: 'nav.home', end: true },
  { to: '/vehicles', label: 'nav.vehicles' },
  { to: '/about', label: 'nav.about' },
  { to: '/contact', label: 'nav.contact' },
]

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { t, language, setLanguage } = useTranslation()
  return (
    <div className="public-layout">
      <header className="public-header">
        <div className="public-header__inner">
          <Link aria-label={company.name} className="brand" to="/">
            <img alt="" aria-hidden="true" className="brand__mark" src="/Car%20hire%20logo.jfif" />
            <span className="brand__name">{company.name}</span>
          </Link>
          <nav aria-label={t('nav.primary')} className={menuOpen ? 'public-nav is-open' : 'public-nav'}>
            {publicLinks.map(({ to, label, end }) => (
              <NavLink end={end} key={to} onClick={() => setMenuOpen(false)} to={to}>
                {t(label)}
              </NavLink>
            ))}
          </nav>
          <a aria-label={`${t('nav.help')} ${company.phone}`} className="header-help" href={`tel:${company.phone.replace(/\D/g, '')}`}>
            <span className="header-help__icon"><Phone aria-hidden="true" size={18} /></span>
            <span><small>{t('nav.help')}</small><strong>{company.phone}</strong></span>
          </a>
          <label className="language-switcher">
            <span className="sr-only">{t('language.label')}</span>
            <select aria-label={t('language.label')} onChange={(event) => setLanguage?.(event.target.value as 'en' | 'sw')} value={language}>
              <option value="en">{t('language.english')}</option>
              <option value="sw">{t('language.swahili')}</option>
            </select>
          </label>
          <button aria-expanded={menuOpen} aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')} className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} type="button">
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <main className="public-main"><Outlet /></main>

      <footer className="public-footer">
        <div className={APP_PROMO ? 'public-footer__main' : 'public-footer__main public-footer__main--no-app'}>
          <section className="footer-about">
            <Link aria-label={company.name} className="brand brand--footer" to="/">
              <img alt="" aria-hidden="true" className="brand__mark" src="/Car%20hire%20logo.jfif" />
              <span className="brand__name">{company.name}</span>
            </Link>
            <p>{t('footer.tagline')}</p>
            {Object.values(company.socialLinks).some(Boolean) && <div className="footer-social" aria-label={t('footer.social')}>
              {company.socialLinks.instagram && <a aria-label={t('footer.instagram')} href={company.socialLinks.instagram}><Camera aria-hidden="true" size={18} /></a>}
              {company.socialLinks.facebook && <a aria-label={t('footer.facebook')} href={company.socialLinks.facebook}><AtSign aria-hidden="true" size={18} /></a>}
              {company.socialLinks.linkedin && <a aria-label={t('footer.linkedin')} href={company.socialLinks.linkedin}><Link2 aria-hidden="true" size={18} /></a>}
            </div>}
          </section>
          <section className="footer-contact">
            <h2>{t('footer.address')}</h2>
            <p><span className="footer-icon"><MapPin aria-hidden="true" size={17} /></span>{company.address}</p>
            <p><span className="footer-icon"><Mail aria-hidden="true" size={17} /></span><button className="footer-email-action" onClick={openCompanyEmail} type="button">{t('footer.email')}</button></p>
            <p><span className="footer-icon"><Phone aria-hidden="true" size={17} /></span><a href={`tel:${company.phone.replace(/\D/g, '')}`}>{company.phone}</a></p>
          </section>
          <section className="footer-links">
            <h2>{t('footer.links')}</h2>
            {publicLinks.map(({ to, label }) => <Link key={to} to={to}>{t(label)}</Link>)}
          </section>
          <section className="footer-vehicles">
            <h2>{t('footer.vehicleList')}</h2>
            <Link to="/vehicles">{t('footer.suvs')}</Link>
            <Link to="/vehicles">{t('footer.sedans')}</Link>
            <Link to="/vehicles">{t('footer.vans')}</Link>
          </section>
          {APP_PROMO && <section className="footer-download">
            <h2>{t('footer.download')}</h2>
            <a className="app-badge" href="#download"><Smartphone size={19} /><span><small>{t('footer.availableOn')}</small><b>{t('footer.appStore')}</b></span></a>
            <a className="app-badge" href="#download"><Smartphone size={19} /><span><small>{t('footer.getItOn')}</small><b>{t('footer.googlePlay')}</b></span></a>
          </section>}
        </div>
        <div className="public-footer__bottom"><span>© {new Date().getFullYear()} {company.name}. {t('footer.copyright')}</span><span>{t('footer.tagline')}</span></div>
      </footer>
    </div>
  )
}