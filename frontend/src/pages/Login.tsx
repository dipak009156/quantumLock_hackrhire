import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest, ApiError } from '../api/client';
import { LoginResponse } from '../api/types';
import {
  Shield,
  Lock,
  User,
  Building,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { OnboardingPanel } from '../components/auth/OnboardingPanel';

interface DemoUser {
  label: string;
  tenant: string;
  username: string;
  role: string;
}

const DEMO_USERS: DemoUser[] = [
  { label: 'Alpha Admin', tenant: 'tenant-alpha', username: 'admin', role: 'ADMIN' },
  { label: 'Alpha User1', tenant: 'tenant-alpha', username: 'user1', role: 'USER' },
  { label: 'Alpha User2', tenant: 'tenant-alpha', username: 'user2', role: 'USER' },
  { label: 'Alpha Auditor', tenant: 'tenant-alpha', username: 'auditor', role: 'AUDITOR' },
  { label: 'Beta Admin', tenant: 'tenant-beta', username: 'admin', role: 'ADMIN' },
  { label: 'Gamma Admin', tenant: 'tenant-gamma', username: 'admin', role: 'ADMIN' },
];

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  const [authMode, setAuthMode] = useState<'signin' | 'create'>('signin');
  const [tenant, setTenant] = useState('tenant-alpha');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoExpanded, setDemoExpanded] = useState(true);

  useEffect(() => {
    const t = searchParams.get('tenant');
    const u = searchParams.get('username');
    const mode = searchParams.get('mode');
    if (t) setTenant(t);
    if (u) setUsername(u);
    if (mode === 'create') setAuthMode('create');
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!tenant.trim() || !username.trim() || !password) {
      setError('Tenant identifier, username, and password are all required.');
      return;
    }
    setLoading(true);

    try {
      const res = await apiRequest<LoginResponse>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          tenant: tenant.trim(),
          username: username.trim(),
          password,
        }),
      });

      login(res);
      const payload = res.roles ?? [];
      if (payload.includes('SUPER_ADMIN')) {
        navigate('/review-request');
      } else if (payload.includes('AUDITOR') && !payload.includes('ADMIN')) {
        navigate('/audit-log');
      } else {
        navigate('/');
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.problem.detail || err.problem.title || 'Authentication failed');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred during login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (user: DemoUser) => {
    setAuthMode('signin');
    setTenant(user.tenant);
    setUsername(user.username);
    setPassword('password123');
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-cream text-brown relative pb-20 md:pb-0">
      {/* Left Brand / Architecture Panel */}
      <div className="md:w-1/2 bg-espresso text-cream p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-terracotta/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-amber/15 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-terracotta flex items-center justify-center text-cream shadow-warm-lg">
              <Shield className="w-6 h-6 fill-current" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-fraunces tracking-wide text-cream">
                QUANTUM<span className="font-light text-sand/80 ml-1.5">LOCK</span>
              </h1>
              <p className="text-xs text-sand/60 font-mono tracking-wider uppercase">
                Zero-Trust Document Security
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 my-10 space-y-6 max-w-lg">
          <div className="space-y-3">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-terracotta/20 text-sand border border-terracotta/30">
              High-Assurance Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl font-fraunces font-bold text-cream leading-tight">
              Cryptographic safety at rest, in transit, and across tenants.
            </h2>
            <p className="text-sm text-sand/80 leading-relaxed">
              Envelope encryption with AES-256-GCM, tamper-evident hash chaining,
              pessimistic multi-tenant isolation, and resilient two-phase storage.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-amber font-fraunces font-bold text-lg">AES-256-GCM</div>
              <div className="text-xs text-sand/70">Per-version envelope encryption</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-olive font-fraunces font-bold text-lg">SHA-256 Chain</div>
              <div className="text-xs text-sand/70">Tamper-evident audit trail</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-sand font-fraunces font-bold text-lg">In-Memory JWT</div>
              <div className="text-xs text-sand/70">Zero persistent token exposure</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <div className="text-terracotta font-fraunces font-bold text-lg">Skip-Locked</div>
              <div className="text-xs text-sand/70">Transactional outbox delivery</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-sand/50">
          Strict security model: Tenant identity is derived exclusively from signed JWT claims.
        </div>
      </div>

      {/* Right Auth / Onboarding Side */}
      <div className="md:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-center max-w-xl mx-auto w-full">
        {/* Seamless Segmented Mode Toggle */}
        <div className="mb-6">
          <div className="inline-grid grid-cols-2 w-full rounded-xl bg-sand/35 p-1 border border-sand">
            <button
              type="button"
              onClick={() => { setAuthMode('signin'); setError(null); }}
              className={`py-2 px-4 rounded-lg text-xs font-bold tracking-wide transition-all ${
                authMode === 'signin'
                  ? 'bg-espresso text-cream shadow-sm'
                  : 'text-brown/70 hover:text-brown'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('create'); setError(null); }}
              className={`py-2 px-4 rounded-lg text-xs font-bold tracking-wide transition-all ${
                authMode === 'create'
                  ? 'bg-espresso text-cream shadow-sm'
                  : 'text-brown/70 hover:text-brown'
              }`}
            >
              Create Account / Workspace
            </button>
          </div>
        </div>

        {authMode === 'signin' ? (
          <div className="animate-in fade-in duration-200">
            <div className="space-y-1.5 mb-6">
              <h2 className="text-2xl sm:text-3xl font-bold font-fraunces text-brown">
                Sign In to Quantum-Lock
              </h2>
              <p className="text-sm text-brown/70">
                Enter your tenant workspace identifier and credentials.
              </p>
            </div>

            {error && (
              <div className="mb-5 p-4 rounded-xl bg-brick/10 border border-brick/30 text-brick text-sm flex items-start gap-2.5 animate-in fade-in">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Authentication Failed</div>
                  <div className="text-xs mt-0.5 opacity-90">{error}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-brown/80 mb-1.5">
                  Tenant Identifier
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-brown/40 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={tenant}
                    onChange={(e) => setTenant(e.target.value)}
                    placeholder="tenant-alpha"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-sand bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta font-mono"
                  />
                </div>
                <p className="text-[11px] text-brown/50 mt-1">
                  Required for ADR-001 tenant-boundary isolation.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-brown/80 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-brown/40 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-sand bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-brown/80 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-brown/40 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-sand bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 p-0.5 text-brown/40 hover:text-brown transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                isLoading={loading}
                variant="primary"
                size="lg"
                className="w-full mt-4 flex items-center justify-center gap-2"
              >
                <span>Authenticate Session</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <div className="mt-5 flex items-center justify-between text-xs text-brown/60">
              <span>New organization?</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAuthMode('create')}
                  className="font-semibold text-terracotta hover:underline"
                >
                  Request credentials inline
                </button>
                <span className="text-sand">·</span>
                <Link to="/request-credentials" className="text-brown/60 hover:text-brown underline">
                  Full onboarding page
                </Link>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-sand text-[11px] text-brown/50 text-center font-mono">
              In-memory security: Refreshing the browser terminates the session immediately.
            </div>
          </div>
        ) : (
          <div className="animate-in fade-in duration-200 space-y-4">
            <div>
              <h2 className="text-2xl font-bold font-fraunces text-brown">
                Onboard Isolated Workspace
              </h2>
              <p className="text-xs text-brown/70 mt-0.5">
                Request dedicated credentials or track an existing onboarding reference ID.
              </p>
            </div>
            <OnboardingPanel
              compact
              onSwitchToSignIn={(t, u) => {
                if (t) setTenant(t);
                if (u) setUsername(u);
                setAuthMode('signin');
              }}
            />
          </div>
        )}
      </div>

      {/* Discreet Bottom-Right Corner Demo Credentials & Visitor Disclaimer */}
      <aside
        aria-label="Demo Account Credentials"
        className="fixed bottom-3 right-3 z-20 max-w-xs rounded-xl border border-sand/90 bg-white/85 backdrop-blur-md shadow-sm px-3 py-2 text-[11px] text-brown/70"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium text-brown/80">
            <Info className="w-3 h-3 text-terracotta shrink-0" />
            <span>Demo access</span>
          </div>
          <button
            type="button"
            onClick={() => setDemoExpanded((prev) => !prev)}
            className="text-[10px] font-mono text-brown/50 hover:text-brown inline-flex items-center gap-0.5"
          >
            {demoExpanded ? 'Hide' : 'Show'}
            {demoExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
        </div>

        {demoExpanded && (
          <div className="mt-1.5 space-y-1.5">
            <p className="text-[10px] leading-snug text-brown/60">
              Visitors may use any demo account below (password:{' '}
              <code className="font-mono text-brown/80 bg-sand/30 px-1 rounded">password123</code>) to sign in and perform actions.
            </p>
            <div className="flex flex-wrap gap-1">
              {DEMO_USERS.map((u) => {
                const selected = authMode === 'signin' && tenant === u.tenant && username === u.username;
                return (
                  <button
                    key={`${u.tenant}-${u.username}`}
                    type="button"
                    onClick={() => handleQuickFill(u)}
                    title={`Fill ${u.tenant} / ${u.username} (${u.role})`}
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono transition-colors ${
                      selected
                        ? 'bg-terracotta/15 border-terracotta/50 text-terracotta font-semibold'
                        : 'bg-cream/60 border-sand text-brown/70 hover:bg-sand/30 hover:text-brown'
                    }`}
                  >
                    {u.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
