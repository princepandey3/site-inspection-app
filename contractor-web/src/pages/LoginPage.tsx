import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/PortalLayout';
import { SITE_PHOTOS } from '../data/mockData';
import { loginContractor } from '../services/api';

interface LoginPageProps {
  onLoginSuccess?: () => void;
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('ops@abccontractors.com');
  const [password, setPassword] = useState('Contractor@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [status, setStatus] = useState<{ text: string; isError: boolean } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setStatus({
        text: 'Enter both your email address and password to sign in.',
        isError: true,
      });
      return;
    }

    try {
      await loginContractor(email.trim(), password);
      onLoginSuccess?.();
      setStatus({
        text: 'Credentials verified. Redirecting to Contractor RFI Dashboard...',
        isError: false,
      });
      setTimeout(() => {
        navigate('/dashboard');
      }, 300);
    } catch (err) {
      const msg = (err as Error).message || 'Invalid email or password.';
      setStatus({
        text:
          msg === 'Failed to fetch'
            ? 'Cannot connect to backend server. Start the backend server before signing in.'
            : msg,
        isError: true,
      });
    }
  };

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      {/* Left Branding & Highway Construction Visual Panel */}
      <section className="relative lg:col-span-6 bg-primary text-on-primary flex flex-col justify-between p-5 sm:p-8 lg:p-12 overflow-hidden min-h-[210px] sm:min-h-[260px] lg:min-h-96">
        <img
          src={SITE_PHOTOS.hero}
          alt="Multi-lane highway overpass and concrete bridge under construction"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-primary-10 via-primary/75 to-primary/40"
          aria-hidden="true"
        />

        {/* Top Left Brand Mark */}
        <header className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-surface-container-lowest/10 border border-on-primary/20 flex items-center justify-center">
            <BrandMark className="w-6 h-6 text-on-primary" />
          </div>
          <div className="flex flex-col">
            <span className="text-[16px] font-semibold text-on-primary tracking-tight">
              SiteInspect
            </span>
            <span className="text-[12px] font-medium text-primary-90">
              Highway RFI Management
            </span>
          </div>
        </header>

        {/* Bottom Left Value Proposition */}
        <div className="relative z-10 flex flex-col gap-2 sm:gap-4 max-w-xl pt-6 lg:pt-12">
          <h1 className="text-[24px] leading-[30px] sm:text-[28px] sm:leading-[36px] lg:text-[36px] lg:leading-[44px] font-bold tracking-tight text-on-primary text-balance">
            Manage Your Site Inspections.
          </h1>
          <p className="text-[14px] leading-[20px] sm:text-[16px] sm:leading-[24px] text-primary-90 text-pretty max-w-lg">
            Submit inspection requests, track approvals and collaborate with your engineering team.
          </p>
        </div>
      </section>

      {/* Right Login Form Panel */}
      <section className="lg:col-span-6 bg-surface flex flex-col justify-between p-4 sm:p-8 lg:p-10">
        <div className="flex-1 flex items-center justify-center py-2 sm:py-6">
          <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 sm:p-8 lg:p-10 shadow-sm flex flex-col gap-6 sm:gap-8">
            {/* Panel Header */}
            <div className="flex flex-col gap-6">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded bg-primary flex items-center justify-center shrink-0">
                  <BrandMark className="w-5 h-5 text-on-primary" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[16px] font-semibold text-primary">SiteInspect</span>
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Contractor Web Portal
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="text-[28px] leading-[36px] font-semibold tracking-tight text-on-surface">
                  Welcome Back
                </h2>
                <p className="text-[14px] text-on-surface-variant">
                  Sign in to your contractor account.
                </p>
              </div>
            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
              <div className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium text-on-surface">Email Address</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@contractor.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none transition-colors"
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="password-input" className="text-[13px] font-medium text-on-surface">
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface placeholder:text-outline focus:border-action focus:ring-2 focus:ring-action/20 focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-lg" aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Remember Me & Forgot Password Row */}
              <div className="flex items-center justify-between gap-4">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded-sm border-outline-variant accent-action cursor-pointer"
                  />
                  <span className="text-[14px] text-on-surface">Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    setStatus({
                      text: 'Password reset instructions sent to your registered contractor email.',
                      isError: false,
                    })
                  }
                  className="text-[13px] font-medium text-action hover:text-action-hover hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {status && (
                <p
                  role="alert"
                  className={`text-[12px] ${status.isError ? 'text-error' : 'text-primary font-medium'}`}
                >
                  {status.text}
                </p>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-action text-on-action hover:bg-action-hover transition-colors cursor-pointer text-[14px] font-semibold"
              >
                Sign In
              </button>
            </form>

            {/* Help / Support Link */}
            <div className="pt-4 border-t border-outline-variant flex items-center justify-center gap-1.5 text-center">
              <span className="text-[12px] text-on-surface-variant">
                Need assistance with your account?
              </span>
              <button
                type="button"
                onClick={() =>
                  setStatus({
                    text: 'Contractor Helpdesk: support@siteinspect.eng • +91 20 4000 1200',
                    isError: false,
                  })
                }
                className="text-[12px] font-medium text-action hover:text-action-hover hover:underline cursor-pointer"
              >
                Contact Support
              </button>
            </div>
          </div>
        </div>

        {/* Small Portal Footer */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-4 max-w-md w-full mx-auto">
          <div className="flex items-center gap-1.5 text-on-surface-variant">
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              lock
            </span>
            <span className="text-[12px] font-medium text-on-surface-variant">
              Secure Contractor Portal
            </span>
          </div>
          <span className="text-[12px] text-on-surface-variant">© 2026 SiteInspect</span>
        </footer>
      </section>
    </main>
  );
}
