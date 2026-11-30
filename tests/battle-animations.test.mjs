import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { act, createElement } from 'react'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

let dom
let vite
let BattleArena
let createRoot
let resolveTurn

before(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>')
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  ;({ createRoot } = await import('react-dom/client'))
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  ;({ default: BattleArena } = await vite.ssrLoadModule('/src/components/BattleArena.jsx'))
  ;({ resolveTurn } = await vite.ssrLoadModule('/src/services/battle.js'))
})

after(async () => {
  await vite?.close()
  dom?.window.close()
  delete globalThis.window
  delete globalThis.document
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

const ember = { id: 'ember', name: 'Ember', type: 'fire', damageClass: 'special', power: 40, accuracy: 100 }
const cut = { ...ember, id: 'cut', name: 'Cut', type: 'normal', damageClass: 'physical' }
const fighter = {
  id: 6, name: 'charizard', label: 'Charizard', image: null, types: ['fire'],
  maxHP: 120, currentHP: 120, attack: 80, defense: 70,
  specialAttack: 90, specialDefense: 70, speed: 100, moves: [ember, cut],
}
const rival = { ...fighter, id: 3, name: 'venusaur', label: 'Venusaur', types: ['grass'], speed: 50 }
const hit = {
  kind: 'hit', side: 'player', move: 'Ember', moveType: 'fire', damageClass: 'special',
  damage: 36, effectiveness: 2, targetHPBefore: 120, targetHPAfter: 84,
  text: 'Charizard usou Ember e tirou 36 de vida.',
}

async function mount(t, overrides = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  let props = {
    player: fighter, opponent: { ...rival, currentHP: 84 },
    log: [{ round: 1, events: [hit] }], status: 'resolving',
    round: 1, secondsLeft: 15, onLeave() {}, onChooseMove() {},
    ...overrides,
  }
  const render = async (changes = {}) => {
    props = { ...props, ...changes }
    await act(async () => root.render(createElement(BattleArena, props)))
  }
  await render()
  t.after(async () => {
    await act(async () => root.unmount())
    container.remove()
  })
  return {
    container,
    render,
    step: async (ms) => act(async () => t.mock.timers.tick(ms)),
    side: (name) => container.querySelector(`.battle-fighter-${name}`),
    hp: (name) => Number(container.querySelector(`.battle-fighter-${name} [role="progressbar"]`).getAttribute('aria-valuenow')),
  }
}

test('o motor informa a classe real do golpe em acertos e erros', () => {
  for (const move of [ember, cut]) {
    const options = { player: fighter, opponent: rival, playerMove: move, opponentMove: null, random: () => .5 }
    const success = resolveTurn(options)
    assert.equal(success.events.find((event) => event.kind === 'hit').damageClass, move.damageClass)
    const miss = resolveTurn({ ...options, playerMove: { ...move, accuracy: 0 } })
    assert.equal(miss.events.find((event) => event.kind === 'miss').damageClass, move.damageClass)
    assert.equal(miss.opponent.currentHP, rival.currentHP)
  }
})

test('a vida muda no impacto, depois do projétil, e o efeito termina com a ação', async (t) => {
  const view = await mount(t)
  assert.equal(view.hp('opponent'), 120)
  assert.equal(view.side('player').dataset.state, 'attacking')
  assert.equal(view.container.querySelector('.battle-projectile').dataset.attackClass, 'special')
  await view.step(619)
  assert.equal(view.hp('opponent'), 120)
  await view.step(1)
  assert.equal(view.hp('opponent'), 84)
  assert.equal(view.side('opponent').dataset.state, 'hit')
  assert.equal(view.container.querySelector('.battle-impact').textContent, '-36 PV')
  assert.equal(view.container.querySelector('.battle-burst').dataset.strong, 'true')
  assert.equal(view.container.querySelector('.battle-projectile'), null)
  await view.step(480)
  assert.equal(view.side('opponent').dataset.state, 'idle')
  assert.equal(view.container.querySelector('.battle-burst'), null)
})

test('os dois golpes acontecem em sequência e atingem o lado correto', async (t) => {
  const counter = { ...hit, side: 'opponent', move: 'Cut', damageClass: 'physical', moveType: 'normal', damage: 12, effectiveness: 1, targetHPAfter: 108 }
  const view = await mount(t, { player: { ...fighter, currentHP: 108 }, log: [{ round: 1, events: [hit, counter] }] })
  assert.equal(view.hp('player'), 120)
  await view.step(620)
  assert.equal(view.hp('opponent'), 84)
  assert.equal(view.hp('player'), 120)
  await view.step(480)
  assert.equal(view.side('opponent').dataset.state, 'attacking')
  assert.equal(view.container.querySelector('.battle-projectile').dataset.side, 'opponent')
  assert.equal(view.container.querySelector('.battle-projectile').dataset.attackClass, 'physical')
  await view.step(620)
  assert.equal(view.hp('player'), 108)
  assert.equal(view.side('player').dataset.state, 'hit')
})

test('errar provoca esquiva sem dano nem partículas de impacto', async (t) => {
  const miss = { kind: 'miss', side: 'opponent', move: 'Cut', moveType: 'normal', damageClass: 'physical', text: 'O rival errou.' }
  const view = await mount(t, { opponent: rival, log: [{ round: 1, events: [miss] }] })
  await view.step(620)
  assert.equal(view.side('player').dataset.state, 'dodging')
  assert.equal(view.hp('player'), 120)
  assert.equal(view.container.querySelector('.battle-impact').textContent, 'ERROU!')
  assert.equal(view.container.querySelector('.battle-burst'), null)
})

test('imunidade não simula ferimento e continua anunciada em texto', async (t) => {
  const immune = { ...hit, damage: 0, effectiveness: 0, targetHPAfter: 120 }
  const view = await mount(t, { opponent: rival, log: [{ round: 1, events: [immune] }] })
  await view.step(620)
  assert.equal(view.side('opponent').dataset.state, 'immune')
  assert.equal(view.hp('opponent'), 120)
  assert.equal(view.container.querySelector('.battle-impact').textContent, 'IMUNE')
  assert.match(view.container.querySelector('.battle-sequence-message').textContent, /não foi afetado/)
  assert.equal(view.container.querySelector('.battle-burst'), null)
})

test('o nocaute só aparece quando o golpe atinge o alvo', async (t) => {
  const knockout = { ...hit, damage: 120, targetHPAfter: 0 }
  const view = await mount(t, { opponent: { ...rival, currentHP: 0 }, log: [{ round: 1, events: [knockout] }] })
  assert.equal(view.side('opponent').dataset.down, 'false')
  await view.step(620)
  assert.equal(view.hp('opponent'), 0)
  assert.equal(view.side('opponent').dataset.state, 'fainted')
  await view.step(480)
  assert.equal(view.side('opponent').dataset.state, 'fainted')
  assert.equal(view.container.querySelector('.battle-projectile'), null)
})

test('a visão invertida do multiplayer troca o ataque e a vida juntos', async (t) => {
  const view = await mount(t, { invertSides: true, player: { ...rival, currentHP: 84 }, opponent: fighter })
  assert.equal(view.hp('player'), 120)
  assert.equal(view.side('opponent').dataset.state, 'attacking')
  assert.equal(view.container.querySelector('.battle-projectile').dataset.side, 'opponent')
  await view.step(620)
  assert.equal(view.hp('player'), 84)
  assert.equal(view.side('player').dataset.state, 'hit')
  assert.equal(view.hp('opponent'), 120)
})

test('salas antigas recuperam a classe do golpe a partir do lutador', async (t) => {
  const { damageClass, ...oldEvent } = hit
  const view = await mount(t, { player: { ...fighter, moves: [{ ...ember, damageClass: 'physical' }] }, log: [{ round: 1, events: [oldEvent] }] })
  assert.equal(view.container.querySelector('.battle-projectile').dataset.attackClass, 'physical')
})

test('uma atualização de rodada cancela os efeitos pendentes da anterior', async (t) => {
  const view = await mount(t)
  await view.step(620)
  const next = { ...hit, targetHPBefore: 84, targetHPAfter: 48 }
  await view.render({ opponent: { ...rival, currentHP: 48 }, log: [{ round: 1, events: [hit] }, { round: 2, events: [next] }], round: 2 })
  await view.step(480)
  assert.equal(view.hp('opponent'), 84)
  assert.equal(view.side('player').dataset.state, 'attacking')
  await view.step(140)
  assert.equal(view.hp('opponent'), 48)
  assert.equal(view.side('opponent').dataset.state, 'hit')
})
