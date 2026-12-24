import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { getAuthStatus, signIn, signOut, SIGNED_OUT_EVENT } from "../api.js";
import { Button, inputClass } from "./ui/index.jsx";

const AuthContext = createContext({ required: false, signOut: () => {} });
export const useAuth = () => useContext(AuthContext);

function SignInPage({ onSignedIn }) {
    const [password, setPassword] = useState("");
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        if (!password) return;
        setBusy(true);
        setError(null);
        try {
            await signIn(password);
            onSignedIn();
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-bg px-4 text-fg">
            <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-line bg-surface p-6">
                <div className="mb-5 flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-sm font-bold text-white">M</span>
                    <span className="font-semibold tracking-tight">MarketMentor</span>
                </div>
                <h1 className="flex items-center gap-2 text-lg font-semibold">
                    <Lock size={16} className="text-muted" /> This site is private
                </h1>
                <p className="mt-1 text-sm text-muted">Enter the password to continue.</p>
                <label htmlFor="site-password" className="mt-5 block text-xs font-medium text-muted">Password</label>
                <input
                    id="site-password"
                    type="password"
                    autoComplete="current-password"
                    autoFocus
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={`${inputClass} mt-1.5 h-9`}
                />
                {error && <p className="mt-2 text-sm text-down" role="alert">{error}</p>}
                <Button type="submit" variant="primary" className="mt-4 h-9 w-full" disabled={busy || !password}>
                    {busy ? "Signing in…" : "Sign in"}
                </Button>
            </form>
        </div>
    );
}

// Shows the sign-in page when the API says a password is required, and again
// whenever any request comes back "sign in first" (for example, after the
// password is changed).
export default function AuthGate({ children }) {
    const [state, setState] = useState({ checking: true, required: false, signedIn: false });
    // Bumped on each sign-in so the app remounts and reloads its data.
    const [session, setSession] = useState(0);

    useEffect(() => {
        getAuthStatus()
            .then((status) => setState({ checking: false, required: status.required, signedIn: status.signed_in }))
            // If the check itself fails, let the app load and show its own errors.
            .catch(() => setState({ checking: false, required: false, signedIn: true }));
        const onSignedOut = () => setState((current) => ({ ...current, required: true, signedIn: false }));
        window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
        return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
    }, []);

    const handleSignOut = useCallback(async () => {
        await signOut().catch(() => {});
        setState((current) => ({ ...current, signedIn: false }));
    }, []);

    if (state.checking) return <div className="min-h-screen bg-bg" />;
    if (state.required && !state.signedIn) {
        return (
            <SignInPage
                onSignedIn={() => {
                    setSession((n) => n + 1);
                    setState((current) => ({ ...current, signedIn: true }));
                }}
            />
        );
    }
    return (
        <AuthContext.Provider value={{ required: state.required, signOut: handleSignOut }}>
            <React.Fragment key={session}>{children}</React.Fragment>
        </AuthContext.Provider>
    );
}
