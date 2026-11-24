export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  password: string;
  avatarBg: string;
  avatarUrl?: string;
}

export interface SavedLoginUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarBg?: string;
  avatarUrl?: string;
}

const USERS_STORAGE_KEY = 'EXPORT_FLOW_USERS_V2';
const LEGACY_USERS_STORAGE_KEY = 'EXPORT_FLOW_USERS_V1';
const ACTIVE_USER_KEY = 'EXPORT_FLOW_ACTIVE_USER_V2';
const SAVED_LOGIN_USERS_KEY = 'EXPORT_FLOW_SAVED_LOGIN_V1';
const PERSISTED_SESSION_KEY = 'EXPORT_FLOW_PERSISTED_SESSION_V1';

export const ADMIN_ROLE = 'Administrador Comex';

export function isComexAdmin(user?: User | null): boolean {
  return Boolean(user?.role && user.role.trim().toLowerCase() === ADMIN_ROLE.toLowerCase());
}

export const DEFAULT_USERS: User[] = [
  {
    id: 'user-henrique',
    name: 'Henrique',
    email: 'export04@protork.com',
    role: 'Administrador Comex',
    password: 'protork7882021',
    avatarBg: 'bg-yellow-400',
  },
  {
    id: 'user-2',
    name: 'Fernanda Lima',
    email: 'fernanda.lima@exportflow.com',
    role: 'Analista Sênior Comex',
    password: 'protork2026',
    avatarBg: 'bg-emerald-600',
    avatarUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=250',
  },
  {
    id: 'user-3',
    name: 'Carlos Eduardo',
    email: 'carlos.eduardo@exportflow.com',
    role: 'Gerente de Operações',
    password: 'protork2026',
    avatarBg: 'bg-blue-600',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250',
  },
  {
    id: 'user-4',
    name: 'Mariana Santos',
    email: 'mariana.santos@exportflow.com',
    role: 'Coordenadora de Logística',
    password: 'protork2026',
    avatarBg: 'bg-purple-600',
  },
  {
    id: 'user-5',
    name: 'Ricardo Oliveira',
    email: 'ricardo.oliveira@exportflow.com',
    role: 'Especialista em Compliance',
    password: 'protork2026',
    avatarBg: 'bg-amber-600',
  },
];

type UserListener = (users: User[], activeUser: User) => void;

class UserRepository {
  private listeners: UserListener[] = [];
  private usersCache: User[] | null = null;
  private activeUserCache: User | null = null;

  constructor() {
    this.init();
  }

  private init(): void {
    if (typeof window === 'undefined') return;
    const storedUsers = localStorage.getItem(USERS_STORAGE_KEY);
    if (!storedUsers) {
      // Check if there were custom users in V1 and migrate them safely
      let initialList = [...DEFAULT_USERS];
      const legacyRaw = localStorage.getItem(LEGACY_USERS_STORAGE_KEY);
      if (legacyRaw) {
        try {
          const legacyParsed: Partial<User>[] = JSON.parse(legacyRaw);
          if (Array.isArray(legacyParsed)) {
            legacyParsed.forEach((legacyUser) => {
              if (!legacyUser.name) return;
              const alreadyExists = initialList.some(
                (u) =>
                  u.id === legacyUser.id ||
                  u.name.toLowerCase() === legacyUser.name!.toLowerCase()
              );
              if (!alreadyExists && legacyUser.name !== 'Exportador Master') {
                initialList.push({
                  id: legacyUser.id || `user-${Date.now()}-${Math.random()}`,
                  name: legacyUser.name,
                  email: legacyUser.email || '',
                  role: legacyUser.role || 'Analista de Comex',
                  password: legacyUser.password || 'protork2026',
                  avatarBg: legacyUser.avatarBg || 'bg-yellow-400',
                  avatarUrl: legacyUser.avatarUrl,
                });
              }
            });
          }
        } catch {
          // Ignore malformed legacy storage
        }
      }
      this.usersCache = initialList;
      this.saveUsersToStorage(initialList);
    } else {
      try {
        const parsed: User[] = JSON.parse(storedUsers);
        // Ensure Henrique default user always exists if storage was cleared/corrupted
        const hasHenrique = parsed.some(
          (u) => u.name.trim().toLowerCase() === 'henrique'
        );
        if (!hasHenrique) {
          this.usersCache = [DEFAULT_USERS[0], ...parsed];
          this.saveUsersToStorage(this.usersCache);
        } else {
          this.usersCache = parsed;
        }
      } catch {
        this.usersCache = [...DEFAULT_USERS];
        this.saveUsersToStorage(this.usersCache);
      }
    }

    const storedActiveId = localStorage.getItem(ACTIVE_USER_KEY);
    if (storedActiveId && this.usersCache) {
      const found = this.usersCache.find((u) => u.id === storedActiveId);
      this.activeUserCache = found || this.usersCache[0];
    } else if (this.usersCache && this.usersCache.length > 0) {
      this.activeUserCache = this.usersCache[0];
    }
  }

  private saveUsersToStorage(users: User[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }

  private saveActiveToStorage(userId: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(ACTIVE_USER_KEY, userId);
  }

  private notify(): void {
    const users = this.getUsers();
    const active = this.getActiveUser();
    this.listeners.forEach((listener) => listener(users, active));
  }

  public subscribe(listener: UserListener): () => void {
    this.listeners.push(listener);
    listener(this.getUsers(), this.getActiveUser());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public getUsers(): User[] {
    if (!this.usersCache) this.init();
    return this.usersCache ? [...this.usersCache] : [...DEFAULT_USERS];
  }

  public getActiveUser(): User {
    if (!this.activeUserCache) this.init();
    return this.activeUserCache || DEFAULT_USERS[0];
  }

  public authenticate(usernameOrEmail: string, password: string): User {
    const identifier = usernameOrEmail.trim().toLowerCase();
    const users = this.getUsers();

    const matchedUser = users.find(
      (u) =>
        u.name.trim().toLowerCase() === identifier ||
        u.email.trim().toLowerCase() === identifier
    );

    if (!matchedUser) {
      throw new Error('Usuário não Cadastrado');
    }

    if (matchedUser.password !== password) {
      throw new Error('Usuário e Senha não coincidem');
    }

    this.activeUserCache = matchedUser;
    this.saveActiveToStorage(matchedUser.id);
    this.notify();
    return matchedUser;
  }

  public setActiveUser(userId: string): User {
    const users = this.getUsers();
    const target = users.find((u) => u.id === userId);
    if (!target) {
      throw new Error('Usuário não encontrado');
    }
    this.activeUserCache = target;
    this.saveActiveToStorage(target.id);
    this.notify();
    return target;
  }

  public createUser(newUser: Omit<User, 'id'>): User {
    if (!isComexAdmin(this.activeUserCache)) {
      throw new Error('Somente o Administrador Comex pode criar novos usuários.');
    }

    const users = this.getUsers();
    const duplicate = users.some(
      (u) => u.name.trim().toLowerCase() === newUser.name.trim().toLowerCase()
    );
    if (duplicate) {
      throw new Error('Já existe um usuário cadastrado com este nome.');
    }

    const user: User = {
      ...newUser,
      id: `user-${Date.now()}`,
    };
    const updated = [...users, user];
    this.usersCache = updated;
    this.saveUsersToStorage(updated);
    this.notify();
    return user;
  }

  public updateUser(userId: string, data: Partial<Omit<User, 'id'>>): User {
    if (!isComexAdmin(this.activeUserCache)) {
      throw new Error('Somente o Administrador Comex pode editar usuários.');
    }

    const users = this.getUsers();
    const index = users.findIndex((u) => u.id === userId);
    if (index === -1) {
      throw new Error('Usuário não encontrado');
    }

    const updatedUser: User = {
      ...users[index],
      ...data,
    };

    const updatedUsers = [...users];
    updatedUsers[index] = updatedUser;

    this.usersCache = updatedUsers;
    if (this.activeUserCache?.id === userId) {
      this.activeUserCache = updatedUser;
    }

    this.saveUsersToStorage(updatedUsers);
    this.notify();
    return updatedUser;
  }

  public deleteUser(userId: string): void {
    if (!isComexAdmin(this.activeUserCache)) {
      throw new Error('Somente o Administrador Comex pode excluir usuários.');
    }

    const users = this.getUsers();
    if (users.length <= 1) {
      throw new Error('Não é possível excluir o único usuário cadastrado.');
    }

    const updatedUsers = users.filter((u) => u.id !== userId);
    this.usersCache = updatedUsers;

    if (this.activeUserCache?.id === userId) {
      this.activeUserCache = updatedUsers[0];
      this.saveActiveToStorage(updatedUsers[0].id);
    }

    this.saveUsersToStorage(updatedUsers);
    this.notify();
  }

  public getSavedLoginUsers(): SavedLoginUser[] {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem(SAVED_LOGIN_USERS_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const currentUsers = this.getUsers();
      return parsed.filter((saved: SavedLoginUser) =>
        currentUsers.some((u) => u.id === saved.id)
      );
    } catch {
      return [];
    }
  }

  public saveLoginUser(user: User): SavedLoginUser[] {
    if (typeof window === 'undefined') return [];
    const existing = this.getSavedLoginUsers().filter((u) => u.id !== user.id);
    const entry: SavedLoginUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarBg: user.avatarBg,
      avatarUrl: user.avatarUrl,
    };
    const next = [entry, ...existing];
    localStorage.setItem(SAVED_LOGIN_USERS_KEY, JSON.stringify(next));
    return next;
  }

  public removeSavedLoginUser(userId: string): SavedLoginUser[] {
    if (typeof window === 'undefined') return [];
    const next = this.getSavedLoginUsers().filter((u) => u.id !== userId);
    localStorage.setItem(SAVED_LOGIN_USERS_KEY, JSON.stringify(next));
    return next;
  }

  public getPersistedSessionUser(): User | null {
    if (typeof window === 'undefined') return null;
    const savedId = localStorage.getItem(PERSISTED_SESSION_KEY);
    if (!savedId) return null;
    const found = this.getUsers().find((u) => u.id === savedId);
    if (!found) {
      localStorage.removeItem(PERSISTED_SESSION_KEY);
      return null;
    }
    this.activeUserCache = found;
    this.saveActiveToStorage(found.id);
    return found;
  }

  public setPersistedSession(userId: string | null): void {
    if (typeof window === 'undefined') return;
    if (userId) {
      localStorage.setItem(PERSISTED_SESSION_KEY, userId);
    } else {
      localStorage.removeItem(PERSISTED_SESSION_KEY);
    }
  }
}

export const userRepository = new UserRepository();
