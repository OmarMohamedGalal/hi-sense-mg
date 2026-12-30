"use client";

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle } from 'lucide-react';

interface ToastProps {
    visible: boolean;
    message: string;
    type: 'success' | 'error';
    onClose: () => void;
}

export default function Toast({ visible, message, type, onClose }: ToastProps) {
    useEffect(() => {
        if (!visible) return;
        const timer = setTimeout(onClose, 4000);
        return () => clearTimeout(timer);
    }, [visible, onClose]);

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 24 }}
                    role="status"
                    className={`fixed bottom-6 inset-x-4 sm:inset-x-auto sm:end-6 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium shadow-2xl ${
                        type === 'success'
                            ? 'bg-surface border-mint/40 text-ink'
                            : 'bg-surface border-red-500/40 text-ink'
                    }`}
                >
                    {type === 'success' ? (
                        <CheckCircle2 className="w-5 h-5 text-mint shrink-0" />
                    ) : (
                        <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                    )}
                    <span>{message}</span>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
