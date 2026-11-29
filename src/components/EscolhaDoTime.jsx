import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { formatName } from './PokemonCard.jsx'
import PokemonArt from './PokemonArt.jsx'
import { getEvolutionCategory } from '../services/evolution.js'
import { poolForTier, powerOf, tierLabel, TIERS } from '../services/power.js'

const ART_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork'

// A barrinha de força. A faixa útil vai de 175, o mais fraco do catálogo, a
// 680, onde ficam os lendários clássicos: esticar até 1125, que é um caso
// isolado, deixaria quase todas as barras curtas e indistinguíveis.
const FORCA_MINIMA = 175
const FORCA_CHEIA = 680

function quantoDeForca(id) {
  const poder = powerOf(id)
  if (poder === null) return null
  const fatia = (poder - FORCA_MINIMA) / (FORCA_CHEIA - FORCA_MINIMA)
  return { poder, parte: Math.round(Math.min(1, Math.max(0.04, fatia)) * 100) }
}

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
export default function EscolhaDoTime({
  chosen, catalog, onToggle, onTierChange, tamanho, tier, titulo,
}) {
  const [busca, setBusca] = useState('')
  const [desceu, setDesceu] = useState(false)
  const [estagio, setEstagio] = useState('all')
  const topoRef = useRef(null)
  // Duas grades podem aparecer na mesma tela (o seu time e o do rival), então
  // o título de cada uma precisa do seu próprio identificador.
  const tituloId = useId()

  // 'all' libera o catálogo inteiro, para quem quiser montar a luta sem o
  // nivelamento. Nas salas a faixa é decidida pelo anfitrião e não aparece
  // aqui, senão cada jogador furaria o nivelamento por conta própria.
  const daFaixa = useMemo(
    () => (tier === 'all' ? catalog : poolForTier(catalog, tier)),
    [catalog, tier],
  )
  const termo = busca.trim().toLowerCase()

  const resultados = useMemo(() => daFaixa.filter((entry) => {
    if (termo && !entry.name.includes(termo)) return false
    if (estagio === 'all') return true
    return getEvolutionCategory(entry.name) === estagio
  }), [daFaixa, estagio, termo])

  const completo = chosen.length >= tamanho && tamanho > 1

  // O botão de subir só aparece depois que a pessoa desceu um bom pedaço.
  useEffect(() => {
    function olhar() { setDesceu(window.scrollY > 500) }
    olhar()
    window.addEventListener('scroll', olhar, { passive: true })
    return () => window.removeEventListener('scroll', olhar)
  }, [])

  return (
    <section className="team-picker" aria-labelledby={tituloId} ref={topoRef}>
      <h4 id={tituloId}>{titulo || 'Monte o seu time'}</h4>
      <p className="room-lobby-hint">
        {chosen.length} de {tamanho} escolhidos ·
        {' '}{tier === 'all' ? 'qualquer faixa' : `faixa ${tierLabel(tier)}`},
        {' '}{daFaixa.length} Pokémon disponíveis
      </p>

      <div className="team-filtros">
        <label className="room-field team-filtro-nome">
          <span className="sr-only">Procurar Pokémon</span>
          <input
            type="search"
            value={busca}
            placeholder="Procurar pelo nome"
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </label>

        {onTierChange && (
          <label className="room-field">
            <span className="sr-only">Faixa de força</span>
            <select value={tier} onChange={(evento) => onTierChange(evento.target.value)}>
              <option value="all">Qualquer faixa de força</option>
              {TIERS.map((item) => (
                <option value={item.id} key={item.id}>{item.label} · {item.hint}</option>
              ))}
            </select>
          </label>
        )}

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
                    {(() => {
                      const forca = quantoDeForca(entry.id)
                      if (!forca) return null
                      return (
                        <span
                          className="team-option-forca"
                          title={`${forca.poder} de atributos no total`}
                        >
                          <span style={{ width: `${forca.parte}%` }} />
                        </span>
                      )
                    })()}
                    {escolhido && <span className="team-option-mark">✓</span>}
                  </button>
                </li>
              )
            })}
          </ul>

          {/* Fica flutuando enquanto a página está rolada, para quem desceu a
              lista inteira não ter que subir tudo de volta no braço. */}
          {desceu && (
            <button
              className="team-topo"
              type="button"
              onClick={() => topoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <span aria-hidden="true">↑</span>
              <span className="sr-only">Voltar ao topo da lista</span>
            </button>
          )}
        </>
      )}
    </section>
  )
}
