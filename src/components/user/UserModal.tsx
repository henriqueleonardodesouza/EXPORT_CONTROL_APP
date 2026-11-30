import React, { useState, useRef } from 'react';
import {
  User,
  isComexAdmin,
  ADMIN_ROLE,
} from '../../data/repository/UserRepository';
import { Modal } from '../common/Modal';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import { getErrorMessage } from '../../utils/errorUtils';
import {
  Users,
  UserPlus,
  Check,
  Edit3,
  Trash2,
  Camera,
  Upload,
  X,
  Link as LinkIcon,
  ShieldAlert,
  ShieldCheck,
  LogOut,
  Eye,
  EyeOff,
  Lock,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  activeUser: User;
  onCreateUser: (user: {
    name: string;
    email: string;
    role: string;
    password: string;
    avatarBg: string;
    avatarUrl?: string;
  }) => Promise<void> | void;
  onUpdateUser?: (userId: string, data: Partial<User>) => Promise<void> | void;
  onDeleteUser?: (userId: string) => Promise<void> | void;
  onLogout: () => void;
}

const SAMPLE_AVATARS = [
  {
    name: 'Avatar Executive M',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
  },
  {
    name: 'Avatar Analyst F',
    url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=250',
  },
  {
    name: 'Avatar Manager M',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250',
  },
  {
    name: 'Avatar Director F',
    url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=250',
  },
  {
    name: 'Avatar Logistics M',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=250',
  },
  {
    name: 'Avatar Specialist M',
    url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=250',
  },
];

const ROLE_PRESETS = [
  ADMIN_ROLE,
  'Analista Sênior Comex',
  'Analista de Comex',
  'Gerente de Operações',
  'Coordenador de Logística',
  'Especialista em Compliance',
];

export const UserModal: React.FC<UserModalProps> = ({
  isOpen,
  onClose,
  users,
  activeUser,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onLogout,
}) => {
  const isAdmin = isComexAdmin(activeUser);

  const [mode, setMode] = useState<'LIST' | 'CREATE' | 'EDIT'>('LIST');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Analista de Comex');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatarBg, setAvatarBg] = useState('bg-yellow-400');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const avatarColors = [
    { label: 'Pro Tork Amarelo', value: 'bg-yellow-400' },
    { label: 'Esmeralda', value: 'bg-emerald-600' },
    { label: 'Azul', value: 'bg-blue-600' },
    { label: 'Púrpura', value: 'bg-purple-600' },
    { label: 'Âmbar', value: 'bg-amber-600' },
    { label: 'Vermelho', value: 'bg-red-600' },
  ];

  const startCreate = () => {
    if (!isAdmin) return;
    setEditingUserId(null);
    setName('');
    setEmail('');
    setRole('Analista de Comex');
    setPassword('');
    setShowPassword(false);
    setAvatarBg('bg-yellow-400');
    setAvatarUrl('');
    setShowUrlInput(false);
    setFormError(null);
    setMode('CREATE');
  };

  const startEdit = (user: User) => {
    if (!isAdmin && user.id !== activeUser.id) return;
    setEditingUserId(user.id);
    setName(user.name);
    setEmail(user.email || '');
    setRole(user.role);
    setPassword('');
    setShowPassword(false);
    setAvatarBg(user.avatarBg || 'bg-yellow-400');
    setAvatarUrl(user.avatarUrl || '');
    setShowUrlInput(false);
    setFormError(null);
    setMode('EDIT');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setFormError('A imagem deve ter no máximo 1 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Informe o nome do usuário.');
      return;
    }

    if (mode === 'CREATE' && password.trim().length < 4) {
      setFormError('Defina uma senha com pelo menos 4 caracteres.');
      return;
    }

    if (mode === 'EDIT' && password.length > 0 && password.trim().length < 4) {
      setFormError('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }

    setIsSaving(true);
    try {
      if (mode === 'CREATE') {
        await onCreateUser({
          name: name.trim(),
          email: email.trim(),
          role: role.trim() || 'Analista de Comex',
          password,
          avatarBg,
          avatarUrl: avatarUrl.trim() || undefined,
        });
      } else if (mode === 'EDIT' && editingUserId && onUpdateUser) {
        const updatePayload: Partial<User> = {
          name: name.trim(),
          email: email.trim(),
          avatarBg,
          avatarUrl: avatarUrl.trim() || '',
        };
        if (isAdmin) {
          updatePayload.role = role.trim() || 'Analista de Comex';
        }
        if (password.length > 0) {
          updatePayload.password = password;
        }
        await onUpdateUser(editingUserId, updatePayload);
      }
      setMode('LIST');
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, 'Não foi possível salvar os dados do usuário.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setMode('LIST');
        setFormError(null);
        onClose();
      }}
      title="Gerenciar Usuários & Acessos"
      subtitle={
        isAdmin
          ? 'Administrador Comex: crie usuários, defina senhas, cargos e fotos da equipe'
          : 'Seu perfil conectado e membros da equipe sincronizados'
      }
    >
      <div className="space-y-5 text-xs text-zinc-300">
        {mode === 'LIST' ? (
          <div className="space-y-4">
            {isAdmin ? (
              <div className="p-3 rounded-xl bg-zinc-900 border border-yellow-400/40 flex flex-wrap items-center justify-between gap-2 text-yellow-400 font-bold">
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Administrador Comex ativo — gestão completa de usuários e senhas.</span>
                </div>
                <PrimaryButton
                  size="sm"
                  icon={<UserPlus className="w-3.5 h-3.5" />}
                  onClick={startCreate}
                >
                  Novo Usuário
                </PrimaryButton>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-zinc-900 border border-amber-500/40 flex items-start space-x-2.5 text-amber-200">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-300">Acesso Operacional Padrão</p>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    Você pode editar seu próprio nome, senha e avatar. A criação e remoção de contas é realizada pelo <strong>Administrador Comex</strong>.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-500 uppercase tracking-widest text-[11px]">
                Usuários Cadastrados ({users.length})
              </span>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {users.map((u) => {
                const isActive = u.id === activeUser.id;
                const userIsAdmin = isComexAdmin(u);
                const canEditThis = isAdmin || isActive;
                const initials = u.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .substring(0, 2)
                  .toUpperCase();

                return (
                  <div
                    key={u.id}
                    className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      isActive
                        ? 'border-yellow-400/80 bg-zinc-900 ring-2 ring-yellow-400/20'
                        : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center space-x-3 flex-1 min-w-0">
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover shrink-0 border border-yellow-400/60 shadow-sm"
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-full ${
                            u.avatarBg || 'bg-yellow-400'
                          } ${
                            u.avatarBg?.includes('yellow')
                              ? 'text-black'
                              : 'text-white'
                          } font-black flex items-center justify-center text-xs shrink-0 shadow-2xs`}
                        >
                          {initials}
                        </div>
                      )}

                      <div className="truncate">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-extrabold text-white text-sm truncate">
                            {u.name}
                          </p>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-full bg-yellow-400 text-black font-black text-[9px] uppercase tracking-wider">
                              Conectado
                            </span>
                          )}
                          {userIsAdmin && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black text-[9px] uppercase tracking-wider">
                              Admin
                            </span>
                          )}
                          {isAdmin && u.hasPassword === false && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40 font-bold text-[9px] uppercase tracking-wider">
                              Sem senha
                            </span>
                          )}
                        </div>
                        <p className="text-zinc-400 text-[11px] truncate">
                          {u.role} {u.email ? `• ${u.email}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      {canEditThis && (
                        <button
                          type="button"
                          onClick={() => startEdit(u)}
                          title="Editar Usuário, Senha & Foto"
                          className="p-2 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}

                      {isAdmin && onDeleteUser && !isActive && users.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void onDeleteUser(u.id)}
                          title="Excluir Usuário"
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">
                Para entrar com outro usuário e senha, encerre a sessão atual.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair / Trocar Usuário</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-5 bg-zinc-950 p-5 rounded-2xl border border-zinc-800"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-black text-white text-sm flex items-center space-x-2 uppercase tracking-tight">
                <Users className="w-4 h-4 text-yellow-400" />
                <span>
                  {mode === 'CREATE'
                    ? 'Cadastrar Novo Usuário'
                    : 'Editar Usuário & Senha'}
                </span>
              </h4>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setMode('LIST');
                }}
                className="text-xs text-zinc-400 hover:text-white font-bold cursor-pointer uppercase tracking-wider"
              >
                Voltar à Lista
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/60 text-rose-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-bold">{formError}</span>
              </div>
            )}

            <div className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 space-y-3">
              <label className="block font-black text-white text-[11px] uppercase tracking-wider">
                Foto de Perfil
              </label>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="relative group shrink-0">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Preview"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover border-2 border-yellow-400 shadow-md"
                    />
                  ) : (
                    <div
                      className={`w-16 h-16 rounded-full ${avatarBg} ${
                        avatarBg.includes('yellow') ? 'text-black' : 'text-white'
                      } font-black flex items-center justify-center text-lg shadow-md border-2 border-zinc-700`}
                    >
                      {name ? (
                        name.substring(0, 2).toUpperCase()
                      ) : (
                        <Camera className="w-6 h-6 text-zinc-400" />
                      )}
                    </div>
                  )}

                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl('')}
                      title="Remover Foto"
                      className="absolute -top-1 -right-1 p-1 bg-red-600 text-white rounded-full hover:bg-red-700 cursor-pointer shadow-md"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="space-y-2 flex-1 w-full text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-yellow-400 text-black font-extrabold hover:bg-yellow-300 flex items-center space-x-1.5 cursor-pointer text-xs"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Carregar do Dispositivo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowUrlInput(!showUrlInput)}
                      className="px-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold hover:bg-zinc-700 flex items-center space-x-1.5 cursor-pointer text-xs"
                    >
                      <LinkIcon className="w-3.5 h-3.5 text-yellow-400" />
                      <span>Cole URL da Foto</span>
                    </button>
                  </div>

                  {showUrlInput && (
                    <div className="pt-2">
                      <input
                        type="url"
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        placeholder="Cole o link direto da imagem (https://...)"
                        className="w-full p-2 bg-black border border-zinc-700 rounded-xl text-white text-xs placeholder:text-zinc-500 focus:outline-none focus:border-yellow-400"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800">
                <span className="block text-[10px] uppercase font-bold text-zinc-400 mb-2">
                  Ou escolha uma sugestão de avatar:
                </span>
                <div className="flex items-center space-x-2 overflow-x-auto pb-1">
                  {SAMPLE_AVATARS.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAvatarUrl(sample.url)}
                      className={`relative shrink-0 rounded-full transition-transform cursor-pointer ${
                        avatarUrl === sample.url
                          ? 'ring-2 ring-yellow-400 ring-offset-2 ring-offset-zinc-900 scale-105'
                          : 'hover:scale-105 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={sample.url}
                        alt={sample.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-zinc-700"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                    Nome / ID de Login *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Analista 01"
                    className="w-full p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                    E-mail (Opcional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@empresa.com"
                    className="w-full p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold"
                  />
                </div>
              </div>

              {isAdmin && (
                <div>
                  <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                    Cargo / Função Operacional *
                  </label>
                  <select
                    value={ROLE_PRESETS.includes(role) ? role : 'CUSTOM'}
                    onChange={(e) => {
                      if (e.target.value === 'CUSTOM') {
                        setRole('');
                      } else {
                        setRole(e.target.value);
                      }
                    }}
                    className="w-full p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold cursor-pointer mb-2"
                  >
                    {ROLE_PRESETS.map((r) => (
                      <option key={r} value={r} className="bg-zinc-900 text-white">
                        {r}
                      </option>
                    ))}
                    <option value="CUSTOM" className="bg-zinc-900 text-yellow-400">
                      Outro cargo (digitar manualmente)
                    </option>
                  </select>
                  {!ROLE_PRESETS.includes(role) && (
                    <input
                      type="text"
                      required
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="Digite o cargo / função..."
                      className="w-full p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold"
                    />
                  )}
                </div>
              )}

              <div>
                <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                  {mode === 'CREATE'
                    ? 'Senha de Acesso *'
                    : 'Nova Senha (deixe em branco para manter a atual)'}
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={mode === 'CREATE'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'CREATE'
                        ? 'Mínimo 4 caracteres'
                        : 'Digite para redefinir a senha...'
                    }
                    className="w-full pl-9 pr-9 p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-yellow-400 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                  Cor do Avatar de Iniciais (se sem foto)
                </label>
                <div className="flex items-center space-x-3 pt-1">
                  {avatarColors.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setAvatarBg(c.value)}
                      className={`w-7 h-7 rounded-full ${c.value} flex items-center justify-center cursor-pointer transition-transform ${
                        avatarBg === c.value
                          ? 'ring-2 ring-offset-2 ring-offset-zinc-950 ring-yellow-400 scale-110'
                          : ''
                      }`}
                    >
                      {avatarBg === c.value && (
                        <Check
                          className={`w-3.5 h-3.5 stroke-[3] ${
                            c.value.includes('yellow') ? 'text-black' : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
              <OutlinedButton
                type="button"
                onClick={() => {
                  setFormError(null);
                  setMode('LIST');
                }}
                className="!border-zinc-700 !text-zinc-300 font-bold"
              >
                Cancelar
              </OutlinedButton>
              <PrimaryButton type="submit" disabled={isSaving}>
                {isSaving ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Salvando...
                  </span>
                ) : mode === 'CREATE' ? (
                  'Cadastrar Usuário'
                ) : (
                  'Salvar Alterações'
                )}
              </PrimaryButton>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
