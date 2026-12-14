import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiError } from '../../api/client';
import { CreateCredentialRequestDto, CredentialRequestResponse, TenantCheckResponse } from '../../api/types';
import { Button } from '../common/Button';
import { useToast } from '../common/Toast';
import {
  Building,
  User,
  Mail,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Sparkles,
  Search,
  ArrowRight,
  Copy,
  Check,
  XCircle,
} from 'lucide-react';

interface OnboardingPanelProps {
  onSwitchToSignIn?: (prefillTenant?: string, prefillUsername?: string) => void;
  compact?: boolean;
}

interface PublicStatusResponse {
  id: string;
  tenantName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,50}$/;
const TENANT_REGEX = /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/;

export const OnboardingPanel: React.FC<OnboardingPanelProps> = ({ onSwitchToSignIn, compact = false }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<'request' | 'track'>('request');

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [tenantName, setTenantName] = useState('');
  const [department, setDepartment] = useState('Engineering & Development');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Live tenant uniqueness state
  const [tenantCheckStatus, setTenantCheckStatus] = useState<'IDLE' | 'CHECKING' | 'AVAILABLE' | 'TAKEN' | 'PENDING'>('IDLE');
  const [tenantCheckMessage, setTenantCheckMessage] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<CredentialRequestResponse | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Track request status state
  const [trackId, setTrackId] = useState('');
  const [trackResult, setTrackResult] = useState<PublicStatusResponse | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);

  // Inline validation errors
  const fieldErrors = {
    fullName: touched.fullName && fullName.trim().length < 2 ? 'Enter your full name (min 2 chars).' : '',
    email: touched.email && !EMAIL_REGEX.test(email.trim()) ? 'Enter a valid email address.' : '',
    username: touched.username && !USERNAME_REGEX.test(username.trim())
      ? '3–50 chars; letters, numbers, dot, underscore, or hyphen.'
      : '',
    tenantName: touched.tenantName && !TENANT_REGEX.test(tenantName.trim())
      ? '3–50 lowercase chars, numbers, or hyphens (cannot start/end with hyphen).'
      : '',
    reason: touched.reason && reason.trim().length < 10
      ? 'Briefly describe your purpose (min 10 chars).'
      : '',
  };

  // Debounced tenant uniqueness check
  useEffect(() => {
    const clean = tenantName.trim().toLowerCase();
    if (!clean || clean.length < 3) {
      setTenantCheckStatus('IDLE');
      setTenantCheckMessage(clean ? 'Minimum 3 characters required.' : '');
      return;
    }
    if (!TENANT_REGEX.test(clean)) {
      setTenantCheckStatus('IDLE');
      setTenantCheckMessage('');
      return;
    }

    setTenantCheckStatus('CHECKING');
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<TenantCheckResponse>(
          `/auth/check-tenant?name=${encodeURIComponent(clean)}`,
          { skipAuth: true }
        );
        if (res.available) {
          setTenantCheckStatus('AVAILABLE');
          setTenantCheckMessage(`"${clean}" is available and passes uniqueness verification.`);
        } else if (res.pending) {
          setTenantCheckStatus('PENDING');
          setTenantCheckMessage(`A request for "${clean}" is already pending platform review.`);
        } else {
          setTenantCheckStatus('TAKEN');
          setTenantCheckMessage(`"${clean}" is already registered. Pick a unique workspace slug.`);
        }
      } catch {
        setTenantCheckStatus('IDLE');
        setTenantCheckMessage('Unable to verify uniqueness right now.');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [tenantName]);

  const handleQuickFillSample = () => {
    const suffix = Math.random().toString(36).slice(2, 6);
    setFullName('Maya Lin');
    setEmail(`maya.lin+${suffix}@northstar-sec.example`);
    setUsername(`maya_${suffix}`);
    setTenantName(`northstar-${suffix}`);
    setDepartment('Security Operations');
    setReason('Isolated zero-trust vault for Q4 compliance contracts and encrypted client briefings.');
    setTouched({});
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ fullName: true, email: true, username: true, tenantName: true, reason: true });

    if (
      fullName.trim().length < 2 ||
      !EMAIL_REGEX.test(email.trim()) ||
      !USERNAME_REGEX.test(username.trim()) ||
      !TENANT_REGEX.test(tenantName.trim()) ||
      reason.trim().length < 10
    ) {
      setError('Please fix the highlighted validation fields before submitting.');
      return;
    }

    if (tenantCheckStatus === 'TAKEN' || tenantCheckStatus === 'PENDING') {
      setError('Please choose an available tenant name before submitting.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const payload: CreateCredentialRequestDto = {
        fullName: fullName.trim(),
        email: email.trim(),
        username: username.trim(),
        tenantName: tenantName.trim().toLowerCase(),
        department: department.trim(),
        reason: reason.trim(),
      };

      const res = await apiRequest<CredentialRequestResponse>('/credential-requests', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify(payload),
      });

      setSubmittedRequest(res);
      setTrackId(res.id);
      showToast({
        type: 'success',
        message: `Workspace request for "${res.tenantName}" submitted for platform review.`,
      });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.problem.detail || err.problem.title || 'Failed to submit request');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred submitting your request.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCheckStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = trackId.trim();
    if (!cleanId) return;

    setTrackError(null);
    setTrackResult(null);
    setTrackLoading(true);
    try {
      const res = await apiRequest<PublicStatusResponse>(`/credential-requests/status/${encodeURIComponent(cleanId)}`, {
        skipAuth: true,
      });
      setTrackResult(res);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setTrackError(err.status === 404 ? 'No onboarding request found with that ID.' : (err.problem.detail || 'Lookup failed'));
      } else {
        setTrackError('Invalid request ID format or server unavailable.');
      }
    } finally {
      setTrackLoading(false);
    }
  };

  const goToLogin = (t?: string, u?: string) => {
    if (onSwitchToSignIn) {
      onSwitchToSignIn(t, u);
    } else {
      const params = new URLSearchParams();
      if (t) params.set('tenant', t);
      if (u) params.set('username', u);
      const q = params.toString();
      navigate(q ? `/login?${q}` : '/login');
    }
  };

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  if (submittedRequest) {
    return (
      <div className="space-y-5 animate-in fade-in duration-200">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-olive/15 text-olive flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold font-fraunces text-brown">
              Workspace Request Queued
            </h3>
            <p className="text-xs text-brown/70">
              Tenant <span className="font-mono font-bold text-terracotta">{submittedRequest.tenantName}</span> is awaiting platform authorization.
            </p>
          </div>
        </div>

        {/* 3-step timeline */}
        <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
          <div className="p-2.5 rounded-lg bg-olive/10 border border-olive/30 text-olive font-semibold text-center">
            1. Submitted
          </div>
          <div className="p-2.5 rounded-lg bg-amber/15 border border-amber/30 text-amber font-semibold text-center">
            2. Pending Review
          </div>
          <div className="p-2.5 rounded-lg bg-sand/30 border border-sand text-brown/50 text-center">
            3. Keys Ready
          </div>
        </div>

        <div className="bg-white/80 border border-sand rounded-xl p-4 text-xs font-mono space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-brown/50">Reference ID:</span>
            <button
              type="button"
              onClick={() => copyId(submittedRequest.id)}
              className="inline-flex items-center gap-1.5 text-brown font-semibold hover:text-terracotta transition-colors"
              title="Copy request ID to track status later"
            >
              <span className="truncate max-w-[200px]">{submittedRequest.id}</span>
              {copiedId ? <Check className="w-3.5 h-3.5 text-olive" /> : <Copy className="w-3.5 h-3.5 text-brown/40" />}
            </button>
          </div>
          <div className="flex justify-between">
            <span className="text-brown/50">Admin User:</span>
            <span className="text-brown font-semibold">{submittedRequest.username}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-brown/50">Contact Email:</span>
            <span className="text-terracotta truncate max-w-[220px]">{submittedRequest.email}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setSubmittedRequest(null);
              setSubTab('track');
            }}
          >
            <Search className="w-3.5 h-3.5 mr-1.5" />
            Track Status Live
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => goToLogin()}
            className="ml-auto"
          >
            Return to Sign In
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Onboarding sub-navigation + quick sample fill */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-sand/70">
        <div className="inline-flex rounded-lg bg-sand/30 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('request')}
            className={`px-3 py-1 rounded-md font-semibold transition-all ${
              subTab === 'request' ? 'bg-white text-brown shadow-sm' : 'text-brown/60 hover:text-brown'
            }`}
          >
            New Organization
          </button>
          <button
            type="button"
            onClick={() => setSubTab('track')}
            className={`px-3 py-1 rounded-md font-semibold transition-all ${
              subTab === 'track' ? 'bg-white text-brown shadow-sm' : 'text-brown/60 hover:text-brown'
            }`}
          >
            Check Status
          </button>
        </div>

        {subTab === 'request' && (
          <button
            type="button"
            onClick={handleQuickFillSample}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-terracotta hover:text-terracotta/80 px-2 py-1 rounded-md hover:bg-terracotta/10 transition-colors"
            title="Auto-fill sample onboarding details for quick testing"
          >
            <Sparkles className="w-3 h-3" />
            Sample Fill
          </button>
        )}
      </div>

      {subTab === 'track' ? (
        <form onSubmit={handleCheckStatus} className="space-y-4 py-1">
          <p className="text-xs text-brown/70 leading-relaxed">
            Paste your onboarding Reference ID to check whether the platform administrator has provisioned your tenant.
          </p>

          <div className="flex gap-2">
            <input
              type="text"
              required
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
              placeholder="e.g. e946140e-1111-48df-8ebf-22c47c34dfda"
              className="flex-1 px-3.5 py-2 rounded-xl border border-sand bg-white/90 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-terracotta"
            />
            <Button type="submit" variant="primary" size="sm" isLoading={trackLoading}>
              Check
            </Button>
          </div>

          {trackError && (
            <div className="p-3 rounded-xl bg-brick/10 border border-brick/30 text-brick text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{trackError}</span>
            </div>
          )}

          {trackResult && (
            <div className="p-4 rounded-xl bg-white/90 border border-sand space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-brown text-sm">{trackResult.tenantName}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono font-bold text-[10px] uppercase inline-flex items-center gap-1 ${
                    trackResult.status === 'APPROVED'
                      ? 'bg-olive/15 text-olive'
                      : trackResult.status === 'REJECTED'
                      ? 'bg-brick/15 text-brick'
                      : 'bg-amber/15 text-amber'
                  }`}
                >
                  {trackResult.status === 'APPROVED' && <CheckCircle2 className="w-3 h-3" />}
                  {trackResult.status === 'REJECTED' && <XCircle className="w-3 h-3" />}
                  {trackResult.status === 'PENDING' && <Clock className="w-3 h-3" />}
                  {trackResult.status}
                </span>
              </div>
              <div className="text-brown/60 font-mono text-[11px]">
                Submitted: {new Date(trackResult.createdAt).toLocaleString()}
              </div>
              {trackResult.rejectionReason && (
                <div className="p-2.5 rounded-lg bg-brick/10 text-brick">
                  <strong>Reason:</strong> {trackResult.rejectionReason}
                </div>
              )}
              {trackResult.status === 'APPROVED' && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => goToLogin(trackResult.tenantName)}
                  className="w-full mt-1"
                >
                  Sign In to "{trackResult.tenantName}"
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              )}
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          {error && (
            <div className="p-3 rounded-xl bg-brick/10 border border-brick/30 text-brick text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-brown uppercase font-mono mb-1">
                Full Name <span className="text-terracotta">*</span>
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-brown/40 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Jane Doe"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
                  className={`w-full pl-8 pr-3 py-2 rounded-xl border bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta ${
                    fieldErrors.fullName ? 'border-brick' : 'border-sand'
                  }`}
                />
              </div>
              {fieldErrors.fullName && <p className="text-[11px] text-brick mt-1">{fieldErrors.fullName}</p>}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-brown uppercase font-mono mb-1">
                Corporate Email <span className="text-terracotta">*</span>
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-brown/40 absolute left-3 top-2.5" />
                <input
                  type="email"
                  placeholder="jane@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  className={`w-full pl-8 pr-3 py-2 rounded-xl border bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta ${
                    fieldErrors.email ? 'border-brick' : 'border-sand'
                  }`}
                />
              </div>
              {fieldErrors.email && <p className="text-[11px] text-brick mt-1">{fieldErrors.email}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-brown uppercase font-mono mb-1">
                Admin Username <span className="text-terracotta">*</span>
              </label>
              <input
                type="text"
                placeholder="jdoe_admin"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                onBlur={() => setTouched((t) => ({ ...t, username: true }))}
                className={`w-full px-3 py-2 rounded-xl border bg-white/90 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-terracotta ${
                  fieldErrors.username ? 'border-brick' : 'border-sand'
                }`}
              />
              {fieldErrors.username && <p className="text-[11px] text-brick mt-1">{fieldErrors.username}</p>}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-brown uppercase font-mono mb-1">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-sand bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta"
              >
                <option value="Security Operations">Security Operations</option>
                <option value="Engineering & Development">Engineering &amp; Development</option>
                <option value="Finance & Auditing">Finance &amp; Auditing</option>
                <option value="Legal & Compliance">Legal &amp; Compliance</option>
                <option value="Research & Analytics">Research &amp; Analytics</option>
              </select>
            </div>
          </div>

          {/* Desired Tenant Slug with Real-Time Redundancy Check */}
          <div className="p-3.5 rounded-xl border border-sand bg-white/70 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold text-brown uppercase font-mono">
                Desired Workspace Slug <span className="text-terracotta">*</span>
              </label>
              <span className="text-[10px] font-mono text-brown/50">a-z, 0-9, hyphens</span>
            </div>

            <div className="relative">
              <Building className="w-3.5 h-3.5 text-brown/40 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="e.g. acme-defense"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                onBlur={() => setTouched((t) => ({ ...t, tenantName: true }))}
                className={`w-full pl-8 pr-3 py-2 rounded-xl border bg-white text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-terracotta ${
                  fieldErrors.tenantName || tenantCheckStatus === 'TAKEN' ? 'border-brick' : 'border-sand'
                }`}
              />
            </div>

            {fieldErrors.tenantName && <p className="text-[11px] text-brick">{fieldErrors.tenantName}</p>}

            {tenantCheckStatus !== 'IDLE' && (
              <div
                className={`text-[11px] p-2 rounded-lg font-mono flex items-center justify-between gap-2 ${
                  tenantCheckStatus === 'AVAILABLE'
                    ? 'bg-olive/15 text-olive border border-olive/30 font-semibold'
                    : tenantCheckStatus === 'TAKEN'
                    ? 'bg-brick/15 text-brick border border-brick/30 font-semibold'
                    : tenantCheckStatus === 'PENDING'
                    ? 'bg-amber/15 text-amber border border-amber/30 font-semibold'
                    : 'bg-sand/20 text-brown/60'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {tenantCheckStatus === 'CHECKING' && (
                    <span className="w-3 h-3 rounded-full border-2 border-brown/40 border-t-transparent animate-spin" />
                  )}
                  {tenantCheckStatus === 'AVAILABLE' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  {tenantCheckStatus === 'TAKEN' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                  {tenantCheckStatus === 'PENDING' && <Clock className="w-3.5 h-3.5 shrink-0" />}
                  <span>{tenantCheckMessage}</span>
                </div>
                {tenantCheckStatus === 'TAKEN' && (
                  <button
                    type="button"
                    onClick={() => setTenantName(`${tenantName}-${Math.random().toString(36).slice(2, 5)}`)}
                    className="underline text-[10px] shrink-0"
                  >
                    Suggest unique
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-brown uppercase font-mono mb-1">
              Business Justification <span className="text-terracotta">*</span>
            </label>
            <textarea
              rows={compact ? 2 : 3}
              placeholder="Describe the security domain and encrypted workloads for this tenant..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, reason: true }))}
              className={`w-full px-3 py-2 rounded-xl border bg-white/90 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta ${
                fieldErrors.reason ? 'border-brick' : 'border-sand'
              }`}
            />
            {fieldErrors.reason && <p className="text-[11px] text-brick mt-1">{fieldErrors.reason}</p>}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            disabled={tenantCheckStatus === 'TAKEN' || tenantCheckStatus === 'PENDING' || tenantCheckStatus === 'CHECKING'}
            className="w-full flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>Submit Tenant Access Request</span>
          </Button>
        </form>
      )}
    </div>
  );
};
