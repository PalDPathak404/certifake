import React, { useEffect, useState } from 'react';
import { Cloud, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import {
  googleSignIn,
  googleSignInRedirect,
  checkGoogleRedirectResult,
} from './driveService';

const ALLOWED_REDIRECT_PREFIXES = [
  'exp://',
  'exps://',
  'certicrafter://',
  'http://localhost',
  'http://127.0.0.1',
];

function isSafeMobileRedirect(uri: string | null): uri is string {
  if (!uri) return false;
  return ALLOWED_REDIRECT_PREFIXES.some((prefix) => uri.startsWith(prefix));
}

const REDIRECT_STORAGE_KEY = 'certicrafter_mobile_redirect_uri';

export default function MobileAuthBridge() {
  const params = new URLSearchParams(window.location.search);
  const queryRedirectUri = params.get('redirect_uri');
  const rawRedirectUri =
    queryRedirectUri ||
    (typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(REDIRECT_STORAGE_KEY)
      : null);
  const action = params.get('action') || 'connect';

  const [status, setStatus] = useState<'idle' | 'signing_in' | 'done' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [returnLink, setReturnLink] = useState<string | null>(null);

  const safeRedirectUri = isSafeMobileRedirect(rawRedirectUri)
    ? rawRedirectUri
    : null;

  useEffect(() => {
    if (safeRedirectUri && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(REDIRECT_STORAGE_KEY, safeRedirectUri);
    }
  }, [safeRedirectUri]);

  const completeHandoff = (
    accessToken: string,
    user: { displayName?: string | null; email?: string | null; photoURL?: string | null }
  ) => {
    if (!safeRedirectUri) {
      setStatus('error');
      setErrorMessage('Invalid mobile redirect address.');
      return;
    }

    const fragment = new URLSearchParams({
      access_token: accessToken,
      name: user.displayName || user.email || 'Google Account',
      email: user.email || '',
      picture: user.photoURL || '',
    }).toString();

    const target = `${safeRedirectUri}#${fragment}`;
    setReturnLink(target);
    setStatus('done');
    window.location.replace(target);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const redirected = await checkGoogleRedirectResult();
        if (active && redirected?.accessToken) {
          completeHandoff(redirected.accessToken, redirected.user);
        }
      } catch (err: any) {
        if (active) {
          setStatus('error');
          setErrorMessage(err?.message || 'Google sign-in could not be completed.');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleContinueWithGoogle = async () => {
    if (!safeRedirectUri) {
      setStatus('error');
      setErrorMessage('Missing or unsupported mobile app callback URI.');
      return;
    }

    setErrorMessage('');
    setStatus('signing_in');
    try {
      const result = await googleSignIn();
      if (result?.accessToken) {
        completeHandoff(result.accessToken, result.user);
      } else {
        setStatus('idle');
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await googleSignInRedirect();
          return;
        } catch (redirectErr: any) {
          setStatus('error');
          setErrorMessage(
            redirectErr?.message || 'Unable to start Google sign-in.'
          );
          return;
        }
      }

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setStatus('idle');
        return;
      }

      setStatus('error');
      setErrorMessage(err?.message || 'Sign-in failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0E0E0D] text-[#F7F4EE] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl bg-[#161614] border border-[#2B2925] p-7 space-y-6 shadow-2xl">
        <div className="space-y-2">
          <p className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#D6AE68]">
            CERTICRAFTER MOBILE
          </p>
          <h1
            className="text-2xl font-bold tracking-tight text-[#F7F4EE]"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {action === 'switch'
              ? 'Switch Google Drive Account'
              : 'Connect Google Drive'}
          </h1>
          <p className="text-sm leading-relaxed text-[#C2BCB1]">
            Choose your Google account to grant scoped{' '}
            <span className="font-semibold text-[#F7F4EE]">drive.file</span>{' '}
            upload access for CertiCrafter Mobile.
          </p>
        </div>

        {status === 'error' && (
          <div className="rounded-2xl bg-[#E35B5B]/10 border border-[#E35B5B]/40 p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#E35B5B] shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-[#F7C7C7]">
              {errorMessage}
            </p>
          </div>
        )}

        {status === 'done' && returnLink ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#40B578]/10 border border-[#40B578]/40 p-4 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#40B578] shrink-0" />
              <p className="text-sm text-[#D6F5E4]">
                Google Drive connected. Returning you to CertiCrafter...
              </p>
            </div>
            <a
              href={returnLink}
              className="w-full min-h-[50px] rounded-2xl bg-[#F7F4EE] text-[#111110] font-bold text-sm flex items-center justify-center gap-2"
            >
              Return to CertiCrafter App
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleContinueWithGoogle}
            disabled={status === 'signing_in' || !safeRedirectUri}
            className="w-full min-h-[52px] rounded-2xl bg-[#F7F4EE] text-[#111110] font-bold text-sm flex items-center justify-center gap-2.5 disabled:opacity-50 active:scale-[0.99] transition"
          >
            <Cloud className="w-4 h-4" />
            {status === 'signing_in'
              ? 'Opening Google Account Picker...'
              : 'Continue with Google'}
          </button>
        )}

        <div className="pt-2 border-t border-[#2B2925] flex items-center gap-2 text-xs text-[#8A847A]">
          <ShieldCheck className="w-4 h-4 text-[#D6AE68] shrink-0" />
          <span>
            Only files and folders created by CertiCrafter can be accessed.
          </span>
        </div>
      </div>
    </div>
  );
}
