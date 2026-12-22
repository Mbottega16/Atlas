// Bitwarden (review #6), built on the formula: only the words, the pages and the app-specific moments live here.
import { episode } from '../../src/formula.js';

export default episode({
  name: 'Bitwarden', set: 'keyvault', score: 9,
  theme: { accent: '#6aa6ff', hot: '#ff4a3a', good: '#3ddc84', paper: '#f1f4fb' },
  images: { home: 'shot-home.png', pricing: 'shot-pricing.png', gen: 'shot-gen.png', 'm-gen': 'm-gen.png', icon: 'icon.webp' },
  events: { lock: 'encrypted' },
  parts: {
    hook: {
      say: ['Still using the same password everywhere?', "This free app remembers all of them, / so you don't have to."],
      pose: 'keyUp', headline: [['STILL USING', 100], ['ONE PASSWORD', 150], ['EVERYWHERE?', 150]], hi: ['EVERYWHERE?'],
      turn: { at: 'this free', pose: 'warn', show: { type: 'browser', img: 'home', crop: [60, 250, 1400, 830], url: 'bitwarden.com', x: 540, y: 200, w: 880, rot: 2.5, callouts: [{ type: 'circle', rect: [433, 852, 335, 103], at: 'free app' }] } },
    },
    react: { say: ['Wait, Atlas, ALL of them?!'] },
    what: {
      say: ["Yep, Pip. It's Bitwarden, an open-source password manager.", 'Unlimited passwords on unlimited devices, / even on the free plan.'],
      lockup: { name: [['BIT', 170], ['WARDEN', 170]], tag: 'OPEN-SOURCE PASSWORD MANAGER', tagAt: 'open source' },
      stat: { at: 'unlimited passwords', pose: 'bignumber', show: { type: 'chips', x: 540, y: 420, items: [['unlimited passwords', 'UNLIMITED PASSWORDS', '#1d6fe0'], ['unlimited devices', 'UNLIMITED DEVICES', '#2b9d5c'], ['free plan', 'ON THE FREE PLAN']] } },
    },
    one: {
      say: ['One: it fills in your logins right in your browser, / so every site can have its own password.'],
      pose: 'typing', show: { type: 'headline', x: 300, y: 140, rot: -2, lines: [['FILLS IN', 110], ['YOUR LOGINS', 110], ['FOR YOU', 80]], hi: ['LOGINS'] },
      tail: { at: 'so every', pose: 'keyFan', side: 'peek', show: { slot: 'sticker', type: 'stamp', text: '1 SITE = 1 PASSWORD', x: 540, y: 640, rot: 5, size: 84, color: '#ffd23f' } },
    },
    ask: { say: ['Okay, but who comes up with all those passwords?'] },
    twothree: {
      say: ['Two: a built-in generator makes long, random ones in one click.', 'Three: your vault is encrypted, / so not even Bitwarden can read it.'],
      two: { pose: 'rollDice', countHand: 'L', show: { type: 'phone', img: 'm-gen', y0: 0, x: 690, y: 100, h: 800, rot: 5, callouts: [{ type: 'circle', rect: [250, 1440, 670, 110], at: 'long random' }] } },
      three: {
        at: 'three', pose: 'padlock', shot: 'low:atlas', countHand: 'R',
        show: { type: 'zoom', img: 'home', crop: [60, 620, 1400, 200], x: 560, y: 200, w: 900, rot: -2, callouts: [{ type: 'mark', rect: [560, 760, 540, 44], at: 'encrypted' }] },
        extra: [{ at: 'not even', pose: 'noPeek', shot: 'close:atlas', show: { slot: 'note', type: 'note', text: 'not even Bitwarden\ncan read it', x: 110, y: 560, rot: -6, size: 72 } }],
      },
    },
    catch: {
      say: ['For anyone with more than one login, so, everyone.', 'Premium is under twenty dollars a year, / for extras like file attachments.', "The catch: forget your master password, / and Bitwarden can't reset it for you."],
      who: { lines: [['MORE THAN', 100], ['ONE LOGIN?', 160], ['= EVERYONE', 140, 'everyone']], hi: ['ONE'] },
      price: { at: 'premium is', show: { type: 'browser', img: 'pricing', crop: [88, 700, 1343, 800], url: 'bitwarden.com/pricing', x: 540, y: 160, w: 860, rot: -2, callouts: [{ type: 'underline', rect: [460, 890, 330, 34], at: 'twenty dollars' }, { type: 'circle', rect: [150, 1294, 330, 42], at: 'file attachments' }] } },
      catch: { at: 'the catch', show: { lines: [['FORGET THE', 104], ['MASTER PASSWORD', 104], ['= NO RESET', 150, 'and bitwarden']], hi: ['RESET'] } },
      after: { at: 'forget your', pose: 'forgetful' },
    },
    verdict: {
      say: ['Bitwarden, nine out of ten.', 'One strong password to remember, / instead of fifty weak ones.', "It's in Atlas, link in bio.", 'Built an app? Submit yours, same link.'],
      scoreAt: 'nine out', oneLiner: 'one strong',
    },
  },
});
