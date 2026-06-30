export interface Token {
  symbol: string;
  name: string;
  totalSupply: number;
  creator: string;
  createdAt: any;
}

export interface Order {
  id: string;
  uid: string;
  pair: string;
  type: 'buy' | 'sell';
  price: number;
  amount: number;
  remaining?: number;
  status: 'open' | 'filled' | 'cancelled';
  timestamp: any;
}

export interface Trade {
  id: string;
  pair: string;
  price: number;
  amount: number;
  type: 'buy' | 'sell';
  timestamp: any;
}

export interface Stake {
  id: string;
  uid: string;
  token: string;
  amount: number;
  startTime: number;
  lastClaim: number;
  status: 'active' | 'ended';
}

export interface WalletState {
  address: string;
  tokens: { [symbol: string]: number };
}

export interface Market {
  pair: string;
  lastPrice: number;
  change24h: number;
  volume24h: number;
}

export interface ChatMessage {
  id: string;
  uid: string;
  displayName: string;
  photoURL: string;
  text: string;
  channel: string;
  timestamp: any;
  role?: 'admin' | 'user';
}

export interface Referral {
  id: string;
  referredUid: string;
  referredEmail: string;
  referredName: string;
  referrerUid: string;
  claimed: boolean;
  timestamp: any;
}
