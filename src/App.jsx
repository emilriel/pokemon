import { useEffect, useRef, useState } from 'react'
import BattleArena from './components/BattleArena.jsx'
import BattleRooms from './components/BattleRooms.jsx'
import ArremessoDaEsfera from './components/ArremessoDaEsfera.jsx'
import EscolhaDoTime from './components/EscolhaDoTime.jsx'
import BotaoVoltar from './components/BotaoVoltar.jsx'
import CatalogToolbar from './components/CatalogToolbar.jsx'
import Orbe from './components/Orbe.jsx'
import Journey from './components/Journey.jsx'
import PokemonDialog from './components/PokemonDialog.jsx'
import PokemonGrid from './components/PokemonGrid.jsx'
import useBattle from './hooks/useBattle.js'
import useJourney from './hooks/useJourney.js'
import useRoom from './hooks/useRoom.js'
import usePokedex, { MAX_SELECTED_TYPES } from './hooks/usePokedex.js'

const numberFormatter = new Intl.NumberFormat('pt-BR')

export default function App() {
  const {
    catalog,
    clearAll,
    clearFilters,
    error,
    evolution,
    hasMore,
    isLoading,
    isLoadingMore,
    isSearching,
    loadMore,
    pokemon,
    query,
    retry,
    selectedTypes,
    setEvolution,
    setQuery,
    toggleType,
    totalMatches,
  } = usePokedex()
  const [selectedPokemon, setSelectedPokemon] = useState(null)
  const [pendingFocusId, setPendingFocusId] = useState(null)
  const [view, setView] = useState('pokedex')
  const [battleMode, setBattleMode] = useState(null)
  const battle = useBattle(catalog)
  const journey = useJourney(catalog, battle)
  const rooms = useRoom(catalog)
  const [lance, setLance] = useState(null)
  // null: nem entrou no treino. 'inicio': escolhendo entre sortear e montar.
  // 'config': montando a partida.
  const [treino, setTreino] = useState(null)
  const [treinoTier, setTreinoTier] = useState('all')
  const [treinoEscolha, setTreinoEscolha] = useState([])
  const [treinoRival, setTreinoRival] = useState([])
  const [escolherRival, setEscolherRival] = useState(false)
  const rivalOpcaoRef = useRef(null)
  const acoesRef = useRef(null)

  // Escolhido um Pokémon, a página leva sozinha ao passo seguinte: a grade é
  // longa e, sem isso, a pessoa escolhe e fica sem saber que ainda falta
  // decidir o rival lá embaixo.
  //
  // Pedir para escolher o rival não leva a lugar nenhum de propósito: ali a
  // grade acabou de abrir logo abaixo e a pessoa precisa percorrê-la desde o
  // começo. Pular para o meio dela só atrapalharia.
  // O salto é imediato, não suave, e isso é de propósito. A grade tem mais de
  // mil Pokémon e deixa a página com quase 17 mil pixels; uma rolagem suave
  // percorre isso em 1,4 segundo, e qualquer clique nesse meio tempo colidia
  // com ela, levando a página para um lugar que ninguém pediu. Sem contar que
  // um segundo e meio de borrão não ajuda a entender nada.
  function levarAte(ref) {
    window.requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ behavior: 'instant', block: 'center' })
    })
  }

  useEffect(() => {
    if (treino === 'config' && treinoEscolha.length) levarAte(rivalOpcaoRef)
  }, [treino, treinoEscolha])

  useEffect(() => {
    if (treino === 'config' && treinoRival.length) levarAte(acoesRef)
  }, [treino, treinoRival])

  // Troca de seção com o arremesso da esfera. As posições são medidas na hora
  // do clique: dependem da largura da tela e dos nomes dos botões, então não
  // dá para deixar fixas no CSS.
  function trocarSecao(destino, evento) {
    setView(destino)

    const gosta = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (gosta) return

    const alvo = evento.currentTarget.getBoundingClientRect()
    const marca = document.querySelector('.brand .orbe')?.getBoundingClientRect()
    setLance({
      id: Date.now(),
      de: marca ? marca.left : 24,
      para: alvo.left + alvo.width / 2 - 13,
      alto: Math.max(28, alvo.top + 6),
    })
  }

  const isFiltering = Boolean(query.trim()) || selectedTypes.length > 0 || evolution !== 'all'
  const formattedMatches = totalMatches === null ? '' : numberFormatter.format(totalMatches)
  const resultsLabel = totalMatches === 1 ? 'resultado' : 'resultados'

  const statusMessage = error
    ? 'Não foi possível carregar os Pokémon.'
    : isLoading
      ? 'Carregando o catálogo de Pokémon.'
      : isSearching || totalMatches === null
        ? 'Buscando Pokémon.'
        : isFiltering
          ? `${formattedMatches} ${resultsLabel}. ${numberFormatter.format(pokemon.length)} exibidos.`
          : `${numberFormatter.format(pokemon.length)} Pokémon exibidos.`

  const countMessage = !catalog.length
    ? 'Conectando...'
    : isFiltering && totalMatches !== null
      ? `${formattedMatches} ${resultsLabel}`
      : `${numberFormatter.format(catalog.length)} Pokémon`

  // Depois de "Carregar mais", leva o foco ao primeiro cartão novo para quem navega por teclado.
  useEffect(() => {
    if (pendingFocusId === null) return
    document.getElementById(`pokemon-card-${pendingFocusId}`)?.focus()
    setPendingFocusId(null)
  }, [pendingFocusId, pokemon])

  // Quem abre o site pelo QR Code de uma sala já entra por ela.
  useEffect(() => {
    if (rooms.room || rooms.code) {
      setView('battle')
      setBattleMode('amigos')
    }
  }, [rooms.code, rooms.room])

  async function handleLoadMore() {
    const firstNewPokemon = await loadMore()
    if (firstNewPokemon) setPendingFocusId(firstNewPokemon.id)
  }

  function handleChooseForBattle(chosen) {
    setSelectedPokemon(null)
    setView('battle')
    setBattleMode('computador')
    window.scrollTo({ top: 0 })
    battle.start(chosen)
  }

  function handleRandomFighter() {
    const entry = catalog[Math.floor(Math.random() * catalog.length)]
    if (entry) battle.start(entry)
  }

  // Começa o treino com o que a pessoa montou. O rival só vai junto quando ela
  // escolheu um: sem isso, a batalha sorteia da mesma faixa, como sempre fez.
  function comecarTreinoConfigurado() {
    const escolhido = catalog.find((entry) => entry.id === treinoEscolha[0])
    if (!escolhido) return

    const rival = escolherRival
      ? catalog.find((entry) => entry.id === treinoRival[0])
      : null
    battle.start(escolhido, rival ? { rival } : {})
  }

  function sairDoTreino() {
    setTreino(null)
    setTreinoEscolha([])
    setTreinoRival([])
    setEscolherRival(false)
  }

  function leaveBattle() {
    battle.leave()
    setBattleMode(null)
    sairDoTreino()
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#conteudo">
        Ir para o conteúdo
      </a>

      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="Pokédex, início">
          <Orbe size={30} />
          <span>Pokédex</span>
        </a>

        <nav className="topbar-nav" aria-label="Seções">
          <button
            className="topbar-tab"
            type="button"
            aria-current={view === 'pokedex' ? 'page' : undefined}
            onClick={(evento) => trocarSecao('pokedex', evento)}
          >
            Pokédex
          </button>
          <button
            className="topbar-tab"
            type="button"
            aria-current={view === 'battle' ? 'page' : undefined}
            onClick={(evento) => trocarSecao('battle', evento)}
          >
            Modo batalha
          </button>
        </nav>
      </header>

      <ArremessoDaEsfera lance={lance} onFim={() => setLance(null)} />

      <main id="inicio" className="page-content">
        <div id="conteudo" tabIndex={-1} className="sr-only" />

        {view === 'battle' ? (
          battleMode === 'jornada' ? (
            <Journey battle={battle} journey={journey} onBack={() => setBattleMode(null)} />
          ) : battleMode === 'amigos' ? (
            <BattleRooms
              catalog={catalog}
              code={rooms.code}
              error={rooms.error}
              isBusy={rooms.isBusy}
              isHost={rooms.isHost}
              me={rooms.me}
              onCreate={rooms.create}
              onJoin={rooms.join}
              onLeave={() => { rooms.leave(); setBattleMode(null) }}
              onBack={() => setBattleMode(null)}
              bracket={rooms.bracket}
              champion={rooms.champion}
              championName={rooms.championName}
              isFighting={rooms.isFighting}
              onSkipAuto={rooms.skipAuto}
              onSkipToEnd={rooms.skipToEnd}
              match={rooms.match}
              myPick={rooms.myPick}
              myTeam={rooms.myTeam}
              onChooseMove={rooms.chooseMove}
              onFillWithBots={rooms.fillWithBots}
              onPick={rooms.pick}
              onSaveMasterName={rooms.saveMasterName}
              onSetChosen={rooms.setChosen}
              onSetReady={rooms.setReady}
              onStartNaming={rooms.startNaming}
              players={rooms.players}
              room={rooms.room}
              secondsLeft={rooms.secondsLeft}
            />
          ) : treino && battle.status === 'idle' ? (
            <section className="battle-intro" aria-labelledby="treino-title" data-wide={treino === 'config'}>
              <BotaoVoltar onClick={sairDoTreino}>Voltar para o Modo batalha</BotaoVoltar>
              <p className="eyebrow">MÓDULO 02 · TREINO</p>
              <h2 id="treino-title">Treinar contra o computador</h2>

              {treino === 'inicio' ? (
                <>
                  <p className="battle-intro-text">
                    Quer uma luta rápida ou prefere montar a partida?
                  </p>
                  <div className="battle-modes">
                    <button className="room-choice" type="button" onClick={handleRandomFighter}>
                      <span className="room-choice-title">Partida aleatória</span>
                      <span className="room-choice-text">
                        Sorteamos um Pokémon para você e um rival da mesma força.
                      </span>
                    </button>
                    <button className="room-choice" type="button" onClick={() => setTreino('config')}>
                      <span className="room-choice-title">Configurar a partida</span>
                      <span className="room-choice-text">
                        Você escolhe a faixa de força e qual Pokémon vai lutar.
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="battle-intro-text">
                    O rival sai da mesma faixa, então a luta fica de igual para igual.
                  </p>

                  <EscolhaDoTime
                    catalog={catalog}
                    chosen={treinoEscolha}
                    onToggle={(id) => setTreinoEscolha(treinoEscolha[0] === id ? [] : [id])}
                    onTierChange={(valor) => { setTreinoTier(valor); setTreinoEscolha([]) }}
                    tamanho={1}
                    tier={treinoTier}
                    titulo="Escolha o seu Pokémon"
                  />

                  <label className="room-field treino-rival-opcao" ref={rivalOpcaoRef}>
                    <span>O rival</span>
                    <select
                      value={escolherRival ? 'escolha' : 'sorteio'}
                      onChange={(evento) => {
                        setEscolherRival(evento.target.value === 'escolha')
                        setTreinoRival([])
                      }}
                    >
                      <option value="sorteio">Sorteado da mesma faixa</option>
                      <option value="escolha">Eu escolho quem vou enfrentar</option>
                    </select>
                  </label>

                  {escolherRival && (
                    <EscolhaDoTime
                      catalog={catalog}
                      chosen={treinoRival}
                      onToggle={(id) => setTreinoRival(treinoRival[0] === id ? [] : [id])}
                      onTierChange={(valor) => { setTreinoTier(valor); setTreinoRival([]) }}
                      tamanho={1}
                      tier={treinoTier}
                      titulo="Escolha o rival"
                    />
                  )}

                  <div className="battle-intro-actions" ref={acoesRef}>
                    <button
                      className="load-more-button"
                      type="button"
                      disabled={!treinoEscolha.length || (escolherRival && !treinoRival.length)}
                      onClick={comecarTreinoConfigurado}
                    >
                      {!treinoEscolha.length
                        ? 'Escolha o seu Pokémon'
                        : escolherRival && !treinoRival.length
                          ? 'Escolha o rival'
                          : 'Começar a luta'}
                    </button>
                    <button className="secondary-button" type="button" onClick={() => setTreino('inicio')}>
                      Voltar
                    </button>
                  </div>
                </>
              )}
            </section>
          ) : battle.status === 'idle' ? (
            <section className="battle-intro" aria-labelledby="battle-intro-title">
              <BotaoVoltar onClick={() => setView('pokedex')}>Voltar para a Pokédex</BotaoVoltar>
              <p className="eyebrow">MÓDULO 02 · BATALHA</p>
              <h2 id="battle-intro-title">Modo batalha</h2>
              <p className="battle-intro-text">
                A luta acontece por rodadas: você escolhe o golpe, o tipo conta, e vence quem
                zerar a vida do outro.
              </p>

              <div className="battle-modes">
                <button className="room-choice room-choice-wide" type="button" onClick={() => setBattleMode('jornada')}>
                  <span className="room-choice-title">Caminho do treinador</span>
                  <span className="room-choice-text">
                    Dez casas, uma luta em cada. Perdeu, volta para o começo.
                  </span>
                </button>
                <button className="room-choice" type="button" onClick={() => setBattleMode('amigos')}>
                  <span className="room-choice-title">Jogar com amigos</span>
                  <span className="room-choice-text">
                    Crie uma sala e chame a galera pelo código ou pelo QR Code.
                  </span>
                </button>
                <button
                  className="room-choice"
                  type="button"
                  disabled={!catalog.length}
                  onClick={() => setTreino('inicio')}
                >
                  <span className="room-choice-title">Treinar contra o computador</span>
                  <span className="room-choice-text">
                    {catalog.length
                      ? 'Sorteamos um Pokémon para você e um rival, e a luta começa.'
                      : 'Carregando o catálogo...'}
                  </span>
                </button>
              </div>
              {battle.error && (
                <div className="feedback-panel" role="alert">
                  <span className="feedback-symbol" aria-hidden="true">!</span>
                  <h3>A batalha não começou.</h3>
                  <p>{battle.error}</p>
                </div>
              )}
              <div className="battle-intro-actions">
                <button className="secondary-button" type="button" onClick={() => setView('pokedex')}>
                  Escolher um Pokémon na Pokédex
                </button>
              </div>
              <p className="battle-intro-note">
                No treino, escolha um Pokémon da Pokédex ou um inicial de Kanto. Nas salas, cada confronto é um duelo 1x1.
              </p>
            </section>
          ) : (
            <section className="battle-training">
              <BotaoVoltar onClick={leaveBattle}>Voltar para o Modo batalha</BotaoVoltar>
              <BattleArena
                error={battle.error}
                log={battle.log}
                onChooseMove={battle.chooseMove}
                onLeave={leaveBattle}
                onRematch={battle.rematch}
                opponent={battle.opponent}
                player={battle.player}
                round={battle.round}
                secondsLeft={battle.secondsLeft}
                status={battle.status}
                winner={battle.winner}
              />
            </section>
          )
        ) : (
          <section id="catalogo" className="catalog-section" aria-labelledby="catalog-title">
            <h2 id="catalog-title" className="sr-only">Catálogo de Pokémon</h2>

            <CatalogToolbar
              count={countMessage}
              evolution={evolution}
              maxTypes={MAX_SELECTED_TYPES}
              onClearFilters={clearFilters}
              onEvolutionChange={setEvolution}
              onQueryChange={setQuery}
              onTypeToggle={toggleType}
              query={query}
              selectedTypes={selectedTypes}
            />

            <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {statusMessage}
            </p>

            {error ? (
              <div className="feedback-panel" role="alert">
                <span className="feedback-symbol" aria-hidden="true">!</span>
                <h3>O catálogo não respondeu.</h3>
                <p>{error}</p>
                <button className="secondary-button" type="button" onClick={retry}>
                  Tentar novamente
                </button>
              </div>
            ) : isLoading || (isSearching && !pokemon.length) ? (
              <div className="loading-grid" aria-hidden="true">
                {Array.from({ length: 10 }, (_, index) => (
                  <div className="skeleton-card" key={index}>
                    <span className="skeleton-art" />
                    <span className="skeleton-line" />
                    <span className="skeleton-line skeleton-line-short" />
                  </div>
                ))}
              </div>
            ) : pokemon.length ? (
              <>
                <PokemonGrid
                  pokemon={pokemon}
                  onSelect={setSelectedPokemon}
                  isBusy={isSearching || isLoadingMore}
                />
                {hasMore && (
                  <div className="load-more-wrap">
                    <button
                      className="load-more-button"
                      type="button"
                      onClick={handleLoadMore}
                      aria-disabled={isLoadingMore || isSearching}
                    >
                      {isLoadingMore ? 'Carregando...' : 'Carregar mais Pokémon'}
                      {!isLoadingMore && <span aria-hidden="true"> ↓</span>}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="feedback-panel empty-panel">
                <span className="feedback-symbol" aria-hidden="true">?</span>
                <h3>Nenhum Pokémon encontrado.</h3>
                <p>
                  {selectedTypes.length > 0 || evolution !== 'all'
                    ? 'Nenhum Pokémon combina com a busca e os filtros escolhidos.'
                    : 'Confira a escrita ou tente outro nome ou número.'}
                </p>
                <button className="secondary-button" type="button" onClick={clearAll}>
                  Ver catálogo completo
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="page-footer">
        <span>Feito para quem escolheu começar a aventura.</span>
        <a href="https://pokeapi.co/" target="_blank" rel="noreferrer">
          Dados fornecidos pela PokéAPI <span aria-hidden="true">↗</span>
        </a>
      </footer>

      <PokemonDialog
        pokemon={selectedPokemon}
        onClose={() => setSelectedPokemon(null)}
        onChoose={handleChooseForBattle}
      />
    </div>
  )
}
