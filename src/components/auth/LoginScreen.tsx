import React, { useState } from 'react';
import { Eye, EyeOff, AlertTriangle, Check, X, UserCheck } from 'lucide-react';
import { ProTorkLogo } from '../common/ProTorkLogo';
import { SavedLoginUser, User, userRepository } from '../../data/repository/UserRepository';

interface LoginScreenProps {
  onLoginSuccess: (user: User, options?: { keepConnected?: boolean }) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [savedUsers, setSavedUsers] = useState<SavedLoginUser[]>(() =>
    userRepository.getSavedLoginUsers()
  );
  const [username, setUsername] = useState<string>(() => savedUsers[0]?.name || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saveUser, setSaveUser] = useState<boolean>(() => savedUsers.length > 0);
  const [keepConnected, setKeepConnected] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSelectSavedUser = (saved: SavedLoginUser) => {
    setUsername(saved.name);
    setSaveUser(true);
    setErrorMsg(null);
  };

  const handleRemoveSavedUser = (e: React.MouseEvent, userId: string) => {
    e.stopPropagation();
    const updated = userRepository.removeSavedLoginUser(userId);
    setSavedUsers(updated);
    const removed = savedUsers.find((u) => u.id === userId);
    if (removed && username.trim().toLowerCase() === removed.name.trim().toLowerCase()) {
      setUsername(updated[0]?.name || '');
    }
    if (updated.length === 0) {
      setSaveUser(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!username.trim() || !password) {
      setErrorMsg('Informe o usuário e a senha cadastrados para iniciar o sistema.');
      return;
    }

    try {
      const authenticatedUser = userRepository.authenticate(username, password);
      if (saveUser) {
        setSavedUsers(userRepository.saveLoginUser(authenticatedUser));
      } else {
        setSavedUsers(userRepository.removeSavedLoginUser(authenticatedUser.id));
      }
      onLoginSuccess(authenticatedUser, { keepConnected });
    } catch (err: any) {
      setErrorMsg(err.message || 'Usuário e Senha não coincidem');
    }
  };

  return (
    <div className="min-h-screen bg-[#111113] text-[#f2efeb] font-geist grid grid-rows-[auto_1fr_auto] relative overflow-x-hidden antialiased select-none selection:bg-[#fdf212] selection:text-[#111113]">
      {/* Technical Grid Overlay */}
      <div className="fixed inset-0 technical-grid-bg pointer-events-none z-0" />

      {/* Header */}
      <header className="relative z-10 px-5 sm:px-8 py-3.5 sm:py-4 flex flex-wrap justify-between items-center gap-3 border-b-[1.5px] border-[#f2efeb]">
        <div className="flex flex-col gap-1">
          <span className="font-space-mono text-[10px] uppercase tracking-[0.15em] opacity-60">
            System Identity
          </span>
          <ProTorkLogo size="sm" variant="full" />
        </div>

        <div className="inline-flex items-center gap-2 border border-[#fdf212] px-3 py-1.5 text-[#fdf212] font-space-mono text-[10.5px] uppercase tracking-wider">
          <span>[ SYSTEM SECURED ]</span>
        </div>
      </header>

      {/* Main Split Stage */}
      <main className="relative z-10 grid grid-cols-1 lg:grid-cols-[1fr_430px] items-center gap-8 px-6 sm:px-[4vw] py-6">
        <div className="lg:pr-12">
          <span className="font-space-mono text-[10.5px] uppercase tracking-[0.15em] opacity-60 mb-3 block">
            Logistics Hub v2.4
          </span>
          <h1 className="font-syne font-extrabold text-[clamp(2.4rem,5.2vw,4.75rem)] leading-[0.86] uppercase tracking-[-0.04em] text-[#f2efeb]">
            Export
            <br />
            Flow
            <br />
            Comex
          </h1>
        </div>

        <div className="bg-[#f2efeb]/[0.03] backdrop-blur-xl border border-[#f2efeb]/10 p-6 sm:p-8 rounded-[4px] w-full">
          <div className="mb-5 sm:mb-6">
            <h2 className="font-space-mono font-bold text-lg sm:text-xl uppercase mb-1.5 text-[#f2efeb]">
              Login do Sistema
            </h2>
            <p className="text-xs sm:text-[13px] text-[#f2efeb]/50 leading-relaxed">
              Informe seu usuário e senha cadastrados para acessar os processos de exportação.
            </p>
          </div>

          {/* Saved Users Quick Selector */}
          {savedUsers.length > 0 && (
            <div className="mb-4 space-y-1.5">
              <span className="block font-space-mono text-[10px] uppercase tracking-[0.1em] text-[#fdf212]">
                Usuários Salvos neste Dispositivo
              </span>
              <div className="flex flex-wrap gap-2">
                {savedUsers.map((su) => {
                  const isSelected =
                    username.trim().toLowerCase() === su.name.trim().toLowerCase();
                  return (
                    <div
                      key={su.id}
                      onClick={() => handleSelectSavedUser(su)}
                      className={`inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-[2px] border text-xs cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#fdf212]/15 border-[#fdf212] text-[#fdf212]'
                          : 'bg-[#f2efeb]/[0.04] border-[#f2efeb]/20 text-[#f2efeb] hover:border-[#fdf212]/60'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-bold">{su.name}</span>
                      <button
                        type="button"
                        onClick={(e) => handleRemoveSavedUser(e, su.id)}
                        title="Remover usuário salvo"
                        className="p-0.5 text-[#f2efeb]/50 hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-[2px] bg-rose-950/90 border border-rose-500/80 text-rose-200 text-xs flex items-center space-x-2"
            >
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="font-bold">{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block font-space-mono text-[10px] uppercase mb-1.5 tracking-[0.1em] text-[#f2efeb]">
                Usuário
              </label>
              <div className="relative">
                <input
                  type="text"
                  autoFocus={username === ''}
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="ID DE USUÁRIO"
                  className="w-full bg-transparent border-[1.5px] border-[#f2efeb] px-3.5 py-2.5 text-[#f2efeb] placeholder:text-[#f2efeb]/35 text-sm rounded-[2px] focus:outline-none focus:border-[#fdf212] focus:shadow-[0_0_0_1px_#fdf212] transition-colors"
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="block font-space-mono text-[10px] uppercase mb-1.5 tracking-[0.1em] text-[#f2efeb]">
                Senha
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoFocus={username !== ''}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••••••"
                  className="w-full bg-transparent border-[1.5px] border-[#f2efeb] px-3.5 py-2.5 pr-11 text-[#f2efeb] placeholder:text-[#f2efeb]/35 text-sm rounded-[2px] focus:outline-none focus:border-[#fdf212] focus:shadow-[0_0_0_1px_#fdf212] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#f2efeb] opacity-50 hover:opacity-100 hover:text-[#fdf212] cursor-pointer transition-opacity"
                  title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </div>

            {/* Save User & Keep Connected Options */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={saveUser}
                onClick={() => setSaveUser((prev) => !prev)}
                className="inline-flex items-center gap-2 cursor-pointer group bg-transparent border-0 p-0 text-left"
              >
                <span
                  className={`w-4 h-4 rounded-[2px] border flex items-center justify-center transition-colors ${
                    saveUser
                      ? 'bg-[#fdf212] border-[#fdf212] text-[#111113]'
                      : 'bg-transparent border-[#f2efeb]/60 group-hover:border-[#fdf212]'
                  }`}
                >
                  {saveUser && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span className="font-space-mono text-[11px] uppercase tracking-wider text-[#f2efeb]/90">
                  Salvar usuário
                </span>
              </button>

              <button
                type="button"
                role="checkbox"
                aria-checked={keepConnected}
                onClick={() => setKeepConnected((prev) => !prev)}
                className="inline-flex items-center gap-2 cursor-pointer group bg-transparent border-0 p-0 text-left"
              >
                <span
                  className={`w-4 h-4 rounded-[2px] border flex items-center justify-center transition-colors ${
                    keepConnected
                      ? 'bg-[#fdf212] border-[#fdf212] text-[#111113]'
                      : 'bg-transparent border-[#f2efeb]/60 group-hover:border-[#fdf212]'
                  }`}
                >
                  {keepConnected && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span className="font-space-mono text-[11px] uppercase tracking-wider text-[#f2efeb]/70">
                  Manter conectado
                </span>
              </button>
            </div>

            <button
              type="submit"
              className="w-full bg-[#fdf212] hover:bg-[#fdf212]/90 text-[#111113] border-0 py-3.5 px-5 font-space-mono font-bold text-xs uppercase tracking-[0.1em] cursor-pointer mt-1 rounded-[2px] active:scale-[0.99] transition-all"
            >
              Entrar no Sistema
            </button>
          </form>

          <p className="mt-4 text-[10.5px] text-[#f2efeb]/40 text-center leading-relaxed">
            Novos usuários e alterações de cadastro são realizados exclusivamente pelo Administrador Comex.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-5 sm:px-8 py-3.5 border-t border-[#f2efeb]/10 flex flex-col sm:flex-row justify-between items-center gap-2 font-space-mono text-[9.5px] uppercase tracking-[0.2em] text-[#f2efeb]/75 text-center">
        <div>EST. 1988 — RACING DEVELOPMENT</div>
        <div>COORDINATES: 23.5505° S, 46.6333° W</div>
        <div>ACCESS: RESTRICTED // PORTAL_EXPORT_01</div>
      </footer>
    </div>
  );
};
