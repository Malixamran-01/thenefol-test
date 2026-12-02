import { useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUp, ChevronDown, Facebook, Instagram, Linkedin, Mail, MessageCircle, Youtube } from 'lucide-react'
import BrandWordmark from './BrandWordmark'

type FooterLink = { label: string; href: string }
type FooterColumn = { id: string; title: string; links: FooterLink[] }

const COLUMNS: FooterColumn[] = [
  {
    id: 'shop',
    title: 'Shop',
    links: [
      { label: 'Face', href: '#/user/face' },
      { label: 'Body', href: '#/user/body' },
      { label: 'Hair', href: '#/user/hair' },
      { label: 'Combos', href: '#/user/combos' },
      { label: 'Shop by Concern', href: '#/user/concerns' },
      { label: 'Ingredients', href: '#/user/ingredients' },
    ],
  },
  {
    id: 'company',
    title: 'Company',
    links: [
      { label: 'About us', href: '#/user/about' },
      { label: 'NEFOL Social', href: '#/user/blog' },
      { label: 'FAQ', href: '#/user/faq' },
      { label: 'Contact us', href: '#/user/contact' },
    ],
  },
  {
    id: 'legal',
    title: 'Policies',
    links: [
      { label: 'Privacy Policy', href: '#/user/privacy-policy' },
      { label: 'Refund Policy', href: '#/user/refund-policy' },
      { label: 'Shipping Policy', href: '#/user/shipping-policy' },
      { label: 'Terms & Conditions', href: '#/user/terms-of-service' },
    ],
  },
]

const XIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
)

const PinterestIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.619 11.174-.105-.949-.2-2.405.042-3.441.219-.937 1.407-5.965 1.407-5.965s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.487.535 6.624 0 12-5.373 12-12S18.627.001 12 .001z" />
  </svg>
)

const SOCIALS: { label: string; href: string; icon: ReactNode }[] = [
  { label: 'Instagram', href: 'https://www.instagram.com/nefol_official?igsh=d2NkaXk2NW92emhq&utm_source=qr', icon: <Instagram /> },
  { label: 'Facebook', href: 'https://www.facebook.com/share/1H3dWrPgcY/?mibextid=wwXIfr', icon: <Facebook /> },
  { label: 'X', href: 'https://x.com/nefol_official?s=21', icon: <XIcon /> },
  { label: 'YouTube', href: 'https://youtube.com/@nefol.official?si=4kDfx02DoJ8Lpx9F', icon: <Youtube /> },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/nefol-aesthetics-pvt-ltd/', icon: <Linkedin /> },
  { label: 'Pinterest', href: 'https://pin.it/hfoLEqFgB', icon: <PinterestIcon /> },
  { label: 'VK', href: 'https://vk.com/nefolclub', icon: <span className="nf-footer__vk">VK</span> },
]

/**
 * Site footer: a help strip (WhatsApp and email), the brand with its social links, three link columns and
 * an oversized wordmark to close the page. On phones the columns fold into tap-to-open rows.
 * Colours come from the theme's footer tokens, so it works on dark and light footers alike.
 */
export default function SiteFooter() {
  const [open, setOpen] = useState<string | null>(null)
  const year = new Date().getFullYear()

  return (
    <footer className="nf-footer">
      <div className="nf-footer__inner">
        {/* Help strip */}
        <section className="nf-footer__help" aria-labelledby="footer-help-heading">
          <div>
            <p className="nf-footer__eyebrow">Here to help</p>
            <h2 id="footer-help-heading" className="nf-footer__help-title">
              Not sure what suits your skin?
            </h2>
            <p className="nf-footer__help-text">Tell us about your skin or hair and we'll help you build the right routine.</p>
          </div>
          <div className="nf-footer__help-actions">
            <a className="nf-footer__btn nf-footer__btn--solid" href="https://wa.me/918887847213" target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" />
              Chat on WhatsApp
            </a>
            <a className="nf-footer__btn" href="mailto:support@thenefol.com">
              <Mail aria-hidden="true" />
              support@thenefol.com
            </a>
          </div>
        </section>

        <div className="nf-footer__main">
          {/* Brand */}
          <div className="nf-footer__brand">
            <a href="#/user/" aria-label="NEFOL home" className="nf-footer__logo">
              <BrandWordmark variant="footer" className="text-[30px] sm:text-[34px]" />
            </a>
            <p className="nf-footer__about">
              Natural and safe skincare for every skin type, made with botanicals and a lot of care.
            </p>
            <a href="#/user/about" className="nf-footer__story">
              Our story
              <ArrowRight aria-hidden="true" />
            </a>
            <ul className="nf-footer__socials" aria-label="NEFOL on social media">
              {SOCIALS.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`NEFOL on ${s.label}`} title={s.label}>
                    {s.icon}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Link columns: headings on desktop, tap-to-open rows on phones */}
          <nav className="nf-footer__cols" aria-label="Footer">
            {COLUMNS.map((col) => {
              const isOpen = open === col.id
              const listId = `footer-col-${col.id}`
              return (
                <div key={col.id} className="nf-footer__col" data-open={isOpen || undefined}>
                  <h3 className="nf-footer__col-title">{col.title}</h3>
                  <button
                    type="button"
                    className="nf-footer__col-toggle"
                    aria-expanded={isOpen}
                    aria-controls={listId}
                    onClick={() => setOpen(isOpen ? null : col.id)}
                  >
                    {col.title}
                    <ChevronDown aria-hidden="true" />
                  </button>
                  <div className="nf-footer__col-body">
                    <ul id={listId} className="nf-footer__links">
                      {col.links.map((l) => (
                        <li key={l.href}>
                          <a href={l.href}>{l.label}</a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )
            })}
          </nav>
        </div>
      </div>

      {/* Oversized wordmark to close the page */}
      <div className="nf-footer__mark" aria-hidden="true">
        NEF<span>ö</span>L
      </div>

      <div className="nf-footer__bar">
        <p>
          © 2024–{year} NEFOL. <span className="nf-footer__credit">Powered by Divyan Technologies Private Limited</span>
        </p>
        <button type="button" className="nf-footer__top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          Back to top
          <ArrowUp aria-hidden="true" />
        </button>
      </div>
    </footer>
  )
}
