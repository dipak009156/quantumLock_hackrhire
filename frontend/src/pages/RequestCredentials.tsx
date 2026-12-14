import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/common/Card';
import { OnboardingPanel } from '../components/auth/OnboardingPanel';
import { Shield, ArrowLeft, Layers } from 'lucide-react';

export const RequestCredentials: React.FC = () => {
  return (
    <div className="min-h-screen bg-cream text-brown flex flex-col justify-between">
      {/* Top Banner */}
      <header className="border-b border-sand bg-white/70 backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="flex items-center gap-1.5 text-xs font-semibold text-brown/70 hover:text-terracotta transition-colors px-2.5 py-1.5 rounded-lg hover:bg-sand/20"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Sign In
          </Link>
          <div className="h-4 w-[1px] bg-sand" />
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-terracotta flex items-center justify-center text-cream">
              <Shield className="w-4 h-4 fill-current" />
            </div>
            <span className="font-fraunces font-extrabold text-base tracking-wide text-brown">
              QUANTUM<span className="font-light text-terracotta ml-1">LOCK</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Onboarding Card */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-12">
        <Card className="p-8 sm:p-10 shadow-warm-lg space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-terracotta/15 text-terracotta font-mono uppercase tracking-wider mb-2">
              <Layers className="w-3.5 h-3.5" />
              Isolated Workspace Onboarding
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-fraunces text-brown tracking-tight">
              Request Isolated Tenant Credentials
            </h1>
            <p className="text-sm text-brown/70 mt-1">
              Establish an independent zero-trust cryptographic workspace with dedicated KMS keys, S3/local storage partitions, and blind indexes.
            </p>
          </div>

          <OnboardingPanel />
        </Card>
      </main>

      <footer className="border-t border-sand bg-white/40 py-4 px-6 text-center text-xs text-brown/50 font-mono">
        QUANTUM-LOCK Zero-Trust Verification Engine · Multi-Tenant Partitioning
      </footer>
    </div>
  );
};
