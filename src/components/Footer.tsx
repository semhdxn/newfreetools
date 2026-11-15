import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Facebook } from 'lucide-react';
import { GA_CONFIGURED, trackEvent, trackingEnabledFor } from '@/lib/analytics';
import { TOOL_LABELS, type ToolId } from '@/lib/storage';
import { premiumUrl, premiumSignupUrl, contactUrl } from '@/lib/links';
import { Button } from '@/components/ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Footer() {
  const slug = useLocation().pathname.replace(/^\//, '').split('/')[0];
  const toolId = slug in TOOL_LABELS ? (slug as ToolId) : null;
  const showCookieSettings = GA_CONFIGURED && (toolId ? trackingEnabledFor(toolId) : true);
  // Pupil Voice is completed by the young person themself and is kept free of
  // ads, affiliate links and upsell copy on every screen, the footer included.
  const isPupilVoice = toolId === 'student-voice';
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');

  const handleEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) { setEmailError('Enter a valid email address.'); return; }
    trackEvent('premium_cta_click', { tool: toolId ?? 'home', location: 'footer_email' });
    window.location.href = premiumSignupUrl(email, 'footer_email', toolId ?? 'home');
  };

  return (
    <footer className="mx-auto mt-12 w-full max-w-4xl border-t border-border px-4 py-6 text-xs text-muted-foreground sm:px-6">
      {!isPupilVoice && (
        <>
          <p>
            As an Amazon Associate, SEMH.co.uk earns from qualifying purchases. Product links are affiliate links (#ad) and
            never an endorsement of a brand.
          </p>
          <p className="mt-2">
            Adverts and affiliate links help keep these free tools free; they never appear on Pupil Voice.
          </p>
          <div className="mt-3 rounded-lg border border-border bg-card px-3 py-2.5">
            <p className="font-semibold text-foreground">Free tools vs. the full SEMH Toolkit</p>
            <p className="mt-1">
              Free, here: a one-off check per visit, nothing saved, supported by ads. The{' '}
              <a className="underline" href={premiumUrl('footer', toolId ?? 'home')}>full SEMH Toolkit</a>{' '}
              adds secure records for each young person, progress tracked over time, professional PDF reports and
              an ad-free experience — from £9.99/month or £100/year.
            </p>
            <form onSubmit={handleEmailSubmit} noValidate className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
              <div className="flex-1">
                <label htmlFor="footer-email" className="sr-only">Email address</label>
                <input
                  id="footer-email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  autoComplete="email"
                />
                {emailError && <p className="mt-1 text-destructive">{emailError}</p>}
              </div>
              <Button type="submit" variant="accent" size="sm" className="shrink-0">
                Continue to sign up
              </Button>
            </form>
            <p className="mt-2">
              This takes you to the SEMH Toolkit's own sign-up, which will have your email — this site never stores
              or sends it anywhere itself. See their{' '}
              <a className="underline" href="https://toolkit.semh.co.uk/#/privacy">Privacy Policy</a>.
            </p>
          </div>
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-4">
        <Link className="inline-block py-2 underline hover:text-foreground" to="/privacy">Privacy Policy</Link>
        <Link className="inline-block py-2 underline hover:text-foreground" to="/faq">FAQs</Link>
        <a className="inline-block py-2 underline hover:text-foreground" href={contactUrl('footer', toolId ?? 'home')}>
          Contact us
        </a>
        <a
          className="inline-flex items-center gap-1.5 py-2 underline hover:text-foreground"
          href="https://www.facebook.com/SemhCoUk/"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Facebook className="h-3.5 w-3.5" /> Facebook
        </a>
        {showCookieSettings && (
          <button
            type="button"
            className="py-2 underline hover:text-foreground"
            onClick={() => (window as unknown as { googlefc?: { showRevocationMessage?: () => void } }).googlefc?.showRevocationMessage?.()}
          >
            Cookie settings
          </button>
        )}
        <span>© {new Date().getFullYear()} SEMH.co.uk</span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-4">
        <span>SEMH Toolkit (toolkit.semh.co.uk):</span>
        <a className="inline-block py-2 underline hover:text-foreground" href="https://toolkit.semh.co.uk/#/privacy">
          Privacy Policy
        </a>
        <a className="inline-block py-2 underline hover:text-foreground" href="https://toolkit.semh.co.uk/#/cookie-policy">
          Cookie Policy
        </a>
        <a className="inline-block py-2 underline hover:text-foreground" href="https://toolkit.semh.co.uk/#/terms">
          Terms of Service
        </a>
      </div>
      <p className="mt-4 border-t border-border pt-4">
        WE-SEMH LTD. Company number 17438775. Registered address: 71-75 Shelton Street, Covent Garden, London,
        United Kingdom, WC2H 9JQ.
      </p>
    </footer>
  );
}
