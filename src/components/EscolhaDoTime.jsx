import { useId, useMemo, useRef, useState } from 'react'
import { formatName } from './PokemonCard.jsx'
import PokemonArt from './PokemonArt.jsx'
import { getEvolutionCategory } from '../services/evolution.js'
import { poolForTier, tierLabel } from '../services/power.js'

const ART_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork'

const ESTAGIOS = [
  { value: 'all', label: 'Todos os estágios' },
  { value: 'stage-1', label: '1º estágio' },
  { value: 'stage-2', label: '2º estágio' },
  { value: 'stage-3', label: '3º estágio' },
  { value: 'none', label: 'Não evolui' },
]

// A grade de escolha de Pokémon, usada no treino e nas salas de time montado.
//
// A lista já vem limitada à faixa de força de quem chamou, então não dá para
// burlar o nivelamento por aqui. Dentro dela, a pessoa filtra por estágio de
// evolução e procura pelo nome.
//
// Mostra todos os que passam no filtro, sem cortar em vinte e poucos: as
// imagens carregam só quando entram na tela, então a lista inteira não pesa.
export default function EscolhaDoTime({ chosen, catalog, onToggle, tamanho, tier, titulo }) {
  const [busca, setBusca] = useState('')
  const [estagio, setEstagio] = useState('all')
  const topoRef = useRef(null)
  // Duas grades podem aparecer na mesma tela (o seu time e o do rival), então
  // o título de cada uma precisa do seu próprio identificador.
  const tituloId = useId()

  const daFaixa = useMemo(() => poolForTier(catalog, tier), [catalog, tier])
  const termo = busca.trim().toLowerCase()

  const resultados = useMemo(() => daFaixa.filter((entry) => {
    if (termo && !entry.name.includes(termo)) return false
    if (estagio === 'all') return true
    return getEvolutionCategory(entry.name) === estagio
  }), [daFaixa, estagio, termo])

  const completo = chosen.length >= tamanho && tamanho > 1

  return (
    <section className="team-picker" aria-labelledby={tituloId} ref={topoRef}>
      <h4 id={tituloId}>{titulo || 'Monte o seu time'}</h4>
      <p className="room-lobby-hint">
        {chosen.length} de {tamanho} escolhidos · faixa {tierLabel(tier)},
        {' '}{daFaixa.length} Pokémon disponíveis
      </p>

      <div className="team-filtros">
        <label className="room-field">
          <span className="sr-only">Procurar Pokémon</span>
          <input
            type="search"
            value={busca}
            placeholder="Procurar pelo nome"
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </label>

        <label className="room-field">
          <span className="sr-only">Estágio de evolução</span>
          <select value={estagio} onChange={(evento) => setEstagio(evento.target.value)}>
            {ESTAGIOS.map((item) => (
              <option value={item.value} key={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
      </div>

      {resultados.length === 0 ? (
        <p className="room-lobby-hint">Nenhum Pokémon com esses filtros.</p>
      ) : (
        <>
          <p className="room-lobby-hint team-contagem">
            {resultados.length === daFaixa.length
              ? `Mostrando todos os ${resultados.length}.`
              : `${resultados.length} de ${daFaixa.length} com esses filtros.`}
          </p>

          <ul className="team-options">
            {resultados.map((entry) => {
              const escolhido = chosen.includes(entry.id)

              return (
                <li key={entry.id}>
                  <button
                    className="team-option"
                    type="button"
                    data-chosen={escolhido}
                    aria-pressed={escolhido}
                    disabled={completo && !escolhido}
                    onClick={() => onToggle(entry.id)}
                  >
                    <span className="team-option-art">
                      <PokemonArt src={`${ART_URL}/${entry.id}.png`} alt="" lazy />
                    </span>
                    <span className="team-option-name">{formatName(entry.name)}</span>
                    {escolhido && <span className="team-option-mark">✓</span>}
                  </button>
                </li>
              )
            })}
          </ul>

          {/* Quem desceu a lista inteira não precisa rolar tudo de volta. */}
          <button
            className="secondary-button team-topo"
            type="button"
            onClick={() => topoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            ↑ Voltar ao topo da lista
          </button>
        </>
      )}
    </section>
  )
}
