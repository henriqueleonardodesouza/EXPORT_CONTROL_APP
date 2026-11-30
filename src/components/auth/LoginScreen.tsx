import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  User as UserIcon,
  UserCheck,
  X,
} from 'lucide-react';
import { ProTorkLogo } from '../common/ProTorkLogo';
import {
  SavedLoginUser,
  User,
  userRepository,
} from '../../data/repository/UserRepository';
import { serverSyncService } from '../../data/sync/ServerSyncService';
import { getErrorMessage } from '../../utils/errorUtils';

interface LoginScreenProps {
  onLoginSuccess: (user: User) => Promise<void> | void;
  initialError?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  initialError = null,
}) => {
  const [savedUsers, setSavedUsers] = useState<SavedLoginUser[]>(() =>
    userRepository.getSavedLoginUsers()
  );
  const [username, setUsername] = useState<string>(
    () => savedUsers[0]?.name || ''
  );
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [saveUser, setSaveUser] = useState<boolean>(() => savedUsers.length > 0);
  const [keepConnected, setKeepConnected] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);

  // First-run admin bootstrap state
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(false);
  const [adminDisplayName, setAdminDisplayName] = useState<string>('Henrique');
  const [adminEmail, setAdminEmail] = useState<string>('export04@protork.com');
  const [setupPassword, setSetupPassword] = useState<string>('');
  const [setupConfirm, setSetupConfirm] = useState<string>('');
  const [showSetupPassword, setShowSetupPassword] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    serverSyncService
      .getAuthStatus()
      .then((status) => {
        if (!active) return;
        setNeedsAdminSetup(Boolean(status.needsAdminSetup));
        if (status.adminName) setAdminDisplayName(status.adminName);
        if (status.adminEmail) setAdminEmail(status.adminEmail);
      })
      .catch(() => {
        if (!active) return;
        setNeedsAdminSetup(false);
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectSavedUser = (saved: SavedLoginUser) => {
    setUsername(saved.name || saved.email || '');
    setSaveUser(true);
    setErrorMsg(null);
  };

  const handleRemoveSavedUser = (e: React.MouseEvent, userId: string) => {
    e.stopPropagation();
    const updated = userRepository.removeSavedLoginUser(userId);
    setSavedUsers(updated);
    if (updated.length === 0) {
      setUsername('');
      setSaveUser(false);
    } else if (
      !updated.some(
        (u) =>
          u.name.trim().toLowerCase() === username.trim().toLowerCase() ||
          u.email.trim().toLowerCase() === username.trim().toLowerCase()
      )
    ) {
      setUsername(updated[0].name || '');
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (setupPassword.trim().length < 6) {
      setErrorMsg('A senha do Administrador Comex deve ter pelo menos 6 caracteres.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setErrorMsg('As senhas digitadas não coincidem.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await serverSyncService.bootstrapAdmin(
        setupPassword,
        keepConnected
      );
      if (saveUser) {
        setSavedUsers(userRepository.saveLoginUser(user));
      }
      await onLoginSuccess(user);
    } catch (err: unknown) {
      setErrorMsg(
        getErrorMessage(err, 'Não foi possível configurar a senha inicial.')
      );
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!username.trim() || !password) {
      setErrorMsg('Preencha seu usuário e senha para acessar o sistema.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await serverSyncService.login(
        username.trim(),
        password,
        keepConnected
      );

      if (saveUser) {
        setSavedUsers(userRepository.saveLoginUser(user));
      } else {
        setSavedUsers(userRepository.removeSavedLoginUser(user.id));
      }

      await onLoginSuccess(user);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, 'Não foi possível autenticar no servidor.'));
      setIsSubmitting(false);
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
          <span>[ SERVIDOR CENTRALIZADO // TEMPO REAL ]</span>
        </div>
      </header>

      {/* Main Split Stage */}
      <main className="relative z-10 grid grid-cols-1 lg:grid-cols-[1fr_440px] items-center gap-8 px-6 sm:px-[4vw] py-6">
        <div className="lg:pr-12">
          <span className="font-space-mono text-[10.5px] uppercase tracking-[0.15em] opacity-60 mb-3 block">
            Logistics Hub v2.4 // Multi-User Server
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
          {checkingStatus ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-[#f2efeb]/70">
              <Loader2 className="w-6 h-6 animate-spin text-[#fdf212]" />
              <span className="font-space-mono text-xs uppercase tracking-wider">
                Verificando servidor...
              </span>
            </div>
          ) : needsAdminSetup ? (
            <form onSubmit={handleBootstrapSubmit} className="space-y-4">
              <div className="mb-4">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#fdf212]/15 border border-[#fdf212]/60 text-[#fdf212] font-space-mono text-[10px] uppercase tracking-wider mb-3">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Primeiro Acesso do Servidor</span>
                </div>
                <h2 className="font-space-mono font-bold text-lg uppercase mb-1.5 text-[#f2efeb]">
                  Definir Senha do Administrador
                </h2>
                <p className="text-xs text-[#f2efeb]/65 leading-relaxed">
                  Configure a senha inicial da conta{' '}
                  <strong className="text-[#fdf212]">{adminDisplayName}</strong>{' '}
                  ({adminEmail}) para liberar o painel e cadastrar as senhas da equipe.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-[2px] bg-rose-950/90 border border-rose-500/80 text-rose-200 text-xs flex items-center space-x-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="font-bold">{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block font-space-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb]/70 mb-1.5">
                  Nova Senha do Administrador *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#f2efeb]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full bg-black/50 border border-[#f2efeb]/20 focus:border-[#fdf212] text-[#f2efeb] pl-10 pr-10 py-3 rounded-[2px] text-sm outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#f2efeb]/50 hover:text-[#fdf212] cursor-pointer"
                  >
                    {showSetupPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-space-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb]/70 mb-1.5">
                  Confirmar Senha *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#f2efeb]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full bg-black/50 border border-[#f2efeb]/20 focus:border-[#fdf212] text-[#f2efeb] pl-10 pr-4 py-3 rounded-[2px] text-sm outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#fdf212] hover:bg-[#fdf212]/90 disabled:opacity-60 text-[#111113] border-0 py-3.5 px-5 font-space-mono font-bold text-xs uppercase tracking-[0.1em] cursor-pointer rounded-[2px] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Configurando...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Salvar Senha & Entrar</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="mb-4">
                <h2 className="font-space-mono font-bold text-lg sm:text-xl uppercase mb-1.5 text-[#f2efeb]">
                  Acesso da Equipe
                </h2>
                <p className="text-xs sm:text-[13px] text-[#f2efeb]/55 leading-relaxed">
                  Entre com seu usuário e senha cadastrados para acessar a base centralizada da equipe em tempo real.
                </p>
              </div>

              {/* Saved Users Quick Selector */}
              {savedUsers.length > 0 && (
                <div className="space-y-2">
                  <span className="block font-space-mono text-[10px] uppercase tracking-[0.1em] text-[#fdf212]">
                    Usuários Salvos neste Dispositivo
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {savedUsers.map((su) => {
                      const isSelected =
                        username.trim().toLowerCase() ===
                          su.name.trim().toLowerCase() ||
                        (su.email &&
                          username.trim().toLowerCase() ===
                            su.email.trim().toLowerCase());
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
                          <div className="flex flex-col leading-tight">
                            <span className="font-bold">{su.name}</span>
                            <span className="text-[10px] opacity-70">
                              {su.role}
                            </span>
                          </div>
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
                  className="p-3 rounded-[2px] bg-rose-950/90 border border-rose-500/80 text-rose-200 text-xs flex items-center space-x-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="font-bold">{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block font-space-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb]/70 mb-1.5">
                  ID de Usuário ou E-mail
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#f2efeb]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Ex: Henrique ou export04@protork.com"
                    className="w-full bg-black/50 border border-[#f2efeb]/20 focus:border-[#fdf212] text-[#f2efeb] pl-10 pr-4 py-3 rounded-[2px] text-sm outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block font-space-mono text-[10px] uppercase tracking-[0.12em] text-[#f2efeb]/70 mb-1.5">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#f2efeb]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Digite sua senha de acesso"
                    className="w-full bg-black/50 border border-[#f2efeb]/20 focus:border-[#fdf212] text-[#f2efeb] pl-10 pr-10 py-3 rounded-[2px] text-sm outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#f2efeb]/50 hover:text-[#fdf212] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Save User & Keep Connected Options */}
              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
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
                disabled={isSubmitting}
                className="w-full bg-[#fdf212] hover:bg-[#fdf212]/90 disabled:opacity-60 text-[#111113] border-0 py-3.5 px-5 font-space-mono font-bold text-xs uppercase tracking-[0.1em] cursor-pointer rounded-[2px] active:scale-[0.99] transition-all flex items-center justify-center gap-2.5"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Autenticando...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Entrar no Sistema</span>
                  </>
                )}
              </button>

              <p className="pt-2 text-[10.5px] text-[#f2efeb]/45 text-center leading-relaxed">
                Base centralizada no servidor com sincronização em tempo real para toda a equipe Comex.
              </p>
            </form>
          )}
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
