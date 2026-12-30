"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { JWTPayload } from '@/app/lib/types';

interface AuthContextType {
    user: JWTPayload | null;
    loading: boolean;
    isAdmin: boolean;
    login: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: JWTPayload }>;
    register: (username: string, email: string, phone: string, password: string) => Promise<{ success: boolean; error?: string }>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<JWTPayload | null>(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        try {
            const res = await fetch('/api/auth/me');
            const data = res.ok ? await res.json() : { user: null };
            setUser(data.user ?? null);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshUser();
    }, [refreshUser]);

    const login = async (email: string, password: string) => {
        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
                setUser(data.user);
                return { success: true, user: data.user };
            }
            return { success: false, error: data.error || 'Login failed.' };
        } catch {
            return { success: false, error: 'Connection error. Please try again.' };
        }
    };

    const logout = async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
        } catch {
            // Session cookie may already be gone; continue to home.
        } finally {
            setUser(null);
            window.location.href = '/';
        }
    };

    const register = async (username: string, email: string, phone: string, password: string) => {
        try {
            const res = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, phone, password }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) return { success: true };
            const detail = data.details ? Object.values(data.details)[0] : undefined;
            return { success: false, error: (detail as string) || data.error || 'Registration failed.' };
        } catch {
            return { success: false, error: 'Connection error. Please try again.' };
        }
    };

    const isAdmin = user?.role === 'Admin';

    return (
        <AuthContext.Provider value={{ user, loading, isAdmin, login, register, logout, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
