/**
 * [INPUT]: depends on Track type from ../types and preset tracks (badGuy, chinaReggaeton, lastChristmas)
 * [OUTPUT]: exports PRESET_TRACKS (defaulting to CHINA_REGGAETON_TRACK) and LIGHTING_THEMES
 * [POS]: central built-in playlist and studio aura lighting palette registry under src/constants/
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { Track } from '../types';
import { BAD_GUY_TRACK } from './badGuy';
import { CHINA_REGGAETON_TRACK } from './chinaReggaeton';
import { LAST_CHRISTMAS_TRACK } from './lastChristmas';

export const PRESET_TRACKS: Track[] = [
  CHINA_REGGAETON_TRACK,
  BAD_GUY_TRACK,
  {
    id: 'weeknd-hongkong',
    title: '【HONGKONG】',
    artist: 'The Weeknd (feat. 王菲)',
    album: 'Hurry Up Tomorrow',
    duration: 225,
    audioUrl: '/assets/aistudio/vk8xv-7j232_215df01d.mp3',
    coverArt: '/hongkong-cover.jpg',
    lyrics: [
      {
        id: 'hk-1',
        time: 16.0,
        text: 'There was something in the air',
        highlightWords: ['something', 'air'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-2',
        time: 22.0,
        text: 'I knew that in that moment',
        highlightWords: ['moment'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-3',
        time: 25.5,
        text: 'I would burn the world to keep you warm',
        highlightWords: ['burn', 'warm'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-4',
        time: 30.5,
        text: "But my life won't let me stay",
        highlightWords: ['stay'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-5',
        time: 35.0,
        text: 'So if we never speak again',
        highlightWords: ['never', 'speak'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-6',
        time: 40.0,
        text: 'At least we still have soul',
        highlightWords: ['soul'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-7',
        time: 44.5,
        text: 'And only God could separate us',
        highlightWords: ['God', 'separate'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-8',
        time: 50.0,
        text: 'On my skin, you left your mark the night you held me close',
        highlightWords: ['mark', 'held me close'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-9',
        time: 58.0,
        text: 'And in the morning, we turned to strangers',
        highlightWords: ['strangers'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-10',
        time: 63.5,
        text: "But don't you hesitate to call",
        highlightWords: ['hesitate', 'call'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-11',
        time: 67.5,
        text: "I'm posted in Hong Kong",
        highlightWords: ['Hong Kong'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-12',
        time: 70.5,
        text: '那次季候風 吹得那樣空',
        highlightWords: ['季候風', '空'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-13',
        time: 77.0,
        text: '彷彿世上一切 也將消失所蹤',
        highlightWords: ['世上一切', '消失所蹤'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-14',
        time: 84.0,
        text: '你似季候風 抵擋計劃全也無用',
        highlightWords: ['季候風', '全也無用'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-15',
        time: 91.5,
        text: '然後是場空 加上不死的心痛',
        highlightWords: ['場空', '不死的心痛'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-16',
        time: 99.0,
        text: '(Interlude · 季候風吹得那樣空)',
        highlightWords: ['季候風'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-17',
        time: 113.5,
        text: 'Still remember when we met',
        highlightWords: ['remember', 'met'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-18',
        time: 119.0,
        text: 'We barely knew each other, but that tension never left',
        highlightWords: ['tension'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-19',
        time: 127.5,
        text: "Now you're sleeping in my bed",
        highlightWords: ['sleeping', 'bed'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-20',
        time: 133.0,
        text: 'A thing that never started already comes to an end',
        highlightWords: ['end'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-21',
        time: 142.0,
        text: 'And I know God would separate us',
        highlightWords: ['God'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-22',
        time: 147.5,
        text: 'Any time it felt this good, it ends in tragic song',
        highlightWords: ['tragic song'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-23',
        time: 155.0,
        text: "I'm so used to weathering changes",
        highlightWords: ['weathering changes'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-24',
        time: 161.0,
        text: 'So if you ever change your mind',
        highlightWords: ['change your mind'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-25',
        time: 165.5,
        text: "I'm waiting in Hong Kong",
        highlightWords: ['Hong Kong', 'waiting'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-26',
        time: 168.0,
        text: '那次季候風 吹得那樣空',
        highlightWords: ['季候風', '空'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-27',
        time: 175.0,
        text: '彷彿世上一切 也將消失所蹤',
        highlightWords: ['世上一切', '消失所蹤'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-28',
        time: 182.0,
        text: '你似季候風 抵擋計劃全也無用',
        highlightWords: ['季候風', '全也無用'],
        layoutStyle: 'bottom_left',
      },
      {
        id: 'hk-29',
        time: 189.5,
        text: '然後是場空 加上不死的心痛',
        highlightWords: ['場空', '不死的心痛'],
        layoutStyle: 'top_right',
      },
      {
        id: 'hk-30',
        time: 198.0,
        text: '然後是場空 加上不死的心痛 (Fade Out)',
        highlightWords: ['不死的心痛'],
        layoutStyle: 'bottom_left',
      },
    ],
  },
  LAST_CHRISTMAS_TRACK,
];

export const LIGHTING_THEMES: Record<
  string,
  {
    id: string;
    name: string;
    color: string;
    bgGradient: string;
    ambientGlow: string;
    causticColor: string;
    waterTint: string;
    textColor: string;
    highlightBg: string;
    highlightText: string;
  }
> = {
  pure_white: {
    id: 'pure_white',
    name: '原白 (Studio White)',
    color: '#e2edf1',
    bgGradient: 'from-[#e7e8dc] via-[#e1e2d4] to-[#ced9d4]',
    ambientGlow: 'rgba(215, 235, 245, 0.45)',
    causticColor: 'rgba(255, 255, 255, 0.75)',
    waterTint: 'rgba(195, 222, 232, 0.22)',
    textColor: '#182026',
    highlightBg: '#182026',
    highlightText: '#f0f6f8',
  },
  warm_amber: {
    id: 'warm_amber',
    name: '暖阳 (Warm Amber)',
    color: '#f9d29b',
    bgGradient: 'from-[#fceddc] via-[#f7dfc0] to-[#e4c29c]',
    ambientGlow: 'rgba(255, 210, 150, 0.45)',
    causticColor: 'rgba(255, 240, 210, 0.75)',
    waterTint: 'rgba(240, 205, 160, 0.25)',
    textColor: '#2c1e12',
    highlightBg: '#2c1e12',
    highlightText: '#fff4e6',
  },
  cyber_blue: {
    id: 'cyber_blue',
    name: '冰川蓝 (Cyber Ice)',
    color: '#38bdf8',
    bgGradient: 'from-[#143048] via-[#0d2235] to-[#071624]',
    ambientGlow: 'rgba(56, 189, 248, 0.45)',
    causticColor: 'rgba(125, 211, 252, 0.85)',
    waterTint: 'rgba(14, 116, 144, 0.35)',
    textColor: '#e0f2fe',
    highlightBg: '#38bdf8',
    highlightText: '#082f49',
  },
  twilight_orchid: {
    id: 'twilight_orchid',
    name: '紫暮 (Twilight Orchid)',
    color: '#c084fc',
    bgGradient: 'from-[#2a1b3d] via-[#1f132e] to-[#120a1c]',
    ambientGlow: 'rgba(192, 132, 252, 0.45)',
    causticColor: 'rgba(233, 213, 255, 0.85)',
    waterTint: 'rgba(147, 51, 234, 0.3)',
    textColor: '#f5f3ff',
    highlightBg: '#c084fc',
    highlightText: '#2e1065',
  },
  emerald_aurora: {
    id: 'emerald_aurora',
    name: '极光绿 (Emerald Aurora)',
    color: '#34d399',
    bgGradient: 'from-[#102e26] via-[#091f19] to-[#04120e]',
    ambientGlow: 'rgba(52, 211, 153, 0.45)',
    causticColor: 'rgba(167, 243, 208, 0.85)',
    waterTint: 'rgba(16, 185, 129, 0.3)',
    textColor: '#ecfdf5',
    highlightBg: '#34d399',
    highlightText: '#064e3b',
  },
  midnight: {
    id: 'midnight',
    name: '深渊黑 (Onyx Midnight)',
    color: '#64748b',
    bgGradient: 'from-[#1c222b] via-[#12161c] to-[#090b0e]',
    ambientGlow: 'rgba(148, 163, 184, 0.25)',
    causticColor: 'rgba(203, 213, 225, 0.65)',
    waterTint: 'rgba(51, 65, 85, 0.4)',
    textColor: '#f8fafc',
    highlightBg: '#f8fafc',
    highlightText: '#090b0e',
  },
  rose: {
    id: 'rose', name: 'Rose', color: '#edcbd1',
    bgGradient: 'from-[#f4e7e8] via-[#ecd4da] to-[#d9bbc5]',
    ambientGlow: 'rgba(237, 190, 207, 0.45)',
    causticColor: 'rgba(255, 237, 243, 0.75)',
    waterTint: 'rgba(231, 188, 204, 0.22)',
    textColor: '#38272e', highlightBg: '#38272e', highlightText: '#fff3f6',
  },
};
