import {
  AtSign,
  AudioLines,
  Gamepad2,
  Search,
  Tv,
  Video,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export interface StreamAccount {
  id: string;
  name: string;
  blurb: string;
  color: string;
  icon: LucideIcon;
  loginUrl: string;
  dashboardUrl?: string;
  dashboardLabel?: string;
}

export const STREAM_ACCOUNTS: StreamAccount[] = [
  {
    id: 'twitch',
    name: 'Twitch',
    blurb: 'Follow your chat and open your creator dashboard.',
    color: '#9146ff',
    icon: Tv,
    loginUrl: 'https://www.twitch.tv/login',
    dashboardUrl: 'https://dashboard.twitch.tv',
    dashboardLabel: 'Dashboard',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    blurb: 'Sign in with Google to manage your channel in YouTube Studio.',
    color: '#ff2d55',
    icon: Video,
    loginUrl:
      'https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F',
    dashboardUrl: 'https://studio.youtube.com',
    dashboardLabel: 'YouTube Studio',
  },
  {
    id: 'kick',
    name: 'Kick',
    blurb: 'Jump into Kick chat and creator tools.',
    color: '#53fc18',
    icon: Zap,
    loginUrl: 'https://kick.com/login',
    dashboardUrl: 'https://dashboard.kick.com',
    dashboardLabel: 'Dashboard',
  },
  {
    id: 'google',
    name: 'Google',
    blurb: 'Use your Google account across YouTube and the web.',
    color: '#4285f4',
    icon: Search,
    loginUrl:
      'https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fwww.google.com%2F',
    dashboardUrl: 'https://myaccount.google.com',
    dashboardLabel: 'Account',
  },
  {
    id: 'discord',
    name: 'Discord',
    blurb: 'Servers, DMs and community updates.',
    color: '#5865f2',
    icon: Gamepad2,
    loginUrl: 'https://discord.com/login',
    dashboardUrl: 'https://discord.com/channels/@me',
    dashboardLabel: 'Open Discord',
  },
  {
    id: 'x',
    name: 'X',
    blurb: 'Post, reply and keep up with your feed.',
    color: '#e7e9ea',
    icon: AtSign,
    loginUrl: 'https://x.com/login',
    dashboardUrl: 'https://x.com/home',
    dashboardLabel: 'Home',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    blurb: 'TikTok LIVE and creator tools.',
    color: '#25f4ee',
    icon: AudioLines,
    loginUrl: 'https://www.tiktok.com/login',
    dashboardUrl: 'https://www.tiktok.com/tiktokstudio',
    dashboardLabel: 'TikTok Studio',
  },
];
