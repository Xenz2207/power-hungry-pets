import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CARDS,
  BUILTIN_DECKS,
  getMaxPlayersForDeckCount,
  getRecommendedTokens
} from '../public/js/decks.js';
import {
  createRoom,
  addBotToRoom,
  startGame,
  startNextRound,
  stepBotIfNeeded,
  getPublicRoomState,
  genId
} from '../public/js/engine.js';

function countAllCardsInGame(g) {
  let total = 0;
  for (const p of g.players) {
    total += p.hand.length;
    total += p.playedCards.length;
  }
  for (const pile of g.drawPiles) {
    total += pile.cards.length;
  }
  if (g.graveCard) total += 1;
  total += (g.faceUpRemoved || []).length;
  if (g.pendingAction?.type === 'mouse-trapper' && g.pendingAction.peekedCard) {
    total += 1;
  }
  return total;
}

test('Official 2024 PDF 1-deck composition equals 21 cards with exact counts', () => {
  const classic = BUILTIN_DECKS[0];
  const expected = { 10: 1, 9: 1, 8: 1, 7: 1, 6: 1, 5: 2, 4: 2, 3: 3, 2: 3, 1: 5, 0: 1 };
  let sum = 0;
  for (const [valStr, qty] of Object.entries(expected)) {
    const val = Number(valStr);
    assert.equal(classic.counts[val], qty, `Card ${val} count mismatch in Classic deck`);
    assert.equal(CARDS[val].defaultQty, qty, `Card ${val} defaultQty mismatch in CARDS`);
    sum += qty;
  }
  assert.equal(sum, 21);
});

test('Official 2024 PDF tokensToWin matches 2-6 player counts', () => {
  assert.equal(getRecommendedTokens(2), 3);
  assert.equal(getRecommendedTokens(3), 3);
  assert.equal(getRecommendedTokens(4), 2);
  assert.equal(getRecommendedTokens(5), 2);
  assert.equal(getRecommendedTokens(6), 2);
});

test('getPublicRoomState never leaks hidden hands or secret pending cards', () => {
  const classic = BUILTIN_DECKS[0];
  const host = { id: genId('p'), name: 'Host', avatar: 'cat' };
  const room = createRoom({
    roomName: 'Privacy Test',
    hostPlayer: host,
    config: {
      selectedDecks: [{ ...classic, deckId: classic.id, qty: 1 }],
      pileMode: 'merged',
      maxPlayers: 6,
      tokensToWin: 'auto'
    }
  });
  addBotToRoom(room);
  addBotToRoom(room);
  addBotToRoom(room);
  const startRes = startGame(room, host.id);
  assert.equal(startRes.ok, true);

  const viewer1 = room.players[0].id;
  const pub1 = getPublicRoomState(room, viewer1);
  for (const p of pub1.game.players) {
    if (p.id === viewer1) {
      assert.ok(p.hand.length >= 1, 'Viewer should see own hand');
    } else {
      assert.equal(p.hand.length, 0, 'Viewer must NOT see opponent hand');
      assert.ok(p.handCount >= 1, 'handCount should still be visible');
    }
  }
  assert.equal(pub1.game.graveCardRevealed, null, 'Grave card must remain hidden during active round');
});

test('Simulate 240 full bot games across 1-5 decks and 2-16 players with strict card conservation', () => {
  const scenarios = [
    // { decks, players, pileMode, games }
    { decks: 1, players: 2,  pileMode: 'merged', games: 30 },
    { decks: 1, players: 4,  pileMode: 'merged', games: 30 },
    { decks: 1, players: 6,  pileMode: 'merged', games: 25 },
    { decks: 2, players: 4,  pileMode: 'split',  games: 25 },
    { decks: 2, players: 10, pileMode: 'merged', games: 25 },
    { decks: 3, players: 8,  pileMode: 'split',  games: 25 },
    { decks: 3, players: 14, pileMode: 'merged', games: 20 },
    { decks: 4, players: 12, pileMode: 'split',  games: 20 },
    { decks: 5, players: 6,  pileMode: 'split',  games: 20 },
    { decks: 5, players: 16, pileMode: 'merged', games: 20 }
  ];

  let totalSimulated = 0;

  for (const sc of scenarios) {
    const maxAllowed = getMaxPlayersForDeckCount(sc.decks);
    assert.ok(sc.players <= maxAllowed, `Scenario players ${sc.players} exceeds max ${maxAllowed}`);

    for (let gIdx = 0; gIdx < sc.games; gIdx++) {
      const classic = BUILTIN_DECKS[0];
      const host = { id: genId('bot'), name: 'BotHost', avatar: 'cat' };
      const room = createRoom({
        roomName: `Sim ${sc.decks}d-${sc.players}p-${gIdx}`,
        hostPlayer: host,
        config: {
          selectedDecks: [{ ...classic, deckId: classic.id, qty: sc.decks }],
          pileMode: sc.pileMode,
          maxPlayers: maxAllowed,
          tokensToWin: 'auto'
        }
      });
      room.players[0].isBot = true;
      for (let i = 1; i < sc.players; i++) {
        const res = addBotToRoom(room);
        assert.equal(res.ok, true, `Failed adding bot #${i}`);
      }

      const started = startGame(room, host.id);
      assert.equal(started.ok, true, `startGame failed: ${started.error}`);

      // Verify 2-player PDF rule
      if (sc.players === 2) {
        assert.equal(room.game.faceUpRemoved.length, 2, '2-player round must set aside 2 face-up cards');
      }

      // Verify PDF tokensToWin for 2-6 players
      if (sc.players <= 3) assert.equal(room.game.tokensToWin, 3);
      else if (sc.players <= 6) assert.equal(room.game.tokensToWin, 2);

      const expectedTotal = sc.decks * 21;
      assert.equal(room.game.totalCardsPerRound, expectedTotal);

      let steps = 0;
      const MAX_STEPS = 4000;
      while (room.game.phase !== 'match-over' && steps < MAX_STEPS) {
        assert.equal(
          countAllCardsInGame(room.game),
          expectedTotal,
          `Card conservation broken at step ${steps} (decks=${sc.decks}, players=${sc.players}, phase=${room.game.phase})`
        );

        if (room.game.phase === 'round-over') {
          const nr = startNextRound(room);
          assert.equal(nr.ok, true, `startNextRound failed: ${nr.error}`);
        } else {
          const moved = stepBotIfNeeded(room);
          assert.equal(moved, true, `Bot stuck at step ${steps} in phase ${room.game.phase}`);
        }
        steps++;
      }

      assert.equal(
        room.game.phase,
        'match-over',
        `Game did not reach match-over within ${MAX_STEPS} steps (decks=${sc.decks}, players=${sc.players})`
      );
      assert.ok(room.game.matchWinnerIds.length >= 1, 'Match-over must have at least 1 winner');
      assert.equal(countAllCardsInGame(room.game), expectedTotal, 'Card conservation broken at match-over');
      totalSimulated++;
    }
  }

  assert.equal(totalSimulated, 240);
});

test('Card 3 (Battle Bunny) exposes loser card publicly and winner card ONLY to the loser', async () => {
  const { playCard } = await import('../public/js/engine.js');
  const classic = BUILTIN_DECKS[0];
  const p1 = { id: 'p1', name: 'Alice', avatar: 'cat' };
  const p2 = { id: 'p2', name: 'Bob', avatar: 'bunny' };
  const p3 = { id: 'p3', name: 'Charlie', avatar: 'dog' };
  const room = createRoom({
    roomName: 'Duel Privacy Test',
    hostPlayer: p1,
    config: { selectedDecks: [{ ...classic, deckId: classic.id, qty: 1 }], pileMode: 'merged', maxPlayers: 6, tokensToWin: 'auto' }
  });
  room.players.push({ ...p2, isBot: false, ready: true, tokens: 0 });
  room.players.push({ ...p3, isBot: false, ready: true, tokens: 0 });
  startGame(room, p1.id);

  // Set deterministic hands for Alice (holds 3 + 8) vs Bob (holds 5) vs Charlie (holds 4)
  const g = room.game;
  g.turnIndex = 0;
  g.phase = 'play-card';
  g.players[0].hand = [
    { uid: 'c3', value: 3, name: 'Battle Bunny', nameTh: 'กระต่ายกล้ามสายบวก' },
    { uid: 'c8', value: 8, name: 'Hermit Home Swap', nameTh: 'ปูเสฉวนยึดบ้าน' }
  ];
  g.players[1].hand = [{ uid: 'c5', value: 5, name: 'Snake Sorcerer', nameTh: 'งูจอมเวทสายเสกทิ้ง' }];
  g.players[2].hand = [{ uid: 'c4', value: 4, name: 'Shell Shield', nameTh: 'เต่ากระดองกันกระสุน' }];

  const res = playCard(room, 'p1', { cardUid: 'c3', targetId: 'p2' });
  assert.equal(res.ok, true);

  // Public state for Charlie (bystander): sees loserCard (5) & public elimInfo, NO winnerCard!
  const pubCharlie = getPublicRoomState(room, 'p3');
  assert.equal(pubCharlie.game.lastPlayed.duel.outcome, 'decided');
  assert.equal(pubCharlie.game.lastPlayed.duel.loserId, 'p2');
  assert.equal(pubCharlie.game.lastPlayed.duel.loserCard.value, 5);
  assert.equal(pubCharlie.game.lastPlayed.duel.winnerCard, undefined);
  assert.equal(pubCharlie.game.privateEvent, null);
  const bobSeenByCharlie = pubCharlie.game.players.find(p => p.id === 'p2');
  assert.ok(bobSeenByCharlie.elimInfo.reason.includes('Alice'));
  assert.equal(bobSeenByCharlie.elimInfo.secretWinnerCard, null);

  // Private state for Bob (loser): sees Alice's winnerCard (8) in both privateEvent AND elimInfo!
  const pubBob = getPublicRoomState(room, 'p2');
  assert.equal(pubBob.game.privateEvent.type, 'duel-loser');
  assert.equal(pubBob.game.privateEvent.winnerCard.value, 8);
  assert.equal(pubBob.game.privateEvent.loserCard.value, 5);
  const bobSelf = pubBob.game.players.find(p => p.id === 'p2');
  assert.equal(bobSelf.elimInfo.secretWinnerCard.value, 8);
  assert.equal(bobSelf.elimInfo.droppedCardValue, 5);

  // Private state for Alice (winner): does not need duel-loser privateEvent
  const pubAlice = getPublicRoomState(room, 'p1');
  assert.equal(pubAlice.game.privateEvent, null);
});

test('Card 1 (Crystal Bowl) records guessed number & hit/miss publicly on lastPlayed', async () => {
  const { playCard } = await import('../public/js/engine.js');
  const classic = BUILTIN_DECKS[0];
  const p1 = { id: 'p1', name: 'Alice', avatar: 'cat' };
  const p2 = { id: 'p2', name: 'Bob', avatar: 'bunny' };
  const room = createRoom({
    roomName: 'Guess Display Test',
    hostPlayer: p1,
    config: { selectedDecks: [{ ...classic, deckId: classic.id, qty: 1 }], pileMode: 'merged', maxPlayers: 6, tokensToWin: 'auto' }
  });
  room.players.push({ ...p2, isBot: false, ready: true, tokens: 0 });
  startGame(room, p1.id);

  const g = room.game;
  g.turnIndex = 0;
  g.phase = 'play-card';
  g.players[0].hand = [
    { uid: 'c1', value: 1, name: 'Crystal Bowl', nameTh: 'ปลาทองอ่างคริสตัล' },
    { uid: 'c4', value: 4, name: 'Shell Shield', nameTh: 'เต่ากระดองกันกระสุน' }
  ];
  g.players[1].hand = [{ uid: 'c7', value: 7, name: 'Jittery Juggler', nameTh: 'แมวคาเฟอีนโยนไพ่' }];

  const res = playCard(room, 'p1', { cardUid: 'c1', targetId: 'p2', guessValue: 9 });
  assert.equal(res.ok, true);

  const pub = getPublicRoomState(room, 'p2');
  assert.equal(pub.game.lastPlayed.guess.value, 9);
  assert.equal(pub.game.lastPlayed.guess.hit, false);
  assert.ok(pub.game.lastEvent.title.includes('[9]'));
});
