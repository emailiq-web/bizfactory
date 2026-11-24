'use client'
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, Eye, EyeClosed, ArrowRight, Zap, Phone } from 'lucide-react';

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full min-w-0 rounded-xl border bg-[#ffffff]06 px-4 py-2 text-base shadow-xs transition-all duration-300 outline-none focus-visible:border-[#c084fc] focus-visible:ring-[#c084fc]/30 focus-visible:ring-[3px] file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-[#c084fc] focus-visible:ring-[#c084fc]/30 focus-visible:ring-[3px]",
        "placeholder:text-[#ffffff]/30 text-white",
        className
      )}
      {...props}
    />
  )
}

interface SignInCard2Props {
  onSignIn?: (email: string, password: string) => Promise<void>;
  onGoogleSignIn?: () => void;
  onAppleSignIn?: () => void;
  onMicrosoftSignIn?: () => void;
  onPhoneSignIn?: () => void;
  onResetPassword?: () => void;
  onCreateAccount?: () => void;
  error?: string;
  loading?: boolean;
}

export function SignInCard2({ onSignIn, onGoogleSignIn, onAppleSignIn, onMicrosoftSignIn, onPhoneSignIn, onResetPassword, error }: SignInCard2Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [, setFocusedInput] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    try {
      if (onSignIn) {
        await onSignIn(email, password);
      } else {
        setTimeout(() => setIsLoading(false), 2000);
      }
    } catch {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#090711] relative overflow-hidden flex items-center justify-center font-sans selection:bg-[#c084fc] selection:text-white">
      {/* Background gradients */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#5925aa44] via-[#34117a33] to-black" />
      
      {/* Top glow */}
      <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-[120vh] h-[60vh] rounded-b-[50%] bg-[#ae73ff]/20 blur-[80px]" />
      
      {/* Bottom glow */}
      <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-[90vh] h-[90vh] rounded-t-full bg-[#ae73ff]/20 blur-[60px]" />
      
      {/* Animated glow spots */}
      <motion.div
        className="absolute left-1/4 top-1/4 w-96 h-96 bg-white/5 rounded-full blur-[100px] animate-pulse opacity-40"
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute right-1/4 bottom-1/4 w-96 h-96 bg-white/5 rounded-full blur-[100px] animate-pulse opacity-40 delay-[2000ms]"
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 2 }}
      />
      
      {/* Central card */}
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="w-full max-w-[420px] p-6 relative z-10"
      >
        <motion.div
          className="relative group"
        >
          {/* Card glow border */}
          <motion.div 
            className="absolute -inset-[1px] rounded-[1.5rem] bg-gradient-to-r from-[#c084fc]/30 via-[#c084fc]/10 to-[#c084fc]/30 blur opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          {/* Glass card */}
          <div className="relative bg-[#ffffff]08 backdrop-blur-2xl rounded-[1.5rem] p-8 border border-[#ffffff]/10 shadow-2xl overflow-hidden">
            
            {/* Inner decorative pattern */}
            <div className="absolute inset-0 opacity-[0.02]" 
              style={{
                backgroundImage: `linear-gradient(135deg, white 0.5px, transparent 0.5px), linear-gradient(45deg, white 0.5px, transparent 0.5px)`,
                backgroundSize: '30px 30px'
              }}
            />

            {/* Logo */}
            <div className="text-center space-y-2 mb-8">
              <div className="w-12 h-12 mx-auto rounded-xl bg-gradient-to-br from-[#ae73ff] to-[#5a22d4] flex items-center justify-center shadow-[0_0_30px_rgba(174,115,255,0.4)]">
                <Zap className="w-6 h-6 text-white" />
              </div>
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-b from-white to-[#c084fc] font-['Space_Grotesk'] tracking-tight"
              >
                Connexion
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="text-[#ffffff]/60 text-sm"
              >
                Connectez-vous à votre compte BizFactory
              </motion.p>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mb-6 p-4 rounded-xl bg-[#ef4444]/10 border border-[#ef4444]/20 text-sm text-[#ef4444] text-center flex items-center justify-center gap-2"
              >
                <span className="w-4 h-4 flex-shrink-0">⚠</span>
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#ffffff]/70 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-[#c084fc]/60" />
                  Email
                </label>
                <div className="relative group">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#ffffff]/40 transition-colors duration-300 group-focus-within:text-[#c084fc]">
                    <Mail className="w-4 h-4" />
                  </div>
                  <Input
                    type="email"
                    placeholder="votre@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => setFocusedInput("email")}
                    onBlur={() => setFocusedInput(null)}
                    className="pl-11 pr-3 bg-[#ffffff]04 border-transparent focus:border-[#c084fc] focus:bg-[#ffffff]10 placeholder:text-[#ffffff]/30"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#ffffff]/70 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-[#c084fc]/60" />
                  Mot de passe
                </label>
                <div className="relative group">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#ffffff]/40 transition-colors duration-300 group-focus-within:text-[#c084fc]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setFocusedInput("password")}
                    onBlur={() => setFocusedInput(null)}
                    className="pl-11 pr-10 bg-[#ffffff]04 border-transparent focus:border-[#c084fc] focus:bg-[#ffffff]10 placeholder:text-[#ffffff]/30"
                  />
                  <button 
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                  >
                    {showPassword ? (
                      <Eye className="w-4 h-4 text-[#ffffff]/40 hover:text-[#c084fc]" />
                    ) : (
                      <EyeClosed className="w-4 h-4 text-[#ffffff]/40 hover:text-[#c084fc]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember me + Forgot */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <input
                      id="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={() => setRememberMe(!rememberMe)}
                      className="appearance-none h-4 w-4 rounded border border-[#ffffff]/20 bg-[#ffffff]05 checked:bg-[#c084fc] checked:border-[#c084fc] focus:outline-none focus:ring-1 focus:ring-[#c084fc]/30 transition-all duration-200"
                    />
                    {rememberMe && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="absolute inset-0 flex items-center justify-center"
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                      </motion.div>
                    )}
                  </div>
                  <label htmlFor="remember-me" className="text-xs text-[#ffffff]/60 hover:text-[#ffffff] transition-colors cursor-pointer">
                    Se souvenir de moi
                  </label>
                </div>
                <Link 
                  to="/forgot-password"
                  onClick={() => onResetPassword?.()}
                  className="text-xs text-[#c084fc] hover:text-[#c084fc]/80 transition-colors font-medium"
                >
                  Mot de passe oublié ?
                </Link>
              </div>

              {/* Sign in button */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={isLoading}
                type="submit"
                className="w-full relative group/button mt-6"
              >
                <div className="absolute inset-0 bg-[#c084fc]/20 rounded-xl blur-lg opacity-0 group-hover/button:opacity-100 transition-opacity duration-300" />
                
                <div className="relative overflow-hidden bg-gradient-to-r from-[#c084fc] to-[#5a22d4] text-black font-bold h-12 rounded-xl transition-all duration-300 flex items-center justify-center shadow-[0_0_25px_rgba(192,132,252,0.4)]">
                  <AnimatePresence mode="wait">
                    {isLoading ? (
                      <motion.div
                        key="loading"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center justify-center gap-2"
                      >
                        <div className="w-5 h-5 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
                        <span className="text-sm">Connexion en cours...</span>
                      </motion.div>
                    ) : (
                      <motion.span
                        key="button-text"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center justify-center gap-2 text-sm font-bold"
                      >
                        Se connecter
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-300" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </motion.button>

              {/* Divider */}
              <div className="relative mt-6 mb-4 flex items-center">
                <div className="flex-grow border-t border-[#ffffff]/5"></div>
                <span className="mx-4 text-xs text-[#ffffff]/70 uppercase tracking-widest">ou</span>
                <div className="flex-grow border-t border-[#ffffff]/5"></div>
              </div>

              {/* Google Sign In */}
              {onGoogleSignIn && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={onGoogleSignIn}
                  className="w-full relative group"
                >
                  <div className="absolute inset-0 bg-[#ffffff]/5 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  
                  <div className="relative overflow-hidden bg-[#ffffff]05 text-[#ffffff] font-medium h-12 rounded-xl border border-[#ffffff]/10 hover:border-[#c084fc]/30 hover:bg-[#ffffff]/10 transition-all duration-300 flex items-center justify-center gap-3">
                    <div className="w-5 h-5 flex items-center justify-center rounded-full bg-[#ffffff]/10 text-[#c084fc]">G</div>
                    <span className="text-[#ffffff] text-sm">Se connecter avec Google</span>
                    <motion.div 
                      className="absolute inset-0 bg-gradient-to-r from-[#ffffff]/0 via-[#ffffff]/10 to-[#ffffff]/0"
                      initial={{ x: '-100%' }}
                      whileHover={{ x: '100%' }}
                      transition={{ duration: 1, ease: "easeInOut" }}
                    />
                  </div>
                </motion.button>
              )}

              {/* Microsoft Sign In */}
              {onMicrosoftSignIn && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={onMicrosoftSignIn}
                  className="w-full relative group"
                >
                  <div className="absolute inset-0 bg-[#ffffff]/5 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  
                  <div className="relative overflow-hidden bg-[#ffffff]05 text-[#ffffff] font-medium h-12 rounded-xl border border-[#ffffff]/10 hover:border-[#c084fc]/30 hover:bg-[#ffffff]/10 transition-all duration-300 flex items-center justify-center gap-3">
                    <div className="w-5 h-5 flex items-center justify-center rounded-full bg-[#ffffff]/10 text-[#c084fc]">M</div>
                    <span className="text-[#ffffff] text-sm">Se connecter avec Microsoft</span>
                    <motion.div 
                      className="absolute inset-0 bg-gradient-to-r from-[#ffffff]/0 via-[#ffffff]/10 to-[#ffffff]/0"
                      initial={{ x: '-100%' }}
                      whileHover={{ x: '100%' }}
                      transition={{ duration: 1, ease: "easeInOut" }}
                    />
                  </div>
                </motion.button>
              )}

              {/* Apple Sign In */}
              {onAppleSignIn && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={onAppleSignIn}
                  className="w-full relative group"
                >
                  <div className="absolute inset-0 bg-[#ffffff]/5 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                  <div className="relative overflow-hidden bg-[#ffffff]05 text-[#ffffff] font-medium h-12 rounded-xl border border-[#ffffff]/10 hover:border-[#c084fc]/30 hover:bg-[#ffffff]/10 transition-all duration-300 flex items-center justify-center gap-3">
                    <div className="w-5 h-5 flex items-center justify-center rounded-full bg-[#ffffff]/10 text-[#c084fc]">A</div>
                    <span className="text-[#ffffff] text-sm">Se connecter avec Apple</span>
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-[#ffffff]/0 via-[#ffffff]/10 to-[#ffffff]/0"
                      initial={{ x: '-100%' }}
                      whileHover={{ x: '100%' }}
                      transition={{ duration: 1, ease: "easeInOut" }}
                    />
                  </div>
                </motion.button>
              )}

              {/* Phone / SMS Sign In */}
              {onPhoneSignIn && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={onPhoneSignIn}
                  className="w-full relative group"
                >
                  <div className="absolute inset-0 bg-[#ffffff]/5 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  
                  <div className="relative overflow-hidden bg-[#ffffff]05 text-[#ffffff] font-medium h-12 rounded-xl border border-[#ffffff]/10 hover:border-[#c084fc]/30 hover:bg-[#ffffff]/10 transition-all duration-300 flex items-center justify-center gap-3">
                    <div className="w-5 h-5 flex items-center justify-center rounded-full bg-[#ffffff]/10 text-[#c084fc]"><Phone size={20} /></div>
                    <span className="text-[#ffffff] text-sm">Connexion par SMS</span>
                    <motion.div 
                      className="absolute inset-0 bg-gradient-to-r from-[#ffffff]/0 via-[#ffffff]/10 to-[#ffffff]/0"
                      initial={{ x: '-100%' }}
                      whileHover={{ x: '100%' }}
                      transition={{ duration: 1, ease: "easeInOut" }}
                    />
                  </div>
                </motion.button>
              )}

              {/* Sign up link */}
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-center text-xs text-[#ffffff]/60 mt-8"
              >
                Vous n'avez pas de compte ?{' '}
                <Link 
                  to="/register"
                  className="relative inline-block group/signup"
                >
                  <span className="relative z-10 text-[#c084fc] group-hover/signup:text-[#c084fc]/80 transition-colors duration-300 font-bold">
                    Créer un compte
                  </span>
                  <span className="absolute bottom-0 left-0 w-0 h-[1px] bg-[#c084fc] group-hover/signup:w-full transition-all duration-300" />
                </Link>
              </motion.p>
            </form>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
