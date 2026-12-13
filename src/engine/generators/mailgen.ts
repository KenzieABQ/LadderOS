import type { GameState } from '../types';
import { sendMail } from '../mail';
import { useRng } from '../util';
import { personName } from './names';
import { currentStage, playerStage } from '../jobs';

/** Random daily mail: promotions, newsletters, phishing attempts and spam. */
export function dailyMail(s: GameState) {
  if (s.tutorial.active) return;
  const stage = Math.max(currentStage(s), playerStage(s));
  useRng(s, (r) => {
    const name = s.character.name.split(' ')[0];
    // phishing: fake bank alert (teaches you to check the sender domain)
    if (r.chance(0.07)) {
      const v = r.int(0, 2);
      const fake = ['harb0rline-secure.com', 'fernleaf-verify.net', 'granitepeak-alerts.info'][v];
      const bank = ['Harborline Bank', 'Fernleaf', 'Granite Peak CU'][v];
      sendMail(s, {
        from: `security@${fake}`,
        fromName: `${bank} Security`,
        subject: r.pick(['Urgent: your account has been locked', 'Unusual sign-in detected', 'Action required within 24 hours']),
        body: `Dear customer,\n\nWe detected suspicious activity on your account. To avoid permanent suspension you must verify your identity immediately:\n\n${fake}/verify\n\nFailure to verify within 24 hours will result in account closure.\n\n${bank} Security Team`,
        scam: true,
        spamScore: 0.62,
        category: 'bank',
        actions: [
          { id: 'open', label: 'Verify account', kind: 'open_url', payload: `${fake}/verify`, tone: 'primary' },
          { id: 'report', label: 'Report phishing', kind: 'reply', payload: 'report_phish', tone: 'danger' },
        ],
      });
    }
    // advance-fee scam
    if (r.chance(0.03)) {
      sendMail(s, {
        from: `${personName(r).toLowerCase().replace(' ', '.')}@freemailbox.biz`,
        fromName: 'Barrister ' + personName(r),
        subject: 'Inheritance claim of $4,750,000 for you',
        body: `Dear Beneficiary,\n\nA distant relative has left you $4,750,000. To release the funds we need a small processing fee of $250 sent by direct transfer.\n\nReply quickly. This is 100% legit.`,
        scam: true,
        spamScore: 0.85,
        category: 'promo',
        actions: [{ id: 'pay', label: 'Pay $250 fee', kind: 'reply', payload: 'pay_fee', tone: 'primary' }, { id: 'report', label: 'Report scam', kind: 'reply', payload: 'report_phish', tone: 'danger' }],
      });
    }
    // shop promos
    if (r.chance(0.12)) {
      sendMail(s, {
        from: 'deals@crateful.shop',
        fromName: 'Crateful',
        subject: r.pick(['Weekend deals on desks and chairs', 'Your workspace, upgraded: up to 20% off', 'New arrivals: interview-ready outfits']),
        body: `Hi ${name},\n\nFresh deals just landed at crateful.shop. Standing desks, ergonomic chairs, headsets and business suits.\n\nFree delivery on everything this week.`,
        spamScore: 0.25,
        category: 'promo',
        actions: [{ id: 'shop', label: 'Shop now', kind: 'open_url', payload: 'crateful.shop' }],
      });
    }
    if (stage >= 2 && r.chance(0.1)) {
      s.flags.learnloftPromo = true;
      sendMail(s, {
        from: 'hello@learnloft.edu',
        fromName: 'Learnloft',
        subject: '20% off every course this week',
        body: `Hi ${name},\n\nInvest in yourself: every Learnloft course is 20% off until the weekend. The discount applies automatically at checkout.\n\nlearnloft.edu`,
        spamScore: 0.2,
        category: 'promo',
        actions: [{ id: 'open', label: 'Browse courses', kind: 'open_url', payload: 'learnloft.edu' }],
      });
    }
    // casino promos (never if gambling is hidden)
    if (!s.settings.hideGambling && r.chance(0.05)) {
      sendMail(s, {
        from: 'vip@gildedgull.bet',
        fromName: 'Gilded Gull Casino',
        subject: '🎰 100% welcome bonus waiting for you',
        body: `Double your first deposit up to $100!*\n\n*Bonus funds must be wagered 30× before withdrawal. Full terms at gildedgull.bet/terms.`,
        spamScore: 0.55,
        category: 'casino',
        actions: [{ id: 'open', label: 'Claim bonus', kind: 'open_url', payload: 'gildedgull.bet' }],
      });
    }
    // newsletter
    if (r.chance(0.15)) {
      sendMail(s, {
        from: 'digest@dailyledger.news',
        fromName: 'The Daily Ledger',
        subject: 'Your morning briefing',
        body: `Good morning ${name}. Today's top stories are on dailyledger.news. Markets, jobs, and the latest from Port Halden.`,
        spamScore: 0.15,
        category: 'news',
        actions: [{ id: 'open', label: 'Read the news', kind: 'open_url', payload: 'dailyledger.news' }],
      });
    }
    // forum digest with rumours
    if (r.chance(0.06)) {
      sendMail(s, {
        from: 'notify@ladderboards.net',
        fromName: 'Ladderboards',
        subject: 'Trending threads this week',
        body: `Popular on Ladderboards:\n\n• "Is the Stratus Cloud cert worth it?" (212 replies)\n• "Swapyard scammers: how to spot them" (98 replies)\n• "Anyone else find the old back room?" (3 replies)\n\nladderboards.net`,
        spamScore: 0.2,
        category: 'social',
        actions: [{ id: 'open', label: 'Open Ladderboards', kind: 'open_url', payload: 'ladderboards.net' }],
      });
    }
  });
}
