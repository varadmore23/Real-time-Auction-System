import { lazyPage } from '../utils/lazyPage';

export const AuctionDetail = lazyPage(() => import('./AuctionDetail'));
export const SignIn = lazyPage(() => import('./SignIn'));
export const Register = lazyPage(() => import('./Register'));
export const Dashboard = lazyPage(() => import('./Dashboard'));
export const Wallet = lazyPage(() => import('./Wallet'));
export const Profile = lazyPage(() => import('./Profile'));
export const Admin = lazyPage(() => import('./admin/Admin'));
