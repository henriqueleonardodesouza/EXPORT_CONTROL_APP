import React, { useState, useRef } from 'react';
import { User, isComexAdmin, ADMIN_ROLE } from '../../data/repository/UserRepository';
import { Modal } from '../common/Modal';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import {
  UserPlus,
  Users,
  Check,
  Edit3,
  Trash2,
  Camera,
  Upload,
  X,
  Link as LinkIcon,
  Lock,
  Eye,
  EyeOff,
  ShieldAlert,
  ShieldCheck,
  LogOut,
} from 'lucide-react';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  activeUser: User;
  onSelectUser: (userId: string) => void;
  onCreateUser: (user: Omit<User, 'id'>) => void;
  onUpdateUser?: (userId: string, data: Partial<User>) => void;
  onDeleteUser?: (userId: string) => void;
  onLogout: () => void;
}

const SAMPLE_AVATARS = [
  { name: 'Avatar Executive M', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250' },
  { name: 'Avatar Analyst F', url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=250' },
  { name: 'Avatar Manager M', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250' },
  { name: 'Avatar Director F', url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=250' },
  { name: 'Avatar Logistics M', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=250' },
  { name: 'Avatar Specialist M', url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=250' },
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
  onSelectUser,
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
    setMode('CREATE');
  };

  const startEdit = (user: User) => {
    if (!isAdmin) return;
    setEditingUserId(user.id);
    setName(user.name);
    setEmail(user.email);
    setRole(user.role);
    setPassword(user.password || '');
    setShowPassword(false);
    setAvatarBg(user.avatarBg || 'bg-yellow-400');
    setAvatarUrl(user.avatarUrl || '');
    setShowUrlInput(false);
    setMode('EDIT');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!name.trim() || !email.trim()) return;
    if (mode === 'CREATE' && !password.trim()) return;

    if (mode === 'CREATE') {
      onCreateUser({
        name: name.trim(),
        email: email.trim(),
        role: role.trim() || 'Analista de Comex',
        password: password,
        avatarBg,
        avatarUrl: avatarUrl.trim() || undefined,
      });
    } else if (mode === 'EDIT' && editingUserId && onUpdateUser) {
      const updatePayload: Partial<User> = {
        name: name.trim(),
        email: email.trim(),
        role: role.trim() || 'Analista de Comex',
        avatarBg,
        avatarUrl: avatarUrl.trim() || undefined,
      };
      if (password.trim()) {
        updatePayload.password = password;
      }
      onUpdateUser(editingUserId, updatePayload);
    }

    setMode('LIST');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setMode('LIST');
        onClose();
      }}
      title="Gestão & Acesso de Usuários"
      subtitle={
        isAdmin
          ? 'Administrador Comex: crie, edite credenciais e gerencie operadores do sistema'
          : 'Perfil conectado e permissões de acesso'
      }
    >
      <div className="space-y-5 text-xs text-zinc-300">
        {mode === 'LIST' || !isAdmin ? (
          <div className="space-y-4">
            {/* Role Access Banner */}
            {isAdmin ? (
              <div className="p-3 rounded-xl bg-zinc-900 border border-yellow-400/40 flex items-center justify-between gap-3">
                <div className="flex items-center space-x-2 text-yellow-400 font-bold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Perfil Administrador Comex ativo — criação e edição de usuários liberadas.</span>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-zinc-900 border border-amber-500/40 flex items-start space-x-2.5 text-amber-200">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-300">Acesso Somente Leitura</p>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    Somente o <strong>Administrador Comex</strong> pode criar novos usuários ou editar cadastros e senhas.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-600 uppercase tracking-widest text-[11px]">
                Usuários Cadastrados ({users.length})
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={startCreate}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-yellow-400 text-black text-xs font-black hover:bg-yellow-300 cursor-pointer uppercase tracking-wider shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Criar Novo Usuário</span>
                </button>
              )}
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {users.map((u) => {
                const isActive = u.id === activeUser.id;
                const userIsAdmin = isComexAdmin(u);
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
                          className={`w-11 h-11 rounded-full ${u.avatarBg || 'bg-yellow-400'} ${
                            u.avatarBg?.includes('yellow') ? 'text-black' : 'text-white'
                          } font-black flex items-center justify-center text-xs shrink-0 shadow-2xs`}
                        >
                          {initials}
                        </div>
                      )}

                      <div className="truncate">
                        <div className="flex items-center space-x-2">
                          <p className="font-extrabold text-white text-sm truncate">{u.name}</p>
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
                        </div>
                        <p className="text-zinc-400 text-[11px] truncate">
                          {u.role} • {u.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      {isAdmin && (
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
                          onClick={() => onDeleteUser(u.id)}
                          title="Excluir Usuário"
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {isAdmin && !isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectUser(u.id);
                            onClose();
                          }}
                          className="ml-1 px-3 py-1.5 rounded-lg bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 font-bold hover:bg-yellow-400 hover:text-black transition-all cursor-pointer text-[11px]"
                        >
                          Ativar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Logout / Switch Account Action */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Para acessar outra conta com senha, encerre a sessão atual.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair / Trocar Usuário</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 bg-zinc-950 p-5 rounded-2xl border border-zinc-800">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h4 className="font-black text-white text-sm flex items-center space-x-2 uppercase tracking-tight">
                <Users className="w-4 h-4 text-yellow-400" />
                <span>{mode === 'CREATE' ? 'Cadastrar Novo Usuário' : 'Editar Dados do Usuário'}</span>
              </h4>
              <button
                type="button"
                onClick={() => setMode('LIST')}
                className="text-xs text-zinc-400 hover:text-white font-bold cursor-pointer uppercase tracking-wider"
              >
                Voltar à Lista
              </button>
            </div>

            {/* Photo Section */}
            <div className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 space-y-3">
              <label className="block font-black text-white text-[11px] uppercase tracking-wider">
                Foto de Perfil do Usuário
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
                      {name ? name.substring(0, 2).toUpperCase() : <Camera className="w-6 h-6 text-zinc-400" />}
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
                      <span>Cole URL</span>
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
                  Ou escolha uma das sugestões de foto:
                </span>
                <div className="flex items-center space-x-2 overflow-x-auto pb-1">
                  {SAMPLE_AVATARS.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAvatarUrl(sample.url)}
                      className={`relative shrink-0 rounded-full transition-transform cursor-pointer ${
                        avatarUrl === sample.url ? 'ring-2 ring-yellow-400 ring-offset-2 ring-offset-zinc-900 scale-105' : 'hover:scale-105 opacity-80 hover:opacity-100'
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

            {/* Inputs Form */}
            <div className="space-y-3">
              <div>
                <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                  Nome de Usuário (Login) *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Henrique ou João Silva"
                  className="w-full p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                  E-mail Corporativo *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ex: joao.silva@protork.com"
                  className="w-full p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[10px] tracking-wider mb-1">
                  {mode === 'CREATE' ? 'Senha de Acesso *' : 'Senha de Acesso'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={mode === 'CREATE'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'CREATE' ? 'Defina a senha do usuário...' : 'Digite para manter ou alterar a senha'}
                    className="w-full pl-9 pr-10 p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-yellow-400 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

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
                        avatarBg === c.value ? 'ring-2 ring-offset-2 ring-offset-zinc-950 ring-yellow-400 scale-110' : ''
                      }`}
                    >
                      {avatarBg === c.value && <Check className={`w-3.5 h-3.5 stroke-[3] ${c.value.includes('yellow') ? 'text-black' : 'text-white'}`} />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-zinc-800">
              <OutlinedButton type="button" onClick={() => setMode('LIST')} className="!border-zinc-700 !text-zinc-300 font-bold">
                Cancelar
              </OutlinedButton>
              <PrimaryButton type="submit">
                {mode === 'CREATE' ? 'Cadastrar Usuário' : 'Salvar Alterações'}
              </PrimaryButton>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
