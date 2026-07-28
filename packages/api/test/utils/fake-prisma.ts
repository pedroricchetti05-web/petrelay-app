// Fake em memória do PrismaService, usado só nos testes e2e.
//
// Por que não uma Postgres real aqui: os testes e2e sobem a aplicação Nest inteira
// (guards, pipes, filters, controllers, services reais) via supertest — o objetivo é
// validar o fluxo HTTP ponta a ponta, não a camada de persistência (isso já é coberto
// pelos testes unitários dos services com o Prisma mockado, ver *.service.spec.ts).
// Implementa só os métodos que os fluxos críticos (auth + pedidos) realmente usam —
// não é um substituto genérico do Prisma Client.
export class FakePrismaService {
  stores: any[] = [];
  users: any[] = [];
  refreshTokens: any[] = [];
  products: any[] = [];
  orders: any[] = [];
  notifications: any[] = [];
  conversations: any[] = [];
  messages: any[] = [];

  private seq = {
    store: 0,
    user: 0,
    token: 0,
    order: 0,
    notification: 0,
    conversation: 0,
    product: 0,
    photo: 0,
    message: 0,
  };

  store = {
    findUnique: async ({ where }: any) => {
      if (where.id) return this.stores.find((s) => s.id === where.id) ?? null;
      if (where.email) return this.stores.find((s) => s.email === where.email) ?? null;
      if (where.cnpj) return this.stores.find((s) => s.cnpj === where.cnpj) ?? null;
      return null;
    },
    create: async ({ data }: any) => {
      const { users, documents, ...storeFields } = data;
      const store = {
        id: `store-${++this.seq.store}`,
        verificationStatus: 'PENDING',
        lat: null,
        lng: null,
        documents: [],
        createdAt: new Date(),
        ...storeFields,
      };
      this.stores.push(store);
      if (users?.create) {
        this.users.push({ id: `user-${++this.seq.user}`, storeId: store.id, ...users.create });
      }
      return store;
    },
    update: async ({ where, data }: any) => {
      const store = this.stores.find((s) => s.id === where.id);
      if (!store) throw new Error('FakePrisma: store não encontrada');
      Object.assign(store, data);
      return store;
    },
  };

  user = {
    // include: { store: true } é usado no login (AuthService lê user.store.verificationStatus).
    findUnique: async ({ where, include }: any) => {
      const user = where.id
        ? (this.users.find((u) => u.id === where.id) ?? null)
        : where.email
          ? (this.users.find((u) => u.email === where.email) ?? null)
          : null;
      if (!user) return null;
      if (include?.store) {
        return { ...user, store: this.stores.find((s) => s.id === user.storeId) ?? null };
      }
      return user;
    },
  };

  refreshToken = {
    findUnique: async ({ where }: any) => this.refreshTokens.find((t) => t.id === where.id) ?? null,
    create: async ({ data }: any) => {
      const token = { id: `token-${++this.seq.token}`, revoked: false, ...data };
      this.refreshTokens.push(token);
      return token;
    },
    update: async ({ where, data }: any) => {
      const token = this.refreshTokens.find((t) => t.id === where.id);
      if (!token) throw new Error('FakePrisma: refreshToken não encontrado');
      Object.assign(token, data);
      return token;
    },
    updateMany: async ({ where, data }: any) => {
      const matches = this.refreshTokens.filter(
        (t) => (!where.userId || t.userId === where.userId) && (!where.tokenHash || t.tokenHash === where.tokenHash),
      );
      matches.forEach((t) => Object.assign(t, data));
      return { count: matches.length };
    },
  };

  product = {
    findUnique: async ({ where }: any) => this.products.find((p) => p.id === where.id) ?? null,
    create: async ({ data }: any) => {
      const { photos, ...productFields } = data;
      const product = {
        id: `product-${++this.seq.product}`,
        status: 'AVAILABLE',
        createdAt: new Date(),
        photos: photos?.create
          ? photos.create.map((photo: any) => ({ id: `photo-${++this.seq.photo}`, ...photo }))
          : [],
        ...productFields,
      };
      this.products.push(product);
      return product;
    },
    findMany: async ({ where }: any = {}) => this.products.filter((p) => this.matchProduct(p, where)),
    count: async ({ where }: any = {}) => this.products.filter((p) => this.matchProduct(p, where)).length,
    update: async ({ where, data }: any) => {
      const product = this.products.find((p) => p.id === where.id);
      if (!product) throw new Error('FakePrisma: produto não encontrado');
      Object.assign(product, data);
      return product;
    },
  };

  order = {
    create: async ({ data }: any) => {
      const order = { id: `order-${++this.seq.order}`, status: 'PENDING', createdAt: new Date(), ...data };
      this.orders.push(order);
      return order;
    },
    findUnique: async ({ where }: any) => this.orders.find((o) => o.id === where.id) ?? null,
    findMany: async ({ where }: any = {}) => this.orders.filter((o) => this.matchOrder(o, where)),
    update: async ({ where, data }: any) => {
      const order = this.orders.find((o) => o.id === where.id);
      if (!order) throw new Error('FakePrisma: pedido não encontrado');
      Object.assign(order, data);
      return order;
    },
    updateMany: async ({ where, data }: any) => {
      const matches = this.orders.filter((o) => this.matchOrder(o, where));
      matches.forEach((o) => Object.assign(o, data));
      return { count: matches.length };
    },
  };

  notification = {
    create: async ({ data }: any) => {
      const notification = {
        id: `notification-${++this.seq.notification}`,
        isRead: false,
        createdAt: new Date(),
        ...data,
      };
      this.notifications.push(notification);
      return notification;
    },
  };

  conversation = {
    create: async ({ data }: any) => {
      const conversation = { id: `conversation-${++this.seq.conversation}`, updatedAt: new Date(), ...data };
      this.conversations.push(conversation);
      return conversation;
    },
    findUnique: async ({ where }: any) => this.conversations.find((c) => c.id === where.id) ?? null,
    findFirst: async ({ where }: any = {}) => this.conversations.find((c) => this.matchConversation(c, where)) ?? null,
    findMany: async ({ where }: any = {}) => this.conversations.filter((c) => this.matchConversation(c, where)),
    update: async ({ where, data }: any) => {
      const conversation = this.conversations.find((c) => c.id === where.id);
      if (!conversation) throw new Error('FakePrisma: conversa não encontrada');
      Object.assign(conversation, data);
      return conversation;
    },
  };

  message = {
    create: async ({ data }: any) => {
      const message = { id: `message-${++this.seq.message}`, createdAt: new Date(), ...data };
      this.messages.push(message);
      return message;
    },
    findMany: async ({ where, orderBy }: any = {}) => {
      let results = this.messages.filter(
        (m) => !where?.conversationId || m.conversationId === where.conversationId,
      );
      if (orderBy?.createdAt === 'asc') {
        results = [...results].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      } else if (orderBy?.createdAt === 'desc') {
        results = [...results].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      }
      return results;
    },
  };

  // Suporta as duas formas usadas pelos services: array de operações (Promise.all)
  // e callback recebendo o "tx" (aqui, o próprio fake serve de tx).
  async $transaction(arg: any) {
    if (typeof arg === 'function') return arg(this);
    return Promise.all(arg);
  }

  private matchOrder(order: any, where: any = {}): boolean {
    return Object.entries(where).every(([key, cond]: [string, any]) => {
      if (key === 'OR') return (cond as any[]).some((sub) => this.matchOrder(order, sub));
      if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
        if ('not' in cond) return order[key] !== cond.not;
      }
      return order[key] === cond;
    });
  }

  private matchConversation(conversation: any, where: any = {}): boolean {
    return Object.entries(where).every(([key, cond]: [string, any]) => {
      if (key === 'OR') return (cond as any[]).some((sub) => this.matchConversation(conversation, sub));
      return conversation[key] === cond;
    });
  }

  // Suporta os operadores usados por ProductsService.findAll(): equals (com mode
  // "insensitive"), contains (busca textual) e OR (busca por nome/marca/descrição).
  private matchProduct(product: any, where: any = {}): boolean {
    return Object.entries(where).every(([key, cond]: [string, any]) => {
      if (key === 'OR') {
        return (cond as any[]).some((sub) =>
          Object.entries(sub).every(([k, c]: [string, any]) => this.matchProductField(product[k], c)),
        );
      }
      return this.matchProductField(product[key], cond);
    });
  }

  private matchProductField(value: any, cond: any): boolean {
    if (cond && typeof cond === 'object') {
      if ('equals' in cond) {
        return typeof value === 'string' && typeof cond.equals === 'string'
          ? value.toLowerCase() === cond.equals.toLowerCase()
          : value === cond.equals;
      }
      if ('contains' in cond) {
        return typeof value === 'string' && value.toLowerCase().includes(String(cond.contains).toLowerCase());
      }
    }
    return value === cond;
  }
}
