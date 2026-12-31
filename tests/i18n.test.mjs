import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScript } from './support/load-typescript.mjs';

const { load } = loadTypeScript('lib/i18n/core.ts', 'lib/i18n/errors.ts', 'lib/game-logic.ts');
const { en, km } = load('lib/i18n/messages.ts');
const { translate, msg, formatMessage, formatHand, formatCard, formatPlayer, formatNumber, formatShortHand, formatMoney, formatSigned, formatPlace, formatList } = load('lib/i18n/core.ts');
const { errorMessages, UIError } = load('lib/i18n/errors.ts');
const { HandType } = load('lib/types.ts');
const { evaluateHand, createDeck } = load('lib/game-logic.ts');
const card = (rank, suit = 'hearts') => ({ id: `${rank}-${suit}`, rank, suit, isWild: rank === 'WILD' });
const wild = card('WILD', 'red-joker');

test('every English message has Khmer text and exactly matching placeholders', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(km).sort());
  const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  for (const key of Object.keys(en)) {
    if (key !== 'cardName') assert.match(km[key], /[\u1780-\u17ff]/, key);
    assert.deepEqual(placeholders(en[key]), placeholders(km[key]), key);
  }
});

test('no message still says wildcard', () => {
  for (const text of Object.values(en)) assert.doesNotMatch(text, /\bwild/i);
  for (const text of Object.values(km)) assert.doesNotMatch(text, /\bwild|ជំនួស/i);
});

test('complete sentence parameters survive a language change without changing stored messages', () => {
  const value = msg('foundCards', { count: 12 });
  const original = structuredClone(value);
  assert.match(formatMessage('en', value), /12 cards/);
  assert.match(formatMessage('km', value), /12/);
  assert.notEqual(formatMessage('en', value), formatMessage('km', value));
  assert.deepEqual(value, original);
  // Replacement values are data, including characters used in string replacements.
  assert.match(translate('km', 'invalidFormat', { token: '$&<script>' }), /\$&<script>/);
});

test('hand descriptions use evaluation data, including every hand category', () => {
  const cases = [
    [card('7'), card('7', 'clubs'), card('7', 'spades')],
    [card('J'), card('Q'), card('K')],
    [card('J'), card('Q', 'diamonds'), card('K', 'spades')],
    [card('8'), card('8', 'clubs'), wild],
    [card('J'), card('J', 'diamonds'), card('K', 'spades')],
    [card('2'), card('3'), card('4')],
    [card('2'), card('3', 'clubs'), wild],
    [wild, wild, wild],
    [card('J'), card('K'), wild],
  ];
  const types = new Set();
  for (const cards of cases) {
    const evaluation = evaluateHand(cards);
    types.add(evaluation.type);
    const original = structuredClone(evaluation);
    const copy = { ...evaluation, description: 'This text must never be parsed or displayed' };
    assert.match(formatHand('km', copy, cards), /[\u1780-\u17ff]/);
    assert.doesNotMatch(formatHand('en', copy, cards), /must never/);
    assert.deepEqual(evaluation, original);
  }
  assert.equal(types.size, 6);
  assert.equal(formatHand('en', { type: HandType.SUM_MODULO, value: 0 }, []), 'Invalid hand');
  const cards = cases[5];
  assert.match(formatHand('en', evaluateHand(cards), cards), /same suit/);
  const label = cards => formatHand('en', evaluateHand(cards), cards);
  assert.equal(label([wild, wild, card('K')]), 'Three of a kind (with Joker): K');
  assert.equal(label([wild, wild, wild]), 'Three Jokers');
  assert.equal(label([wild, card('J'), card('Q')]), 'Straight Flush J-Q-K (with Joker)');
  assert.equal(label([wild, card('2'), card('5')]), 'Sum: 9 (Joker, same suit)');
  assert.match(formatHand('km', evaluateHand(cases[6]), cases[6]), /ចូកឃ័រ/);
});

test('card notation stays recognizable while spoken names and built-in player names switch', () => {
  assert.equal(formatCard('en', card('J')), 'J of hearts');
  assert.match(formatCard('km', card('J')), /J/);
  const jokers = ['red-joker', 'black-joker', 'red-black-joker'].map(joker => card('WILD', joker));
  assert.deepEqual(jokers.map(joker => formatCard('en', joker)), ['Red Joker', 'Black Joker', 'Red & Black Joker']);
  assert.equal(new Set(jokers.map(joker => formatCard('km', joker))).size, 3);
  const human = { id: 'human', name: 'You', isHuman: true };
  const opponent = { id: 'ai-0', name: 'Dragon', isHuman: false };
  assert.equal(formatPlayer('en', opponent), 'Dragon');
  assert.notEqual(formatPlayer('km', opponent), opponent.name);
  assert.equal(formatPlayer('en', human), 'You');
  assert.equal(formatPlayer('km', { id: 'external', name: 'Custom name', isHuman: false }), 'Custom name');
  assert.equal(human.name, 'You');
});

test('all expected errors have localized messages and stable worker-safe codes', () => {
  for (const [code, descriptor] of Object.entries(errorMessages)) {
    assert.match(formatMessage('km', descriptor), /[\u1780-\u17ff]/);
    assert.doesNotMatch(formatMessage('en', descriptor), /\{\w+\}/);
    const wire = structuredClone({ errorCode: new UIError(code).code });
    assert.equal(wire.errorCode, code);
  }
});

test('net points show a sign, with a real minus, in both languages', () => {
  for (const locale of ['km', 'en']) {
    assert.deepEqual([-1.24, 8.1, 3, 0, -0.04].map(value => formatSigned(locale, value, 1)), ['−1.2', '+8.1', '+3', '0', '0']);
  }
});

test('numbers use Latin digits and translating never mutates cards or rules results', () => {
  for (const locale of ['km', 'en']) {
    assert.match(formatNumber(locale, 1234), /1.*234/);
    assert.doesNotMatch(formatNumber(locale, 1234.5, 1), /[០-៩]/);
  }
  const deck = createDeck();
  assert.equal(deck.length, 55);
  const cards = deck.slice(0, 3);
  const original = structuredClone(cards);
  const evaluation = evaluateHand(cards);
  formatHand('km', evaluation, cards);
  formatHand('en', evaluation, cards);
  assert.deepEqual(cards, original);
  assert.deepEqual(evaluateHand(cards), evaluation);
});

test('short hand names for the score screen in both languages', () => {
  const plain = text => text.replaceAll('\uFE0E', '');
  const cases = [
    [[card('8'), card('8', 'clubs'), card('8', 'spades')], '8-8-8', '8-8-8'],
    [[wild, card('10'), card('10', 'clubs')], '10-10-10', '10-10-10'],
    [[wild, wild, card('K')], 'K-K-K', 'K-K-K'],
    [[wild, wild, wild], '3 Jokers', 'ចូកឃ័រ 3'],
    [[card('J'), card('Q'), card('K')], 'J-Q-K ♥', 'J-Q-K ♥'],
    [[card('J', 'clubs'), wild, card('K', 'clubs')], 'J-Q-K ♣', 'J-Q-K ♣'],
    [[card('J'), card('J', 'clubs'), card('K')], '3 faces', 'រូប 3'],
    [[card('2'), card('3', 'clubs'), card('3')], 'Sum 8', 'បូក 8'],
    [[card('2', 'spades'), card('3', 'spades'), card('4', 'spades')], 'Sum 9 ♠', 'បូក 9 ♠'],
    [[card('2'), card('5', 'clubs'), wild], 'Sum 9', 'បូក 9'],
  ];
  for (const [cards, english, khmer] of cases) {
    assert.equal(plain(formatShortHand('en', evaluateHand(cards), cards)), english);
    assert.equal(plain(formatShortHand('km', evaluateHand(cards), cards)), khmer);
  }
});

test('money, points, places and lists read well', () => {
  assert.deepEqual([-11, 0, 1234].map(n => formatMoney('en', n)), ['−$11', '$0', '$1,234']);
  assert.deepEqual([-3, -0, 0, 5].map(n => formatSigned('km', n)), ['−3', '0', '0', '+5']);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(n => formatPlace('en', n)), ['1st', '2nd', '3rd', '4th', '5th', '6th']);
  assert.equal(formatPlace('km', 2), 'ទី 2');
  assert.deepEqual([['A'], ['A', 'B'], ['A', 'B', 'C']].map(names => formatList('en', names)), ['A', 'A and B', 'A, B and C']);
  assert.equal(formatList('km', ['A', 'B']), 'A និង B');
});
